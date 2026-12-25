import type { Judgement } from "@/lib/domain";
import { cn } from "@/lib/utils";

const COLORS: Record<Judgement, string> = {
  失注しそう: "bg-destructive-muted text-destructive",
  止まっている: "bg-warning-muted text-warning-foreground",
  もう一押し: "bg-accent text-primary",
  順調: "bg-success-muted text-success",
  不明: "bg-muted text-muted-foreground",
};

export function JudgementBadge({ judgement }: { judgement: Judgement }) {
  return (
    <span
      className={cn(
        "inline-block rounded-sm px-2 py-0.5 text-sm font-semibold whitespace-nowrap",
        COLORS[judgement],
      )}
    >
      {judgement}
    </span>
  );
}
