import type { Metadata } from "next";
import Link from "next/link";
import { ReportBody } from "@/components/report-view";
import { formatDate, formatTime } from "@/lib/dates";
import { loadReport } from "@/lib/report-access";
import { requireMember } from "@/lib/session";

export const metadata: Metadata = { title: "日報" };

export default async function ReportPage({
  params,
  searchParams,
}: PageProps<"/reports/[id]">) {
  const member = await requireMember();
  const report = loadReport((await params).id, member);
  const { saved } = await searchParams;
  return (
    <div className="mx-auto max-w-3xl">
      {saved && (
        <p role="status" className="mb-5 rounded bg-navy-pale px-4 py-3">
          日報を保存しました。
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">
          {formatDate(report.report_date)} {report.member_name}
        </h1>
        {report.member_id === member.id && (
          <Link href={`/reports/${report.id}/edit`} className="button">
            書き直す
          </Link>
        )}
      </div>
      <p className="mt-1 text-sm text-ink-soft">
        {formatTime(report.submitted_at)}提出
        {report.updated_at &&
          `（${formatDate(report.updated_at.slice(0, 10))}${formatTime(report.updated_at)}に書き直し）`}
      </p>
      <div className="mt-4 rounded border border-line bg-surface px-5">
        <ReportBody report={report} />
      </div>
      <p className="mt-6">
        <Link
          href={member.role === "manager" ? "/reports" : "/my-reports"}
          className="text-navy underline underline-offset-4"
        >
          一覧に戻る
        </Link>
      </p>
    </div>
  );
}
