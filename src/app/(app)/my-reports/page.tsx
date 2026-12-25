import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Pager, ReportList } from "@/components/report-list";
import { getDb } from "@/lib/db/client";
import { countReports, listReports } from "@/lib/db/queries";
import { parseReportQuery, reportListHref } from "@/lib/search-params";
import { requireMember } from "@/lib/session";

export const metadata: Metadata = { title: "自分の日報" };

const PAGE_SIZE = 10;

export default async function MyReportsPage({
  searchParams,
}: PageProps<"/my-reports">) {
  const member = await requireMember();
  if (member.role === "manager") redirect("/reports");

  const filter = { memberId: member.id };
  const db = getDb();
  const count = countReports(db, filter);
  const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const page = Math.min(parseReportQuery(await searchParams).page, pageCount);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">自分の日報</h1>
        <Link href="/reports/new" className="button button-primary">
          日報を書く
        </Link>
      </div>
      <ReportList
        reports={listReports(db, filter, {
          limit: PAGE_SIZE,
          offset: (page - 1) * PAGE_SIZE,
        })}
        showMember={false}
      />
      <Pager
        page={page}
        pageCount={pageCount}
        hrefOf={(p) => reportListHref("/my-reports", {}, p)}
      />
    </>
  );
}
