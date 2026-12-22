import assert from "node:assert/strict";
import { test } from "node:test";
import { readAnswer, splitCitations } from "./chat.ts";

const line = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;

test("少しずつ届いた答えをつなげ、会話の番号を取る", () => {
  const stream = line({ event: "message", answer: "失注", conversation_id: "c1" }) + line({ event: "message", answer: "です" }) + line({ event: "message_end" });
  assert.deepEqual(readAnswer(stream), { answer: "失注です", conversationId: "c1" });
});

test("エラーと、途中で切れた答えは、エラーにする", () => {
  assert.throws(() => readAnswer(line({ event: "error", message: "混雑" })), /混雑/);
  assert.throws(() => readAnswer(line({ event: "message", answer: "途中" })), /途中で切れました/);
});

test("答えの中の日報IDを取り出す", () => {
  assert.deepEqual(splitCitations("失注です【日報ID:220】【日報ID：221】。以上"), ["失注です", 220, 221, "。以上"]);
  assert.deepEqual(splitCitations("見つかりません"), ["見つかりません"]);
});
