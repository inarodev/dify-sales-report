import assert from "node:assert/strict";
import { test } from "node:test";
import { summaryInput } from "@/lib/ai/inputs";
import { cleanDigest, cleanJudgements, cleanPrep } from "@/lib/ai/results";
import { seededDb } from "@/tests/support/db";

test("ない日報のIDを外し、根拠のない気になる点は出さない。答えのない案件は不明にする", () => {
  const concern = { type: "その他" as const, title: "", detail: "" };
  const digest = cleanDigest(
    {
      overall: "",
      members: [],
      recurring_topics: [],
      concerns: [
        { ...concern, report_ids: [1, 1, 99] },
        { ...concern, report_ids: [99] },
      ],
    },
    new Set([1]),
  );
  assert.deepEqual(
    digest.concerns.map((c) => c.report_ids),
    [[1]],
  );
  const deals = cleanJudgements(
    {
      deals: [
        { deal_id: "d01", judgement: "順調", reason: "", report_ids: [99] },
        { deal_id: "ない", judgement: "順調", reason: "", report_ids: [] },
      ],
    },
    ["d01", "d02"],
    new Set([1]),
  );
  assert.deepEqual(
    deals.map((d) => [d.deal_id, d.judgement, d.report_ids]),
    [
      ["d01", "順調", []],
      ["d02", "不明", []],
    ],
  );
});

test("動きのない案件は、AIの答えによらず気になる点に出る", () => {
  const { stalledConcerns } = summaryInput(seededDb(), "2026-12-18");
  const digest = cleanDigest(
    { overall: "", members: [], recurring_topics: [], concerns: [] },
    new Set(),
    stalledConcerns,
  );
  assert.equal(digest.concerns.length, 1);
  assert.match(
    digest.concerns[0].detail,
    /サンプル建設（北野 大輔）は11月19日（木）.*サンプル化粧品（.*）は12月2日（水）/,
  );
});

test("会議・1on1の準備：渡していない日報のIDと、根拠のない項目を外す", () => {
  const item = { kind: "聞くこと" as const, title: "t", detail: "d" };
  const items = cleanPrep(
    {
      items: [
        { ...item, report_ids: [1, 99] },
        { ...item, report_ids: [99] },
      ],
    },
    new Set([1]),
  );
  assert.deepEqual(
    items.map((i) => i.report_ids),
    [[1]],
  );
});
