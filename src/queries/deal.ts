import "server-only";
import type { DealKind, DealPhase } from "@/lib/domain";
import { selectAll } from "@/lib/db/rows";
import { evidenceSchema } from "@/schemas/fields";
import type { Db } from "@/types/db";
import type { Assessment, ClosedDeal, DealProgress } from "@/types/deal";

type DealOption = {
  id: string;
  customer_id: string;
  kind: DealKind;
  title: string;
  phase: DealPhase;
};

export function listDealsOf(db: Db, memberId: string): DealOption[] {
  return selectAll(
    db,
    "SELECT id, customer_id, kind, title, phase FROM deals WHERE member_id = ? ORDER BY id",
    memberId,
  );
}

/**
 * dateの時点で進行中の案件と、最後の活動。受注・失注した案件は、その日から外す。
 * 案件のフェーズの列は「いま」の値なので、過去の日のまとめに混ざらないよう、ここでは返さない
 */
export function listDealProgress(db: Db, date: string): DealProgress[] {
  return selectAll(
    db,
    `WITH last AS (
       SELECT a.*, r.report_date,
              row_number() OVER (PARTITION BY a.deal_id ORDER BY r.report_date DESC, a.seq DESC) AS n
       FROM report_activities a JOIN daily_reports r ON r.id = a.report_id
       WHERE a.deal_id IS NOT NULL AND r.report_date <= ?1
     ), confirmed AS (
       SELECT *, row_number() OVER (PARTITION BY deal_id ORDER BY target_date DESC) AS n
       FROM deal_assessments WHERE confirmed_at IS NOT NULL AND target_date < ?1
     )
     SELECT d.id, d.kind, d.title, d.member_id, m.name AS member_name, c.name AS customer_name, d.first_visit_date,
            l.report_id AS last_report_id, l.report_date AS last_date, l.activity_type AS last_type,
            l.content AS last_content, l.customer_said AS last_said, l.next_action AS last_next,
            CAST(julianday(?1) - julianday(l.report_date) AS INTEGER) AS idle_days,
            k.confirmed_judgement, k.confirmed_note, k.target_date AS confirmed_date
     FROM deals d
     JOIN last l ON l.deal_id = d.id AND l.n = 1
     JOIN members m ON m.id = d.member_id
     JOIN customers c ON c.id = d.customer_id
     LEFT JOIN confirmed k ON k.deal_id = d.id AND k.n = 1
     WHERE d.closed_date IS NULL OR d.closed_date > ?1
     ORDER BY d.id`,
    date,
  );
}

export function listClosedDeals(
  db: Db,
  phase: "受注" | "失注",
  today: string,
): ClosedDeal[] {
  return selectAll(
    db,
    `SELECT d.id, d.kind, d.title, c.name AS customer_name, m.name AS member_name, d.first_visit_date, d.closed_date,
            CAST(julianday(d.closed_date) - julianday(d.first_visit_date) AS INTEGER) AS days, d.lost_reason, d.lost_detail
     FROM deals d JOIN customers c ON c.id = d.customer_id JOIN members m ON m.id = d.member_id
     WHERE d.phase = ? AND d.closed_date <= ? ORDER BY d.closed_date DESC`,
    phase,
    today,
  );
}

export function listAssessments(db: Db, date: string): Assessment[] {
  type Row = Omit<Assessment, "report_ids"> & { evidence_report_ids: string };
  return selectAll<Row>(
    db,
    `SELECT s.deal_id, d.kind AS deal_kind, d.title AS deal_title, d.amount, c.name AS customer_name, m.name AS member_name,
            s.ai_judgement, s.ai_reason, s.evidence_report_ids, s.confirmed_judgement, s.confirmed_note, s.confirmed_at
     FROM deal_assessments s
     JOIN deals d ON d.id = s.deal_id
     JOIN customers c ON c.id = d.customer_id
     JOIN members m ON m.id = d.member_id
     WHERE s.target_date = ? ORDER BY s.deal_id`,
    date,
  ).map(({ evidence_report_ids, ...row }) => ({
    ...row,
    report_ids: evidenceSchema.parse(JSON.parse(evidence_report_ids)),
  }));
}
