import { JudgementForm } from "@/components/deal/judgement-form";
import { SourceLinks } from "@/components/ui/source-links";
import type { Assessment } from "@/types/deal";
import type { ReportRefs } from "@/types/report";

type Props = { assessment: Assessment; date: string; refs: ReportRefs };

export function DealRow({ assessment, date, refs }: Props) {
  const { ai_judgement, confirmed_judgement, amount } = assessment;
  const isCorrected =
    confirmed_judgement !== null && confirmed_judgement !== ai_judgement;

  return (
    <li className="grid gap-x-6 gap-y-3 py-4 md:grid-cols-[14rem_1fr_13rem]">
      <div>
        <h3 className="font-semibold">{assessment.customer_name}</h3>
        <p className="text-sm text-muted-foreground">
          {assessment.deal_kind}・{assessment.deal_title}
        </p>
        <p className="text-sm text-muted-foreground">
          {assessment.member_name}
          {amount !== null && `／${amount.toLocaleString("ja-JP")}円`}
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-col gap-1">
          <p>{assessment.ai_reason}</p>
          {isCorrected && (
            <p className="text-sm text-muted-foreground">
              AIの判定は「{ai_judgement}」でした
            </p>
          )}
        </div>
        <SourceLinks ids={assessment.report_ids} refs={refs} />
      </div>
      {/* まとめ直すとAIの判定が変わるので、keyで入力欄も作り直す */}
      <JudgementForm
        key={`${ai_judgement}${assessment.confirmed_at}`}
        assessment={assessment}
        date={date}
      />
    </li>
  );
}
