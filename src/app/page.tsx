import { connection } from "next/server";
import { DatabaseSync } from "node:sqlite";

// 動作確認用の仮のページ（手順2で日報の画面に置き換える）
export default async function Home() {
  // DBは毎回読むので、ビルド時に固定のページにしない
  await connection();
  const db = new DatabaseSync(":memory:");
  const row = db.prepare("select sqlite_version() as version").get() as { version: string };
  return <main className="p-8">営業日報（準備中）SQLite {row.version}</main>;
}
