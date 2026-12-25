// DBの日報をすべてDifyのナレッジに同期する：npm run knowledge:sync
// 違うところだけを直すので、途中で止まっても、もう一度動かせば続きから進む
import { openDb } from "@/lib/db/client";
import { selectAll } from "@/lib/db/rows";
import { syncDocument } from "@/lib/dify/knowledge";
import {
  findDataset,
  knowledgeRequest,
  listMetadataFields,
} from "@/lib/dify/knowledge-api";

// 埋め込みの無料枠（1分に100回）と、ナレッジAPIの1分あたりの上限に当たらないよう、書き込みのあとは間をあける
const INTERVAL_MS = 10_000;

const request = knowledgeRequest();
if (!request) {
  throw new Error("DIFY_DATASET_API_KEYが設定されていません（.env.local）");
}
const db = openDb();
const datasetId = await findDataset(request, { canCreate: true });
console.log(`ナレッジのID：${datasetId}`);

const keys = selectAll<{ memberId: string; month: string }>(
  db,
  "SELECT DISTINCT member_id AS memberId, substr(report_date, 1, 7) AS month FROM daily_reports ORDER BY month, memberId",
);
for (const [i, key] of keys.entries()) {
  const { name, isChanged, reportCount } = await syncDocument(db, key, {
    request,
    datasetId,
  });
  const result = isChanged
    ? `日報${reportCount}件を書き込みました`
    : "変わりなし";
  console.log(`[${i + 1}/${keys.length}] ${name}：${result}`);
  if (isChanged && i < keys.length - 1) {
    await new Promise((done) => setTimeout(done, INTERVAL_MS));
  }
}
// チャットフロー（src/dify/chatflow.ts）の絞り込みに使うID
const fields = await listMetadataFields(request, datasetId);
console.log(
  `絞り込みの項目のID：${fields.map((f) => `${f.name}＝${f.id}`).join("、")}`,
);
db.close();
