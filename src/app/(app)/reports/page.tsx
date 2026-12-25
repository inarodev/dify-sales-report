import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/layout/container";
import { ReportSearch } from "@/components/report/report-search";
import { getDb } from "@/lib/db/client";
import { requireManager } from "@/lib/session";
import { listCustomers } from "@/queries/customer";
import { listSalesMembers } from "@/queries/member";
import { getReportPage } from "@/queries/report";
import { reportQuerySchema } from "@/schemas/report";

export const metadata: Metadata = {
  title: "日報の一覧",
  description: "全員分の日報を、担当者や訪問先、期間、言葉で絞り込みます。",
};

// 6人の3日分ほど
const PAGE_SIZE = 18;

export default async function ReportsPage({
  searchParams,
}: PageProps<"/reports">) {
  await requireManager();
  const query = reportQuerySchema.safeParse(await searchParams);
  if (!query.success) notFound();
  const { filter, page } = query.data;
  const db = getDb();

  return (
    <Container>
      <ReportSearch
        filter={filter}
        members={listSalesMembers(db)}
        customers={listCustomers(db)}
        result={getReportPage(db, filter, { page, size: PAGE_SIZE })}
      />
    </Container>
  );
}
