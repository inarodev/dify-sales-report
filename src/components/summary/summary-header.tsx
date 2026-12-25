import { PageHeading } from "@/components/layout/page-heading";
import { MakeSummaryForm } from "@/components/summary/make-summary-form";
import { DateText, TimeText } from "@/components/ui/date-time";
import type { Summary } from "@/types/summary";

type Props = { summary: Summary; reportCount: number; isMailReady: boolean };

function MailStatus({
  mailedAt,
  isMailReady,
}: {
  mailedAt: string | null;
  isMailReady: boolean;
}) {
  if (mailedAt) {
    return (
      <p>
        <TimeText iso={mailedAt} />
        にメールで送りました。
      </p>
    );
  }
  if (!isMailReady) return null;

  return (
    <p className="text-destructive">
      メールは送れていません。「まとめ直す」を押すと、もう一度送ります。
    </p>
  );
}

export function SummaryHeader({ summary, reportCount, isMailReady }: Props) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <PageHeading title="今朝のまとめ">
        <p>
          <DateText date={summary.target_date} />
          の日報{reportCount}件をAIがまとめたもの（
          <TimeText iso={summary.created_at} />
          作成）。大事な判断の前に、もとの日報を確かめてください。
        </p>
        <MailStatus mailedAt={summary.mailed_at} isMailReady={isMailReady} />
      </PageHeading>
      <MakeSummaryForm hasSummary />
    </div>
  );
}
