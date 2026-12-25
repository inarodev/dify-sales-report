"use client";

import { ActivityFields } from "@/components/report/activity-fields";
import { HintNotice } from "@/components/report/hint-notice";
import { ReportErrorNotice } from "@/components/report/report-error-notice";
import { Button } from "@/components/ui/button";
import { DateText } from "@/components/ui/date-time";
import { TextField } from "@/components/ui/text-field";
import { TextareaField } from "@/components/ui/textarea-field";
import { useReportForm } from "@/hooks/use-report-form";
import { MAX_ACTIVITIES } from "@/schemas/report";
import type { ReportDraft, ReportFormOptions } from "@/types/report";

type Props = {
  /** 書き直すときの日報のID。新しく書くときはnull */
  reportId: number | null;
  initial: ReportDraft;
  maxDate: string;
  options: ReportFormOptions;
};

type LabelState = {
  isNew: boolean;
  isAsking: boolean;
  isPending: boolean;
  hasHints: boolean;
};

function submitLabel({ isNew, isAsking, isPending, hasHints }: LabelState) {
  if (isPending) return isAsking ? "AIが読んでいます" : "保存しています";
  if (!isNew) return "書き直しを保存する";
  return hasHints ? "この内容で提出する" : "提出する";
}

export function ReportForm({ reportId, initial, maxDate, options }: Props) {
  const form = useReportForm(reportId, initial);
  const isNew = reportId === null;

  return (
    <form
      action={form.formAction}
      onSubmit={form.handleSubmit}
      noValidate
      className="flex flex-col gap-5"
    >
      <input type="hidden" name="report" value={JSON.stringify(form.report)} />
      {/* 送るのは押した時点の内容なので、待つ間に書き足した分が消えないよう、触れなくする */}
      <fieldset disabled={form.isPending} className="flex flex-col gap-5">
        {isNew ? (
          <TextField
            label="日付"
            type="date"
            max={maxDate}
            value={form.report.reportDate}
            onChange={(event) => form.changeReportDate(event.target.value)}
            error={form.fieldErrors.reportDate}
            className="max-w-48"
          />
        ) : (
          <p className="text-lg font-semibold">
            <DateText date={form.report.reportDate} />
          </p>
        )}

        {form.activities.map(({ key, value }, index) => (
          <ActivityFields
            key={key}
            index={index}
            activity={value}
            options={options}
            fieldErrors={form.fieldErrors}
            onChange={(change) => form.changeActivity(index, change)}
            onRemove={
              form.activities.length > 1
                ? () => form.removeActivity(index)
                : undefined
            }
          />
        ))}
        {form.activities.length < MAX_ACTIVITIES && (
          <div>
            <Button onClick={form.addActivity}>活動を足す</Button>
          </div>
        )}

        <TextareaField
          label="所感"
          isOptional
          rows={3}
          value={form.report.note}
          onChange={(event) => form.changeNote(event.target.value)}
          error={form.fieldErrors.note}
        />
      </fieldset>

      <HintNotice hints={form.hints} />
      <ReportErrorNotice error={form.error} />
      <div>
        <Button
          type="submit"
          variant="primary"
          disabled={form.isPending}
          className="min-w-40"
        >
          {submitLabel({
            isNew,
            isAsking: form.isAsking,
            isPending: form.isPending,
            hasHints: form.hints.length > 0,
          })}
        </Button>
      </div>
    </form>
  );
}
