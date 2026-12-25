import assert from "node:assert/strict";
import { test } from "node:test";
import { misspelledNames } from "@/lib/ai/names";
import { listCustomers } from "@/queries/customer";
import { seededDb } from "@/tests/support/db";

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
  const db = seededDb();
  const names = listCustomers(db).map((c) => c.name);
  assert.deepEqual(misspelledNames(names.join("、"), names), []);
});
