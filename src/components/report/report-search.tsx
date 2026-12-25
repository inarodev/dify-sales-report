import { ReportFilterForm } from "@/components/report/report-filter-form";
import { ReportList } from "@/components/report/report-list";
import { ReportPager } from "@/components/report/report-pager";
import { PageHeading } from "@/components/layout/page-heading";
import { TextLink } from "@/components/ui/text-link";
import type { CustomerOption } from "@/types/customer";
import type { Member } from "@/types/member";
import type { ReportFilter, ReportPage } from "@/types/report";

type Props = {
  filter: ReportFilter;
  members: Member[];
  customers: CustomerOption[];
  result: ReportPage;
};

/** 全員分の日報を、絞り込んで読む画面 */
export function ReportSearch({ filter, members, customers, result }: Props) {
  const isFiltered = Object.values(filter).some(Boolean);

  return (
    <div className="flex flex-col gap-5">
      <PageHeading title="日報の一覧" />
      {/* URLが変わったら、keyで入力欄も作り直す */}
      <ReportFilterForm
        key={JSON.stringify(filter)}
        filter={filter}
        members={members}
        customers={customers}
      />
      <div className="flex flex-col gap-4">
        <p className="flex gap-4 text-muted-foreground">
          {result.count}件
          {isFiltered && <TextLink href="/reports">絞り込みをやめる</TextLink>}
        </p>
        <div className="flex flex-col gap-8">
          <ReportList
            reports={result.reports}
            hasMemberName
            emptyText="条件に合う日報はありません。条件を減らしてみてください。"
          />
          <ReportPager
            path="/reports"
            filter={filter}
            page={result.page}
            pageCount={result.pageCount}
          />
        </div>
      </div>
    </div>
  );
}
