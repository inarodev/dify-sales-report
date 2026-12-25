import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  info: "bg-accent",
  warning: "bg-warning-muted",
  error: "bg-destructive-muted text-destructive",
};

type Props = HTMLAttributes<HTMLElement> & {
  as?: "div" | "p";
  variant?: keyof typeof VARIANTS;
};

export function Notice({
  as: Tag = "p",
  variant = "info",
  className,
  ...props
}: Props) {
  return (
    <Tag
      className={cn("rounded-sm px-4 py-3", VARIANTS[variant], className)}
      {...props}
    />
  );
}
