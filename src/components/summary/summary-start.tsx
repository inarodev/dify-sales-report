import { PageHeading } from "@/components/layout/page-heading";
import { MakeSummaryForm } from "@/components/summary/make-summary-form";
import { Card, CardContent } from "@/components/ui/card";
import { DateText } from "@/components/ui/date-time";

type Props = { date: string | null; reportCount: number };

/** まとめを作る前の画面 */
export function SummaryStart({ date, reportCount }: Props) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeading title="今朝のまとめ" />
      {date ? (
        <Card>
          <CardContent className="flex flex-col gap-4 text-base">
            <p>
              <DateText date={date} />
              の日報が{reportCount}
              件届いています。AIが読んで、要点と気になる点、案件の判定をまとめます。
            </p>
            <MakeSummaryForm hasSummary={false} />
          </CardContent>
        </Card>
      ) : (
        <p>日報がまだありません。</p>
      )}
    </div>
  );
}
