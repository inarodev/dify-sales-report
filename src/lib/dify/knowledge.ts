// 日報をDifyのナレッジに同期する。
// ドキュメントは「担当者×月」で1つ、日報1件が1チャンク（無料プランはドキュメントが50件までのため）。
// どこまで登録したかはDBに持たず、ナレッジの中身と毎回見比べて、違うところだけを直す
import { type Db } from "@/lib/db/client";
import { listMembers, listReports, type Report } from "@/lib/db/queries";
import {
  type DifyError,
  difyRequest,
  type DifyRequest,
} from "@/lib/dify/client";

export const DATASET_NAME = "営業日報";
const EMBEDDING = {
  provider: "langgenius/gemini/google",
  model: "gemini-embedding-001",
};
/** ドキュメントを作るとき、日報の区切りに入れる印。チャンクには残らない */
const SEPARATOR = "=====日報の区切り=====";
const METADATA_FIELDS = ["member", "month"] as const;

/** 無料プランの1分あたりの上限（403）や、索引の作成中（400）は、待てば通る */
const canRetry = (e: DifyError) =>
  e.status === 429 ||
  e.status === 503 ||
  e.code === "invalid_action" ||
  (e.status === 403 && /rate limit/i.test(e.message));

export function knowledgeRequest(
  env: NodeJS.ProcessEnv = process.env,
): DifyRequest | null {
  const apiKey = env.DIFY_DATASET_API_KEY;
  if (!apiKey) return null;
  return difyRequest({
    apiKey,
    baseUrl: env.DIFY_API_BASE_URL,
    retryWaitsMs: [10_000, 30_000, 60_000],
    shouldRetry: canRetry,
  });
}

// ---- 日報をチャンクの文章にする ----

/** 日報1件の文章。先頭の行に、AIが根拠として示すための情報を入れる。dealIdsなら、案件のIDも付ける */
export function reportChunk(report: Report, { dealIds = false } = {}): string {
  const customers = [
    ...new Set(
      report.activities.map((a) => a.customer_name).filter((n) => n !== null),
    ),
  ];
  const lines = [
    `日報ID:${report.id} ${report.report_date} 担当者：${report.member_name} 訪問先：${customers.join("、") || "なし"}`,
  ];
  for (const a of report.activities) {
    const deal = a.deal_title
      ? `／案件：${dealIds ? `${a.deal_id} ` : ""}${a.deal_kind}・${a.deal_title}`
      : "";
    lines.push(
      `■${a.customer_name ?? "社内"}（${a.activity_type}${deal}）`,
      a.content,
    );
    if (a.customer_said) lines.push(`顧客に言われたこと：${a.customer_said}`);
    if (a.next_action) lines.push(`次のアクション：${a.next_action}`);
  }
  if (report.note) lines.push(`所感：${report.note}`);
  // 空行があると、Difyの整形で中身が変わって見比べられなくなるので詰める
  return lines
    .join("\n")
    .replaceAll(SEPARATOR, "")
    .replace(/\n\s*\n/g, "\n")
    .trim();
}

export type DocumentKey = { memberId: string; month: string };
export const documentName = (memberName: string, month: string) =>
  `${month} ${memberName}`;

// ---- DifyのナレッジAPI ----

type Segment = { id: string; content: string };
type Page<T> = { data: T[]; has_more: boolean };

async function listAll<T>(request: DifyRequest, path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const res = await request<Page<T>>(
      "GET",
      `${path}${path.includes("?") ? "&" : "?"}page=${page}&limit=100`,
    );
    items.push(...res.data);
    if (!res.has_more) return items;
  }
}

/** ナレッジのIDを名前から探す。createなら、なければ作る */
export async function findDataset(
  request: DifyRequest,
  create = false,
): Promise<string> {
  const datasets = await listAll<{ id: string; name: string }>(
    request,
    `/datasets?keyword=${encodeURIComponent(DATASET_NAME)}`,
  );
  const found = datasets.find((d) => d.name === DATASET_NAME);
  if (found) return found.id;
  if (!create)
    throw new Error(
      `Difyにナレッジ「${DATASET_NAME}」がありません（npm run knowledge:sync で作れます）`,
    );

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
        vector_setting: {
          vector_weight: 0.6,
          embedding_provider_name: EMBEDDING.provider,
          embedding_model_name: EMBEDDING.model,
        },
        keyword_setting: { keyword_weight: 0.4 },
      },
      top_k: 8,
      score_threshold_enabled: false,
    },
  });
  return created.id;
}

