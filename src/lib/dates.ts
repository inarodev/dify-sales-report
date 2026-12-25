// 日付は"YYYY-MM-DD"の文字列で扱う（SQLiteに日付の型がなく、文字列のまま大小を比べられるため）

const WEEKDAYS = "日月火水木金土";

function toUtcDate(ymd: string): Date {
  return new Date(`${ymd}T00:00:00Z`);
}

function toYmd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** 実在する日付か（2026-02-30などを除く） */
export function isYmd(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = toUtcDate(value);
  return !Number.isNaN(date.getTime()) && toYmd(date) === value;
}

export function addDays(ymd: string, days: number): string {
  const date = toUtcDate(ymd);
  date.setUTCDate(date.getUTCDate() + days);
  return toYmd(date);
}

export function weekdayOf(ymd: string): string {
  return WEEKDAYS[toUtcDate(ymd).getUTCDay()];
}

/** 12月18日（金） */
export function formatDate(ymd: string): string {
  const date = toUtcDate(ymd);
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日（${weekdayOf(ymd)}）`;
}

/** 12/18（根拠の日報へのリンクなど、狭いところ用） */
export function formatShort(ymd: string): string {
  return `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}`;
}

/** "2026-12-18T17:40:00+09:00" → "17:40" */
export function formatTime(iso: string): string {
  return iso.slice(11, 16);
}

/** "2026-12-18T17:40:00+09:00" → "2026-12-18" */
export function dateOf(iso: string): string {
  return iso.slice(0, 10);
}
