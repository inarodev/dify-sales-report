import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const LABEL_WIDTHS = {
  sm: "md:grid-cols-[7rem_1fr]",
  md: "md:grid-cols-[11rem_1fr]",
};

type Props = {
  as?: "li" | "div";
  label: ReactNode;
  labelWidth?: keyof typeof LABEL_WIDTHS;
  children: ReactNode;
};

/** 左に項目名、右に内容を並べる行。スマホでは上下に並べる */
export function LabeledRow({
  as: Tag = "li",
  label,
  labelWidth = "md",
  children,
}: Props) {
  return (
    <Tag className={cn("grid gap-x-6 gap-y-1 py-4", LABEL_WIDTHS[labelWidth])}>
      <div>{label}</div>
      <div className="flex min-w-0 flex-col gap-2">{children}</div>
    </Tag>
  );
}
