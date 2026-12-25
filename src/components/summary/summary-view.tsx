import type { ReactNode } from "react";
import { Section } from "@/components/layout/section";
import { RowCard } from "@/components/ui/card";
import { JudgementBadge } from "@/components/ui/judgement-badge";
import { LabeledRow } from "@/components/ui/labeled-row";
import { SourceLinks } from "@/components/ui/source-links";
import { TextLink } from "@/components/ui/text-link";
import { TopicRow } from "@/components/ui/topic-row";
import { groupByJudgement } from "@/lib/judgements";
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
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-5">
        {header}
        <p className="max-w-3xl text-lg/relaxed">{summary.overall}</p>
      </div>

      <Section id="concerns" title="気になる点">
        {summary.concerns.length > 0 ? (
          <RowCard>
            {summary.concerns.map((concern, i) => (
              <TopicRow
                key={i}
                variant="concern"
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

      <Section id="judgements" title="案件の判定">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {assessments.length > 0 ? (
            <ul className="contents">
              {groupByJudgement(assessments).map((group) => (
                <li key={group.judgement}>
                  <JudgementBadge judgement={group.judgement} />{" "}
                  {group.assessments.length}件
                </li>
              ))}
            </ul>
          ) : (
            <p>進行中の案件はありません。</p>
          )}
          <TextLink href="/deals">
            案件ごとの理由を見て、判定を確定する
          </TextLink>
        </div>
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
    </div>
  );
}
