import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportForm } from "@/components/report-form";
import { today } from "@/lib/dates";
import { getDb } from "@/lib/db/client";
import { listCustomers, listDealsOf } from "@/lib/db/queries";
import { loadReport } from "@/lib/report-access";
import { requireMember } from "@/lib/session";

export const metadata: Metadata = { title: "日報を書き直す" };

export default async function EditReportPage({
  params,
}: PageProps<"/reports/[id]/edit">) {
  const member = await requireMember();
  const report = loadReport((await params).id, member);
  // 上司は読めるが、書き直せるのは本人だけ
  if (report.member_id !== member.id) notFound();
  const db = getDb();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-5 text-2xl font-semibold">日報を書き直す</h1>
      <ReportForm
        reportId={report.id}
        initial={{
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
        }}
        maxDate={today()}
        memberId={member.id}
        customers={listCustomers(db)}
        deals={listDealsOf(db, member.id)}
      />
    </div>
  );
}
