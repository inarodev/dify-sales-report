import { z } from "zod";
import { evidenceSchema } from "@/schemas/fields";

/** 会議・1on1の準備の、AIの答えの形 */
export const prepSchema = z.object({
  items: z
    .array(
      z.object({
        kind: z
          .enum(["決めること", "確認すること", "聞くこと"])
          .describe(
            "会議なら「決めること」か「確認すること」、1on1なら「聞くこと」",
          ),
        title: z.string().describe("議題、または質問。1文"),
        detail: z.string().describe("背景になる日報の事実。1〜2文"),
        report_ids: evidenceSchema,
      }),
    )
    .describe("大事な順に4〜6件。空にしない"),
});
export type Prep = z.infer<typeof prepSchema>;

/** 準備の対象。memberIdが空なら営業会議、あればその人との1on1 */
export const prepTargetSchema = z.object({ memberId: z.string().max(20) });
