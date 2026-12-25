import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { SQLInputValue } from "node:sqlite";
import { type Db, transaction } from "@/lib/db/client";
import { SCHEMA_SQL, TABLES } from "@/lib/db/schema";

type Row = Record<string, SQLInputValue>;
type SeedReport = Row & { id: number; activities: Row[] };

const readSeed = <T>(name: string) =>
  JSON.parse(
    readFileSync(join(process.cwd(), "data/seed", `${name}.json`), "utf8"),
  ) as T;

/** 列名はシードのJSONのキーと同じ。値は「?」で渡す */
function insertAll(db: Db, table: string, rows: Row[]) {
  const columns = Object.keys(rows[0]!);
  const statement = db.prepare(
    `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`,
  );
  for (const row of rows) statement.run(...columns.map((c) => row[c]!));
}

/**
 * DBを初期状態に戻し、ダミーデータを入れる。
 * ファイルは消さず表を作り直すので、開発サーバーを動かしたままでもよい
 */
export function resetDb(db: Db) {
  const reports = readSeed<SeedReport[]>("reports");
  transaction(db, () => {
    for (const table of TABLES) db.exec(`DROP TABLE IF EXISTS ${table}`);
    db.exec(SCHEMA_SQL);
    insertAll(db, "members", readSeed<Row[]>("members"));
    insertAll(db, "customers", readSeed<Row[]>("customers"));
    insertAll(db, "deals", readSeed<Row[]>("deals"));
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
