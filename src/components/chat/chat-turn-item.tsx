import { Card, CardContent } from "@/components/ui/card";
import { SourceLink } from "@/components/ui/source-links";
import type { ChatTurn } from "@/types/chat";

function Answer({ result }: { result: ChatTurn["result"] }) {
  if (result?.status === "error") {
    return <span className="text-destructive">{result.message}</span>;
  }
  if (result?.status !== "success") {
    return <span className="text-muted-foreground">日報を探しています</span>;
  }

  return result.parts.map((part, i) =>
    typeof part === "string" ? (
      part
    ) : (
      <span key={i} className="pl-1">
        <SourceLink id={part} refs={result.refs} />
      </span>
    ),
  );
}

export function ChatTurnItem({ turn }: { turn: ChatTurn }) {
  return (
    <div className="flex flex-col gap-3 break-words whitespace-pre-wrap">
      <p className="max-w-[85%] self-end rounded-xl bg-primary px-4 py-2 text-primary-foreground">
        {turn.question}
      </p>
      <Card>
        <CardContent className="text-base">
          <Answer result={turn.result} />
        </CardContent>
      </Card>
    </div>
  );
}
