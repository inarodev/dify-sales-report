import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { z } from "zod";
import { DifyError, difyRequest } from "@/lib/dify/client";
import { mockFetch } from "@/tests/support/fetch";

const CONFIG = { apiKey: "k", baseUrl: "http://dify.test/v1" };
const RETRY = {
  retryWaitsMs: [0, 0],
  shouldRetry: (error: DifyError) => error.status === 429,
};

/** 渡した返事を順に返す。最後の返事は繰り返す */
function fakeReplies(
  t: TestContext,
  ...replies: [status: number, body: string][]
) {
  return mockFetch(t, (index) => {
    const [status, body] = replies[Math.min(index, replies.length - 1)];
    return new Response(status === 204 ? null : body, { status });
  });
}

test("送り先・キー・中身を正しく送る。GETには中身を付けない", async (t) => {
  const calls = fakeReplies(t, [200, '{"id":"x"}']);
  const request = difyRequest(CONFIG);
  const idSchema = z.object({ id: z.string() });
  assert.deepEqual(
    await request(idSchema, "POST", "/datasets", { name: "日報" }),
    { id: "x" },
  );
  await request(idSchema, "GET", "/datasets");
  const [post, get] = calls;
  assert.equal(post.url, "http://dify.test/v1/datasets");
  assert.deepEqual(post.headers, {
    authorization: "Bearer k",
    "content-type": "application/json",
  });
  assert.equal(post.body, '{"name":"日報"}');
  assert.deepEqual(get.headers, { authorization: "Bearer k" });
  assert.equal(get.body, "");
});

test("返事の形が違うときは、エラーにする", async (t) => {
  fakeReplies(t, [200, '{"id":1}']);
  await assert.rejects(
    difyRequest(CONFIG)(z.object({ id: z.string() }), "GET", "/x"),
    z.ZodError,
  );
});

test("中身のない成功（204）は、エラーにしない", async (t) => {
  fakeReplies(t, [204, ""]);
  assert.equal(
    await difyRequest(CONFIG)(z.unknown(), "DELETE", "/datasets/1"),
    undefined,
  );
});

test("混雑のエラーは、やり直して通れば結果を返す", async (t) => {
  const calls = fakeReplies(t, [429, "{}"], [429, "{}"], [200, '{"ok":true}']);
  assert.deepEqual(await difyRequest(CONFIG, RETRY)(z.unknown(), "GET", "/x"), {
    ok: true,
  });
  assert.equal(calls.length, 3);
});

test("やり直しは決めた回数までで、そのあとはエラーにする", async (t) => {
  const calls = fakeReplies(t, [429, "{}"]);
  await assert.rejects(difyRequest(CONFIG, RETRY)(z.unknown(), "GET", "/x"), {
    status: 429,
  });
  assert.equal(calls.length, 3);
});

test("待っても直らないエラーと、やり直しの設定がないときは、1回でやめる", async (t) => {
  const calls = fakeReplies(t, [401, "{}"]);
  await assert.rejects(difyRequest(CONFIG, RETRY)(z.unknown(), "GET", "/x"), {
    status: 401,
  });
  assert.equal(calls.length, 1);
  await assert.rejects(difyRequest(CONFIG)(z.unknown(), "GET", "/x"), {
    status: 401,
  });
  assert.equal(calls.length, 2);
});

test("Difyのエラーの番号と文を残し、APIキーは文に入れない", async (t) => {
  fakeReplies(t, [400, '{"code":"invalid_action","message":"索引の作成中"}']);
  await assert.rejects(
    difyRequest({ ...CONFIG, apiKey: "secret-key" })(z.unknown(), "GET", "/x"),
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
  fakeReplies(t, [502, `<html>${"x".repeat(1000)}`], [500, "null"]);
  const request = difyRequest(CONFIG);
  await assert.rejects(request(z.unknown(), "GET", "/x"), {
    status: 502,
    code: undefined,
    message: `Difyのエラー（502）：<html>${"x".repeat(294)}`,
  });
  await assert.rejects(request(z.unknown(), "GET", "/x"), {
    status: 500,
    message: "Difyのエラー（500）：null",
  });
});
