"use client";

import {
  Bar,
  BarChart,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from "recharts";
import type { BarRow } from "@/types/chart";

const ROW_HEIGHT = 40;

function BarTooltip({ active, payload }: TooltipContentProps) {
  if (!active || !payload?.length) return null;
  const row: BarRow = payload[0].payload;

  return (
    <div className="flex max-w-64 flex-col rounded-sm border border-border bg-card px-3 py-2 text-sm">
      <p className="font-semibold">{row.label}</p>
      <p className="whitespace-pre-line text-muted-foreground">{row.detail}</p>
    </div>
  );
}

type Props = { label: string; rows: BarRow[]; unit: string };

/** 横向きの棒グラフ。1系列なので色は1つにし、棒の横に数字を付ける。labelは読み上げ用の名前 */
export function HorizontalBars({ label, rows, unit }: Props) {
  return (
    <ResponsiveContainer width="100%" height={rows.length * ROW_HEIGHT}>
      <BarChart
        aria-label={label}
        data={rows}
        layout="vertical"
        margin={{ top: 0, right: 48, bottom: 0, left: 0 }}
        barSize={18}
      >
        <XAxis type="number" hide domain={[0, "dataMax"]} />
        <YAxis
          type="category"
          dataKey="label"
          width={168}
          tick={{ fill: "var(--color-foreground)", fontSize: 14 }}
          tickLine={false}
          axisLine={{ stroke: "var(--color-border)" }}
        />
        <Tooltip
          content={BarTooltip}
          cursor={{ fill: "var(--color-background)" }}
        />
        <Bar
          dataKey="value"
          fill="var(--color-primary)"
          radius={[0, 4, 4, 0]}
          isAnimationActive={false}
        >
          <LabelList
            dataKey="value"
            position="right"
            fill="var(--color-foreground)"
            fontSize={14}
            formatter={(value) => `${value}${unit}`}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
