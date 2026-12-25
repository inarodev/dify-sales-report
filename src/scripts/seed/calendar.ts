import { addDays } from "@/lib/dates";

export const PERIOD = { from: "2026-09-24", to: "2026-12-18" } as const;

// 期間の祝日（土日は別に除く）。9月22日は祝日に挟まれた国民の休日
const HOLIDAYS = [
  "2026-09-21",
  "2026-09-22",
  "2026-09-23",
  "2026-10-12",
  "2026-11-03",
  "2026-11-23",
];

/** "MM-DD"を2026年の"YYYY-MM-DD"にする */
export function ymd(mmdd: string): string {
  return `2026-${mmdd}`;
}

export function isBusinessDay(date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day !== 0 && day !== 6 && !HOLIDAYS.includes(date);
}

export function businessDays(
  from: string = PERIOD.from,
  to: string = PERIOD.to,
): string[] {
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1))
    if (isBusinessDay(d)) days.push(d);
  return days;
}

/** その週の月曜日の日付（週ごとに日報を書くときの区切り） */
export function weekOf(date: string): string {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((day + 6) % 7));
}
