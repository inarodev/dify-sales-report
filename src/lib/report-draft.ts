import type { Report, ReportDraft } from "@/types/report";

/** 書き直すために、提出した日報を入力欄の形に戻す */
export function toReportDraft(report: Report): ReportDraft {
  return {
    reportDate: report.report_date,
    note: report.note,
    activities: report.activities.map((a) => ({
      activityType: a.activity_type,
      customerId: a.customer_id,
      dealId: a.deal_id,
      content: a.content,
      customerSaid: a.customer_said,
      nextAction: a.next_action,
    })),
  };
}
