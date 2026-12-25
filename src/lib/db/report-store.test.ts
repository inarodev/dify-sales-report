import assert from "node:assert/strict";
import { test } from "node:test";
import { createReport, updateReport } from "@/lib/db/report-store";
import { countReports, findReport } from "@/queries/report";
import { seededDb } from "@/tests/support/db";
import { present } from "@/tests/support/present";
import { INPUT } from "@/tests/support/report-input";

test("日報を作り、書き直せる。1人1日1件まで", () => {
  const db = seededDb();
  const id = createReport(db, "m1", INPUT, "2026-12-21T18:00:00+09:00");
  assert.equal(findReport(db, id)?.activities[0].customer_name, "サンプル精機");
  assert.throws(
    () => createReport(db, "m1", INPUT, "2026-12-21T18:01:00+09:00"),
    /UNIQUE/,
  );
  updateReport(
    db,
    id,
    { ...INPUT, note: "追記", activities: [INPUT.activities[1]] },
    "2026-12-21T19:00:00+09:00",
  );
  const updated = present(findReport(db, id));
  assert.equal(updated.note, "追記");
  assert.deepEqual(
    updated.activities.map((a) => a.content),
    ["資料作成"],
  );
  assert.equal(updated.submitted_at, "2026-12-21T18:00:00+09:00");
});

test("途中で失敗したら、日報ごと元に戻る", () => {
  const db = seededDb();
  const bad = {
    ...INPUT,
    activities: [{ ...INPUT.activities[0], customerId: "ない顧客" }],
  };
  assert.throws(
    () => createReport(db, "m1", bad, "2026-12-21T18:00:00+09:00"),
    /FOREIGN KEY/,
  );
  assert.equal(countReports(db, {}), 346);
});

test("書き直しの途中で失敗したら、所感も活動も元のまま残る", () => {
  const db = seededDb();
  const id = createReport(db, "m1", INPUT, "2026-12-21T18:00:00+09:00");
  const before = findReport(db, id);
  // 1件目の活動は書けて、2件目で失敗する
  const bad = {
    ...INPUT,
    note: "追記",
    activities: [
      INPUT.activities[0],
      { ...INPUT.activities[1], customerId: "ない顧客" },
    ],
  };
  assert.throws(
    () => updateReport(db, id, bad, "2026-12-21T19:00:00+09:00"),
    /FOREIGN KEY/,
  );
  assert.deepEqual(findReport(db, id), before);
  // 失敗のあとも、続けて書き込める
  updateReport(db, id, { ...INPUT, note: "追記" }, "2026-12-21T19:00:00+09:00");
  assert.equal(findReport(db, id)?.note, "追記");
});
