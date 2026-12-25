// テストから、E2E用のDBを直接戻したり確かめたりする
import { join } from "node:path";
import { type Db, openDb } from "@/lib/db/client";
import { resetDb } from "@/lib/db/seed";
import { TABLES } from "@/lib/db/schema";

export const E2E_DB_PATH = join(
  import.meta.dirname,
  "../../../../data/db/e2e.db",
);

export function withDb<T>(run: (db: Db) => T): T {
  const db = openDb(E2E_DB_PATH);
  try {
    return run(db);
  } finally {
    db.close();
  }
}

export const resetE2eDb = () => withDb(resetDb);

/** 全部の表の中身。前後で比べ、何も変わっていないことを確かめる */
export const dumpDb = () =>
  withDb((db) =>
    Object.fromEntries(
      TABLES.map((t) => [
        t,
        db
          .prepare(`SELECT * FROM ${t} ORDER BY id`)
          .all()
          .map((row) => ({ ...row })),
      ]),
    ),
  );
