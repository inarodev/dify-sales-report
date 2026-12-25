"use client";
import { useRef, useState, useTransition } from "react";
import { askReports, type ChatResult } from "@/app/(app)/manager-actions";
import { SourceLink } from "@/components/source-links";

type Turn = { question: string; result: ChatResult | null };

const EXAMPLES = [
  "サンプル観光バスの件、どうなってる？",
  "先月、栗田さんが失注した案件と理由は？",
  "領収書の読み取りに困っているお客さんは？",
];

export function ChatPanel() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [query, setQuery] = useState("");
  // 会話の続きだとDifyに伝えるための番号。最初の答えと一緒に届く
  const conversationId = useRef("");
  const [pending, startTransition] = useTransition();

  function ask(question: string) {
    if (!question.trim() || pending) return;
    setQuery("");
    setTurns((list) => [...list, { question, result: null }]);
    startTransition(async () => {
      const result = await askReports({
        query: question,
        conversationId: conversationId.current,
      });
      if (result.ok) conversationId.current = result.conversationId;
      else setQuery(question);
      setTurns((list) =>
        list.map((t, i) => (i === list.length - 1 ? { ...t, result } : t)),
      );
    });
  }

  return (
    <div className="mt-5">
      {turns.length === 0 && (
        <ul className="mb-5 flex flex-wrap gap-3">
          {EXAMPLES.map((q) => (
            <li key={q}>
              <button
                type="button"
                className="button text-left font-normal"
                onClick={() => ask(q)}
              >
                {q}
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* role="log"：足された答えを、読み上げソフトが順に読む */}
      <div role="log" className="space-y-6">
        {turns.map((turn, i) => (
          <div key={i}>
            <p className="ml-auto w-fit max-w-[85%] rounded bg-navy px-4 py-2 break-words whitespace-pre-wrap text-white">
              {turn.question}
            </p>
            <div className="mt-3 rounded border border-line bg-surface px-5 py-4 break-words whitespace-pre-wrap">
              {turn.result === null ? (
                <span className="text-ink-soft">日報を探しています</span>
              ) : turn.result.ok ? (
                <Answer result={turn.result} />
              ) : (
                <span className="text-danger">{turn.result.message}</span>
              )}
            </div>
          </div>
        ))}
      </div>
      <form
        className="mt-6 flex gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          ask(query);
        }}
      >
        <input
          aria-label="質問"
          className="field"
          maxLength={500}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="button button-primary shrink-0" disabled={pending}>
          質問する
        </button>
      </form>
    </div>
  );
}

function Answer({ result }: { result: Extract<ChatResult, { ok: true }> }) {
  return result.parts.map((part, i) =>
    typeof part === "string" ? (
      part
    ) : (
      <span key={i} className="ml-1">
        <SourceLink id={part} refs={result.refs} />
      </span>
    ),
  );
}
