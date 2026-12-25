import assert from "node:assert/strict";
import { test } from "node:test";
import { DifyError } from "@/lib/dify/client";
import { parseEvents, postStream } from "@/lib/dify/stream";

const options = {
  path: "/workflows/run",
  apiKey: "k",
  baseUrl: "http://dify.test/v1/",
  body: { user: "u" },
  timeoutMs: 1000,
};

test("dataの行だけを、届いた順に読む", () => {
  const stream =
    'event: ping\n\ndata: {"event":"a","answer":"改行\\nあり"}\n\n: コメント\r\ndata:{"event":"b"}\r\n\r\n';
  assert.deepEqual(parseEvents(stream), [
    { event: "a", answer: "改行\nあり" },
    { event: "b" },
  ]);
  assert.deepEqual(parseEvents(""), []);
});

test("行の途中で切れた返事は、読めたことにせずエラーにする", () => {
  assert.throws(
    () => parseEvents('data: {"event":"a"}\n\ndata: {"event":"mess'),
    SyntaxError,
  );
});

test("ストリーミングの指定を必ず付けて送り、返事をそのまま返す", async (t) => {
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("data: {}\n\n"),
  );
  assert.equal(
    await postStream({
      ...options,
      body: { user: "u", response_mode: "blocking" },
    }),
    "data: {}\n\n",
  );
  const [url, init] = fetch.mock.calls[0]!.arguments as unknown as [
    string,
    RequestInit,
  ];
  assert.equal(url, "http://dify.test/v1/workflows/run");
  assert.deepEqual(JSON.parse(String(init.body)), {
    user: "u",
    response_mode: "streaming",
  });
});

test("エラーの返事は、番号と本文の先頭を付けたDifyErrorにする", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("x".repeat(1000), { status: 503 }),
  );
  await assert.rejects(postStream(options), (e) => {
    assert.ok(e instanceof DifyError);
    assert.deepEqual(
      [e.status, e.message],
      [503, `Difyのエラー（503）：${"x".repeat(300)}`],
    );
    return true;
  });
});

test("決めた時間に返事がなければ、あきらめる", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    (_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        // AbortSignal.timeoutだけではNode.jsが先に終わるので、待つ間だけ動かしておく
        const keep = setTimeout(
          () => reject(new Error("時間切れにならなかった")),
          1000,
        );
        init.signal!.addEventListener("abort", () => {
          clearTimeout(keep);
          reject(init.signal!.reason);
        });
      }),
  );
  await assert.rejects(postStream({ ...options, timeoutMs: 10 }), {
    name: "TimeoutError",
  });
});
