import assert from "node:assert/strict";
import { test } from "node:test";
import { openDb } from "../db/client.ts";
import { createReport, findReport, updateReport } from "../db/queries.ts";
import { resetDb } from "../db/seed.ts";
import type { ReportInput } from "../report-input.ts";
import type { DifyRequest } from "./client.ts";
import { findDataset, reportChunk, reportIdOf, syncDocument } from "./knowledge.ts";

/** メモリの中だけで動く、Difyのナレッジの代わり */
function fakeDify() {
  const datasets: { id: string; name: string }[] = [];
  const documents: { id: string; name: string; segments: { id: string; content: string }[] }[] = [];
  const fields: { id: string; name: string }[] = [];
  const metadata: Record<string, unknown>[] = [];
  const writes: string[] = [];
  let n = 0;
  const segment = (content: string) => ({ id: `s${++n}`, content });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- 送られる中身は口ごとに違うため
  const handle = (method: string, path: string, body: any): unknown => {
    const [url] = path.split("?");
    const parts = url!.split("/").slice(1);
    if (method !== "GET") writes.push(`${method} ${parts.at(-1)}`);
    if (url === "/datasets") {
      if (method === "GET") return { data: datasets, has_more: false };
      datasets.push({ id: "ds", name: body.name });
      return datasets.at(-1);
    }
    if (url!.endsWith("/create-by-text")) {
      const doc = { id: `d${++n}`, name: body.name, segments: body.text.split(body.process_rule.rules.segmentation.separator).map((t: string) => segment(t.trim())) };
      documents.push(doc);
      return { batch: "b", document: { id: doc.id } };
    }
    if (url!.endsWith("/indexing-status")) return { data: [{ indexing_status: "completed", error: null }] };
    if (url === "/datasets/ds/metadata") {
      if (method === "GET") return { doc_metadata: fields };
      fields.push({ id: `f${++n}`, name: body.name });
      return fields.at(-1);
    }
    if (url === "/datasets/ds/documents/metadata") return metadata.push(...body.operation_data);
    if (url === "/datasets/ds/documents") return { data: documents, has_more: false };
    const doc = documents.find((d) => d.id === parts[3])!;
    if (method === "GET") return { data: [...doc.segments], has_more: false };
    if (method === "DELETE") return void (doc.segments = doc.segments.filter((s) => s.id !== parts[5]));
    if (parts[5]) return void (doc.segments.find((s) => s.id === parts[5])!.content = body.segment.content);
    return void doc.segments.push(...body.segments.map((s: { content: string }) => segment(s.content)));
  };
  const request: DifyRequest = async <T>(method: string, path: string, body?: unknown) => handle(method, path, body) as T;
  return { request, documents, metadata, writes };
}

const input: ReportInput = {
  reportDate: "2026-12-21",
  note: "",
  activities: [{ activityType: "既存フォロー", customerId: "c01", dealId: null, content: "定期訪問\n\n問題なし", customerSaid: "助かる", nextAction: "" }],
};

test("チャンクの先頭に、日報ID・日付・担当者・訪問先が入る", () => {
  const db = openDb(":memory:");
  resetDb(db);
  const id = createReport(db, "m1", input, "2026-12-21T18:00:00+09:00");
  const chunk = reportChunk(findReport(db, id)!);
  assert.equal(
    chunk,
    `日報ID:${id} 2026-12-21 担当者：川村 真理子 訪問先：サンプル精機\n■サンプル精機（既存フォロー）\n定期訪問\n問題なし\n顧客に言われたこと：助かる`,
  );
  assert.equal(reportIdOf(chunk), id);
});

test("初回は作り、2回目は何もせず、追加・書き直し・db:resetのあとは違いだけを直す", async () => {
  const db = openDb(":memory:");
  resetDb(db);
  const dify = fakeDify();
  const datasetId = await findDataset(dify.request, true);
  const key = { memberId: "m1", month: "2026-12" };
  const sync = () => syncDocument(dify.request, datasetId, db, key, { pollMs: 0 });

  const first = await sync();
  assert.ok(first.created > 10);
  assert.equal(dify.documents[0]!.segments.length, first.created);
  const values = (dify.metadata[0]!.metadata_list as { value: string }[]).map((m) => m.value);
  assert.deepEqual(values, ["川村 真理子", "2026-12"]);

  dify.writes.length = 0;
  await sync();
  assert.deepEqual(dify.writes, []);

  const id = createReport(db, "m1", input, "2026-12-21T18:00:00+09:00");
  assert.equal((await sync()).added, 1);
  updateReport(db, id, { ...input, note: "追記" }, "2026-12-21T19:00:00+09:00");
  assert.equal((await sync()).updated, 1);
  assert.match(dify.documents[0]!.segments.at(-1)!.content, /所感：追記/);

  resetDb(db);
  assert.equal((await sync()).deleted, 1);
  assert.equal(dify.documents[0]!.segments.length, first.created);
});

test("ナレッジがないときは、作らずに理由を伝える", async () => {
  await assert.rejects(findDataset(fakeDify().request), /knowledge:sync/);
});
