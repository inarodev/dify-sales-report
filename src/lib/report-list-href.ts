import type { ReportFilter } from "@/types/report";

/** 絞り込みを残したまま、ページだけを変えたURL */
export function reportListHref(
  path: string,
  filter: ReportFilter,
  page: number,
): string {
  const query = new URLSearchParams();
  const values = {
    member: filter.memberId,
    customer: filter.customerId,
    from: filter.from,
    to: filter.to,
    q: filter.keyword,
    page: page > 1 ? String(page) : undefined,
  };
  for (const [key, value] of Object.entries(values)) {
    if (value) query.set(key, value);
  }
  return query.size > 0 ? `${path}?${query}` : path;
}
