// AIの答えを、画面に出したり保存したりする前に直す
import type { Prep } from "@/schemas/prep";
import type { Digest, Judgements } from "@/schemas/summary";

/** 渡していない日報のIDを根拠から外す（AIが数字を間違えたとき、ない日報や関係のない日報にリンクしないように） */
function keepKnown(ids: number[], known: Set<number>): number[] {
  return [...new Set(ids)].filter((id) => known.has(id));
}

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

/** 根拠の日報がない項目は、推測なので出さない */
export function cleanPrep(prep: Prep, reportIds: Set<number>): Prep["items"] {
  return prep.items
    .map((item) => ({
      ...item,
      report_ids: keepKnown(item.report_ids, reportIds),
    }))
    .filter((item) => item.report_ids.length > 0);
}

/** 渡した案件すべてに、判定が1つずつあるようにする。AIが答えなかった案件は「不明」 */
export function cleanJudgements(
  result: Judgements,
  dealIds: string[],
  reportIds: Set<number>,
): Judgements["deals"] {
  const byDeal = new Map(result.deals.map((d) => [d.deal_id, d]));
  return dealIds.map((dealId) => {
    const deal = byDeal.get(dealId);
    if (!deal) {
      return {
        deal_id: dealId,
        judgement: "不明",
        reason: "AIが判定を返しませんでした",
        report_ids: [],
      };
    }
    return { ...deal, report_ids: keepKnown(deal.report_ids, reportIds) };
  });
}
