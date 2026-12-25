import type { Metadata } from "next";
import { Container } from "@/components/layout/container";
import { ReportDetail } from "@/components/report/report-detail";
import { formatDate } from "@/lib/dates";
import { loadReport } from "@/lib/report-access";
import { requireMember } from "@/lib/session";

type Props = PageProps<"/reports/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const report = loadReport((await params).id, await requireMember());
  return {
    title: `${formatDate(report.report_date)} ${report.member_name}の日報`,
    description: "提出された日報の内容です。",
  };
}

export default async function ReportPage({ params, searchParams }: Props) {
  const member = await requireMember();
  const report = loadReport((await params).id, member);

  return (
    <Container className="max-w-202">
      <ReportDetail
        report={report}
        isOwn={report.member_id === member.id}
        isJustSaved={(await searchParams).saved === "1"}
        listPath={member.role === "manager" ? "/reports" : "/my-reports"}
      />
    </Container>
  );
}
