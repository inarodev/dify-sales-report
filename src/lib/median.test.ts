import assert from "node:assert/strict";
import { test } from "node:test";
import { median } from "@/lib/median";

test("中央値は、並べたときに真ん中に来る値。空ならnull", () => {
  assert.equal(median([]), null);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
});
