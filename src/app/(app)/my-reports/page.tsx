import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/layout/container";
import { MyReports } from "@/components/report/my-reports";
import { getDb } from "@/lib/db/client";
import { requireSales } from "@/lib/session";
import { getReportPage } from "@/queries/report";
import { reportQuerySchema } from "@/schemas/report";

export const metadata: Metadata = {
  title: "自分の日報",
  description: "自分が提出した日報を、新しい順に並べます。",
};

const PAGE_SIZE = 10;

export default async function MyReportsPage({
  searchParams,
}: PageProps<"/my-reports">) {
  const member = await requireSales();
  const query = reportQuerySchema.safeParse(await searchParams);
  if (!query.success) notFound();

  return (
    <Container>
      <MyReports
        result={getReportPage(
          getDb(),
          { memberId: member.id },
          { page: query.data.page, size: PAGE_SIZE },
        )}
      />
    </Container>
  );
}
