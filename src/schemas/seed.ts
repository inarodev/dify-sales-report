import { z } from "zod";

/** シード（data/seed/）の1行。キーはDBの列の名前 */
export const seedRowSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.null()]),
);
export type SeedRow = z.infer<typeof seedRowSchema>;

export const seedReportSchema = z.object({
  id: z.number(),
  member_id: z.string(),
  report_date: z.string(),
  submitted_at: z.string(),
  note: z.string(),
  activities: z.array(seedRowSchema),
});

/** Geminiが書いた、1日分の日報。noは、その日の何番目の活動か */
export const renderedDaySchema = z.object({
  date: z.string(),
  activities: z.array(
    z.object({
      no: z.number(),
      content: z.string(),
      customer_said: z.string(),
      next_action: z.string(),
    }),
  ),
  note: z.string(),
});
export type RenderedDay = z.infer<typeof renderedDaySchema>;

export const renderedWeekSchema = z.object({
  days: z.array(renderedDaySchema),
});
