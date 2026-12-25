import type { ReactNode } from "react";
import { PageColumns } from "@/components/layout/page-columns";
import { Section } from "@/components/layout/section";
import { JudgementSummary } from "@/components/summary/judgement-summary";
import { RowCard } from "@/components/ui/row-card";
import { LabeledRow } from "@/components/ui/labeled-row";
import { SourceLinks } from "@/components/ui/source-links";
import { TopicRow } from "@/components/ui/topic-row";
import type { Assessment } from "@/types/deal";
import type { ReportRefs } from "@/types/report";
import type { Summary } from "@/types/summary";

type Props = {
  /** 画面の見出しと、まとめ直すボタン */
  header: ReactNode;
  summary: Summary;
  assessments: Assessment[];
  refs: ReportRefs;
};

export function SummaryView({ header, summary, assessments, refs }: Props) {
  return (
    <div className="flex flex-col gap-6">
      {header}
      <PageColumns aside={<JudgementSummary assessments={assessments} />}>
        <p className="text-lg/loose">{summary.overall}</p>

        <Section id="concerns" title="気になる点">
          {summary.concerns.length > 0 ? (
            <RowCard>
              {summary.concerns.map((concern, i) => (
                <TopicRow
                  key={i}
                  variant="warning"
                  kind={concern.type}
                  title={concern.title}
                  detail={concern.detail}
                  reportIds={concern.report_ids}
                  refs={refs}
                />
              ))}
            </RowCard>
          ) : (
            <p>気になる点は見つかりませんでした。</p>
          )}
        </Section>

        <Section id="members" title="担当者ごと">
          {summary.members.length > 0 ? (
            <RowCard>
              {summary.members.map((member) => (
                <LabeledRow
                  key={member.name}
                  label={<h3 className="font-semibold">{member.name}</h3>}
                >
                  <p>{member.summary}</p>
                  <SourceLinks ids={member.report_ids} refs={refs} />
                </LabeledRow>
              ))}
            </RowCard>
          ) : (
            <p>担当者ごとの要約はありません。</p>
          )}
        </Section>
      </PageColumns>
    </div>
  );
}
