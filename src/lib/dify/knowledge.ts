// 日報をDifyのナレッジに同期する。
// ドキュメントは「担当者×月」で1つ、日報1件が1チャンク（無料プランはドキュメントが50件までのため）。
// どこまで登録したかはDBに持たず、ナレッジの中身と毎回見比べて、違うところだけを直す
import { type Db } from "../db/client.ts";
import { listMembers, listReports, type Report } from "../db/queries.ts";
import { type DifyError, difyRequest, type DifyRequest } from "./client.ts";

export const DATASET_NAME = "営業日報";
const EMBEDDING = { provider: "langgenius/gemini/google", model: "gemini-embedding-001" };
/** ドキュメントを作るとき、日報の区切りに入れる印。チャンクには残らない */
const SEPARATOR = "=====日報の区切り=====";
const METADATA_FIELDS = ["member", "month"] as const;

/** 無料プランの1分あたりの上限（403）や、索引の作成中（400）は、待てば通る */
const canRetry = (e: DifyError) =>
  e.status === 429 || e.status === 503 || e.code === "invalid_action" || (e.status === 403 && /rate limit/i.test(e.message));

export function knowledgeRequest(env: NodeJS.ProcessEnv = process.env): DifyRequest | null {
  const apiKey = env.DIFY_DATASET_API_KEY;
  if (!apiKey) return null;
  return difyRequest({ apiKey, baseUrl: env.DIFY_API_BASE_URL, retryWaitsMs: [10_000, 30_000, 60_000], shouldRetry: canRetry });
}

// ---- 日報をチャンクの文章にする ----

/** 日報1件の文章。先頭の行に、AIが根拠として示すための情報を入れる。dealIdsなら、案件のIDも付ける */
export function reportChunk(report: Report, { dealIds = false } = {}): string {
  const customers = [...new Set(report.activities.map((a) => a.customer_name).filter((n) => n !== null))];
  const lines = [
    `日報ID:${report.id} ${report.report_date} 担当者：${report.member_name} 訪問先：${customers.join("、") || "なし"}`,
  ];
  for (const a of report.activities) {
    const deal = a.deal_title ? `／案件：${dealIds ? `${a.deal_id} ` : ""}${a.deal_kind}・${a.deal_title}` : "";
    lines.push(`■${a.customer_name ?? "社内"}（${a.activity_type}${deal}）`, a.content);
    if (a.customer_said) lines.push(`顧客に言われたこと：${a.customer_said}`);
    if (a.next_action) lines.push(`次のアクション：${a.next_action}`);
  }
  if (report.note) lines.push(`所感：${report.note}`);
  // 空行があると、Difyの整形で中身が変わって見比べられなくなるので詰める
  return lines.join("\n").replaceAll(SEPARATOR, "").replace(/\n\s*\n/g, "\n").trim();
}

export const reportIdOf = (chunk: string): number | null => {
  const m = chunk.match(/^日報ID:(\d+)/);
  return m ? Number(m[1]) : null;
};

export type DocumentKey = { memberId: string; month: string };
export const documentName = (memberName: string, month: string) => `${month} ${memberName}`;

// ---- DifyのナレッジAPI ----

type Segment = { id: string; content: string };
type Page<T> = { data: T[]; has_more: boolean };

async function listAll<T>(request: DifyRequest, path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const res = await request<Page<T>>("GET", `${path}${path.includes("?") ? "&" : "?"}page=${page}&limit=100`);
    items.push(...res.data);
    if (!res.has_more) return items;
  }
}

/** ナレッジのIDを名前から探す。createなら、なければ作る */
export async function findDataset(request: DifyRequest, create = false): Promise<string> {
  const datasets = await listAll<{ id: string; name: string }>(request, `/datasets?keyword=${encodeURIComponent(DATASET_NAME)}`);
  const found = datasets.find((d) => d.name === DATASET_NAME);
  if (found) return found.id;
  if (!create) throw new Error(`Difyにナレッジ「${DATASET_NAME}」がありません（npm run knowledge:sync で作れます）`);

  const created = await request<{ id: string }>("POST", "/datasets", {
    name: DATASET_NAME,
    description: "営業担当者の日報（架空のデータ）。1チャンクが日報1件",
    permission: "only_me",
    indexing_technique: "high_quality",
    embedding_model: EMBEDDING.model,
    embedding_model_provider: EMBEDDING.provider,
    // 会社名などの固有名詞で探すことが多いので、意味と言葉の両方で探す
    retrieval_model: {
      search_method: "hybrid_search",
      reranking_enable: false,
      reranking_mode: "weighted_score",
      weights: {
        weight_type: "customized",
        vector_setting: { vector_weight: 0.6, embedding_provider_name: EMBEDDING.provider, embedding_model_name: EMBEDDING.model },
        keyword_setting: { keyword_weight: 0.4 },
      },
      top_k: 8,
      score_threshold_enabled: false,
    },
  });
  return created.id;
}

