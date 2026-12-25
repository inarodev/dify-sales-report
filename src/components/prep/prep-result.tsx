import { Section } from "@/components/layout/section";
import { RowCard } from "@/components/ui/row-card";
import { TopicRow } from "@/components/ui/topic-row";
import type { Prep } from "@/schemas/prep";
import type { ReportRefs } from "@/types/report";

type Props = { title: string; items: Prep["items"]; refs: ReportRefs };

export function PrepResult({ title, items, refs }: Props) {
  return (
    <Section id="prep-result" title={title}>
      {items.length > 0 ? (
        <RowCard as="ol">
          {items.map((item, i) => (
            <TopicRow
              key={i}
              variant="info"
              kind={item.kind}
              title={item.title}
              detail={item.detail}
              reportIds={item.report_ids}
              refs={refs}
            />
          ))}
        </RowCard>
      ) : (
        <p>日報から挙げられる話題がありませんでした。</p>
      )}
    </Section>
  );
}
