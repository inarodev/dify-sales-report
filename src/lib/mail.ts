// 毎朝のまとめをメールで送る（Resend）。送り先は.env.localのMAIL_TOの1か所だけで、DBのアドレス（架空）には送らない
import "server-only";
import { findMailConfig } from "@/config/env";
import { markMailed } from "@/lib/db/summary-store";
import { buildMail } from "@/lib/mail-content";
import { listReportRefs } from "@/queries/report";
import { findSummary } from "@/queries/summary";
import type { Db } from "@/types/db";

export function isMailReady(): boolean {
  return findMailConfig() !== null;
}

/** まとめをメールで送り、送った日時を残す。同じ日のまとめは1回だけ送る（まとめ直しても、もう送らない） */
export async function mailSummary(
  db: Db,
  { date, now }: { date: string; now: string },
  env: Record<string, string | undefined> = process.env,
): Promise<void> {
  const config = findMailConfig(env);
  const summary = findSummary(db, date);
  if (!config || !summary || summary.mailed_at) return;
  const refs = listReportRefs(
    db,
    summary.concerns.flatMap((c) => c.report_ids),
  );
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: config.from,
      to: [config.to],
      ...buildMail(summary, refs, config.appBaseUrl),
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    throw new Error(`Resendのエラー（${res.status}）：${detail}`);
  }
  markMailed(db, date, now);
}
