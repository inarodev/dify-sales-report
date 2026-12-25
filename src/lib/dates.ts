// 日付は"YYYY-MM-DD"の文字列で扱う（SQLiteに日付の型がなく、文字列のまま大小を比べられるため）

const WEEKDAYS = "日月火水木金土";

/** デモの「今日」。ダミーデータが12月18日（金）までなので、その次の営業日にする */
export const today = () => process.env.DEMO_TODAY || "2026-12-21";

/** 実在する日付か（2026-02-30などを除く） */
export function isYmd(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** 12月18日（金） */
export function formatDate(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日（${WEEKDAYS[d.getUTCDay()]}）`;
}

/** 日付はデモの「今日」、時刻は実際の日本時間にした、いまの日時 */
export function nowIso(): string {
  const time = new Date(Date.now() + 9 * 60 * 60 * 1000)
    .toISOString()
    .slice(11, 19);
  return `${today()}T${time}+09:00`;
}

/** "2026-12-18T17:40:00+09:00" → "17:40" */
export const formatTime = (iso: string) => iso.slice(11, 16);

export function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 12/18（根拠の日報へのリンクなど、狭いところ用） */
export const formatShort = (ymd: string) =>
  `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}`;
