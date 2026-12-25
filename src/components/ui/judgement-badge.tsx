import type { ComponentProps } from "react";
import { Badge } from "@/components/ui/badge";
import type { Judgement } from "@/lib/domain";

const VARIANTS: Record<Judgement, ComponentProps<typeof Badge>["variant"]> = {
  失注しそう: "destructive",
  止まっている: "warning",
  もう一押し: "info",
  順調: "success",
  不明: "muted",
};

export function JudgementBadge({ judgement }: { judgement: Judgement }) {
  return <Badge variant={VARIANTS[judgement]}>{judgement}</Badge>;
}
