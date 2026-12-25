import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Props = HTMLAttributes<HTMLElement> & {
  as?: "div" | "ul" | "ol" | "article" | "fieldset";
};

export function Card({ as: Tag = "div", className, ...props }: Props) {
  return (
    <Tag
      className={cn("rounded-sm border border-border bg-card p-5", className)}
      {...props}
    />
  );
}

/** 線で区切った行を並べるカード。中には<li>を置く */
export function RowCard({
  as = "ul",
  ...props
}: Omit<Props, "as" | "className"> & { as?: "ul" | "ol" }) {
  return (
    <Card as={as} className="divide-y divide-border px-5 py-0" {...props} />
  );
}
