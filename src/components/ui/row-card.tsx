import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

/** 線で区切った行を並べるカード。中には<li>を置く */
export function RowCard({
  as: Tag = "ul",
  children,
}: {
  as?: "ul" | "ol";
  children: ReactNode;
}) {
  return (
    <Card className="py-0 text-base">
      <Tag className="divide-y divide-border px-(--card-spacing)">
        {children}
      </Tag>
    </Card>
  );
}
