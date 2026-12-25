import assert from "node:assert/strict";
import { test } from "node:test";
import { parseReportQuery, reportListHref } from "@/lib/search-params";

test("URLから絞り込みを読み、おかしな値は無視する", () => {
  const { filter, page } = parseReportQuery({
    member: "m1",
    from: "2026-13-01",
    to: "2026-12-18",
    q: " ",
    customer: ["a", "b"],
    page: "-1",
  });
  assert.deepEqual(filter, {
    memberId: "m1",
    customerId: undefined,
    from: undefined,
    to: "2026-12-18",
    keyword: undefined,
  });
  assert.equal(page, 1);
  assert.equal(parseReportQuery({ page: "1.5" }).page, 1);
});

test("絞り込みを残したまま、ページのURLを作る", () => {
  assert.equal(
    reportListHref("/reports", { memberId: "m1", keyword: "領収書" }, 2),
    "/reports?member=m1&q=%E9%A0%98%E5%8F%8E%E6%9B%B8&page=2",
  );
  assert.equal(reportListHref("/reports", {}, 1), "/reports");
});
