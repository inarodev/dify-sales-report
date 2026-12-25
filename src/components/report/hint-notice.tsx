import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import type { ReportHint } from "@/types/report";

/** AIのひと声。書き忘れの指摘 */
export function HintNotice({ hints }: { hints: ReportHint[] }) {
  if (hints.length === 0) return null;

  return (
    <Alert variant="warning" role="status">
      <AlertTitle>AIからのひと声（まだ提出していません）</AlertTitle>
      <AlertDescription className="flex flex-col gap-2">
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {hints.map((hint, i) => (
            <li key={i}>
              {hint.activity > 0 && `活動${hint.activity}：`}
              {hint.message}{" "}
              {hint.isEdited && <Badge variant="success">書き直しました</Badge>}
            </li>
          ))}
        </ul>
        <p>書き足しても、このまま提出してもかまいません。</p>
      </AlertDescription>
    </Alert>
  );
}
