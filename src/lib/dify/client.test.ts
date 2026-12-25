import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { DifyError, difyRequest } from "@/lib/dify/client";

/** fetchを差し替え、渡した返事を順に返す。最後の返事は繰り返す */
function fakeFetch(
  t: TestContext,
  ...replies: [status: number, body: string][]
) {
  const calls: { url: string; init: RequestInit }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const [status, body] = replies[Math.min(calls.length, replies.length - 1)]!;
    calls.push({ url, init });
    return new Response(status === 204 ? null : body, { status });
  });
  return calls;
}
const busy = (e: DifyError) => e.status === 429;

test("送り先・キー・中身を正しく送る。GETには中身を付けない", async (t) => {
  const calls = fakeFetch(t, [200, '{"id":"x"}']);
  const request = difyRequest({ apiKey: "k", baseUrl: "http://dify.test/v1/" });
  assert.deepEqual(await request("POST", "/datasets", { name: "日報" }), {
    id: "x",
  });
  await request("GET", "/datasets");
  assert.equal(calls[0]!.url, "http://dify.test/v1/datasets");
  assert.deepEqual(calls[0]!.init.headers, {
    Authorization: "Bearer k",
    "Content-Type": "application/json",
  });
  assert.equal(calls[0]!.init.body, '{"name":"日報"}');
  assert.deepEqual(calls[1]!.init.headers, { Authorization: "Bearer k" });
  assert.equal(calls[1]!.init.body, undefined);
});

test("中身のない成功（204）は、エラーにしない", async (t) => {
  fakeFetch(t, [204, ""]);
  assert.equal(
    await difyRequest({ apiKey: "k" })("DELETE", "/datasets/1"),
    undefined,
  );
});

test("混雑のエラーは、やり直して通れば結果を返す", async (t) => {
  const calls = fakeFetch(t, [429, "{}"], [429, "{}"], [200, '{"ok":true}']);
  assert.deepEqual(
    await difyRequest({ apiKey: "k", retryWaitsMs: [0, 0], shouldRetry: busy })(
      "GET",
      "/x",
    ),
    { ok: true },
  );
  assert.equal(calls.length, 3);
});

test("やり直しは決めた回数までで、そのあとはエラーにする", async (t) => {
  const calls = fakeFetch(t, [429, "{}"]);
  await assert.rejects(
    difyRequest({ apiKey: "k", retryWaitsMs: [0, 0], shouldRetry: busy })(
      "GET",
      "/x",
    ),
    { status: 429 },
  );
  assert.equal(calls.length, 3);
});

test("待っても直らないエラーと、やり直しの設定がないときは、1回でやめる", async (t) => {
  const calls = fakeFetch(t, [401, "{}"]);
  await assert.rejects(
    difyRequest({ apiKey: "k", retryWaitsMs: [0, 0], shouldRetry: busy })(
      "GET",
      "/x",
    ),
    { status: 401 },
  );
  assert.equal(calls.length, 1);
  await assert.rejects(difyRequest({ apiKey: "k" })("GET", "/x"), {
    status: 401,
  });
  assert.equal(calls.length, 2);
});

test("Difyのエラーの番号と文を残し、APIキーは文に入れない", async (t) => {
  fakeFetch(t, [400, '{"code":"invalid_action","message":"索引の作成中"}']);
  await assert.rejects(
    difyRequest({ apiKey: "secret-key" })("GET", "/x"),
    (e) => {
      assert.ok(e instanceof DifyError);
      assert.deepEqual(
        [e.status, e.code, e.message],
        [
          400,
          "invalid_action",
          "Difyのエラー（400 invalid_action）：索引の作成中",
        ],
      );
      assert.doesNotMatch(String(e.stack), /secret-key/);
      return true;
    },
  );
});

test("JSONでないエラー（HTMLやnull）でも、本文の先頭300字を付けたDifyErrorにする", async (t) => {
  fakeFetch(t, [502, `<html>${"x".repeat(1000)}`], [500, "null"]);
  const request = difyRequest({ apiKey: "k" });
  await assert.rejects(request("GET", "/x"), {
    status: 502,
    code: undefined,
    message: `Difyのエラー（502）：<html>${"x".repeat(294)}`,
  });
  await assert.rejects(request("GET", "/x"), {
    status: 500,
    message: "Difyのエラー（500）：null",
  });
});
