import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { openDb } from "@/lib/db/client";
import { createReport, findReport, updateReport } from "@/lib/db/queries";
import { resetDb } from "@/lib/db/seed";
import type { ReportInput } from "@/lib/report-input";
import type { DifyRequest } from "@/lib/dify/client";
import {
  findDataset,
  knowledgeRequest,
  reportChunk,
  syncAfterSave,
  syncDocument,
} from "@/lib/dify/knowledge";

/** メモリの中だけで動く、Difyのナレッジの代わり */
function fakeDify() {
  const datasets: { id: string; name: string }[] = [];
  const documents: {
    id: string;
    name: string;
    segments: { id: string; content: string }[];
  }[] = [];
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
    const split = () =>
      body.text
        .split(body.process_rule.rules.segmentation.separator)
        .map((t: string) => segment(t.trim()));
    if (url!.endsWith("/create-by-text")) {
      const doc = { id: `d${++n}`, name: body.name, segments: split() };
      documents.push(doc);
      return { batch: "b", document: { id: doc.id } };
    }
    if (url!.endsWith("/update-by-text")) {
      const doc = documents.find((d) => d.id === parts[3])!;
      doc.segments = split();
      return { batch: "b", document: { id: doc.id } };
    }
    if (url!.endsWith("/indexing-status"))
      return { data: [{ indexing_status: "completed", error: null }] };
    if (url === "/datasets/ds/metadata") {
      if (method === "GET") return { doc_metadata: fields };
      fields.push({ id: `f${++n}`, name: body.name });
      return fields.at(-1);
    }
    if (url === "/datasets/ds/documents/metadata")
      return metadata.push(...body.operation_data);
    if (url === "/datasets/ds/documents")
      return { data: documents, has_more: false };
    if (method === "DELETE" && parts.length === 4)
      return void documents.splice(
        documents.findIndex((d) => d.id === parts[3]),
        1,
      );
    // 無料プランでは、チャンクを1つずつ書き込むと403になる
    if (method !== "GET") throw new Error("403");
    return {
      data: [...documents.find((d) => d.id === parts[3])!.segments],
      has_more: false,
    };
  };
  const request: DifyRequest = async <T>(
    method: string,
    path: string,
    body?: unknown,
  ) => handle(method, path, body) as T;
  return { request, documents, metadata, writes };
}

const input: ReportInput = {
  reportDate: "2026-12-21",
  note: "",
  activities: [
    {
      activityType: "既存フォロー",
      customerId: "c01",
      dealId: null,
      content: "定期訪問\n\n問題なし",
      customerSaid: "助かる",
      nextAction: "",
    },
  ],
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
});

test("初回は作り、2回目は何もせず、違いがあればドキュメントを差し替える", async () => {
  const db = openDb(":memory:");
  resetDb(db);
  const dify = fakeDify();
  const datasetId = await findDataset(dify.request, true);
  const sync = (month = "2026-12") =>
    syncDocument(
      dify.request,
      datasetId,
      db,
      { memberId: "m1", month },
      { pollMs: 0 },
    );
  const chunks = () => dify.documents[0]!.segments.map((s) => s.content);

  const first = await sync();
  assert.ok(first.changed && first.reports > 10);
  assert.equal(chunks().length, first.reports);
  const values = (dify.metadata[0]!.metadata_list as { value: string }[]).map(
    (m) => m.value,
  );
  assert.deepEqual(values, ["川村 真理子", "2026-12"]);

  dify.writes.length = 0;
  assert.equal((await sync()).changed, false);
  assert.deepEqual(dify.writes, []);

  const id = createReport(db, "m1", input, "2026-12-21T18:00:00+09:00");
  assert.equal((await sync()).reports, first.reports + 1);
  updateReport(db, id, { ...input, note: "追記" }, "2026-12-21T19:00:00+09:00");
  assert.ok((await sync()).changed);
  assert.match(chunks().at(-1)!, /所感：追記/);
  assert.equal(dify.documents.length, 1);

  // db:resetのあとは、足した日報が消える
  resetDb(db);
  await sync();
  assert.equal(chunks().length, first.reports);
});

