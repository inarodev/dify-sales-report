import { PageHeading } from "@/components/layout/page-heading";
import { ReportBody } from "@/components/report/report-body";
import { ButtonLink } from "@/components/ui/button-link";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { DateText, TimeText } from "@/components/ui/date-time";
import { TextLink } from "@/components/ui/text-link";
import { dateOf } from "@/lib/dates";
import type { Report } from "@/types/report";

type Props = {
  report: Report;
  isOwn: boolean;
  isJustSaved: boolean;
  listPath: string;
};

export function ReportDetail({ report, isOwn, isJustSaved, listPath }: Props) {
  return (
    <div className="flex flex-col gap-5">
      {isJustSaved && (
        <Alert variant="info" role="status">
          <AlertTitle>日報を保存しました。</AlertTitle>
        </Alert>
      )}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PageHeading
              title={
                <>
                  <DateText date={report.report_date} /> {report.member_name}
                </>
              }
            />
            {isOwn && (
              <ButtonLink href={`/reports/${report.id}/edit`} variant="outline">
                書き直す
              </ButtonLink>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            <TimeText iso={report.submitted_at} />
            提出
            {report.updated_at && (
              <>
                （<DateText date={dateOf(report.updated_at)} />
                <TimeText iso={report.updated_at} />
                に書き直し）
              </>
            )}
          </p>
        </div>
        <Card className="px-(--card-spacing) py-0">
          <ReportBody report={report} />
        </Card>
      </div>
      <p>
        <TextLink href={listPath}>一覧に戻る</TextLink>
      </p>
    </div>
  );
}
