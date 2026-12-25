import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { transaction } from "@/lib/db/client";
import { placeholders } from "@/lib/db/rows";
import { SCHEMA_SQL, TABLES } from "@/lib/db/schema";
import { type SeedRow, seedReportSchema, seedRowSchema } from "@/schemas/seed";
import type { Db } from "@/types/db";

function readSeed<T>(name: string, rowSchema: z.ZodType<T>): T[] {
  const path = join(process.cwd(), "data/seed", `${name}.json`);
  return z.array(rowSchema).parse(JSON.parse(readFileSync(path, "utf8")));
}

/** 列名は、シードのJSONのキーと同じ */
function insertAll(db: Db, table: string, rows: SeedRow[]) {
  const columns = Object.keys(rows[0]);
  const statement = db.prepare(
    `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders(columns)})`,
  );
  for (const row of rows) statement.run(...columns.map((c) => row[c]));
}

/**
 * DBを初期状態に戻し、ダミーデータを入れる。
 * ファイルは消さず表を作り直すので、開発サーバーを動かしたままでもよい
 */
export function resetDb(db: Db) {
  const reports = readSeed("reports", seedReportSchema);
  transaction(db, () => {
    for (const table of TABLES) db.exec(`DROP TABLE IF EXISTS ${table}`);
    db.exec(SCHEMA_SQL);
    insertAll(db, "members", readSeed("members", seedRowSchema));
    insertAll(db, "customers", readSeed("customers", seedRowSchema));
    insertAll(db, "deals", readSeed("deals", seedRowSchema));
    insertAll(
      db,
      "daily_reports",
      reports.map(({ id, member_id, report_date, submitted_at, note }) => ({
        id,
        member_id,
        report_date,
        submitted_at,
        note,
      })),
    );
    insertAll(
      db,
      "report_activities",
      reports.flatMap((r) =>
        r.activities.map((a) => ({ report_id: r.id, ...a })),
      ),
    );
  });
}