test("DBに日報がなくなった月のドキュメントは消す", async () => {
  const db = openDb(":memory:");
  resetDb(db);
  const dify = fakeDify();
  const datasetId = await findDataset(dify.request, true);
  const sync = () =>
    syncDocument(
      dify.request,
      datasetId,
      db,
      { memberId: "m1", month: "2027-01" },
      { pollMs: 0 },
    );
  assert.equal((await sync()).changed, false);
  createReport(
    db,
    "m1",
    { ...input, reportDate: "2027-01-04" },
    "2027-01-04T18:00:00+09:00",
  );
  await sync();
  assert.equal(dify.documents.length, 1);
  resetDb(db);
  await sync();
  assert.equal(dify.documents.length, 0);
});

test("ナレッジがないときは、作らずに理由を伝える", async () => {
  await assert.rejects(findDataset(fakeDify().request), /knowledge:sync/);
});

/** やり直しの待ち時間（10秒〜60秒）を、実際には待たずに進める */
async function skipWaits<T>(t: TestContext, promise: Promise<T>): Promise<T> {
  let done = false;
  const finish = () => void (done = true);
  promise.then(finish, finish);
  while (!done) {
    await new Promise((r) => setImmediate(r));
    t.mock.timers.tick(60_000);
  }
  return promise;
}

test("無料プランの上限と索引の作成中は3回までやり直し、権限のエラーはやり直さない", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let reply = { status: 0, body: "" };
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(reply.body, { status: reply.status }),
  );
  const request = knowledgeRequest({
    ...process.env,
    DIFY_DATASET_API_KEY: "k",
  })!;
  const countCalls = async (status: number, body: object) => {
    reply = { status, body: JSON.stringify(body) };
    fetch.mock.resetCalls();
    await assert.rejects(skipWaits(t, request("GET", "/datasets")), { status });
    return fetch.mock.callCount();
  };
  assert.equal(
    await countCalls(403, {
      code: "forbidden",
      message: "Rate limit exceeded",
    }),
    4,
  );
  assert.equal(
    await countCalls(400, { code: "invalid_action", message: "indexing" }),
    4,
  );
  assert.equal(await countCalls(429, {}), 4);
  assert.equal(
    await countCalls(403, { code: "forbidden", message: "no permission" }),
    1,
  );
  assert.equal(
    await countCalls(400, { code: "invalid_param", message: "x" }),
    1,
  );
});

/** 環境変数を、テストの間だけ変える */
function setEnv(t: TestContext, values: Record<string, string>) {
  const before = { ...process.env };
  t.after(() => {
    process.env = before;
  });
  process.env = { ...before, ...values };
}

test("ナレッジのキーがなければ、日報を出しても同期しない", async (t) => {
  setEnv(t, { DIFY_DATASET_API_KEY: "" });
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("{}"),
  );
  await syncAfterSave(openDb(":memory:"), { memberId: "m1", month: "2026-12" });
  assert.equal(fetch.mock.callCount(), 0);
});

test("同期に失敗しても、記録を残すだけで止まらず、次の同期も動く。記録にキーは出さない", async (t) => {
  setEnv(t, { DIFY_DATASET_API_KEY: "secret-key", DIFY_DATASET_ID: "ds" });
  const db = openDb(":memory:");
  resetDb(db);
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("だめ", { status: 401 }),
  );
  const log = t.mock.method(console, "error", () => {});
  await Promise.all([
    syncAfterSave(db, { memberId: "m1", month: "2026-11" }),
    syncAfterSave(db, { memberId: "m2", month: "2026-12" }),
  ]);
  const messages = log.mock.calls.map((c) => String(c.arguments[0]));
  assert.equal(fetch.mock.callCount(), 2);
  assert.match(messages[0]!, /m1 2026-11.*401/);
  assert.match(messages[1]!, /m2 2026-12.*401/);
  assert.doesNotMatch(messages.join(), /secret-key/);
});
