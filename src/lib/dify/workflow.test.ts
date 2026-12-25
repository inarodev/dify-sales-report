import assert from "node:assert/strict";
import { test } from "node:test";
import { readOutputs, runWorkflow } from "@/lib/dify/workflow";
import { eventLine, mockFetch } from "@/tests/support/fetch";
import type { WorkflowInputs } from "@/types/dify";

const INPUTS: WorkflowInputs = {
  task: "prep",
  target: "次の営業会議",
  reports: "",
  recent_reports: "",
  deals: "",
};

test("ストリーミングの返事から、最後の結果を取り出す", () => {
  const stream = `event: ping\n\n${eventLine({ event: "node_finished", data: { status: "succeeded", outputs: { x: 1 } } })}${eventLine({ event: "workflow_finished", data: { status: "succeeded", outputs: { check: { hints: [] } } } })}`;
  assert.deepEqual(readOutputs(stream), { check: { hints: [] } });
});

test("やり直して最後まで進んだとき（partial-succeeded）は、結果を受け取る", () => {
  assert.deepEqual(
    readOutputs(
      eventLine({
        event: "workflow_finished",
        data: { status: "partial-succeeded", outputs: { prep: {} } },
      }),
    ),
    { prep: {} },
  );
});

test("失敗したときと、途中で切れたときは、エラーにする", () => {
  assert.throws(
    () =>
      readOutputs(
        eventLine({
          event: "workflow_finished",
          data: { status: "failed", error: "混雑" },
        }),
      ),
    /混雑/,
  );
  assert.throws(
    () => readOutputs(eventLine({ event: "node_started" })),
    /途中で切れました/,
  );
});

test("ストリーミングの途中でエラーが届いたら、その理由を伝える", () => {
  assert.throws(
    () => readOutputs(eventLine({ event: "error", message: "上限です" })),
    /上限です/,
  );
});

test("入力を送って結果を受け取る。キーがなければ、Difyを呼ばない", async (t) => {
  const reply = eventLine({
    event: "workflow_finished",
    data: { status: "succeeded", outputs: { prep: {} } },
  });
  const calls = mockFetch(t, () => new Response(reply));
  await assert.rejects(
    runWorkflow(INPUTS, { env: { ...process.env, DIFY_WORKFLOW_API_KEY: "" } }),
    /DIFY_WORKFLOW_API_KEY/,
  );
  assert.equal(calls.length, 0);

  const env = {
    ...process.env,
    DIFY_WORKFLOW_API_KEY: "k",
    DIFY_API_BASE_URL: "http://dify.test/v1",
  };
  assert.deepEqual(await runWorkflow(INPUTS, { env }), { prep: {} });
  const [{ url, body }] = calls;
  assert.equal(url, "http://dify.test/v1/workflows/run");
  assert.deepEqual(JSON.parse(body).inputs, INPUTS);
});
