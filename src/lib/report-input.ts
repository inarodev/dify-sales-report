import { z } from "zod";
import { isYmd } from "@/lib/dates";
import { ACTIVITY_TYPES, type ActivityType } from "@/lib/domain";

/** 訪問先がなくてもよい活動 */
const NO_CUSTOMER_TYPES: readonly ActivityType[] = [
  "テレアポ",
  "社内作業",
  "その他",
];
export const needsCustomer = (type: ActivityType) =>
  !NO_CUSTOMER_TYPES.includes(type);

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

/** 日報の入力。画面とサーバーの両方で同じ決まりを使う */
export const reportInputSchema = z.object({
  reportDate: z.string().refine(isYmd, "日付が正しくありません"),
  note: z.string().trim().max(2000, "所感は2,000字までです"),
  activities: z
    .array(activitySchema)
    .min(1, "活動を1件以上書いてください")
    .max(10, "活動は10件までです"),
});
export type ReportInput = z.infer<typeof reportInputSchema>;
export type ActivityInput = ReportInput["activities"][number];

/** "activities.0.content" → エラーの文 */
export type FieldErrors = Record<string, string>;

export function fieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues)
    errors[issue.path.join(".")] ??= issue.message;
  return errors;
}
