// DifyのナレッジAPIの呼び出し
import "server-only";
import { z } from "zod";
import { findDifyConfig } from "@/config/env";
import { REPORT_SEPARATOR } from "@/lib/ai/report-text";
import { type DifyError, difyRequest } from "@/lib/dify/client";
import {
  createdSchema,
  indexingStatusSchema,
  metadataSchema,
  namedSchema,
  segmentSchema,
  writtenDocumentSchema,
} from "@/schemas/dify";
import type { DifyRequest } from "@/types/dify";

const DATASET_NAME = "営業日報";
/** 言葉の意味を比べるモデル。チャットフローの検索でも、同じものを使う */
export const EMBEDDING = {
  provider: "langgenius/gemini/google",
  model: "gemini-embedding-001",
};
const METADATA_FIELDS = ["member", "month"] as const;
const RETRY_WAITS_MS = [10_000, 30_000, 60_000];

/** 無料プランの1分あたりの上限（403）や、索引の作成中（400）は、待てば通る */
function shouldRetry(error: DifyError): boolean {
  return (
    error.status === 429 ||
    error.status === 503 ||
    error.code === "invalid_action" ||
    (error.status === 403 && /rate limit/i.test(error.message))
  );
}

/** ナレッジのキーがなければnull。同期せずに進める */
export function knowledgeRequest(
  env: NodeJS.ProcessEnv = process.env,
): DifyRequest | null {
  const config = findDifyConfig("DIFY_DATASET_API_KEY", env);
  if (!config) return null;
  return difyRequest(config, { retryWaitsMs: RETRY_WAITS_MS, shouldRetry });
}

async function listAll<T>(
  request: DifyRequest,
  itemSchema: z.ZodType<T>,
  path: string,
): Promise<T[]> {
  const pageSchema = z.object({
    data: z.array(itemSchema),
    has_more: z.boolean(),
  });
  const separator = path.includes("?") ? "&" : "?";
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const { data, has_more } = await request(
      pageSchema,
      "GET",
      `${path}${separator}page=${page}&limit=100`,
    );
    items.push(...data);
    if (!has_more) return items;
  }
}

/** ナレッジのIDを名前から探す。canCreateなら、なければ作る */
export async function findDataset(
  request: DifyRequest,
  { canCreate = false } = {},
): Promise<string> {
  const datasets = await listAll(
    request,
    namedSchema,
    `/datasets?keyword=${encodeURIComponent(DATASET_NAME)}`,
  );
  const found = datasets.find((d) => d.name === DATASET_NAME);
  if (found) return found.id;
  if (!canCreate) {
    throw new Error(
      `Difyにナレッジ「${DATASET_NAME}」がありません（npm run knowledge:sync で作れます）`,
    );
  }

  const created = await request(createdSchema, "POST", "/datasets", {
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

export async function listDocuments(request: DifyRequest, datasetId: string) {
  return listAll(request, namedSchema, `/datasets/${datasetId}/documents`);
}

export async function listSegments(
  request: DifyRequest,
  datasetId: string,
  documentId: string,
) {
  return listAll(
    request,
    segmentSchema,
    `/datasets/${datasetId}/documents/${documentId}/segments`,
  );
}

export async function deleteDocument(
  request: DifyRequest,
  datasetId: string,
  documentId: string,
) {
  await request(
    z.unknown(),
    "DELETE",
    `/datasets/${datasetId}/documents/${documentId}`,
  );
}

export async function listMetadataFields(
  request: DifyRequest,
  datasetId: string,
) {
  const path = `/datasets/${datasetId}/metadata`;
  return (await request(metadataSchema, "GET", path)).doc_metadata;
}

type Metadata = Record<(typeof METADATA_FIELDS)[number], string>;

/** ドキュメントに担当者と月を付ける。チャットで「先月の川村さん」などと絞り込むため */
export async function setMetadata(
  request: DifyRequest,
  datasetId: string,
  documentId: string,
  values: Metadata,
) {
  const fields = await listMetadataFields(request, datasetId);
  const metadataList = [];
  for (const name of METADATA_FIELDS) {
    const field =
      fields.find((f) => f.name === name) ??
      (await request(createdSchema, "POST", `/datasets/${datasetId}/metadata`, {
        type: "string",
        name,
      }));
    metadataList.push({ id: field.id, name, value: values[name] });
  }
  await request(
    z.unknown(),
    "POST",
    `/datasets/${datasetId}/documents/metadata`,
    {
      operation_data: [
        { document_id: documentId, metadata_list: metadataList },
      ],
    },
  );
}

type DocumentContent = {
  /** あれば、そのドキュメントの中身を丸ごと差し替える */
  documentId?: string;
  name: string;
  chunks: string[];
  /** 索引ができたかを見に行く間隔 */
  pollMs: number;
};

export async function writeDocument(
  request: DifyRequest,
  datasetId: string,
  { documentId, name, chunks, pollMs }: DocumentContent,
): Promise<string> {
  const path = documentId
    ? `documents/${documentId}/update-by-text`
    : "document/create-by-text";
  const { batch, document } = await request(
    writtenDocumentSchema,
    "POST",
    `/datasets/${datasetId}/${path}`,
    {
      name,
      text: chunks.join(`\n${REPORT_SEPARATOR}\n`),
      ...(!documentId && { indexing_technique: "high_quality" }),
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
            separator: REPORT_SEPARATOR,
            max_tokens: 4000,
            chunk_overlap: 0,
          },
        },
      },
    },
  );
  // 索引の作成は裏で進むので、終わるまで見に行く
  for (let i = 0; i < 60; i++) {
    const { data } = await request(
      indexingStatusSchema,
      "GET",
      `/datasets/${datasetId}/documents/${batch}/indexing-status`,
    );
    const status = data.at(0);
    if (status?.indexing_status === "completed") return document.id;
    if (status?.indexing_status === "error") {
      throw new Error(`「${name}」の索引を作れませんでした：${status.error}`);
    }
    await new Promise((r) => setTimeout(r, pollMs));
  }
  throw new Error(`「${name}」の索引の作成が終わりません`);
}
