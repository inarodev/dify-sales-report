"use client";

import type { SubmitEvent } from "react";
import { ChatTurnItem } from "@/components/chat/chat-turn-item";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { useChat } from "@/hooks/use-chat";
import { MAX_QUERY_LENGTH } from "@/schemas/chat";

const EXAMPLES = [
  "サンプル観光バスの件、どうなってる？",
  "先月、栗田さんが失注した案件と理由は？",
  "領収書の読み取りに困っているお客さんは？",
];

export function ChatPanel() {
  const { turns, query, setQuery, isPending, formAction, ask } = useChat();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    ask(query);
  }

  return (
    <div className="flex flex-col gap-6">
      {turns.length === 0 && (
        <ul className="flex flex-wrap gap-3">
          {EXAMPLES.map((example) => (
            <li key={example}>
              <Button
                variant="outline"
                className="h-auto min-h-9 shrink py-1.5 text-left font-normal whitespace-normal"
                onClick={() => ask(example)}
              >
                {example}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {/* role="log"：足された答えを、読み上げソフトが順に読む */}
      <div role="log" className="flex flex-col gap-6 empty:hidden">
        {turns.map((turn, i) => (
          <ChatTurnItem key={i} turn={turn} />
        ))}
      </div>
      <form
        action={formAction}
        onSubmit={handleSubmit}
        className="flex items-end gap-3"
      >
        <TextField
          label="質問"
          labelVariant="hidden"
          name="query"
          maxLength={MAX_QUERY_LENGTH}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="grow"
        />
        <Button type="submit" disabled={isPending} className="shrink-0">
          質問する
        </Button>
      </form>
    </div>
  );
}
