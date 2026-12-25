// DifyのナレッジAPIのうち、ナレッジ全体の呼び出し
import "server-only";
import { z } from "zod";
import { findDifyConfig } from "@/config/env";
import { type DifyError, difyRequest } from "@/lib/dify/client";
import { createdSchema, metadataSchema, namedSchema } from "@/schemas/dify";
import type { DifyRequest } from "@/types/dify";

const DATASET_NAME = "営業日報";
/** 言葉の意味を比べるモデル。チャットフローの検索でも、同じものを使う */
export const EMBEDDING = {
  provider: "langgenius/gemini/google",
  model: "gemini-embedding-001",
};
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

/** ページに分かれた一覧を、最後まで取る */
export async function listAll<T>(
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
      `Difyにナレッジ「${DATASET_NAME}」がありません（npm run knowledge:syncで作れます）`,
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

export async function listMetadataFields(
  request: DifyRequest,
  datasetId: string,
) {
  const path = `/datasets/${datasetId}/metadata`;
  return (await request(metadataSchema, "GET", path)).doc_metadata;
}
