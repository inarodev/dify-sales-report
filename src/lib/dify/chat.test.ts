import assert from "node:assert/strict";
import { test } from "node:test";
import { askDify, readAnswer, splitCitations } from "@/lib/dify/chat";

const line = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;

test("少しずつ届いた答えをつなげ、会話の番号を取る", () => {
  const stream =
    line({ event: "message", answer: "失注", conversation_id: "c1" }) +
    line({ event: "message", answer: "です" }) +
    line({ event: "message_end" });
  assert.deepEqual(readAnswer(stream), {
    answer: "失注です",
    conversationId: "c1",
  });
});

test("エラーと、途中で切れた答えは、エラーにする", () => {
  assert.throws(
    () => readAnswer(line({ event: "error", message: "混雑" })),
    /混雑/,
  );
  assert.throws(
    () => readAnswer(line({ event: "message", answer: "途中" })),
    /途中で切れました/,
  );
});

test("答えの中の日報IDを取り出す", () => {
  assert.deepEqual(
    splitCitations("失注です【日報ID:220】【日報ID：221】。以上"),
    ["失注です", 220, 221, "。以上"],
  );
  assert.deepEqual(splitCitations("見つかりません"), ["見つかりません"]);
});

test("答えが差し替えられたら、それまでの答えを捨てる", () => {
  const stream =
    line({ event: "message", answer: "だめな答え" }) +
    line({ event: "message_replace", answer: "お答えできません" }) +
    line({ event: "message_end" });
  assert.equal(readAnswer(stream).answer, "お答えできません");
});

test("最後まで届いても、答えが空ならエラーにする", () => {
  assert.throws(
    () => readAnswer(line({ event: "message_end" })),
    /途中で切れました/,
  );
});

const question = {
  query: "A社は？",
  conversationId: "c1",
  today: "2026-12-21",
  user: "m7",
};

test("質問・会話の番号・今日の日付を送り、答えと会話の番号を返す", async (t) => {
  const reply =
    line({ event: "message", answer: "順調です", conversation_id: "c1" }) +
    line({ event: "message_end" });
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(reply),
  );
  const env = {
    ...process.env,
    DIFY_CHAT_API_KEY: "chat-key",
    DIFY_API_BASE_URL: "http://dify.test/v1",
  };
  assert.deepEqual(await askDify(question, env), {
    answer: "順調です",
    conversationId: "c1",
  });
  const [url, init] = fetch.mock.calls[0]!.arguments as unknown as [
    string,
    RequestInit,
  ];
  assert.equal(url, "http://dify.test/v1/chat-messages");
  assert.equal(
    (init.headers as Record<string, string>).Authorization,
    "Bearer chat-key",
  );
  const body = JSON.parse(String(init.body));
  assert.deepEqual(
    [body.query, body.conversation_id, body.inputs, body.user],
    ["A社は？", "c1", { today: "2026-12-21" }, "m7"],
  );
});

test("チャットのキーがなければ、Difyを呼ばずに理由を伝える", async (t) => {
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(""),
  );
  await assert.rejects(
    askDify(question, { ...process.env, DIFY_CHAT_API_KEY: "" }),
    /DIFY_CHAT_API_KEY/,
  );
  assert.equal(fetch.mock.callCount(), 0);
});
