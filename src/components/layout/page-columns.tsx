import type { ReactNode } from "react";

/** 広い画面で、本文と横の欄を2対1で並べる。スマホでは、横の欄を本文の下に置く */
export function PageColumns({
  children,
  aside,
}: {
  children: ReactNode;
  aside: ReactNode;
}) {
  return (
    <div className="grid items-start gap-8 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-8">{children}</div>
      <div className="flex min-w-0 flex-col gap-6 md:sticky md:top-6">
        {aside}
      </div>
    </div>
  );
}
