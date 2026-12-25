import "server-only";
import { demoTodayFromEnv } from "@/config/env";

/** デモの「今日」。ダミーデータが12月18日（金）までなので、その次の営業日にする */
export function today(): string {
  return demoTodayFromEnv() ?? "2026-12-21";
}

/** 日付はデモの「今日」、時刻は実際の日本時間にした、いまの日時 */
export function nowIso(): string {
  const japanTime = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return `${today()}T${japanTime.toISOString().slice(11, 19)}+09:00`;
}
