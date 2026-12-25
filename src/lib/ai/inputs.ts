// DBの日報と案件から、Difyのワークフローに渡す入力を作る
import { dealsText, stalledConcerns } from "@/lib/ai/deals-text";
import { reportText } from "@/lib/ai/report-text";
import { addDays, formatDate } from "@/lib/dates";
import { RIVALS } from "@/lib/domain";
import { listDealProgress } from "@/queries/deal";
import { findMember } from "@/queries/member";
import { listReports } from "@/queries/report";
import type { ReportInput } from "@/schemas/report";
import type { Db } from "@/types/db";
import type { WorkflowInputs } from "@/types/dify";
import type { Report, ReportFilter } from "@/types/report";

/** 同じ話題が続いているか、止まっているかを見るために渡す、前の日報の日数 */
const RECENT_DAYS = 14;

const NONE = "（なし）";
const BLANK = "（空欄）";

/** 古い順に並べた日報 */
function reportsBetween(db: Db, filter: ReportFilter): Report[] {
  return listReports(db, filter, { limit: 500, offset: 0 }).reverse();
}

function reportsText(reports: Report[], { hasDealIds = true } = {}): string {
  return reports.map((r) => reportText(r, { hasDealIds })).join("\n\n") || NONE;
}

/** 毎朝のまとめ */
export function summaryInput(db: Db, date: string) {
  const reports = reportsBetween(db, { from: date, to: date });
  const recent = reportsBetween(db, {
    from: addDays(date, -RECENT_DAYS),
    to: addDays(date, -1),
  });
  const deals = listDealProgress(db, date);
  return {
    inputs: {
      task: "summary",
      target: `${date}（${formatDate(date)}）の日報`,
      reports: reportsText(reports),
      recent_reports: reportsText(recent),
      deals: dealsText(deals, [...recent, ...reports]),
    } satisfies WorkflowInputs,
    // 案件の最後の活動は2週間より前のこともあるので、根拠に使えるIDに含める
    reportIds: new Set([
      ...[...reports, ...recent].map((r) => r.id),
      ...deals.map((d) => d.last_report_id),
    ]),
    dealIds: deals.map((d) => d.id),
    reportCount: reports.length,
    stalledConcerns: stalledConcerns(deals),
  };
}

/** 競合の名前が、どの会社の商談で出たか。AIに集めさせると関係のない会社が混ざるので、ここで集計する */
export function rivalsText(reports: Report[]): string {
  const lines = RIVALS.flatMap((rival) => {
    const found = new Map<string, Set<number>>();
    for (const report of reports) {
      for (const a of report.activities) {
        const text = `${a.content}${a.customer_said}${a.next_action}`;
        if (!a.customer_name || !text.includes(rival)) continue;
        const ids = found.get(a.customer_name) ?? new Set();
        found.set(a.customer_name, ids.add(report.id));
      }
    }
    if (found.size === 0) return [];
    const companies = [...found].map(
      ([name, ids]) => `${name}（日報ID:${[...ids].join("・")}）`,
    );
    return [`${rival}：${companies.join("、")}`];
  });
  return lines.join("\n") || NONE;
}

/** 会議（memberIdなし）・1on1（memberIdあり）の準備。dateまでの2週間の日報を使う */
export function prepInput(db: Db, date: string, memberId?: string) {
  const member = memberId ? findMember(db, memberId) : undefined;
  // 間違ったIDのまま進むと、日報が空の準備ができてしまう
  if (memberId && !member) {
    throw new Error(`担当者が見つかりません：${memberId}`);
  }
  const reports = reportsBetween(db, {
    from: addDays(date, -RECENT_DAYS + 1),
    to: date,
    memberId,
  });
  const deals = listDealProgress(db, date).filter(
    (d) => !memberId || d.member_id === memberId,
  );
  // 案件のIDは答えに使わないので渡さない（渡すと、質問の文に写してしまう）
  const hasDealIds = false;
  const rivals = `# 競合の名前が出た会社（集計済み。ここにない会社では出ていない）\n\n${rivalsText(reports)}`;
  return {
    inputs: {
      task: "prep",
      target: member ? `${member.name}との1on1` : "次の営業会議",
      reports: reportsText(reports, { hasDealIds }),
      recent_reports: "",
      deals: `${dealsText(deals, reports, { hasDealIds })}\n\n${rivals}`,
    } satisfies WorkflowInputs,
    reportIds: new Set([
      ...reports.map((r) => r.id),
      ...deals.map((d) => d.last_report_id),
    ]),
  };
}

/** 入力時のひと声。まだ保存していない日報 */
export function checkInput(
  input: ReportInput,
  customerName: (id: string) => string,
) {
  const text = input.activities
    .map((a, i) =>
      [
        `活動${i + 1}：${a.activityType}／訪問先：${a.customerId ? customerName(a.customerId) : "なし"}`,
        `商談内容：${a.content}`,
        `顧客に言われたこと：${a.customerSaid || BLANK}`,
        `次のアクション：${a.nextAction || BLANK}`,
      ].join("\n"),
    )
    .join("\n\n");
  return {
    inputs: {
      task: "check",
      target: "提出前の日報",
      reports: `${text}\n\n所感：${input.note || BLANK}`,
      recent_reports: "",
      deals: "",
    } satisfies WorkflowInputs,
  };
}
