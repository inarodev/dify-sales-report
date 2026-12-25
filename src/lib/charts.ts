import { formatShort } from "@/lib/dates";
import type { BarRow } from "@/types/chart";
import type { ClosedDeal } from "@/types/deal";

/** 失注の理由ごとの件数。多い順 */
export function lostReasonRows(deals: ClosedDeal[]): BarRow[] {
  const byReason = Map.groupBy(deals, (deal) => deal.lost_reason ?? "その他");
  return [...byReason]
    .map(([label, group]) => ({
      label,
      value: group.length,
      detail: group.map((deal) => deal.customer_name).join("\n"),
    }))
    .sort((a, b) => b.value - a.value);
}

/** 受注した案件ごとの、初回訪問からの日数。短い順 */
export function daysToWinRows(deals: ClosedDeal[]): BarRow[] {
  return deals
    .map((deal) => ({
      label: deal.customer_name,
      value: deal.days,
      detail: `${deal.title}\n${formatShort(deal.first_visit_date)}に初回訪問、${formatShort(deal.closed_date)}に受注`,
    }))
    .sort((a, b) => a.value - b.value);
}
