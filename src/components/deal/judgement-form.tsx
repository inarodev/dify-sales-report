"use client";

import { useState } from "react";
import { confirmJudgementAction } from "@/actions/deal";
import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/error-text";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { useActionForm } from "@/hooks/use-action-form";
import { JUDGEMENTS } from "@/lib/domain";
import { MAX_NOTE_LENGTH } from "@/schemas/deal";
import type { Assessment } from "@/types/deal";

const JUDGEMENT_OPTIONS = JUDGEMENTS.map((judgement) => ({
  value: judgement,
  label: judgement,
}));

function submitLabel(isPending: boolean, isConfirmed: boolean): string {
  if (isPending) return "保存しています";
  return isConfirmed ? "直して確定する" : "確定する";
}

/** AIの判定を確かめ、必要なら直して確定する欄。dateは、判定した日 */
export function JudgementForm({
  assessment,
  date,
}: {
  assessment: Assessment;
  date: string;
}) {
  const { error, isPending, formRef, formAction, handleSubmit } = useActionForm(
    confirmJudgementAction,
  );
  const [judgement, setJudgement] = useState<string>(
    assessment.confirmed_judgement ?? assessment.ai_judgement,
  );
  const [note, setNote] = useState(assessment.confirmed_note ?? "");
  const isConfirmed = assessment.confirmed_at !== null;
  const isChanged =
    judgement !== assessment.confirmed_judgement ||
    note.trim() !== (assessment.confirmed_note ?? "");

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={handleSubmit}
      className="flex flex-col gap-2"
    >
      <input type="hidden" name="dealId" value={assessment.deal_id} />
      <input type="hidden" name="date" value={date} />
      <SelectField
        label={`${assessment.customer_name}の判定`}
        labelVariant="hidden"
        name="judgement"
        options={JUDGEMENT_OPTIONS}
        value={judgement}
        onChange={(event) => setJudgement(event.target.value)}
        error={error?.fieldErrors?.judgement}
      />
      <TextField
        label={`${assessment.customer_name}のメモ`}
        labelVariant="hidden"
        name="note"
        placeholder="メモ（なくてもよい）"
        maxLength={MAX_NOTE_LENGTH}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        error={error?.fieldErrors?.note}
      />
      {isConfirmed && !isChanged ? (
        <p role="status" className="py-2 text-sm font-semibold text-success">
          確定済み
        </p>
      ) : (
        <Button type="submit" variant="outline" disabled={isPending}>
          {submitLabel(isPending, isConfirmed)}
        </Button>
      )}
      <ErrorText message={error?.message} />
    </form>
  );
}
