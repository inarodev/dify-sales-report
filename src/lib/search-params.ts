import { isYmd } from "@/lib/dates";
import type { ReportFilter } from "@/lib/db/queries";

export type SearchParams = Record<string, string | string[] | undefined>;

/** URLの?以降から、日報の絞り込みとページを読む。おかしな値は、指定がないものとして扱う */
export function parseReportQuery(params: SearchParams): {
  filter: ReportFilter;
  page: number;
} {
  const text = (key: string) => {
    const value = params[key];
    return typeof value === "string" && value.trim() !== ""
      ? value.trim()
      : undefined;
  };
  const date = (key: string) => {
    const value = text(key);
    return value && isYmd(value) ? value : undefined;
  };
  const page = Number(text("page") ?? 1);
  return {
    filter: {
      memberId: text("member"),
      customerId: text("customer"),
      from: date("from"),
      to: date("to"),
      keyword: text("q"),
    },
    page: Number.isSafeInteger(page) && page >= 1 ? page : 1,
  };
}

/** 絞り込みを残したまま、ページだけを変えたURL */
export function reportListHref(
  path: string,
  filter: ReportFilter,
  page: number,
): string {
  const query = new URLSearchParams();
  const entries = {
    member: filter.memberId,
    customer: filter.customerId,
    from: filter.from,
    to: filter.to,
    q: filter.keyword,
  };
  for (const [key, value] of Object.entries(entries))
    if (value) query.set(key, value);
  if (page > 1) query.set("page", String(page));
  return query.size > 0 ? `${path}?${query}` : path;
}
