import { z } from "zod";

export const difyErrorSchema = z.object({
  code: z.string().optional(),
  message: z.string().optional(),
});

/** ワークフローの終わりに届く結果。outputsの中身は、頼んだことごとのスキーマで確かめる */
export const workflowResultSchema = z.object({
  status: z.string(),
  error: z.string().nullish(),
  outputs: z.record(z.string(), z.unknown()).nullish(),
});

/** ストリーミングで届くイベントのうち、使う項目だけ */
export const difyEventSchema = z.object({
  event: z.string(),
  message: z.string().optional(),
  conversation_id: z.string().optional(),
  answer: z.string().optional(),
  data: z.unknown().optional(),
});
export type DifyEvent = z.infer<typeof difyEventSchema>;

// ---- ナレッジAPI ----

export const createdSchema = z.object({ id: z.string() });

export const namedSchema = z.object({ id: z.string(), name: z.string() });

export const segmentSchema = z.object({ id: z.string(), content: z.string() });

export const metadataSchema = z.object({ doc_metadata: z.array(namedSchema) });

export const writtenDocumentSchema = z.object({
  batch: z.string(),
  document: createdSchema,
});

export const indexingStatusSchema = z.object({
  data: z.array(
    z.object({ indexing_status: z.string(), error: z.string().nullish() }),
  ),
});
