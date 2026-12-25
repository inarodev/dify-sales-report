import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTIVITY_TYPES } from "@/lib/domain";
import {
  type ActivityInput,
  fieldErrors,
  reportInputSchema,
} from "@/lib/report-input";

const activity: ActivityInput = {
  activityType: "デモ",
  customerId: "c01",
  dealId: null,
  content: "説明した",
  customerSaid: "",
  nextAction: "",
};
const report = { reportDate: "2026-12-21", note: "", activities: [activity] };

/** エラーになった項目と文。通ったら空 */
function errorsOf(raw: unknown) {
  const parsed = reportInputSchema.safeParse(raw);
  return parsed.success ? {} : fieldErrors(parsed.error);
}
const errorsOfActivity = (change: object) =>
  errorsOf({ ...report, activities: [{ ...activity, ...change }] });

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
  assert.deepEqual(errorsOf({ ...report, note: "あ".repeat(2000) }), {});
  assert.deepEqual(
    Object.keys(errorsOf({ ...report, note: "あ".repeat(2001) })),
    ["note"],
  );
});

test("前後の空白は、文字数に数えず、保存する値からも外す", () => {
  const parsed = reportInputSchema.parse({
    ...report,
    activities: [{ ...activity, content: ` \n${"あ".repeat(2000)}　` }],
  });
  assert.equal(parsed.activities[0]!.content, "あ".repeat(2000));
  assert.deepEqual(errorsOfActivity({ content: "　\n " }), {
    "activities.0.content": "商談内容を入れてください",
  });
});

test("活動は1件から10件まで", () => {
  const withCount = (n: number) =>
    errorsOf({ ...report, activities: Array(n).fill(activity) });
  assert.deepEqual(withCount(0), { activities: "活動を1件以上書いてください" });
  assert.deepEqual(withCount(10), {});
  assert.deepEqual(withCount(11), { activities: "活動は10件までです" });
});

test("存在しない日付と、画面を通さずに送られた形の違う値を断る", () => {
  for (const reportDate of ["2026-02-30", "2026-02-29", "", "2026/12/21"])
    assert.deepEqual(errorsOf({ ...report, reportDate }), {
      reportDate: "日付が正しくありません",
    });
  for (const raw of [
    null,
    undefined,
    "text",
    {},
    { ...report, activities: null },
  ])
    assert.equal(reportInputSchema.safeParse(raw).success, false);
  assert.deepEqual(
    Object.keys(errorsOfActivity({ activityType: "ない種類" })),
    ["activities.0.activityType"],
  );
});

test("エラーは、間違えた活動の番号の項目に付く", () => {
  const errors = errorsOf({
    ...report,
    activities: [activity, { ...activity, content: "" }],
  });
  assert.deepEqual(errors, {
    "activities.1.content": "商談内容を入れてください",
  });
});
