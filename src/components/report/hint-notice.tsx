import { Notice } from "@/components/ui/notice";
import type { ReportHint } from "@/types/report";

/** AIのひと声。書き忘れの指摘 */
export function HintNotice({ hints }: { hints: ReportHint[] }) {
  if (hints.length === 0) return null;

  return (
    <Notice
      as="div"
      variant="warning"
      role="status"
      className="flex flex-col gap-2"
    >
      <div className="flex flex-col gap-1">
        <p className="font-semibold text-warning-foreground">
          AIからのひと声（まだ提出していません）
        </p>
        <ul className="list-disc pl-5">
          {hints.map((hint, i) => (
            <li key={i}>
              {hint.activity > 0 && `活動${hint.activity}：`}
              {hint.message}
              {hint.isEdited && (
                <span className="pl-2 text-sm font-semibold text-success">
                  書き直しました
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <p className="text-sm">書き足しても、このまま提出してもかまいません。</p>
    </Notice>
  );
}
