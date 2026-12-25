"use client";

import { makeSummaryAction } from "@/actions/summary";
import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/error-text";
import { WaitNotice } from "@/components/ui/wait-notice";
import { useActionForm } from "@/hooks/use-action-form";

/** hasSummaryは、もうまとめがあり、作り直すとき */
export function MakeSummaryForm({ hasSummary }: { hasSummary: boolean }) {
  const { error, isPending, formRef, formAction, handleSubmit } =
    useActionForm(makeSummaryAction);
  const label = hasSummary ? "まとめ直す" : "前日分をまとめる";

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={handleSubmit}
      className="flex flex-col items-start gap-2"
    >
      <Button
        type="submit"
        variant={hasSummary ? "outline" : "primary"}
        disabled={isPending}
      >
        {isPending ? "日報を読んでいます" : label}
      </Button>
      {isPending && <WaitNotice />}
      <ErrorText message={error?.message} />
    </form>
  );
}
