import { Section } from "@/components/layout/section";
import { ReportBody } from "@/components/report/report-body";
import { Card } from "@/components/ui/card";
import { DateText, TimeText } from "@/components/ui/date-time";
import { TextLink } from "@/components/ui/text-link";
import { formatDate } from "@/lib/dates";
import type { Report } from "@/types/report";

type Props = { reports: Report[]; hasMemberName: boolean; emptyText: string };

function ReportArticle({
  report,
  hasMemberName,
}: {
  report: Report;
  hasMemberName: boolean;
}) {
  return (
    <article>
      <Card className="gap-0 px-(--card-spacing) py-0">
        <header className="flex flex-wrap items-baseline gap-x-4 border-b border-border py-2">
          {hasMemberName && (
            <h3 className="font-semibold">{report.member_name}</h3>
          )}
          <span className="text-sm text-muted-foreground">
            <TimeText iso={report.submitted_at} />
            提出
          </span>
          <span className="grow text-right text-sm">
            <TextLink
              href={`/reports/${report.id}`}
              aria-label={`${formatDate(report.report_date)} ${report.member_name}の日報を開く`}
            >
              開く
            </TextLink>
          </span>
        </header>
        <ReportBody report={report} />
      </Card>
    </article>
  );
}

/** 日付ごとに区切った日報の一覧 */
export function ReportList({ reports, hasMemberName, emptyText }: Props) {
  if (reports.length === 0) return <p>{emptyText}</p>;
  const days = Map.groupBy(reports, (report) => report.report_date);

  return (
    <div className="flex flex-col gap-8">
      {[...days].map(([date, items]) => (
        <Section
          key={date}
          id={`reports-${date}`}
          title={<DateText date={date} />}
          className="gap-2"
        >
          <ul className="flex flex-col gap-3">
            {items.map((report) => (
              <li key={report.id}>
                <ReportArticle report={report} hasMemberName={hasMemberName} />
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </div>
  );
}
