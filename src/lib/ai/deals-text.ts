// 進行中の案件を、AIに渡す文章にする。日数の計算や、止まっているかの判断はAIに任せず、ここで済ませる
import { formatDate } from "@/lib/dates";
import type { Digest } from "@/schemas/summary";
import type { DealProgress } from "@/types/deal";
import type { Report } from "@/types/report";

/** この日数だけ活動がなければ、止まっているとみなす */
const STALLED_DAYS = 14;

/** 所感の中で、その会社に触れた文と次の文。雑談に埋もれた大事な話を、案件の判定で見落とさないように抜き出す */
export function mentionsIn(note: string, customerName: string): string {
  const sentences = note.match(/[^。！？\n]+[。！？]?/g) ?? [];
  return sentences
    .filter(
      (sentence, i) =>
        sentence.includes(customerName) ||
        sentences[i - 1]?.includes(customerName),
    )
    .join("");
}

function dealText(deal: DealProgress, reports: Report[], hasDealIds: boolean) {
  const dealId = hasDealIds ? `案件ID:${deal.id} ` : "";
  const lines = [
    `${dealId}${deal.customer_name}／${deal.kind}・${deal.title}／担当：${deal.member_name}／初回訪問：${deal.first_visit_date}`,
    `最後の活動：${deal.last_date}（${deal.idle_days}日前、${deal.last_type}、日報ID:${deal.last_report_id}）${deal.last_content}`,
  ];
  if (deal.last_said) {
    lines.push(`そのとき顧客に言われたこと：${deal.last_said}`);
  }
  lines.push(`次のアクション：${deal.last_next || "書かれていない"}`);
  if (deal.idle_days >= STALLED_DAYS) {
    lines.push(`★${STALLED_DAYS}日以上、動きがない`);
  }
  for (const report of reports) {
    const mention = mentionsIn(report.note, deal.customer_name);
    if (mention) {
      lines.push(
        `所感での言及（${report.report_date}、日報ID:${report.id}）：${mention}`,
      );
    }
  }
  if (deal.confirmed_judgement) {
    const note = deal.confirmed_note ? `／${deal.confirmed_note}` : "";
    lines.push(
      `上司が前に確定した判定（${deal.confirmed_date}）：${deal.confirmed_judgement}${note}`,
    );
  }
  return lines.join("\n");
}

/** reportsは、所感での言及を探す日報 */
export function dealsText(
  deals: DealProgress[],
  reports: Report[],
  { hasDealIds = true } = {},
): string {
  return (
    deals.map((deal) => dealText(deal, reports, hasDealIds)).join("\n\n") ||
    "（なし）"
  );
}

/** 動きのない案件の「気になる点」。日数だけで決まるので、AIに任せず必ず出す */
export function stalledConcerns(deals: DealProgress[]): Digest["concerns"] {
  const stalled = deals.filter((d) => d.idle_days >= STALLED_DAYS);
  if (stalled.length === 0) return [];
  return [
    {
      type: "止まっている案件",
      title: `${STALLED_DAYS}日以上、動きのない案件が${stalled.length}件`,
      detail: stalled
        .map((d) => {
          const next = d.last_next ? `「${d.last_next}」` : "書かれていません";
          return `${d.customer_name}（${d.member_name}）は${formatDate(d.last_date)}の${d.last_type}が最後で、次のアクションは${next}。`;
        })
        .join(""),
      report_ids: stalled.map((d) => d.last_report_id),
    },
  ];
}
