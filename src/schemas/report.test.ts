import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTIVITY_TYPES } from "@/lib/domain";
import { reportListHref } from "@/lib/report-list-href";
import { fieldErrorsOf } from "@/lib/zod-errors";
import {
  type ActivityInput,
  reportFormSchema,
  reportInputSchema,
  reportQuerySchema,
} from "@/schemas/report";

const ACTIVITY: ActivityInput = {
  activityType: "デモ",
  customerId: "c01",
  dealId: null,
  content: "説明した",
  customerSaid: "",
  nextAction: "",
};
const REPORT = { reportDate: "2026-12-21", note: "", activities: [ACTIVITY] };

/** エラーになった項目と文。通ったら空 */
function errorsOf(raw: unknown) {
  const parsed = reportInputSchema.safeParse(raw);
  return parsed.success ? {} : fieldErrorsOf(parsed.error);
}
const errorsOfActivity = (change: object) =>
  errorsOf({ ...REPORT, activities: [{ ...ACTIVITY, ...change }] });

test("訪問先を省けるのは、テレアポ・社内作業・その他だけ", () => {
  const optional = ACTIVITY_TYPES.filter(
    (activityType) =>
      Object.keys(errorsOfActivity({ activityType, customerId: null }))
        .length === 0,
  );
  assert.deepEqual(optional, ["テレアポ", "社内作業", "その他"]);
  assert.deepEqual(errorsOfActivity({ customerId: null }), {
    "activities.0.customerId": "訪問先を選んでください",
  });
});

test("訪問先を省ける種類でも、案件だけを選ぶことはできない", () => {
  assert.deepEqual(
    errorsOfActivity({
      activityType: "社内作業",
      customerId: null,
      dealId: "d01",
    }),
    { "activities.0.customerId": "訪問先を選んでください" },
  );
  assert.deepEqual(
    errorsOfActivity({
      activityType: "社内作業",
      customerId: "c25",
      dealId: "d01",
    }),
    {},
  );
});

test("文字数は上限ちょうどまで通り、1字超えるとその項目のエラーになる", () => {
  for (const [key, max] of [
    ["content", 2000],
    ["customerSaid", 2000],
    ["nextAction", 500],
  ] as const) {
    assert.deepEqual(errorsOfActivity({ [key]: "あ".repeat(max) }), {}, key);
    assert.deepEqual(
      Object.keys(errorsOfActivity({ [key]: "あ".repeat(max + 1) })),
      [`activities.0.${key}`],
    );
  }
  assert.deepEqual(errorsOf({ ...REPORT, note: "あ".repeat(2000) }), {});
  assert.deepEqual(
    Object.keys(errorsOf({ ...REPORT, note: "あ".repeat(2001) })),
    ["note"],
  );
});

test("前後の空白は、文字数に数えず、保存する値からも外す", () => {
  const parsed = reportInputSchema.parse({
    ...REPORT,
    activities: [{ ...ACTIVITY, content: ` \n${"あ".repeat(2000)}　` }],
  });
  assert.equal(parsed.activities[0].content, "あ".repeat(2000));
  assert.deepEqual(errorsOfActivity({ content: "　\n " }), {
    "activities.0.content": "商談内容を入れてください",
  });
});

test("活動は1件から10件まで", () => {
  const withCount = (n: number) =>
    errorsOf({ ...REPORT, activities: Array(n).fill(ACTIVITY) });
  assert.deepEqual(withCount(0), { activities: "活動を1件以上書いてください" });
  assert.deepEqual(withCount(10), {});
  assert.deepEqual(withCount(11), { activities: "活動は10件までです" });
});

test("存在しない日付と、画面を通さずに送られた形の違う値を断る", () => {
  for (const reportDate of ["2026-02-30", "2026-02-29", "", "2026/12/21"])
    assert.deepEqual(errorsOf({ ...REPORT, reportDate }), {
      reportDate: "日付が正しくありません",
    });
  for (const raw of [
    null,
    undefined,
    "text",
    {},
    { ...REPORT, activities: null },
  ])
    assert.equal(reportInputSchema.safeParse(raw).success, false);
  assert.deepEqual(
    Object.keys(errorsOfActivity({ activityType: "ない種類" })),
    ["activities.0.activityType"],
  );
});

test("日付・訪問先・商談内容のエラーは、1回でまとめて出る", () => {
  const bad = { ...ACTIVITY, customerId: null, content: " " };
  const errors = errorsOf({
    reportDate: "2026-02-30",
    note: "",
    activities: [bad],
  });
  assert.deepEqual(Object.keys(errors).sort(), [
    "activities.0.content",
    "activities.0.customerId",
    "reportDate",
  ]);
});

test("エラーは、間違えた活動の番号の項目に付く", () => {
  const errors = errorsOf({
    ...REPORT,
    activities: [ACTIVITY, { ...ACTIVITY, content: "" }],
  });
  assert.deepEqual(errors, {
    "activities.1.content": "商談内容を入れてください",
  });
});

test("フォームから届いたJSONを読み、読めないものは断る", () => {
  assert.deepEqual(reportFormSchema.parse(JSON.stringify(REPORT)).activities, [
    ACTIVITY,
  ]);
  for (const raw of ["", "{", null, "null", "[]"]) {
    assert.equal(reportFormSchema.safeParse(raw).success, false);
  }
  const bad = JSON.stringify({ ...REPORT, reportDate: "2026-02-30" });
  const { error } = reportFormSchema.safeParse(bad);
  assert.deepEqual(error && fieldErrorsOf(error), {
    reportDate: "日付が正しくありません",
  });
});

test("URLから絞り込みを読む。空の欄は、指定がないものとして扱う", () => {
  const { filter, page } = reportQuerySchema.parse({
    member: "m1",
    customer: "",
    from: "",
    to: "2026-12-18",
    q: " 領収書 ",
    page: "2",
  });
  assert.deepEqual(filter, {
    memberId: "m1",
    customerId: undefined,
    from: undefined,
    to: "2026-12-18",
    keyword: "領収書",
  });
  assert.equal(page, 2);
  assert.equal(reportQuerySchema.parse({}).page, 1);
});

test("URLのおかしな値は断る", () => {
  for (const query of [
    { from: "2026-13-01" },
    { to: "きのう" },
    { customer: ["a", "b"] },
    { page: "-1" },
    { page: "1.5" },
    { page: "abc" },
  ]) {
    assert.equal(
      reportQuerySchema.safeParse(query).success,
      false,
      JSON.stringify(query),
    );
  }
});

test("絞り込みを残したまま、ページのURLを作る", () => {
  assert.equal(
    reportListHref("/reports", { memberId: "m1", keyword: "領収書" }, 2),
    "/reports?member=m1&q=%E9%A0%98%E5%8F%8E%E6%9B%B8&page=2",
  );
  assert.equal(reportListHref("/reports", {}, 1), "/reports");
});
