import { Badge } from "@/components/ui/badge";
import { LabeledRow } from "@/components/ui/labeled-row";
import { SourceLinks } from "@/components/ui/source-links";
import type { ReportRefs } from "@/types/report";

type Props = {
  kind: string;
  /** warningは気になる点、infoは会議や1on1の準備 */
  variant: "warning" | "info";
  title: string;
  detail: string;
  reportIds: number[];
  refs: ReportRefs;
};

/** AIが挙げた話題1つ。種類と、見出し・説明・もとの日報 */
export function TopicRow({
  kind,
  variant,
  title,
  detail,
  reportIds,
  refs,
}: Props) {
  return (
    <LabeledRow
      label={
        // 長い種類（「複数の担当者から出ている話題」）は折り返す
        <Badge variant={variant} className="h-auto whitespace-normal">
          {kind}
        </Badge>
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
