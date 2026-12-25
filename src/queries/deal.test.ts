import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays } from "@/lib/dates";
import { selectOne } from "@/lib/db/rows";
import { median } from "@/lib/median";
import { listClosedDeals, listDealProgress } from "@/queries/deal";
import { seededDb } from "@/tests/support/db";
import { present } from "@/tests/support/present";

test("進行中の案件は、終わった日から外れ、その前の日までは残る", () => {
  const db = seededDb();
  const closed = present(
    selectOne<{ id: string; date: string }>(
      db,
      "SELECT id, closed_date AS date FROM deals WHERE closed_date IS NOT NULL ORDER BY id LIMIT 1",
    ),
  );
  const has = (date: string) =>
    listDealProgress(db, date).some((d) => d.id === closed.id);
  assert.equal(has(addDays(closed.date, -1)), true);
  assert.equal(has(closed.date), false);
});
test("失注は10件で、新規の受注までの日数の中央値は49日", () => {
  const db = seededDb();
  assert.equal(listClosedDeals(db, "失注", "2026-12-21").length, 10);
  const days = listClosedDeals(db, "受注", "2026-12-21")
    .filter((d) => d.kind === "新規")
    .map((d) => d.days);
  assert.equal(median(days), 49);
});
