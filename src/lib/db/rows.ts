import type { SQLInputValue } from "node:sqlite";
import type { Db } from "@/types/db";

// node:sqliteの結果には型が付かないので、呼ぶ側がSELECTした列に合わせて渡した型を、asで付ける。
// 結果はプロトタイプのない特殊なオブジェクトで、そのままではClient Componentに渡せないため、普通のオブジェクトに写す
export function selectAll<T>(
  db: Db,
  sql: string,
  ...params: SQLInputValue[]
): T[] {
  return db
    .prepare(sql)
    .all(...params)
    .map((row) => ({ ...row }) as T);
}

export function selectOne<T>(
  db: Db,
  sql: string,
  ...params: SQLInputValue[]
): T | undefined {
  return selectAll<T>(db, sql, ...params)[0];
}

/** INに渡す値の数だけの「?」 */
export function placeholders(values: unknown[]): string {
  return values.map(() => "?").join(", ");
}
