import { DealRow } from "@/components/deal/deal-row";
import { PageHeading } from "@/components/layout/page-heading";
import { RowCard } from "@/components/ui/card";
import { DateText } from "@/components/ui/date-time";
import { JudgementBadge } from "@/components/ui/judgement-badge";
import { groupByJudgement } from "@/lib/judgements";
import type { Assessment } from "@/types/deal";
import type { ReportRefs } from "@/types/report";

type Props = { date: string; assessments: Assessment[]; refs: ReportRefs };

export function DealList({ date, assessments, refs }: Props) {
  const confirmedCount = assessments.filter((a) => a.confirmed_at).length;

  return (
    <div className="flex flex-col gap-8">
      <PageHeading title="案件">
        <p>
          <DateText date={date} />
          までの日報から、進行中の{assessments.length}
          件をAIが判定しました。確定した判定は、次のまとめでAIに伝わります（確定済み
          {confirmedCount}件）。
        </p>
      </PageHeading>
      {groupByJudgement(assessments).map(({ judgement, assessments }) => (
        <section key={judgement} className="flex flex-col gap-3">
          <h2 className="flex items-center gap-3 text-lg font-semibold">
            <JudgementBadge judgement={judgement} /> {assessments.length}件
          </h2>
          <RowCard>
            {assessments.map((assessment) => (
              <DealRow
                key={assessment.deal_id}
                assessment={assessment}
                date={date}
                refs={refs}
              />
            ))}
          </RowCard>
        </section>
      ))}
    </div>
  );
}
