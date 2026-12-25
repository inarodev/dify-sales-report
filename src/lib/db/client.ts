import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { SCHEMA_SQL } from "@/lib/db/schema";
import type { Db } from "@/types/db";

// E2Eのテストでは、手元のデータを壊さないよう、APP_DB_PATHで別のファイルにする
const DB_PATH =
  process.env.APP_DB_PATH || join(process.cwd(), "data/db/app.db");

/** DBを開き、表がなければ作る。テストでは":memory:"を渡し、メモリの中だけに作る */
export function openDb(path: string = DB_PATH): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  // WAL：読み書きを同時にできる方式。busy_timeout：db:resetなどと重なったとき、少し待つ
  db.exec(
    "PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;",
  );
  db.exec(SCHEMA_SQL);
  return db;
}

// 開発サーバーはファイルを直すたびにモジュールを読み直すので、globalThisに置いて同じ接続を使い回す
declare global {
  var appDb: Db | undefined;
}

export function getDb(): Db {
  return (globalThis.appDb ??= openDb());
}

/** まとめて書き込む。途中で失敗したら、すべて元に戻す */
export function transaction<T>(db: Db, run: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = run();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
