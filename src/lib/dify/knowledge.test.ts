import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { reportText } from "@/lib/ai/report-text";
import { openDb } from "@/lib/db/client";
import { createReport, updateReport } from "@/lib/db/report-store";
import { resetDb } from "@/lib/db/seed";
import { syncAfterSave, syncDocument } from "@/lib/dify/knowledge";
import { findDataset, knowledgeRequest } from "@/lib/dify/knowledge-api";
import { findReport } from "@/queries/report";
import { createdSchema } from "@/schemas/dify";
import type { ReportInput } from "@/schemas/report";
import { seededDb } from "@/tests/support/db";
import { fakeKnowledge } from "@/tests/support/fake-knowledge";
import { mockFetch } from "@/tests/support/fetch";
import { present } from "@/tests/support/present";

const INPUT: ReportInput = {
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
  const db = seededDb();
  const id = createReport(db, "m1", INPUT, "2026-12-21T18:00:00+09:00");
  const chunk = reportText(present(findReport(db, id)));
  assert.equal(
    chunk,
    `日報ID:${id} 2026-12-21 担当者：川村 真理子 訪問先：サンプル精機\n■サンプル精機（既存フォロー）\n定期訪問\n問題なし\n顧客に言われたこと：助かる`,
  );
});

test("初回は作り、2回目は何もせず、違いがあればドキュメントを差し替える", async () => {
  const db = seededDb();
  const dify = fakeKnowledge();
  const datasetId = await findDataset(dify.request, { canCreate: true });
  const sync = (month = "2026-12") =>
    syncDocument(
      db,
      { memberId: "m1", month },
      { request: dify.request, datasetId, pollMs: 0 },
    );
  const chunks = () => dify.documents[0].segments.map((s) => s.content);

  const first = await sync();
  assert.ok(first.isChanged && first.reportCount > 10);
  assert.equal(chunks().length, first.reportCount);
  assert.deepEqual(dify.metadata, [["川村 真理子", "2026-12"]]);

  dify.writes.length = 0;
  assert.equal((await sync()).isChanged, false);
  assert.deepEqual(dify.writes, []);

  const id = createReport(db, "m1", INPUT, "2026-12-21T18:00:00+09:00");
  assert.equal((await sync()).reportCount, first.reportCount + 1);
  updateReport(db, id, { ...INPUT, note: "追記" }, "2026-12-21T19:00:00+09:00");
  assert.ok((await sync()).isChanged);
  assert.match(chunks().at(-1) ?? "", /所感：追記/);
  assert.equal(dify.documents.length, 1);

  // db:resetのあとは、足した日報が消える
  resetDb(db);
  await sync();
  assert.equal(chunks().length, first.reportCount);
});

test("DBに日報がなくなった月のドキュメントは消す", async () => {
  const db = seededDb();
  const dify = fakeKnowledge();
  const datasetId = await findDataset(dify.request, { canCreate: true });
  const sync = () =>
    syncDocument(
      db,
      { memberId: "m1", month: "2027-01" },
      { request: dify.request, datasetId, pollMs: 0 },
    );
  assert.equal((await sync()).isChanged, false);
  createReport(
    db,
    "m1",
    { ...INPUT, reportDate: "2027-01-04" },
    "2027-01-04T18:00:00+09:00",
  );
  await sync();
  assert.equal(dify.documents.length, 1);
  resetDb(db);
  await sync();
  assert.equal(dify.documents.length, 0);
});

test("ナレッジがないときは、作らずに理由を伝える", async () => {
  await assert.rejects(findDataset(fakeKnowledge().request), /knowledge:sync/);
});

/** やり直しの待ち時間（10秒〜60秒）を、実際には待たずに進める */
async function skipWaits<T>(t: TestContext, promise: Promise<T>): Promise<T> {
  let isDone = false;
  const finish = () => {
    isDone = true;
  };
  promise.then(finish, finish);
  while (!isDone) {
    await new Promise((r) => setImmediate(r));
    t.mock.timers.tick(60_000);
  }
  return promise;
}

test("無料プランの上限と索引の作成中は3回までやり直し、権限のエラーはやり直さない", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let reply = { status: 0, body: "" };
  const calls = mockFetch(
    t,
    () => new Response(reply.body, { status: reply.status }),
  );
  const request = present(
    knowledgeRequest({ ...process.env, DIFY_DATASET_API_KEY: "k" }),
  );
  const countCalls = async (status: number, body: object) => {
    reply = { status, body: JSON.stringify(body) };
    calls.length = 0;
    await assert.rejects(
      skipWaits(t, request(createdSchema, "GET", "/datasets")),
      { status },
    );
    return calls.length;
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
  const calls = mockFetch(t, () => new Response("{}"));
  await syncAfterSave(openDb(":memory:"), { memberId: "m1", month: "2026-12" });
  assert.equal(calls.length, 0);
});

test("同期に失敗しても、記録を残すだけで止まらず、次の同期も動く。記録にキーは出さない", async (t) => {
  setEnv(t, { DIFY_DATASET_API_KEY: "secret-key", DIFY_DATASET_ID: "ds" });
  const db = seededDb();
  const calls = mockFetch(t, () => new Response("だめ", { status: 401 }));
  const log = t.mock.method(console, "error", () => {});
  await Promise.all([
    syncAfterSave(db, { memberId: "m1", month: "2026-11" }),
    syncAfterSave(db, { memberId: "m2", month: "2026-12" }),
  ]);
  const messages = log.mock.calls.map((c) => String(c.arguments[0]));
  assert.equal(calls.length, 2);
  assert.match(messages[0], /m1 2026-11.*401/);
  assert.match(messages[1], /m2 2026-12.*401/);
  assert.doesNotMatch(messages.join(), /secret-key/);
});
