import assert from "node:assert/strict";
import { test } from "node:test";
import { findDateProblem, findReferenceProblem } from "@/lib/report-rules";
import { seededDb } from "@/tests/support/db";
import { INPUT } from "@/tests/support/report-input";

test("ほかの担当者の案件や、訪問先と合わない案件は選べない", () => {
  const db = seededDb();
  const withDeal = (customerId: string, dealId: string) => ({
    ...INPUT,
    activities: [{ ...INPUT.activities[0], customerId, dealId }],
  });
  assert.equal(
    findReferenceProblem(db, "m1", withDeal("c25", "d01")),
    undefined,
  );
  assert.match(
    findReferenceProblem(db, "m1", withDeal("c01", "d01")) ?? "",
    /合っていません/,
  );
  assert.match(
    findReferenceProblem(db, "m2", withDeal("c25", "d01")) ?? "",
    /合っていません/,
  );
});

test("ない顧客・ない案件は選べず、何番目の活動かを伝える", () => {
  const db = seededDb();
  const second = (change: object) => ({
    ...INPUT,
    activities: [INPUT.activities[0], { ...INPUT.activities[0], ...change }],
  });
  assert.equal(findReferenceProblem(db, "m1", INPUT), undefined);
  assert.equal(
    findReferenceProblem(db, "m1", second({ customerId: "c99" })),
    "活動2の訪問先が見つかりません",
  );
  assert.equal(
    findReferenceProblem(db, "m1", second({ customerId: "" })),
    "活動2の訪問先が見つかりません",
  );
  assert.equal(
    findReferenceProblem(db, "m1", second({ dealId: "d99" })),
    "活動2の案件が訪問先と合っていません",
  );
});

test("先の日付と、もう提出した日の日報は書けない", () => {
  const db = seededDb();
  assert.equal(findDateProblem(db, "m1", INPUT), undefined);
  assert.deepEqual(
    findDateProblem(db, "m1", { ...INPUT, reportDate: "2026-12-22" })
      ?.fieldErrors,
    { reportDate: "先の日付の日報は書けません" },
  );
  assert.equal(
    findDateProblem(db, "m1", { ...INPUT, reportDate: "2026-12-18" })
      ?.existingId,
    341,
  );
});
