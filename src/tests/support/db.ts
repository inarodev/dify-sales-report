import { openDb } from "@/lib/db/client";
import { resetDb } from "@/lib/db/seed";
import type { Db } from "@/types/db";

/** ダミーデータの入った、メモリの中だけのDB */
export function seededDb(): Db {
  const db = openDb(":memory:");
  resetDb(db);
  return db;
}
