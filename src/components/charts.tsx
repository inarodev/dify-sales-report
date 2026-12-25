"use client";
// 管理画面のグラフ（Recharts）。どちらも1系列なので色は紺だけにし、棒の横に数字を付ける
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

/** labelは軸の名前、detailは棒に当てたときの説明 */
export type BarRow = { label: string; value: number; detail: string };

type Props = { rows: BarRow[]; unit: string };

function BarTooltip({ active, payload }: TooltipContentProps) {
  const row = payload?.[0]?.payload as BarRow | undefined;
  if (!active || !row) return null;
  return (
    <div className="max-w-64 rounded border border-line bg-surface px-3 py-2 text-sm">
      <p className="font-semibold">{row.label}</p>
      <p className="whitespace-pre-line text-ink-soft">{row.detail}</p>
    </div>
  );
}

export function HorizontalBars({ rows, unit }: Props) {
  return (
    <ResponsiveContainer width="100%" height={rows.length * 40}>
      <BarChart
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
          tick={{ fill: "var(--color-ink)", fontSize: 14 }}
          tickLine={false}
          axisLine={{ stroke: "var(--color-line)" }}
        />
        <Tooltip content={BarTooltip} cursor={{ fill: "var(--color-page)" }} />
        <Bar
          dataKey="value"
          fill="var(--color-navy)"
          radius={[0, 4, 4, 0]}
          isAnimationActive={false}
        >
          <LabelList
            dataKey="value"
            position="right"
            fill="var(--color-ink)"
            fontSize={14}
            formatter={(value) => `${value}${unit}`}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
