import assert from "node:assert/strict";
import { test } from "node:test";
import { openDb } from "../db/client.ts";
import { resetDb } from "../db/seed.ts";
import { confirmAssessment, findSummary, listAssessments, listClosedDeals, previousReportDate, reportRefs } from "../db/summaries.ts";
import { median } from "../median.ts";
import { makeHints, makePrep, makeSummary } from "./run.ts";

const DATE = "2026-12-18";
const digest = (overall: string) => ({
  overall,
  members: [{ name: "小池 健一", summary: "s", report_ids: [344, 9999] }],
  recurring_topics: [],
  concerns: [{ type: "競合の動き", title: "t", detail: "d", report_ids: [342] }],
});
const judge = (judgement: string) => ({ deals: [{ deal_id: "d11", judgement, reason: "r", report_ids: [342] }] });
const activity = { activityType: "デモ" as const, customerId: "c1", dealId: null, content: "x", customerSaid: "", nextAction: "" };

test("前日分は、土日をとばして日報がある最後の日", () => {
  const db = openDb(":memory:");
  resetDb(db);
  assert.equal(previousReportDate(db, "2026-12-21"), DATE);
  assert.equal(previousReportDate(db, "2020-01-01"), null);
});

test("まとめを保存し、作り直しても上司が確定した判定は残る", async () => {
  const db = openDb(":memory:");
  resetDb(db);
  await makeSummary(db, DATE, async () => ({ digest: digest("1回目"), judgements: judge("失注しそう") }));
  const first = findSummary(db, DATE)!;
  assert.deepEqual(first.members[0]!.report_ids, [344]);
  // 止まっている案件は、AIが挙げなくてもコードが足す
  assert.ok(first.concerns.some((c) => c.type === "止まっている案件"));
  assert.equal(listAssessments(db, DATE).length, 16);

  assert.ok(confirmAssessment(db, "d11", DATE, "もう一押し", "電話する", "2026-12-21T09:00:00+09:00"));
  assert.equal(confirmAssessment(db, "d99", DATE, "順調", "", ""), false);
  await makeSummary(db, DATE, async () => ({ digest: digest("2回目"), judgements: judge("止まっている") }));
  assert.equal(findSummary(db, DATE)!.overall, "2回目");
  const all = listAssessments(db, DATE);
  assert.equal(all.length, 16);
  const d11 = all.find((a) => a.deal_id === "d11")!;
  assert.deepEqual([d11.ai_judgement, d11.confirmed_judgement, d11.confirmed_note], ["止まっている", "もう一押し", "電話する"]);
});

test("AIの答えの形が違うときは、何も保存しない", async () => {
  const db = openDb(":memory:");
  resetDb(db);
  await assert.rejects(makeSummary(db, DATE, async () => ({ digest: {}, judgements: {} })));
  assert.equal(findSummary(db, DATE), undefined);
});

test("準備：根拠のない項目は出さない", async () => {
  const db = openDb(":memory:");
  resetDb(db);
  const item = { kind: "確認すること", title: "t", detail: "d" };
  const items = await makePrep(db, DATE, undefined, async () => ({ prep: { items: [{ ...item, report_ids: [342] }, { ...item, report_ids: [9999] }] } }));
  assert.equal(items.length, 1);
});

test("ひと声：3件までにし、ない活動の番号は全体への指摘にする", async () => {
  const hint = (n: number) => ({ activity: n, message: "m" });
  const hints = await makeHints({ reportDate: DATE, note: "", activities: [activity] }, () => "A社", async () => ({ check: { hints: [1, 5, 0, 1].map(hint) } }));
  assert.deepEqual(hints.map((h) => h.activity), [1, 0, 0]);
});

test("根拠のリンクの情報と、受注・失注の集計", () => {
  const db = openDb(":memory:");
  resetDb(db);
  assert.deepEqual(reportRefs(db, [344, 344, 9999]), { 344: { date: DATE, name: "小池" } });
  assert.deepEqual(reportRefs(db, []), {});
  assert.equal(listClosedDeals(db, "失注", "2026-12-21").length, 10);
  const days = listClosedDeals(db, "受注", "2026-12-21").filter((d) => d.kind === "新規").map((d) => d.days);
  assert.equal(median(days), 49);
  assert.equal(median([]), null);
  assert.equal(median([3, 1, 2]), 2);
});
