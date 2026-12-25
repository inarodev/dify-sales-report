// 毎朝のまとめをメールで送る（Resend）。送り先は.env.localのMAIL_TOの1か所だけで、DBのアドレス（架空）には送らない
import { formatDate, formatShort } from "@/lib/dates";
import type { Db } from "@/lib/db/client";
import {
  findSummary,
  markMailed,
  type ReportRefs,
  reportRefs,
  type Summary,
} from "@/lib/db/summaries";

type Env = Record<string, string | undefined>;
export type Mail = { subject: string; html: string; text: string };

const escapeHtml = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** メールの件名と本文。メールソフトはCSSのファイルを読まないので、styleを直接書く */
export function buildMail(
  summary: Summary,
  refs: ReportRefs,
  baseUrl: string,
): Mail {
  const url = `${baseUrl}/today`;
  const sources = (ids: number[]) =>
    ids
      .filter((id) => refs[id])
      .map(
        (id) =>
          `<a href="${baseUrl}/reports/${id}" style="color:#234a86">${formatShort(refs[id]!.date)} ${escapeHtml(refs[id]!.name)}</a>`,
      )
      .join("　");
  const concerns = summary.concerns
    .map(
      (c) => `<tr><td style="padding:16px 0;border-top:1px solid #d5dbe5">
<div style="font-size:13px;font-weight:bold;color:#80520f">${escapeHtml(c.type)}</div>
<div style="font-weight:bold">${escapeHtml(c.title)}</div>
<div>${escapeHtml(c.detail)}</div>
<div style="font-size:13px;color:#56627a">もとの日報　${sources(c.report_ids)}</div>
</td></tr>`,
    )
    .join("");
  const none = "気になる点は見つかりませんでした。";
  return {
    subject: `${formatDate(summary.target_date)}の日報のまとめ（気になる点${summary.concerns.length}件）`,
    html: `<!doctype html><html lang="ja"><body style="margin:0;padding:24px 16px;font-family:'Hiragino Sans','Yu Gothic',sans-serif;font-size:15px;line-height:1.7;color:#1a2433">
<div style="max-width:600px;margin:0 auto">
<h1 style="font-size:20px;margin:0 0 12px">${formatDate(summary.target_date)}の日報のまとめ</h1>
<p style="margin:0 0 20px">${escapeHtml(summary.overall)}</p>
<h2 style="font-size:17px;margin:0 0 8px">気になる点</h2>
${concerns ? `<table role="presentation" style="width:100%;border-collapse:collapse">${concerns}</table>` : `<p>${none}</p>`}
<p style="margin:20px 0"><a href="${url}" style="display:inline-block;padding:10px 20px;border-radius:4px;background:#234a86;color:#ffffff;text-decoration:none">管理画面で全部見る</a></p>
<p style="font-size:13px;color:#56627a">AIが日報をまとめたものです。大事な判断の前に、もとの日報を確かめてください。</p>
</div></body></html>`,
    text: [
      summary.overall,
      `■気になる点\n${summary.concerns.map((c) => `・${c.title}（${c.type}）\n　${c.detail}`).join("\n") || none}`,
      `管理画面で全部見る：${url}`,
      "AIが日報をまとめたものです。大事な判断の前に、もとの日報を確かめてください。",
    ].join("\n\n"),
  };
}

/** メールの設定があるか。なければ送らずに進める */
export const mailReady = (env: Env = process.env) =>
  Boolean(env.RESEND_API_KEY && env.MAIL_TO);

/**
 * まとめをメールで送り、送った日時を残す。同じ日のまとめは1回だけ送る（まとめ直しても、もう送らない）。
 * postは、テストで本物の代わりを渡すため
 */
export async function mailSummary(
  db: Db,
  date: string,
  now: string,
  env: Env = process.env,
  post: typeof fetch = fetch,
): Promise<void> {
  const summary = findSummary(db, date);
  if (!summary || summary.mailed_at || !mailReady(env)) return;
  const refs = reportRefs(
    db,
    summary.concerns.flatMap((c) => c.report_ids),
  );
  const mail = buildMail(
    summary,
    refs,
    (env.APP_BASE_URL || "http://localhost:3000").replace(/\/$/, ""),
  );
  const res = await post("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.MAIL_FROM || "営業日報 <onboarding@resend.dev>",
      to: [env.MAIL_TO],
      ...mail,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok)
    throw new Error(
      `Resendのエラー（${res.status}）：${(await res.text()).slice(0, 300)}`,
    );
  markMailed(db, date, now);
}