/** ドキュメントに担当者と月を付ける。チャットで「先月の川村さん」などと絞り込むため */
async function setMetadata(request: DifyRequest, datasetId: string, documentId: string, values: Record<string, string>) {
  const path = `/datasets/${datasetId}/metadata`;
  const { doc_metadata } = await request<{ doc_metadata: { id: string; name: string }[] }>("GET", path);
  const list = [];
  for (const name of METADATA_FIELDS) {
    const field = doc_metadata.find((f) => f.name === name) ?? (await request<{ id: string }>("POST", path, { type: "string", name }));
    list.push({ id: field.id, name, value: values[name] });
  }
  await request("POST", `/datasets/${datasetId}/documents/metadata`, {
    operation_data: [{ document_id: documentId, metadata_list: list }],
  });
}

async function createDocument(request: DifyRequest, datasetId: string, name: string, chunks: string[], pollMs: number): Promise<string> {
  const { batch, document } = await request<{ batch: string; document: { id: string } }>(
    "POST",
    `/datasets/${datasetId}/document/create-by-text`,
    {
      name,
      text: chunks.join(`\n${SEPARATOR}\n`),
      indexing_technique: "high_quality",
      doc_form: "text_model",
      doc_language: "Japanese",
      process_rule: {
        mode: "custom",
        rules: {
          pre_processing_rules: [
            { id: "remove_extra_spaces", enabled: false },
            { id: "remove_urls_emails", enabled: false },
          ],
          // 日報1件が途中で切れないよう、長さの上限を大きくする
          segmentation: { separator: SEPARATOR, max_tokens: 4000, chunk_overlap: 0 },
        },
      },
    },
  );
  // 索引の作成は裏で進むので、終わるまで見に行く
  for (let i = 0; i < 60; i++) {
    const { data } = await request<{ data: { indexing_status: string; error: string | null }[] }>(
      "GET",
      `/datasets/${datasetId}/documents/${batch}/indexing-status`,
    );
    if (data[0]?.indexing_status === "completed") return document.id;
    if (data[0]?.indexing_status === "error") throw new Error(`「${name}」の索引を作れませんでした：${data[0].error}`);
    await new Promise((r) => setTimeout(r, pollMs));
  }
  throw new Error(`「${name}」の索引の作成が終わりません`);
}

export type SyncResult = { name: string; created: number; added: number; updated: number; deleted: number };

/** 1つのドキュメント（担当者×月）を、DBの日報と同じ中身にする */
export async function syncDocument(
  request: DifyRequest,
  datasetId: string,
  db: Db,
  key: DocumentKey,
  { pollMs = 3_000 } = {},
): Promise<SyncResult> {
  const member = listMembers(db).find((m) => m.id === key.memberId)!;
  const reports = listReports(db, { memberId: key.memberId, from: `${key.month}-01`, to: `${key.month}-31` }, { limit: 100, offset: 0 });
  const expected = new Map(reports.reverse().map((r) => [r.id, reportChunk(r)]));
  const name = documentName(member.name, key.month);
  const result: SyncResult = { name, created: 0, added: 0, updated: 0, deleted: 0 };

  const documents = await listAll<{ id: string; name: string }>(request, `/datasets/${datasetId}/documents`);
  const existing = documents.find((d) => d.name === name);
  if (!existing) {
    if (expected.size === 0) return result;
    const documentId = await createDocument(request, datasetId, name, [...expected.values()], pollMs);
    await setMetadata(request, datasetId, documentId, { member: member.name, month: key.month });
    return { ...result, created: expected.size };
  }

  const path = `/datasets/${datasetId}/documents/${existing.id}/segments`;
  const seen = new Set<number>();
  for (const segment of await listAll<Segment>(request, path)) {
    const id = reportIdOf(segment.content);
    const content = id === null || seen.has(id) ? undefined : expected.get(id);
    if (content === undefined) {
      // DBにない日報（db:resetで消えたもの）や、重なったチャンク
      await request("DELETE", `${path}/${segment.id}`);
      result.deleted++;
      continue;
    }
    seen.add(id!);
    if (segment.content.trim() !== content) {
      await request("POST", `${path}/${segment.id}`, { segment: { content } });
      result.updated++;
    }
  }
  const missing = [...expected].filter(([id]) => !seen.has(id)).map(([, content]) => ({ content }));
  if (missing.length > 0) {
    await request("POST", path, { segments: missing });
    result.added = missing.length;
  }
  return result;
}

// 続けて提出されたとき、同じドキュメントを同時に直さないよう、1つずつ順番に行う
let queue: Promise<unknown> = Promise.resolve();

/** 日報を出したあとの同期。失敗しても日報の保存は取り消さず、記録だけ残す（knowledge:syncで後から直せる） */
export function syncAfterSave(db: Db, key: DocumentKey): Promise<void> {
  const run = async () => {
    const request = knowledgeRequest();
    if (!request) return;
    try {
      await syncDocument(request, process.env.DIFY_DATASET_ID || (await findDataset(request)), db, key);
    } catch (error) {
      console.error(`ナレッジに同期できませんでした（${key.memberId} ${key.month}）：${(error as Error).message}`);
    }
  };
  const next = queue.then(run);
  queue = next;
  return next;
}
