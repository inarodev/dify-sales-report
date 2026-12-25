import type { Metadata } from "next";
import { Container } from "@/components/layout/container";
import { SummaryHeader } from "@/components/summary/summary-header";
import { SummaryStart } from "@/components/summary/summary-start";
import { SummaryView } from "@/components/summary/summary-view";
import { getDb } from "@/lib/db/client";
import { isMailReady } from "@/lib/mail";
import { requireManager } from "@/lib/session";
import { today } from "@/lib/today";
import { listAssessments } from "@/queries/deal";
import {
  countReports,
  listReportRefs,
  previousReportDate,
} from "@/queries/report";
import { findSummary } from "@/queries/summary";

export const metadata: Metadata = {
  title: "今朝のまとめ",
  description: "前日分の日報の要約と、気になる点、案件の判定です。",
};

export default async function TodayPage() {
  await requireManager();
  const db = getDb();
  const date = previousReportDate(db, today());
  const reportCount = date ? countReports(db, { from: date, to: date }) : 0;
  const summary = date ? findSummary(db, date) : undefined;
  if (!summary) {
    return (
      <Container>
        <SummaryStart date={date} reportCount={reportCount} />
      </Container>
    );
  }

  const citedIds = [...summary.members, ...summary.concerns].flatMap(
    (item) => item.report_ids,
  );
  return (
    <Container>
      <SummaryView
        header={
          <SummaryHeader
            summary={summary}
            reportCount={reportCount}
            isMailReady={isMailReady()}
          />
        }
        summary={summary}
        assessments={listAssessments(db, summary.target_date)}
        refs={listReportRefs(db, citedIds)}
      />
    </Container>
  );
}
