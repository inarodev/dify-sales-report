import type { ReactNode } from "react";

type Props = { as?: "li" | "div"; label: ReactNode; children: ReactNode };

/** 左に項目名、右に内容を並べる行。スマホでは上下に並べる */
export function LabeledRow({ as: Tag = "li", label, children }: Props) {
  return (
    <Tag className="grid gap-x-6 gap-y-2 py-4 text-base md:grid-cols-[9rem_1fr]">
      <div>{label}</div>
      <div className="flex min-w-0 flex-col gap-2">{children}</div>
    </Tag>
  );
}
