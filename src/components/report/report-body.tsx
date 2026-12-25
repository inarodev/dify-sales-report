import { LabeledRow } from "@/components/ui/labeled-row";
import { cn } from "@/lib/utils";
import type { Activity, Report } from "@/types/report";

/** 入力した人の改行を残し、長い文字列は途中で折り返す */
function Text({ text, className }: { text: string; className?: string }) {
  return (
    <p className={cn("break-words whitespace-pre-wrap", className)}>{text}</p>
  );
}

function ActivityLabel({ activity }: { activity: Activity }) {
  return (
    <>
      <p className="font-semibold">
        {activity.customer_name ?? activity.activity_type}
      </p>
      {activity.customer_name && (
        <p className="text-sm text-muted-foreground">
          {activity.activity_type}
        </p>
      )}
      {activity.deal_title && (
        <p className="text-sm text-muted-foreground">
          {activity.deal_kind}・{activity.deal_title}
        </p>
      )}
    </>
  );
}

/** 日報の中身（活動と所感）。一覧と詳細で同じ見せ方をする */
export function ReportBody({ report }: { report: Report }) {
  return (
    <div className="divide-y divide-border">
      <ol className="divide-y divide-border">
        {report.activities.map((activity) => (
          <LabeledRow
            key={activity.seq}
            label={<ActivityLabel activity={activity} />}
          >
            <Text text={activity.content} />
            {activity.customer_said && (
              <div className="rounded-sm bg-warning-muted px-3 py-2">
                <p className="text-sm font-semibold text-warning-foreground">
                  顧客に言われたこと
                </p>
                <Text text={activity.customer_said} />
              </div>
            )}
            {activity.next_action && (
              <p className="break-words whitespace-pre-wrap">
                <span className="pr-2 text-sm font-semibold text-primary">
                  次のアクション
                </span>
                {activity.next_action}
              </p>
            )}
          </LabeledRow>
        ))}
      </ol>
      {report.note && (
        <LabeledRow as="div" label={<p className="font-semibold">所感</p>}>
          <Text text={report.note} />
        </LabeledRow>
      )}
    </div>
  );
}
