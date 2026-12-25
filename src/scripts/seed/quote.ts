import { initialFee, PLANS } from "@/lib/domain";
import type { Deal } from "@/types/seed";

export function yen(amount: number): string {
  return `${amount.toLocaleString("ja-JP")}円`;
}

type Quote = {
  monthlyPrice: number;
  annual: number;
  init: number;
  total: number;
};

/** 見積もりの金額（値引き前）。プランや人数が決まっていない案件はnull */
export function quoteOf(deal: Deal): Quote | null {
  if (!deal.plan || !deal.users) return null;
  const monthlyPrice =
    PLANS[deal.plan].monthlyPrice -
    (deal.upgradeFrom ? PLANS[deal.upgradeFrom].monthlyPrice : 0);
  const annual = monthlyPrice * deal.users * 12;
  const init = deal.kind === "新規" ? initialFee(deal.users) : 0;
  return { monthlyPrice, annual, init, total: annual + init };
}

/** 案件の金額（値引き後）。DBのdealsに入れる */
export function dealAmount(deal: Deal): number | null {
  const q = quoteOf(deal);
  return q ? q.total - (deal.discount ?? 0) : null;
}
