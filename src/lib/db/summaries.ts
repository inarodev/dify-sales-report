// 毎朝のまとめと、案件の判定の読み書き
import type { Digest, Judgements } from "@/lib/ai/results";
import type { DealKind, Judgement } from "@/lib/domain";
import { type Db, transaction } from "@/lib/db/client";
import { all, get } from "@/lib/db/queries";

export type Summary = {
  target_date: string;
  overall: string;
  members: Digest["members"];
  concerns: Digest["concerns"];
  created_at: string;
  mailed_at: string | null;
};

export type Assessment = {
  deal_id: string;
  deal_kind: DealKind;
  deal_title: string;
  amount: number | null;
  customer_name: string;
  member_name: string;
  ai_judgement: Judgement;
  ai_reason: string;
  report_ids: number[];
  confirmed_judgement: Judgement | null;
  confirmed_note: string | null;
  confirmed_at: string | null;
};

/** 根拠の日報へのリンクに出す情報。日報のIDから引く */
export type ReportRef = { date: string; name: string };
export type ReportRefs = Record<number, ReportRef>;

/** 「前日分」の日付。土日や休みをとばすため、dateより前で日報がある最後の日にする */
export const previousReportDate = (db: Db, date: string) =>
  get<{ d: string | null }>(
    db,
    "SELECT max(report_date) AS d FROM daily_reports WHERE report_date < ?",
    date,
  )?.d ?? null;

/** まとめを保存する。同じ日を作り直したときは上書きするが、上司が確定した判定は残す */
export function saveSummary(
  db: Db,
  date: string,
  digest: Digest,
  deals: Judgements["deals"],
  now: string,
) {
  transaction(db, () => {
    db.prepare(
      `INSERT INTO daily_summaries (target_date, overall, member_summaries, concerns, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (target_date) DO UPDATE SET overall = excluded.overall, member_summaries = excluded.member_summaries,
         concerns = excluded.concerns, created_at = excluded.created_at`,
    ).run(
      date,
      digest.overall,
      JSON.stringify(digest.members),
      JSON.stringify(digest.concerns),
      now,
    );
    db.prepare(
      "DELETE FROM deal_assessments WHERE target_date = ? AND confirmed_at IS NULL",
    ).run(date);
    const statement = db.prepare(
      `INSERT INTO deal_assessments (deal_id, target_date, ai_judgement, ai_reason, evidence_report_ids) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (deal_id, target_date) DO UPDATE SET ai_judgement = excluded.ai_judgement, ai_reason = excluded.ai_reason,
         evidence_report_ids = excluded.evidence_report_ids`,
    );
    for (const d of deals)
      statement.run(
        d.deal_id,
        date,
        d.judgement,
        d.reason,
        JSON.stringify(d.report_ids),
      );
  });
}

export function findSummary(db: Db, date: string): Summary | undefined {
  const row = get<
    Omit<Summary, "members" | "concerns"> & {
      member_summaries: string;
      concerns: string;
    }
  >(
    db,
    "SELECT target_date, overall, member_summaries, concerns, created_at, mailed_at FROM daily_summaries WHERE target_date = ?",
    date,
  );
  if (!row) return undefined;
  const { member_summaries, concerns, ...rest } = row;
  return {
    ...rest,
    members: JSON.parse(member_summaries),
    concerns: JSON.parse(concerns),
  };
}

/** まとめをメールで送った日時を残す */
export function markMailed(db: Db, date: string, now: string) {
  db.prepare(
    "UPDATE daily_summaries SET mailed_at = ? WHERE target_date = ?",
  ).run(now, date);
}

/** まとめがある日。新しい順 */
export const listSummaryDates = (db: Db) =>
  all<{ d: string }>(
    db,
    "SELECT target_date AS d FROM daily_summaries ORDER BY target_date DESC",
  ).map((r) => r.d);

export const listAssessments = (db: Db, date: string): Assessment[] =>
  all<Omit<Assessment, "report_ids"> & { evidence_report_ids: string }>(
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
    report_ids: JSON.parse(evidence_report_ids),
  }));

/** 上司が判定を確定する。その案件の判定がなければfalse */
export function confirmAssessment(
  db: Db,
  dealId: string,
  date: string,
  judgement: Judgement,
  note: string,
  now: string,
): boolean {
  const { changes } = db
    .prepare(
      "UPDATE deal_assessments SET confirmed_judgement = ?, confirmed_note = ?, confirmed_at = ? WHERE deal_id = ? AND target_date = ?",
    )
    .run(judgement, note, now, dealId, date);
  return Number(changes) > 0;
}

export function reportRefs(db: Db, ids: number[]): ReportRefs {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return {};
  const rows = all<{ id: number; date: string; name: string }>(
    db,
    `SELECT r.id, r.report_date AS date, m.call_name AS name FROM daily_reports r JOIN members m ON m.id = r.member_id
     WHERE r.id IN (${unique.map(() => "?").join(", ")})`,
    ...unique,
  );
  return Object.fromEntries(
    rows.map(({ id, date, name }) => [id, { date, name }]),
  );
}

export type ClosedDeal = {
  id: string;
  kind: DealKind;
  title: string;
  customer_name: string;
  member_name: string;
  first_visit_date: string;
  closed_date: string;
  days: number;
  lost_reason: string | null;
  lost_detail: string | null;
};

/** 受注・失注した案件。daysは初回訪問からの日数 */
export const listClosedDeals = (
  db: Db,
  phase: "受注" | "失注",
  today: string,
) =>
  all<ClosedDeal>(
    db,
    `SELECT d.id, d.kind, d.title, c.name AS customer_name, m.name AS member_name, d.first_visit_date, d.closed_date,
            CAST(julianday(d.closed_date) - julianday(d.first_visit_date) AS INTEGER) AS days, d.lost_reason, d.lost_detail
     FROM deals d JOIN customers c ON c.id = d.customer_id JOIN members m ON m.id = d.member_id
     WHERE d.phase = ? AND d.closed_date <= ? ORDER BY d.closed_date DESC`,
    phase,
    today,
  );
