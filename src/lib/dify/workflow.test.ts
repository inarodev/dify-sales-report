import assert from "node:assert/strict";
import { test } from "node:test";
import { readOutputs } from "./workflow.ts";

const line = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;

test("ストリーミングの返事から、最後の結果を取り出す", () => {
  const stream = `event: ping\n\n${line({ event: "node_finished", data: { status: "succeeded", outputs: { x: 1 } } })}${line({ event: "workflow_finished", data: { status: "succeeded", outputs: { check: { hints: [] } } } })}`;
  assert.deepEqual(readOutputs(stream), { check: { hints: [] } });
});

test("やり直して最後まで進んだとき（partial-succeeded）は、結果を受け取る", () => {
  assert.deepEqual(readOutputs(line({ event: "workflow_finished", data: { status: "partial-succeeded", outputs: { prep: {} } } })), { prep: {} });
});

test("失敗したときと、途中で切れたときは、エラーにする", () => {
  assert.throws(() => readOutputs(line({ event: "workflow_finished", data: { status: "failed", error: "混雑" } })), /混雑/);
  assert.throws(() => readOutputs(line({ event: "node_started" })), /途中で切れました/);
});
