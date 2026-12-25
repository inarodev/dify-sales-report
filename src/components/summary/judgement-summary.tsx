import { Section } from "@/components/layout/section";
import { ButtonLink } from "@/components/ui/button-link";
import { JudgementBadge } from "@/components/ui/judgement-badge";
import { RowCard } from "@/components/ui/row-card";
import { groupByJudgement } from "@/lib/judgements";
import type { Assessment } from "@/types/deal";

/** 案件の判定ごとの件数。手当てが要りそうな順に並べる */
export function JudgementSummary({
  assessments,
}: {
  assessments: Assessment[];
}) {
  return (
    <Section id="judgements" title="案件の判定">
      {assessments.length > 0 ? (
        <>
          <RowCard>
            {groupByJudgement(assessments).map((group) => (
              <li
                key={group.judgement}
                className="flex items-center justify-between py-3"
              >
                <JudgementBadge judgement={group.judgement} />
                <span className="text-lg font-semibold tabular-nums">
                  {group.assessments.length}
                  <span className="text-sm font-normal">件</span>
                </span>
              </li>
            ))}
          </RowCard>
          <ButtonLink href="/deals" variant="outline">
            理由を見て、判定を確定する
          </ButtonLink>
        </>
      ) : (
        <p>進行中の案件はありません。</p>
      )}
    </Section>
  );
}
