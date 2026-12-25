// DifyのナレッジAPIのうち、ドキュメントの呼び出し
import "server-only";
import { z } from "zod";
import { REPORT_SEPARATOR } from "@/lib/ai/report-text";
import { listAll, listMetadataFields } from "@/lib/dify/knowledge-api";
import {
  createdSchema,
  indexingStatusSchema,
  namedSchema,
  segmentSchema,
  writtenDocumentSchema,
} from "@/schemas/dify";
import type { DifyRequest } from "@/types/dify";

const METADATA_FIELDS = ["member", "month"] as const;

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
