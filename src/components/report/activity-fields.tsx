import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { TextareaField } from "@/components/ui/textarea-field";
import { ACTIVITY_TYPES } from "@/lib/domain";
import { needsCustomer } from "@/schemas/report";
import type { ActivityDraft, ReportFormOptions } from "@/types/report";

type Props = {
  index: number;
  activity: ActivityDraft;
  options: ReportFormOptions;
  /** 日報全体のエラー。キーは"activities.0.content"の形 */
  fieldErrors: Record<string, string>;
  onChange: (change: Partial<ActivityDraft>) => void;
  /** 活動が1つだけのときは、消せないので渡さない */
  onRemove?: () => void;
};

export function ActivityFields({
  index,
  activity,
  options,
  fieldErrors,
  onChange,
  onRemove,
}: Props) {
  const title = `活動${index + 1}`;
  const errorOf = (name: keyof ActivityDraft) =>
    fieldErrors[`activities.${index}.${name}`];
  const deals = options.deals.filter(
    (deal) => deal.customerId === activity.customerId,
  );

  return (
    <Card>
      <fieldset className="flex min-w-0 flex-col gap-4 px-(--card-spacing)">
        {/* legendは枠の線に重なるので、見せるほうの見出しは別に置く */}
        <legend className="sr-only">{title}</legend>
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p aria-hidden="true" className="text-base font-semibold">
              {title}
            </p>
            {onRemove && (
              <Button
                variant="ghost"
                size="sm"
                aria-label={`${title}を消す`}
                className="text-destructive"
                onClick={onRemove}
              >
                消す
              </Button>
            )}
          </div>
          {/* 2列の画面ではカードの幅が狭くなるので、画面の幅でなくカードの幅で列の数を決める */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4">
            <SelectField
              label="活動の種類"
              options={ACTIVITY_TYPES.map((type) => ({
                value: type,
                label: type,
              }))}
              value={activity.activityType}
              onChange={(event) =>
                onChange({ activityType: event.target.value })
              }
              error={errorOf("activityType")}
            />
            <SelectField
              label="訪問先"
              isOptional={!needsCustomer(activity.activityType)}
              options={[{ value: "", label: "選んでください" }]}
              groups={options.customerGroups}
              value={activity.customerId ?? ""}
              onChange={(event) =>
                onChange({
                  customerId: event.target.value || null,
                  dealId: null,
                })
              }
              error={errorOf("customerId")}
            />
            <SelectField
              label="案件"
              isOptional
              options={[
                {
                  value: "",
                  label: deals.length > 0 ? "なし" : "案件はありません",
                },
                ...deals.map(({ id, label }) => ({ value: id, label })),
              ]}
              value={activity.dealId ?? ""}
              disabled={deals.length === 0}
              onChange={(event) =>
                onChange({ dealId: event.target.value || null })
              }
              error={errorOf("dealId")}
            />
          </div>
        </div>
        <TextareaField
          label="商談内容"
          rows={3}
          value={activity.content}
          onChange={(event) => onChange({ content: event.target.value })}
          error={errorOf("content")}
        />
        <TextareaField
          label="顧客に言われたこと"
          isOptional
          rows={2}
          value={activity.customerSaid}
          onChange={(event) => onChange({ customerSaid: event.target.value })}
          error={errorOf("customerSaid")}
        />
        <TextField
          label="次のアクション"
          isOptional
          value={activity.nextAction}
          onChange={(event) => onChange({ nextAction: event.target.value })}
          error={errorOf("nextAction")}
        />
      </fieldset>
    </Card>
  );
}
