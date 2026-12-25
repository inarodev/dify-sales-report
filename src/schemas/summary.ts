import { z } from "zod";
import { CONCERN_TYPES, JUDGEMENTS } from "@/lib/domain";
import { evidenceSchema } from "@/schemas/fields";

// 毎朝のまとめの、AIの答えの形。DifyのLLMノードに渡すJSONスキーマも、ここから作る（src/dify/workflow.ts）

export const digestSchema = z.object({
  overall: z.string().describe("全体の要約。上司が最初に読む2〜4文"),
  members: z
    .array(
      z.object({
        name: z.string().describe("担当者の氏名（日報のとおり）"),
        summary: z.string().describe("その担当者の前日の動きと結果。1〜3文"),
        report_ids: evidenceSchema,
      }),
    )
    .describe("前日に日報を出した担当者ごとの要約"),
  // 気になる点を書く前に、話題のつながりを書き出させるための欄。画面には出さない
  recurring_topics: z
    .array(
      z.object({
        topic: z
          .string()
          .describe("続いている話題（競合の名前、製品への同じ不満など）"),
        companies: z.array(z.string()).describe("その話題が出た会社すべて"),
        report_ids: evidenceSchema,
      }),
    )
    .describe(
      "対象の日に出た競合の名前や不満のうち、前の2週間にほかの会社からも出ていた話題。なければ空の配列",
    ),
  concerns: z
    .array(
      z.object({
        type: z.enum(CONCERN_TYPES).describe("気になる点の種類"),
        title: z.string().describe("見出し。会社名を入れて30字まで"),
        detail: z
          .string()
          .describe("何が起きているかと、上司が気にすべき理由。1〜3文"),
        report_ids: evidenceSchema,
      }),
    )
    .describe("気になる点。大事な順。なければ空の配列"),
});
export type Digest = z.infer<typeof digestSchema>;

export const judgementsSchema = z.object({
  deals: z
    .array(
      z.object({
        deal_id: z.string().describe("案件のID（d01など）"),
        judgement: z.enum(JUDGEMENTS).describe("判定"),
        reason: z.string().describe("判定の理由。日報の事実をもとに1〜2文"),
        report_ids: evidenceSchema,
      }),
    )
    .describe("渡された案件すべての判定"),
});
export type Judgements = z.infer<typeof judgementsSchema>;
