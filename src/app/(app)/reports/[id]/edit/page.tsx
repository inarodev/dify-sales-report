import type { Metadata } from "next";
import { Container } from "@/components/layout/container";
import { ReportEditor } from "@/components/report/report-editor";
import { formatDate } from "@/lib/dates";
import { getDb } from "@/lib/db/client";
import { loadOwnReport } from "@/lib/report-access";
import { toReportDraft } from "@/lib/report-draft";
import { reportFormOptions } from "@/lib/report-form-options";
import { requireMember } from "@/lib/session";
import { today } from "@/lib/today";

type Props = PageProps<"/reports/[id]/edit">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const report = loadOwnReport((await params).id, await requireMember());
  return {
    title: `${formatDate(report.report_date)}の日報を書き直す`,
    description: "提出した日報を書き直します。",
  };
}

export default async function EditReportPage({ params }: Props) {
  const member = await requireMember();
  const report = loadOwnReport((await params).id, member);

  return (
    <Container className="max-w-202">
      <ReportEditor
        reportId={report.id}
        initial={toReportDraft(report)}
        maxDate={today()}
        options={reportFormOptions(getDb(), member.id)}
      />
    </Container>
  );
}
