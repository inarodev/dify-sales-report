"use client";

import { PageColumns } from "@/components/layout/page-columns";
import { ActivityFields } from "@/components/report/activity-fields";
import { HintNotice } from "@/components/report/hint-notice";
import { ReportErrorNotice } from "@/components/report/report-error-notice";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
    <form action={form.formAction} onSubmit={form.handleSubmit} noValidate>
      <input type="hidden" name="report" value={JSON.stringify(form.report)} />
      <PageColumns
        aside={
          <Card>
            <CardContent className="flex flex-col gap-4">
              {/* 指摘を見ながら直せるように、広い画面では入力欄の横に出す */}
              <HintNotice hints={form.hints} />
              <ReportErrorNotice error={form.error} />
              {form.isAsking && (
                <p className="text-muted-foreground">
                  提出する前に、書き忘れがないかをAIが1回だけ読みます。
                </p>
              )}
              <Button type="submit" size="lg" disabled={form.isPending}>
                {submitLabel({
                  isNew,
                  isAsking: form.isAsking,
                  isPending: form.isPending,
                  hasHints: form.hints.length > 0,
                })}
              </Button>
            </CardContent>
          </Card>
        }
      >
        {/* 送るのは押した時点の内容なので、待つ間に書き足した分が消えないよう、触れなくする */}
        <fieldset
          disabled={form.isPending}
          className="flex min-w-0 flex-col gap-5"
        >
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
              <Button variant="outline" onClick={form.addActivity}>
                活動を足す
              </Button>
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
      </PageColumns>
    </form>
  );
}
