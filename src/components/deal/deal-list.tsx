import { DealRow } from "@/components/deal/deal-row";
import { PageHeading } from "@/components/layout/page-heading";
import { Section } from "@/components/layout/section";
import { RowCard } from "@/components/ui/row-card";
import { DateText } from "@/components/ui/date-time";
import { JudgementBadge } from "@/components/ui/judgement-badge";
import { groupByJudgement } from "@/lib/judgements";
import type { Assessment } from "@/types/deal";
import type { ReportRefs } from "@/types/report";

type Props = { date: string; assessments: Assessment[]; refs: ReportRefs };

export function DealList({ date, assessments, refs }: Props) {
  const confirmedCount = assessments.filter((a) => a.confirmed_at).length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="案件">
        <p>
          <DateText date={date} />
          までの日報から、進行中の{assessments.length}
          件をAIが判定しました。確定した判定は、次のまとめでAIに伝わります（確定済み
          {confirmedCount}件）。
        </p>
      </PageHeading>
      <div className="flex flex-col gap-8">
        {assessments.length === 0 && <p>進行中の案件はありません。</p>}
        {groupByJudgement(assessments).map(({ judgement, assessments }) => (
          <Section
            key={judgement}
            id={`deals-${judgement}`}
            title={
              <span className="flex items-center gap-3">
                <JudgementBadge judgement={judgement} /> {assessments.length}件
              </span>
            }
          >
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
          </Section>
        ))}
      </div>
    </div>
  );
}
