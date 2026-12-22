import assert from "node:assert/strict";
import { test } from "node:test";
import { fieldErrors, type ReportInput, reportInputSchema } from "../report-input.ts";
import { openDb } from "./client.ts";
import { checkReferences, countReports, createReport, findReport, listMembers, listReports, updateReport } from "./queries.ts";
import { resetDb } from "./seed.ts";

function seededDb() {
  const db = openDb(":memory:");
  resetDb(db);
  return db;
}

const input: ReportInput = {
  reportDate: "2026-12-21",
  note: "",
  activities: [
    { activityType: "既存フォロー", customerId: "c01", dealId: null, content: "定期訪問", customerSaid: "", nextAction: "" },
    { activityType: "社内作業", customerId: null, dealId: null, content: "資料作成", customerSaid: "", nextAction: "" },
  ],
};

test("シードを2回入れても、同じ初期状態になる", () => {
  const db = seededDb();
  createReport(db, "m1", input, "2026-12-21T18:00:00+09:00");
  assert.equal(countReports(db, {}), 347);
  resetDb(db);
  assert.equal(countReports(db, {}), 346);
  assert.equal(listMembers(db).length, 7);
});

test("担当者・日付・言葉で絞り込める", () => {
  const db = seededDb();
  const day = listReports(db, { from: "2026-12-18", to: "2026-12-18" }, { limit: 50, offset: 0 });
  assert.deepEqual(day.map((r) => r.member_id), ["m1", "m2", "m3", "m4", "m5", "m6"]);
  assert.ok(day.every((r) => r.activities.length > 0));
  const hits = listReports(db, { keyword: "ジムラク" }, { limit: 50, offset: 0 });
  assert.ok(hits.length >= 4 && hits.every((r) => JSON.stringify(r).includes("ジムラク")));
  assert.equal(countReports(db, { keyword: "%" }), 0); // 記号は、ただの文字として探す
});

test("日報を作り、書き直せる。1人1日1件まで", () => {
  const db = seededDb();
  const id = createReport(db, "m1", input, "2026-12-21T18:00:00+09:00");
  assert.equal(findReport(db, id)!.activities[0]!.customer_name, "サンプル精機");
  assert.throws(() => createReport(db, "m1", input, "2026-12-21T18:01:00+09:00"), /UNIQUE/);
  updateReport(db, id, { ...input, note: "追記", activities: [input.activities[1]!] }, "2026-12-21T19:00:00+09:00");
  const updated = findReport(db, id)!;
  assert.equal(updated.note, "追記");
  assert.deepEqual(updated.activities.map((a) => a.content), ["資料作成"]);
  assert.equal(updated.submitted_at, "2026-12-21T18:00:00+09:00");
});

test("途中で失敗したら、日報ごと元に戻る", () => {
  const db = seededDb();
  const bad = { ...input, activities: [{ ...input.activities[0]!, customerId: "ない顧客" }] };
  assert.throws(() => createReport(db, "m1", bad, "2026-12-21T18:00:00+09:00"), /FOREIGN KEY/);
  assert.equal(countReports(db, {}), 346);
});

test("ほかの担当者の案件や、訪問先と合わない案件は選べない", () => {
  const db = seededDb();
  const withDeal = (customerId: string, dealId: string) => ({ ...input, activities: [{ ...input.activities[0]!, customerId, dealId }] });
  assert.equal(checkReferences(db, "m1", withDeal("c25", "d01")), null);
  assert.match(checkReferences(db, "m1", withDeal("c01", "d01"))!, /合っていません/);
  assert.match(checkReferences(db, "m2", withDeal("c25", "d01"))!, /合っていません/);
});

test("入力の決まり：訪問先と商談内容が要る。社内作業は訪問先がなくてよい", () => {
  assert.ok(reportInputSchema.safeParse(input).success);
  const bad = reportInputSchema.safeParse({
    ...input,
    reportDate: "2026-02-30",
    activities: [{ ...input.activities[0]!, customerId: null, content: " " }],
  });
  assert.deepEqual(Object.keys(fieldErrors(bad.error!)).sort(), ["activities.0.content", "activities.0.customerId", "reportDate"]);
});
