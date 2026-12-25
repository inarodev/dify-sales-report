import type { Metadata } from "next";
import { DealList } from "@/components/deal/deal-list";
import { DealListEmpty } from "@/components/deal/deal-list-empty";
import { Container } from "@/components/layout/container";
import { getDb } from "@/lib/db/client";
import { requireManager } from "@/lib/session";
import { listAssessments } from "@/queries/deal";
import { listReportRefs } from "@/queries/report";
import { latestSummaryDate } from "@/queries/summary";

export const metadata: Metadata = {
  title: "案件",
  description: "進行中の案件をAIの判定ごとに並べ、上司が直して確定します。",
};

export default async function DealsPage() {
  await requireManager();
  const db = getDb();
  const date = latestSummaryDate(db);
  const assessments = date ? listAssessments(db, date) : [];
  const citedIds = assessments.flatMap((a) => a.report_ids);

  return (
    <Container>
      {date ? (
        <DealList
          date={date}
          assessments={assessments}
          refs={listReportRefs(db, citedIds)}
        />
      ) : (
        <DealListEmpty />
      )}
    </Container>
  );
}
