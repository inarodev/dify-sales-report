// DBの日報をすべてDifyのナレッジに同期する：npm run knowledge:sync
// 違うところだけを直すので、途中で止まっても、もう一度動かせば続きから進む
import { openDb } from "../../src/lib/db/client.ts";
import { findDataset, knowledgeRequest, syncDocument } from "../../src/lib/dify/knowledge.ts";

// 埋め込みの無料枠（1分に100回）と、ナレッジAPIの1分あたりの上限に当たらないよう、書き込みのあとは間をあける
const INTERVAL_MS = 10_000;

const request = knowledgeRequest();
if (!request) {
  console.error("DIFY_DATASET_API_KEYが設定されていません（.env.local）");
  process.exit(1);
}
const db = openDb();
const datasetId = await findDataset(request, true);
console.log(`ナレッジのID：${datasetId}`);

const keys = db
  .prepare("SELECT DISTINCT member_id AS memberId, substr(report_date, 1, 7) AS month FROM daily_reports ORDER BY month, memberId")
  .all() as { memberId: string; month: string }[];
for (const [i, key] of keys.entries()) {
  const r = await syncDocument(request, datasetId, db, key);
  const changes = r.created + r.added + r.updated + r.deleted;
  console.log(
    `[${i + 1}/${keys.length}] ${r.name}：${changes === 0 ? "変わりなし" : `新しく作成${r.created}、追加${r.added}、更新${r.updated}、削除${r.deleted}`}`,
  );
  if (changes > 0 && i < keys.length - 1) await new Promise((done) => setTimeout(done, INTERVAL_MS));
}
db.close();
