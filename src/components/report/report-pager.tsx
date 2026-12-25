import { ButtonLink } from "@/components/ui/button-link";
import { reportListHref } from "@/lib/report-list-href";
import type { ReportFilter } from "@/types/report";

type Props = {
  path: string;
  /** 前後のページへ移っても残す絞り込み */
  filter?: ReportFilter;
  page: number;
  pageCount: number;
};

export function ReportPager({ path, filter = {}, page, pageCount }: Props) {
  if (pageCount <= 1) return null;

  return (
    <nav aria-label="ページ" className="flex items-center justify-center gap-4">
      {page > 1 && (
        <ButtonLink
          variant="outline"
          href={reportListHref(path, filter, page - 1)}
        >
          新しい日報
        </ButtonLink>
      )}
      <span>
        {page} / {pageCount}ページ
      </span>
      {page < pageCount && (
        <ButtonLink
          variant="outline"
          href={reportListHref(path, filter, page + 1)}
        >
          前の日報
        </ButtonLink>
      )}
    </nav>
  );
}
