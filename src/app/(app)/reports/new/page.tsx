import type { Metadata } from "next";
import { Container } from "@/components/layout/container";
import { ReportEditor } from "@/components/report/report-editor";
import { getDb } from "@/lib/db/client";
import { reportFormOptions } from "@/lib/report-form-options";
import { requireSales } from "@/lib/session";
import { today } from "@/lib/today";

export const metadata: Metadata = {
  title: "日報を書く",
  description: "その日の活動を書いて提出します。",
};

export default async function NewReportPage() {
  const member = await requireSales();

  return (
    <Container className="max-w-202">
      <ReportEditor
        reportId={null}
        initial={{ reportDate: today(), note: "", activities: [] }}
        maxDate={today()}
        options={reportFormOptions(getDb(), member.id)}
      />
    </Container>
  );
}
