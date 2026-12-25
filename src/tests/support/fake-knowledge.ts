import { z } from "zod";
import { present } from "@/tests/support/present";
import type { DifyRequest } from "@/types/dify";

type Named = { id: string; name: string };
type Document = Named & { segments: { id: string; content: string }[] };

const nameSchema = z.object({ name: z.string() });

const documentSchema = z.object({
  name: z.string(),
  text: z.string(),
  process_rule: z.object({
    rules: z.object({ segmentation: z.object({ separator: z.string() }) }),
  }),
});

const metadataSchema = z.object({
  operation_data: z.array(
    z.object({ metadata_list: z.array(z.object({ value: z.string() })) }),
  ),
});

/** メモリの中だけで動く、Difyのナレッジの代わり */
export function fakeKnowledge() {
  const datasets: Named[] = [];
  const documents: Document[] = [];
  const fields: Named[] = [];
  /** ドキュメントに付けた、担当者と月 */
  const metadata: string[][] = [];
  const writes: string[] = [];
  let count = 0;
  const nextId = (prefix: string) => `${prefix}${++count}`;

  const readDocument = (body: unknown) => {
    const { name, text, process_rule } = documentSchema.parse(body);
    const { separator } = process_rule.rules.segmentation;
    const segments = text
      .split(separator)
      .map((content) => ({ id: nextId("s"), content: content.trim() }));
    return { name, segments };
  };
  const findDocument = (id: string) =>
    present(documents.find((d) => d.id === id));

  const handle = (method: string, path: string, body: unknown): unknown => {
    const [url] = path.split("?");
    // "/datasets/ds/documents/d1/..."のd1
    const documentId = url.split("/")[4];
    if (method !== "GET") writes.push(`${method} ${url.split("/").at(-1)}`);

    if (url === "/datasets") {
      if (method === "GET") return { data: datasets, has_more: false };
      datasets.push({ id: "ds", ...nameSchema.parse(body) });
      return datasets.at(-1);
    }
    if (url.endsWith("/create-by-text")) {
      const document = { id: nextId("d"), ...readDocument(body) };
      documents.push(document);
      return { batch: "b", document };
    }
    if (url.endsWith("/update-by-text")) {
      const document = findDocument(documentId);
      document.segments = readDocument(body).segments;
      return { batch: "b", document };
    }
    if (url.endsWith("/indexing-status")) {
      return { data: [{ indexing_status: "completed", error: null }] };
    }
    if (url === "/datasets/ds/metadata") {
      if (method === "GET") return { doc_metadata: fields };
      fields.push({ id: nextId("f"), ...nameSchema.parse(body) });
      return fields.at(-1);
    }
    if (url === "/datasets/ds/documents/metadata") {
      const { operation_data } = metadataSchema.parse(body);
      metadata.push(
        ...operation_data.map((o) => o.metadata_list.map((m) => m.value)),
      );
      return {};
    }
    if (url === "/datasets/ds/documents") {
      return { data: documents, has_more: false };
    }
    if (method === "DELETE" && url.endsWith(`/${documentId}`)) {
      documents.splice(documents.indexOf(findDocument(documentId)), 1);
      return undefined;
    }
    // 無料プランでは、チャンクを1つずつ書き込むと403になる
    if (method !== "GET") throw new Error("403");
    return { data: findDocument(documentId).segments, has_more: false };
  };

  const request: DifyRequest = async (schema, method, path, body) =>
    schema.parse(handle(method, path, body));
  return { request, documents, metadata, writes };
}
