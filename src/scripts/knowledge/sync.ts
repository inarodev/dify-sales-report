// DBの日報をすべてDifyのナレッジに同期する：npm run knowledge:sync
// 違うところだけを直すので、途中で止まっても、もう一度動かせば続きから進む
import { openDb } from "@/lib/db/client";
import {
  findDataset,
  knowledgeRequest,
  syncDocument,
} from "@/lib/dify/knowledge";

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
  .prepare(
    "SELECT DISTINCT member_id AS memberId, substr(report_date, 1, 7) AS month FROM daily_reports ORDER BY month, memberId",
  )
  .all() as { memberId: string; month: string }[];
for (const [i, key] of keys.entries()) {
  const r = await syncDocument(request, datasetId, db, key);
  console.log(
    `[${i + 1}/${keys.length}] ${r.name}：${r.changed ? `日報${r.reports}件を書き込みました` : "変わりなし"}`,
  );
  if (r.changed && i < keys.length - 1)
    await new Promise((done) => setTimeout(done, INTERVAL_MS));
}
// チャットフロー（dify/chatflow.ts）の絞り込みに使うID
const { doc_metadata: fields } = await request<{
  doc_metadata: { id: string; name: string }[];
}>("GET", `/datasets/${datasetId}/metadata`);
console.log(
  `絞り込みの項目のID：${fields.map((f) => `${f.name}＝${f.id}`).join("、")}`,
);
db.close();
