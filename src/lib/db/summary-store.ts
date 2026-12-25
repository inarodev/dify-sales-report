import { transaction } from "@/lib/db/client";
import type { Judgement } from "@/lib/domain";
import type { Digest, Judgements } from "@/schemas/summary";
import type { Db } from "@/types/db";

type NewSummary = {
  date: string;
  digest: Digest;
  deals: Judgements["deals"];
  now: string;
};

/** まとめを保存する。同じ日を作り直したときは上書きするが、上司が確定した判定は残す */
export function saveSummary(db: Db, { date, digest, deals, now }: NewSummary) {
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
    for (const d of deals) {
      statement.run(
        d.deal_id,
        date,
        d.judgement,
        d.reason,
        JSON.stringify(d.report_ids),
      );
    }
  });
}

export function markMailed(db: Db, date: string, now: string) {
  db.prepare(
    "UPDATE daily_summaries SET mailed_at = ? WHERE target_date = ?",
  ).run(now, date);
}

type Confirmation = {
  dealId: string;
  date: string;
  judgement: Judgement;
  note: string;
  now: string;
};

/** 上司が判定を確定する。その案件の判定がなければfalse */
export function confirmAssessment(
  db: Db,
  { dealId, date, judgement, note, now }: Confirmation,
): boolean {
  const { changes } = db
    .prepare(
      "UPDATE deal_assessments SET confirmed_judgement = ?, confirmed_note = ?, confirmed_at = ? WHERE deal_id = ? AND target_date = ?",
    )
    .run(judgement, note, now, dealId, date);
  return Number(changes) > 0;
}
