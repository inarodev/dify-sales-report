import type { Report } from "@/types/report";

/** ナレッジのドキュメントを作るとき、日報の区切りに入れる印。チャンクには残らない */
export const REPORT_SEPARATOR = "=====日報の区切り=====";

/** 日報1件を、AIに渡す文章にする。先頭の行に、根拠として示すための情報を入れる。hasDealIdsなら、案件のIDも付ける */
export function reportText(
  report: Report,
  { hasDealIds = false } = {},
): string {
  const customers = new Set(
    report.activities.flatMap((a) => a.customer_name ?? []),
  );
  const lines = [
    `日報ID:${report.id} ${report.report_date} 担当者：${report.member_name} 訪問先：${[...customers].join("、") || "なし"}`,
  ];
  for (const a of report.activities) {
    const dealId = hasDealIds ? `${a.deal_id} ` : "";
    const deal = a.deal_title
      ? `／案件：${dealId}${a.deal_kind}・${a.deal_title}`
      : "";
    lines.push(
      `■${a.customer_name ?? "社内"}（${a.activity_type}${deal}）`,
      a.content,
    );
    if (a.customer_said) lines.push(`顧客に言われたこと：${a.customer_said}`);
    if (a.next_action) lines.push(`次のアクション：${a.next_action}`);
  }
  if (report.note) lines.push(`所感：${report.note}`);
  // 空行があると、Difyの整形で中身が変わって見比べられなくなるので詰める
  return lines
    .join("\n")
    .replaceAll(REPORT_SEPARATOR, "")
    .replace(/\n\s*\n/g, "\n")
    .trim();
}
