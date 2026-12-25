import { z } from "zod";
import { isYmd } from "@/lib/dates";
import { ACTIVITY_TYPES, type ActivityType } from "@/lib/domain";

const NO_CUSTOMER_TYPES = [
  "テレアポ",
  "社内作業",
  "その他",
] as const satisfies ActivityType[];

export function needsCustomer(activityType: string): boolean {
  return !NO_CUSTOMER_TYPES.some((type) => type === activityType);
}

export const MAX_ACTIVITIES = 10;

const activitySchema = z
  .object({
    activityType: z.enum(ACTIVITY_TYPES),
    customerId: z.string().nullable(),
    dealId: z.string().nullable(),
    content: z
      .string()
      .trim()
      .min(1, "商談内容を入れてください")
      .max(2000, "商談内容は2,000字までです"),
    customerSaid: z
      .string()
      .trim()
      .max(2000, "顧客に言われたことは2,000字までです"),
    nextAction: z.string().trim().max(500, "次のアクションは500字までです"),
  })
  .refine((a) => a.customerId !== null || !needsCustomer(a.activityType), {
    path: ["customerId"],
    message: "訪問先を選んでください",
  })
  .refine((a) => a.dealId === null || a.customerId !== null, {
    path: ["customerId"],
    message: "訪問先を選んでください",
  });

export const reportInputSchema = z.object({
  reportDate: z.string().refine(isYmd, "日付が正しくありません"),
  note: z.string().trim().max(2000, "所感は2,000字までです"),
  activities: z
    .array(activitySchema)
    .min(1, "活動を1件以上書いてください")
    .max(MAX_ACTIVITIES, `活動は${MAX_ACTIVITIES}件までです`),
});
export type ReportInput = z.infer<typeof reportInputSchema>;
export type ActivityInput = ReportInput["activities"][number];

/** フォームから届く日報。活動の数が変わり、入れ子にもなるので、JSONにして1つの欄で送る */
export const reportFormSchema = z
  .string()
  .transform((text, ctx): unknown => {
    try {
      return JSON.parse(text);
    } catch {
      ctx.addIssue({ code: "custom", message: "日報を読み取れません" });
      return z.NEVER;
    }
  })
  .pipe(reportInputSchema);

/** URLに入っている日報のID */
export const reportIdSchema = z
  .string()
  .regex(/^\d{1,9}$/)
  .transform(Number);

/** 保存する日報のID。新しい日報ではnull */
export const savedReportIdSchema = z.int().positive().nullable();

/** 絞り込みのフォームは、選んでいない欄も空文字で送ってくる */
function blankToUndefined(value: unknown): unknown {
  return typeof value === "string" && value.trim() === "" ? undefined : value;
}

const queryTextSchema = z.preprocess(
  blankToUndefined,
  z.string().trim().max(100).optional(),
);
const queryDateSchema = z.preprocess(
  blankToUndefined,
  z.string().refine(isYmd).optional(),
);

/** 日報の一覧の、URLの?以降 */
export const reportQuerySchema = z
  .object({
    member: queryTextSchema,
    customer: queryTextSchema,
    from: queryDateSchema,
    to: queryDateSchema,
    q: queryTextSchema,
    page: z.preprocess(
      blankToUndefined,
      z.coerce.number().int().min(1).default(1),
    ),
  })
  .transform(({ member, customer, from, to, q, page }) => ({
    filter: { memberId: member, customerId: customer, from, to, keyword: q },
    page,
  }));

/** 入力時のひと声の、AIの答えの形 */
export const checkSchema = z.object({
  hints: z
    .array(
      z.object({
        activity: z
          .number()
          .describe("何番目の活動か（1から）。所感など全体のことなら0"),
        message: z.string().describe("足りないことを知らせる短い文。40字まで"),
      }),
    )
    .describe("書き忘れの指摘。3件まで。なければ空の配列"),
});
export type Check = z.infer<typeof checkSchema>;
