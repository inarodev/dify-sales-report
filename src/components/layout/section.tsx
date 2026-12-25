import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const TITLE_SIZES = { base: "text-base", lg: "text-lg" };

type Props = {
  id: string;
  title: ReactNode;
  titleSize?: keyof typeof TITLE_SIZES;
  children: ReactNode;
};

/** 画面の中の、見出し（h2）のあるまとまり。幅と左右の余白は、ページのContainerが持つ */
export function Section({ id, title, titleSize = "lg", children }: Props) {
  const headingId = `${id}-heading`;

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="flex flex-col gap-3"
    >
      <h2
        id={headingId}
        className={cn("font-semibold", TITLE_SIZES[titleSize])}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}