/** ドキュメントに担当者と月を付ける。チャットで「先月の川村さん」などと絞り込むため */
async function setMetadata(
  request: DifyRequest,
  datasetId: string,
  documentId: string,
  values: Record<string, string>,
) {
  const path = `/datasets/${datasetId}/metadata`;
  const { doc_metadata } = await request<{
    doc_metadata: { id: string; name: string }[];
  }>("GET", path);
  const list = [];
  for (const name of METADATA_FIELDS) {
    const field =
      doc_metadata.find((f) => f.name === name) ??
      (await request<{ id: string }>("POST", path, { type: "string", name }));
    list.push({ id: field.id, name, value: values[name] });
  }
  await request("POST", `/datasets/${datasetId}/documents/metadata`, {
    operation_data: [{ document_id: documentId, metadata_list: list }],
  });
}

/** ドキュメントを作る。documentIdがあれば、そのドキュメントの中身を丸ごと差し替える */
async function writeDocument(
  request: DifyRequest,
  datasetId: string,
  {
    documentId,
    name,
    chunks,
    pollMs,
  }: { documentId?: string; name: string; chunks: string[]; pollMs: number },
): Promise<string> {
  const path = documentId
    ? `documents/${documentId}/update-by-text`
    : "document/create-by-text";
  const { batch, document } = await request<{
    batch: string;
    document: { id: string };
  }>("POST", `/datasets/${datasetId}/${path}`, {
    name,
    text: chunks.join(`\n${SEPARATOR}\n`),
    ...(documentId ? {} : { indexing_technique: "high_quality" }),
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
        segmentation: {
          separator: SEPARATOR,
          max_tokens: 4000,
          chunk_overlap: 0,
        },
      },
    },
  });
  // 索引の作成は裏で進むので、終わるまで見に行く
  for (let i = 0; i < 60; i++) {
    const { data } = await request<{
      data: { indexing_status: string; error: string | null }[];
    }>("GET", `/datasets/${datasetId}/documents/${batch}/indexing-status`);
    if (data[0]?.indexing_status === "completed") return document.id;
    if (data[0]?.indexing_status === "error")
      throw new Error(`「${name}」の索引を作れませんでした：${data[0].error}`);
    await new Promise((r) => setTimeout(r, pollMs));
  }
  throw new Error(`「${name}」の索引の作成が終わりません`);
}

/** changedは、中身を書き込んだか。reportsは、そのドキュメントに入っている日報の数 */
export type SyncResult = { name: string; changed: boolean; reports: number };

/**
 * 1つのドキュメント（担当者×月）を、DBの日報と同じ中身にする。
 * Difyの無料プランではチャンクを1つずつ足せない（403になる）ので、違いがあればドキュメントを丸ごと差し替える
 */
export async function syncDocument(
  request: DifyRequest,
  datasetId: string,
  db: Db,
  key: DocumentKey,
  { pollMs = 3_000 } = {},
): Promise<SyncResult> {
  const member = listMembers(db).find((m) => m.id === key.memberId)!;
  const reports = listReports(
    db,
    { memberId: key.memberId, from: `${key.month}-01`, to: `${key.month}-31` },
    { limit: 100, offset: 0 },
  );
  const chunks = reports.reverse().map((r) => reportChunk(r));
  const name = documentName(member.name, key.month);

  const documents = await listAll<{ id: string; name: string }>(
    request,
    `/datasets/${datasetId}/documents`,
  );
  const existing = documents.find((d) => d.name === name);
  if (existing) {
    const segments = await listAll<Segment>(
      request,
      `/datasets/${datasetId}/documents/${existing.id}/segments`,
    );
    const current = segments.map((s) => s.content.trim()).sort();
    if (JSON.stringify(current) === JSON.stringify(chunks.toSorted()))
      return { name, changed: false, reports: chunks.length };
  }
  if (chunks.length === 0) {
    if (existing)
      await request(
        "DELETE",
        `/datasets/${datasetId}/documents/${existing.id}`,
      );
    return { name, changed: existing !== undefined, reports: 0 };
  }
  const documentId = await writeDocument(request, datasetId, {
    ...(existing ? { documentId: existing.id } : {}),
    name,
    chunks,
    pollMs,
  });
  await setMetadata(request, datasetId, documentId, {
    member: member.name,
    month: key.month,
  });
  return { name, changed: true, reports: chunks.length };
}

// 続けて提出されたとき、同じドキュメントを同時に直さないよう、1つずつ順番に行う
let queue: Promise<unknown> = Promise.resolve();

/** 日報を出したあとの同期。失敗しても日報の保存は取り消さず、記録だけ残す（knowledge:syncで後から直せる） */
export function syncAfterSave(db: Db, key: DocumentKey): Promise<void> {
  const run = async () => {
    const request = knowledgeRequest();
    if (!request) return;
    try {
      await syncDocument(
        request,
        process.env.DIFY_DATASET_ID || (await findDataset(request)),
        db,
        key,
      );
    } catch (error) {
      console.error(
        `ナレッジに同期できませんでした（${key.memberId} ${key.month}）：${(error as Error).message}`,
      );
    }
  };
  const next = queue.then(run);
  queue = next;
  return next;
}
