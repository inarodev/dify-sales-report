import { transaction } from "@/lib/db/client";
import type { ReportInput } from "@/schemas/report";
import type { Db } from "@/types/db";

function insertActivities(db: Db, reportId: number, input: ReportInput) {
  const statement = db.prepare(
    `INSERT INTO report_activities (report_id, seq, customer_id, deal_id, activity_type, content, customer_said, next_action)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const [i, a] of input.activities.entries()) {
    statement.run(
      reportId,
      i + 1,
      a.customerId,
      a.dealId,
      a.activityType,
      a.content,
      a.customerSaid,
      a.nextAction,
    );
  }
}

export function createReport(
  db: Db,
  memberId: string,
  input: ReportInput,
  now: string,
): number {
  return transaction(db, () => {
    const { lastInsertRowid } = db
      .prepare(
        "INSERT INTO daily_reports (member_id, report_date, note, submitted_at) VALUES (?, ?, ?, ?)",
      )
      .run(memberId, input.reportDate, input.note, now);
    const id = Number(lastInsertRowid);
    insertActivities(db, id, input);
    return id;
  });
}

/** 日報を書き直す。日付と提出した日時は変えない */
export function updateReport(
  db: Db,
  id: number,
  input: ReportInput,
  now: string,
) {
  transaction(db, () => {
    db.prepare(
      "UPDATE daily_reports SET note = ?, updated_at = ? WHERE id = ?",
    ).run(input.note, now, id);
    db.prepare("DELETE FROM report_activities WHERE report_id = ?").run(id);
    insertActivities(db, id, input);
  });
}
