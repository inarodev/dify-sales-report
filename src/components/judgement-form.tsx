"use client";
import { useState, useTransition } from "react";
import { confirmJudgement } from "@/app/(app)/manager-actions";
import type { Assessment } from "@/lib/db/summaries";
import { type Judgement, JUDGEMENTS } from "@/lib/domain";

/** AIの判定を確かめ、必要なら直して確定する欄 */
export function JudgementForm({
  assessment: a,
  date,
}: {
  assessment: Assessment;
  date: string;
}) {
  const [judgement, setJudgement] = useState<Judgement>(
    a.confirmed_judgement ?? a.ai_judgement,
  );
  const [note, setNote] = useState(a.confirmed_note ?? "");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const changed =
    judgement !== a.confirmed_judgement ||
    note.trim() !== (a.confirmed_note ?? "");

  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        setMessage("");
        startTransition(async () => {
          const result = await confirmJudgement({
            dealId: a.deal_id,
            date,
            judgement,
            note,
          });
          if (!result.ok) setMessage(result.message);
        });
      }}
    >
      <select
        aria-label={`${a.customer_name}の判定`}
        className="field"
        value={judgement}
        onChange={(e) => setJudgement(e.target.value as Judgement)}
      >
        {JUDGEMENTS.map((j) => (
          <option key={j}>{j}</option>
        ))}
      </select>
      <input
        aria-label={`${a.customer_name}のメモ`}
        placeholder="メモ（なくてもよい）"
        className="field"
        maxLength={200}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {a.confirmed_at && !changed ? (
        <p role="status" className="py-2 text-sm font-semibold text-ok">
          確定済み
        </p>
      ) : (
        <button className="button w-full" disabled={pending}>
          {pending
            ? "保存しています"
            : a.confirmed_at
              ? "直して確定する"
              : "確定する"}
        </button>
      )}
      {message && (
        <p role="alert" className="text-sm text-danger">
          {message}
        </p>
      )}
    </form>
  );
}
