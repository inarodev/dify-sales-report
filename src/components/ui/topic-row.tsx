import { LabeledRow } from "@/components/ui/labeled-row";
import { SourceLinks } from "@/components/ui/source-links";
import { cn } from "@/lib/utils";
import type { ReportRefs } from "@/types/report";

const VARIANTS = {
  concern: { labelWidth: "md", color: "text-warning-foreground" },
  prep: { labelWidth: "sm", color: "text-primary" },
} as const;

type Props = {
  variant: keyof typeof VARIANTS;
  kind: string;
  title: string;
  detail: string;
  reportIds: number[];
  refs: ReportRefs;
};

/** AIが挙げた話題1つ。種類と、見出し・説明・もとの日報 */
export function TopicRow({
  variant,
  kind,
  title,
  detail,
  reportIds,
  refs,
}: Props) {
  const { labelWidth, color } = VARIANTS[variant];

  return (
    <LabeledRow
      labelWidth={labelWidth}
      label={
        <p className={cn("text-sm font-semibold md:pt-0.5", color)}>{kind}</p>
      }
    >
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold">{title}</h3>
        <p>{detail}</p>
      </div>
      <SourceLinks ids={reportIds} refs={refs} />
    </LabeledRow>
  );
}
