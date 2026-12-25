import assert from "node:assert/strict";
import { test } from "node:test";
import { makeHints, makePrep, makeSummary } from "@/lib/ai/run";
import { confirmAssessment } from "@/lib/db/summary-store";
import { listAssessments } from "@/queries/deal";
import { findSummary } from "@/queries/summary";
import type { ActivityInput } from "@/schemas/report";
import { seededDb } from "@/tests/support/db";
import { present } from "@/tests/support/present";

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
const ACTIVITY: ActivityInput = {
  activityType: "デモ",
  customerId: "c1",
  dealId: null,
  content: "x",
  customerSaid: "",
  nextAction: "",
};

test("まとめを保存し、作り直しても上司が確定した判定は残る", async () => {
  const db = seededDb();
  await makeSummary(db, DATE, async () => ({
    digest: digest("1回目"),
    judgements: judge("失注しそう"),
  }));
  const first = present(findSummary(db, DATE));
  assert.deepEqual(first.members[0].report_ids, [344]);
  // 止まっている案件は、AIが挙げなくてもコードが足す
  assert.ok(first.concerns.some((c) => c.type === "止まっている案件"));
  assert.equal(listAssessments(db, DATE).length, 16);

  assert.ok(
    confirmAssessment(db, {
      dealId: "d11",
      date: DATE,
      judgement: "もう一押し",
      note: "電話する",
      now: "2026-12-21T09:00:00+09:00",
    }),
  );
  assert.equal(
    confirmAssessment(db, {
      dealId: "d99",
      date: DATE,
      judgement: "順調",
      note: "",
      now: "",
    }),
    false,
  );
  await makeSummary(db, DATE, async () => ({
    digest: digest("2回目"),
    judgements: judge("止まっている"),
  }));
  assert.equal(findSummary(db, DATE)?.overall, "2回目");
  const all = listAssessments(db, DATE);
  assert.equal(all.length, 16);
  const d11 = present(all.find((a) => a.deal_id === "d11"));
  assert.deepEqual(
    [d11.ai_judgement, d11.confirmed_judgement, d11.confirmed_note],
    ["止まっている", "もう一押し", "電話する"],
  );
});

test("AIの答えの形が違うときは、何も保存しない", async () => {
  const db = seededDb();
  await assert.rejects(
    makeSummary(db, DATE, async () => ({ digest: {}, judgements: {} })),
  );
  assert.equal(findSummary(db, DATE), undefined);
});

test("準備：根拠のない項目は出さない", async () => {
  const db = seededDb();
  const item = { kind: "確認すること", title: "t", detail: "d" };
  const items = await makePrep(db, { date: DATE }, async () => ({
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
    { reportDate: DATE, note: "", activities: [ACTIVITY] },
    () => "A社",
    async () => ({ check: { hints: [1, 5, 0, 1].map(hint) } }),
  );
  assert.deepEqual(
    hints.map((h) => h.activity),
    [1, 0, 0],
  );
});

test("会社名を誤ったまとめは作り直し、直らなければ保存しない", async () => {
  const db = seededDb();
  const answers = ["サンプル歯医で競合の話", "サンプル歯科で競合の話"];
  await makeSummary(db, DATE, async () => ({
    digest: digest(present(answers.shift())),
    judgements: judge("失注しそう"),
  }));
  assert.equal(findSummary(db, DATE)?.overall, "サンプル歯科で競合の話");

  let tries = 0;
  const wrong = async () => {
    tries++;
    return {
      digest: digest("サンプル歯車の話"),
      judgements: judge("失注しそう"),
    };
  };
  await assert.rejects(makeSummary(db, DATE, wrong), /会社名の誤り/);
  assert.equal(tries, 3);
  assert.equal(findSummary(db, DATE)?.overall, "サンプル歯科で競合の話");
});
