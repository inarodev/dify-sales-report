import type { ReactNode } from "react";

type Props = { id: string; title: ReactNode; children: ReactNode };

/** 画面の中の、見出し（h2）のあるまとまり。幅と左右の余白は、ページのContainerが持つ */
export function Section({ id, title, children }: Props) {
  const headingId = `${id}-heading`;

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="flex flex-col gap-3"
    >
      <h2 id={headingId} className="text-xl font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}
