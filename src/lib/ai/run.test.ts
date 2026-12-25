import assert from "node:assert/strict";
import { test } from "node:test";
import { openDb } from "@/lib/db/client";
import { listCustomers } from "@/lib/db/queries";
import { resetDb } from "@/lib/db/seed";
import {
  confirmAssessment,
  findSummary,
  listAssessments,
  listClosedDeals,
  previousReportDate,
  reportRefs,
} from "@/lib/db/summaries";
import { median } from "@/lib/median";
import { misspelledNames } from "@/lib/ai/names";
import { makeHints, makePrep, makeSummary } from "@/lib/ai/run";

const DATE = "2026-12-18";
const digest = (overall: string) => ({
  overall,
  members: [{ name: "小池 健一", summary: "s", report_ids: [344, 9999] }],
  recurring_topics: [],
  concerns: [
    { type: "競合の動き", title: "t", detail: "d", report_ids: [342] },
  ],
});
const judge = (judgement: string) => ({
  deals: [{ deal_id: "d11", judgement, reason: "r", report_ids: [342] }],
});
const activity = {
  activityType: "デモ" as const,
  customerId: "c1",
  dealId: null,
  content: "x",
  customerSaid: "",
  nextAction: "",
};

test("前日分は、土日をとばして日報がある最後の日", () => {
  const db = openDb(":memory:");
  resetDb(db);
  assert.equal(previousReportDate(db, "2026-12-21"), DATE);
  assert.equal(previousReportDate(db, "2020-01-01"), null);
});

test("まとめを保存し、作り直しても上司が確定した判定は残る", async () => {
  const db = openDb(":memory:");
  resetDb(db);
  await makeSummary(db, DATE, async () => ({
    digest: digest("1回目"),
    judgements: judge("失注しそう"),
  }));
  const first = findSummary(db, DATE)!;
  assert.deepEqual(first.members[0]!.report_ids, [344]);
  // 止まっている案件は、AIが挙げなくてもコードが足す
  assert.ok(first.concerns.some((c) => c.type === "止まっている案件"));
  assert.equal(listAssessments(db, DATE).length, 16);

  assert.ok(
    confirmAssessment(
      db,
      "d11",
      DATE,
      "もう一押し",
      "電話する",
      "2026-12-21T09:00:00+09:00",
    ),
  );
  assert.equal(confirmAssessment(db, "d99", DATE, "順調", "", ""), false);
  await makeSummary(db, DATE, async () => ({
    digest: digest("2回目"),
    judgements: judge("止まっている"),
  }));
  assert.equal(findSummary(db, DATE)!.overall, "2回目");
  const all = listAssessments(db, DATE);
  assert.equal(all.length, 16);
  const d11 = all.find((a) => a.deal_id === "d11")!;
  assert.deepEqual(
    [d11.ai_judgement, d11.confirmed_judgement, d11.confirmed_note],
    ["止まっている", "もう一押し", "電話する"],
  );
});

test("AIの答えの形が違うときは、何も保存しない", async () => {
  const db = openDb(":memory:");
  resetDb(db);
  await assert.rejects(
    makeSummary(db, DATE, async () => ({ digest: {}, judgements: {} })),
  );
  assert.equal(findSummary(db, DATE), undefined);
});

test("準備：根拠のない項目は出さない", async () => {
  const db = openDb(":memory:");
  resetDb(db);
  const item = { kind: "確認すること", title: "t", detail: "d" };
  const items = await makePrep(db, DATE, undefined, async () => ({
    prep: {
      items: [
        { ...item, report_ids: [342] },
        { ...item, report_ids: [9999] },
      ],
    },
  }));
  assert.equal(items.length, 1);
});

test("ひと声：3件までにし、ない活動の番号は全体への指摘にする", async () => {
  const hint = (n: number) => ({ activity: n, message: "m" });
  const hints = await makeHints(
    { reportDate: DATE, note: "", activities: [activity] },
    () => "A社",
    async () => ({ check: { hints: [1, 5, 0, 1].map(hint) } }),
  );
  assert.deepEqual(
    hints.map((h) => h.activity),
    [1, 0, 0],
  );
});

test("根拠のリンクの情報と、受注・失注の集計", () => {
  const db = openDb(":memory:");
  resetDb(db);
  assert.deepEqual(reportRefs(db, [344, 344, 9999]), {
    344: { date: DATE, name: "小池" },
  });
  assert.deepEqual(reportRefs(db, []), {});
  assert.equal(listClosedDeals(db, "失注", "2026-12-21").length, 10);
  const days = listClosedDeals(db, "受注", "2026-12-21")
    .filter((d) => d.kind === "新規")
    .map((d) => d.days);
  assert.equal(median(days), 49);
  assert.equal(median([]), null);
  assert.equal(median([3, 1, 2]), 2);
});

test("会社名の1字違いを見つける。正しい名前と、名前のない文では何も出さない", () => {
  const names = ["サンプル歯科", "サンプル運輸", "サンプル観光バス"];
  assert.deepEqual(
    misspelledNames(
      "サンプル歯医やサンプル歯科など、サンプル観光バズも",
      names,
    ),
    ["サンプル歯医", "サンプル観光バズ"],
  );
  assert.deepEqual(
    misspelledNames(
      "サンプル歯科とサンプル運輸の件。見積もりを提出した",
      names,
    ),
    [],
  );
});

test("会社名の似た組み合わせがあっても、ダミーの40社どうしを誤りと見なさない", () => {
  const db = openDb(":memory:");
  resetDb(db);
  const names = listCustomers(db).map((c) => c.name);
  assert.deepEqual(misspelledNames(names.join("、"), names), []);
});

test("会社名を誤ったまとめは作り直し、直らなければ保存しない", async () => {
  const db = openDb(":memory:");
  resetDb(db);
  const answers = ["サンプル歯医で競合の話", "サンプル歯科で競合の話"];
  await makeSummary(db, DATE, async () => ({
    digest: digest(answers.shift()!),
    judgements: judge("失注しそう"),
  }));
  assert.equal(findSummary(db, DATE)!.overall, "サンプル歯科で競合の話");

  let tries = 0;
  const wrong = async () => (
    tries++,
    { digest: digest("サンプル歯車の話"), judgements: judge("失注しそう") }
  );
  await assert.rejects(makeSummary(db, DATE, wrong), /会社名の誤り/);
  assert.equal(tries, 3);
  assert.equal(findSummary(db, DATE)!.overall, "サンプル歯科で競合の話");
});
