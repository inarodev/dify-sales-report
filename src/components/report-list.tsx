import Link from "next/link";
import { formatDate, formatTime } from "@/lib/dates";
import type { Report } from "@/lib/db/queries";
import { ReportBody } from "@/components/report-view";

/** 日付ごとに区切った日報の一覧 */
export function ReportList({
  reports,
  showMember,
}: {
  reports: Report[];
  showMember: boolean;
}) {
  const days = [...Map.groupBy(reports, (r) => r.report_date)];
  return (
    <div className="space-y-8">
      {days.map(([date, items]) => (
        <section key={date}>
          <h2 className="text-lg font-semibold">{formatDate(date)}</h2>
          <div className="mt-2 space-y-3">
            {items.map((r) => (
              <article
                key={r.id}
                className="rounded border border-line bg-surface px-5"
              >
                <header className="flex flex-wrap items-baseline gap-x-4 border-b border-line py-2">
                  {showMember && (
                    <h3 className="font-semibold">{r.member_name}</h3>
                  )}
                  <span className="text-sm text-ink-soft">
                    {formatTime(r.submitted_at)}提出
                  </span>
                  <Link
                    href={`/reports/${r.id}`}
                    aria-label={`${formatDate(date)} ${r.member_name}の日報を開く`}
                    className="ml-auto text-sm text-navy underline underline-offset-4"
                  >
                    開く
                  </Link>
                </header>
                <ReportBody report={r} />
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** 前後のページへのリンク。hrefOfは、いまの絞り込みを残したURLを作る */
export function Pager({
  page,
  pageCount,
  hrefOf,
}: {
  page: number;
  pageCount: number;
  hrefOf: (page: number) => string;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav
      aria-label="ページ"
      className="mt-8 flex items-center justify-center gap-4"
    >
      {page > 1 && (
        <Link href={hrefOf(page - 1)} className="button">
          新しい日報
        </Link>
      )}
      <span>
        {page} / {pageCount}ページ
      </span>
      {page < pageCount && (
        <Link href={hrefOf(page + 1)} className="button">
          前の日報
        </Link>
      )}
    </nav>
  );
}
