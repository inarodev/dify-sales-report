// テストから、E2E用のDBを直接戻したり確かめたりする
import { join } from "node:path";
import { openDb } from "@/lib/db/client";
import { selectAll, selectOne } from "@/lib/db/rows";
import { TABLES } from "@/lib/db/schema";
import { resetDb } from "@/lib/db/seed";
import type { Db } from "@/types/db";

const E2E_DB_PATH = join(import.meta.dirname, "../../../../data/db/e2e.db");

export function withDb<T>(run: (db: Db) => T): T {
  const db = openDb(E2E_DB_PATH);
  try {
    return run(db);
  } finally {
    db.close();
  }
}

export function resetE2eDb() {
  withDb(resetDb);
}

/** 全部の表の中身。前後で比べ、何も変わっていないことを確かめる */
export function dumpDb(): Record<string, Record<string, unknown>[]> {
  return withDb((db) =>
    Object.fromEntries(
      TABLES.map((table) => [
        table,
        selectAll(db, `SELECT * FROM ${table} ORDER BY id`),
      ]),
    ),
  );
}

/** 条件に合う行の数。whereは、テストに書いた決まった文だけを渡す */
export function countRows(table: string, where = "1 = 1"): number | undefined {
  return withDb(
    (db) =>
      selectOne<{ n: number }>(
        db,
        `SELECT count(*) AS n FROM ${table} WHERE ${where}`,
      )?.n,
  );
}
