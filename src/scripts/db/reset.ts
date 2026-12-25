// DBを初期状態（ダミーデータだけ）に戻す：npm run db:reset
import { openDb } from "@/lib/db/client";
import { selectOne } from "@/lib/db/rows";
import { resetDb } from "@/lib/db/seed";

const db = openDb();
resetDb(db);

function countOf(table: string): number {
  return (
    selectOne<{ n: number }>(db, `SELECT count(*) AS n FROM ${table}`)?.n ?? 0
  );
}

console.log(
  `DBを初期状態に戻しました：日報${countOf("daily_reports")}件（活動${countOf("report_activities")}件）、案件${countOf("deals")}件、顧客${countOf("customers")}社`,
);
db.close();
