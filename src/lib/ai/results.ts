// AIの答えの形。DifyのLLMノードに渡すJSONスキーマも、ここから作る（dify/workflow.ts）
import { z } from "zod";
import { CONCERN_TYPES, JUDGEMENTS } from "@/lib/domain";

const evidence = z
  .array(z.number())
  .describe(
    "根拠にした日報のID（「日報ID:123」の数字）。渡された日報にあるものだけ",
  );

/** 毎朝のまとめ：要約と気になる点 */
export const digestSchema = z.object({
  overall: z.string().describe("全体の要約。上司が最初に読む2〜4文"),
  members: z
    .array(
      z.object({
        name: z.string().describe("担当者の氏名（日報のとおり）"),
        summary: z.string().describe("その担当者の前日の動きと結果。1〜3文"),
        report_ids: evidence,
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
        report_ids: evidence,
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
        report_ids: evidence,
      }),
    )
    .describe("気になる点。大事な順。なければ空の配列"),
});

/** 毎朝のまとめ：案件の判定 */
export const judgementsSchema = z.object({
  deals: z
    .array(
      z.object({
        deal_id: z.string().describe("案件のID（d01など）"),
        judgement: z.enum(JUDGEMENTS).describe("判定"),
        reason: z.string().describe("判定の理由。日報の事実をもとに1〜2文"),
        report_ids: evidence,
      }),
    )
    .describe("渡された案件すべての判定"),
});

/** 会議・1on1の準備 */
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
        report_ids: evidence,
      }),
    )
    .describe("大事な順に4〜6件。空にしない"),
});

/** 入力時のひと声 */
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

export type Digest = z.infer<typeof digestSchema>;
export type Judgements = z.infer<typeof judgementsSchema>;
export type Prep = z.infer<typeof prepSchema>;
export type Check = z.infer<typeof checkSchema>;

/** 渡していない日報のIDを根拠から外す（AIが数字を間違えたとき、ない日報や関係のない日報にリンクしないように） */
const keepKnown = (ids: number[], known: Set<number>) =>
  [...new Set(ids)].filter((id) => known.has(id));

/** stalledは、コードで見つけた「止まっている案件」。AIの挙げた気になる点のあとに足す */
export function cleanDigest(
  digest: Digest,
  reportIds: Set<number>,
  stalled: Digest["concerns"] = [],
): Digest {
  return {
    ...digest,
    members: digest.members.map((m) => ({
      ...m,
      report_ids: keepKnown(m.report_ids, reportIds),
    })),
    // 根拠のない気になる点は、推測なので出さない
    concerns: digest.concerns
      .filter((c) => c.type !== "止まっている案件")
      .map((c) => ({ ...c, report_ids: keepKnown(c.report_ids, reportIds) }))
      .filter((c) => c.report_ids.length > 0)
      .concat(stalled),
  };
}

/** 会議・1on1の準備。根拠の日報がない項目は、推測なので出さない */
export function cleanPrep(prep: Prep, reportIds: Set<number>): Prep["items"] {
  return prep.items
    .map((i) => ({ ...i, report_ids: keepKnown(i.report_ids, reportIds) }))
    .filter((i) => i.report_ids.length > 0);
}

/** 渡した案件すべてに、判定が1つずつあるようにする。AIが答えなかった案件は「不明」 */
export function cleanJudgements(
  result: Judgements,
  dealIds: string[],
  reportIds: Set<number>,
): Judgements["deals"] {
  const byDeal = new Map(result.deals.map((d) => [d.deal_id, d]));
  return dealIds.map((deal_id) => {
    const d = byDeal.get(deal_id);
    if (!d)
      return {
        deal_id,
        judgement: "不明",
        reason: "AIが判定を返しませんでした",
        report_ids: [],
      };
    return { ...d, report_ids: keepKnown(d.report_ids, reportIds) };
  });
}
