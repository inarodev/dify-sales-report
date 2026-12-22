// DBを初期状態（ダミーデータだけ）に戻す：npm run db:reset
import { openDb } from "../../src/lib/db/client.ts";
import { resetDb } from "../../src/lib/db/seed.ts";

const db = openDb();
resetDb(db);
const count = (table: string) => (db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;
console.log(
  `DBを初期状態に戻しました：日報${count("daily_reports")}件（活動${count("report_activities")}件）、案件${count("deals")}件、顧客${count("customers")}社`,
);
db.close();
