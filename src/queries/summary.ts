import "server-only";
import { selectOne } from "@/lib/db/rows";
import { digestSchema } from "@/schemas/summary";
import type { Db } from "@/types/db";
import type { Summary } from "@/types/summary";

export function findSummary(db: Db, date: string): Summary | undefined {
  type Row = Omit<Summary, "members" | "concerns"> & {
    member_summaries: string;
    concerns: string;
  };
  const row = selectOne<Row>(
    db,
    "SELECT target_date, overall, member_summaries, concerns, created_at, mailed_at FROM daily_summaries WHERE target_date = ?",
    date,
  );
  if (!row) return undefined;
  const { member_summaries, concerns, ...rest } = row;
  const { members: membersSchema, concerns: concernsSchema } =
    digestSchema.shape;
  return {
    ...rest,
    members: membersSchema.parse(JSON.parse(member_summaries)),
    concerns: concernsSchema.parse(JSON.parse(concerns)),
  };
}

/** まとめがある、いちばん新しい日 */
export function latestSummaryDate(db: Db): string | null {
  const row = selectOne<{ date: string | null }>(
    db,
    "SELECT max(target_date) AS date FROM daily_summaries",
  );
  return row?.date ?? null;
}
