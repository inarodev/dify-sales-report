import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ReportForm } from "@/components/report-form";
import { today } from "@/lib/dates";
import { getDb } from "@/lib/db/client";
import { listCustomers, listDealsOf } from "@/lib/db/queries";
import { requireMember } from "@/lib/session";

export const metadata: Metadata = { title: "日報を書く" };

export default async function NewReportPage() {
  const member = await requireMember();
  if (member.role !== "sales") redirect("/reports");
  const db = getDb();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-5 text-2xl font-semibold">日報を書く</h1>
      <ReportForm
        reportId={null}
        initial={{ reportDate: today(), note: "", activities: [] }}
        maxDate={today()}
        memberId={member.id}
        customers={listCustomers(db)}
        deals={listDealsOf(db, member.id)}
      />
    </div>
  );
}
