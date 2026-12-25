import { PageHeading } from "@/components/layout/page-heading";
import { ReportList } from "@/components/report/report-list";
import { ReportPager } from "@/components/report/report-pager";
import { ButtonLink } from "@/components/ui/button";
import type { ReportPage } from "@/types/report";

export function MyReports({ result }: { result: ReportPage }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeading title="自分の日報" />
        <ButtonLink href="/reports/new" variant="primary">
          日報を書く
        </ButtonLink>
      </div>
      <div className="flex flex-col gap-8">
        <ReportList
          reports={result.reports}
          hasMemberName={false}
          emptyText="日報はまだありません。"
        />
        <ReportPager
          path="/my-reports"
          page={result.page}
          pageCount={result.pageCount}
        />
      </div>
    </div>
  );
}
