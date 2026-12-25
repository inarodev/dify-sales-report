import { formatDate, formatShort } from "@/lib/dates";
import type { ReportRefs } from "@/types/report";
import type { Summary } from "@/types/summary";

type Mail = { subject: string; html: string; text: string };

const NO_CONCERNS = "気になる点は見つかりませんでした。";
const NOTE =
  "AIが日報をまとめたものです。大事な判断の前に、もとの日報を確かめてください。";

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function sourceLinks(ids: number[], refs: ReportRefs, baseUrl: string): string {
  return ids
    .flatMap((id) => {
      const ref = refs[id];
      if (!ref) return [];
      return `<a href="${baseUrl}/reports/${id}" style="color:#234a86">${formatShort(ref.date)} ${escapeHtml(ref.name)}</a>`;
    })
    .join("　");
}

/** まとめのメール。メールソフトはCSSのファイルを読まないので、styleを直接書く */
export function buildMail(
  summary: Summary,
  refs: ReportRefs,
  baseUrl: string,
): Mail {
  const url = `${baseUrl}/today`;
  const title = `${formatDate(summary.target_date)}の日報のまとめ`;
  const rows = summary.concerns
    .map(
      (c) => `<tr><td style="padding:16px 0;border-top:1px solid #d5dbe5">
<div style="font-size:13px;font-weight:bold;color:#80520f">${escapeHtml(c.type)}</div>
<div style="font-weight:bold">${escapeHtml(c.title)}</div>
<div>${escapeHtml(c.detail)}</div>
<div style="font-size:13px;color:#56627a">もとの日報　${sourceLinks(c.report_ids, refs, baseUrl)}</div>
</td></tr>`,
    )
    .join("");
  const concernsHtml = rows
    ? `<table role="presentation" style="width:100%;border-collapse:collapse">${rows}</table>`
    : `<p>${NO_CONCERNS}</p>`;
  const concernsText = summary.concerns
    .map((c) => `・${c.title}（${c.type}）\n　${c.detail}`)
    .join("\n");
  return {
    subject: `${title}（気になる点${summary.concerns.length}件）`,
    html: `<!doctype html><html lang="ja"><body style="margin:0;padding:24px 16px;font-family:'Hiragino Sans','Yu Gothic',sans-serif;font-size:15px;line-height:1.7;color:#1a2433">
<div style="max-width:600px;margin:0 auto">
<h1 style="font-size:20px;margin:0 0 12px">${title}</h1>
<p style="margin:0 0 20px">${escapeHtml(summary.overall)}</p>
<h2 style="font-size:17px;margin:0 0 8px">気になる点</h2>
${concernsHtml}
<p style="margin:20px 0"><a href="${url}" style="display:inline-block;padding:10px 20px;border-radius:4px;background:#234a86;color:#ffffff;text-decoration:none">管理画面で全部見る</a></p>
<p style="font-size:13px;color:#56627a">${NOTE}</p>
</div></body></html>`,
    text: [
      summary.overall,
      `■気になる点\n${concernsText || NO_CONCERNS}`,
      `管理画面で全部見る：${url}`,
      NOTE,
    ].join("\n\n"),
  };
}
