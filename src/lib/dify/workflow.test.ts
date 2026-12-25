import assert from "node:assert/strict";
import { test } from "node:test";
import { readOutputs, runWorkflow } from "@/lib/dify/workflow";

const line = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;

test("ストリーミングの返事から、最後の結果を取り出す", () => {
  const stream = `event: ping\n\n${line({ event: "node_finished", data: { status: "succeeded", outputs: { x: 1 } } })}${line({ event: "workflow_finished", data: { status: "succeeded", outputs: { check: { hints: [] } } } })}`;
  assert.deepEqual(readOutputs(stream), { check: { hints: [] } });
});

test("やり直して最後まで進んだとき（partial-succeeded）は、結果を受け取る", () => {
  assert.deepEqual(
    readOutputs(
      line({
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
        line({
          event: "workflow_finished",
          data: { status: "failed", error: "混雑" },
        }),
      ),
    /混雑/,
  );
  assert.throws(
    () => readOutputs(line({ event: "node_started" })),
    /途中で切れました/,
  );
});

test("ストリーミングの途中でエラーが届いたら、その理由を伝える", () => {
  assert.throws(
    () => readOutputs(line({ event: "error", message: "上限です" })),
    /上限です/,
  );
});

test("入力を送って結果を受け取る。キーがなければ、Difyを呼ばない", async (t) => {
  const reply = line({
    event: "workflow_finished",
    data: { status: "succeeded", outputs: { prep: {} } },
  });
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(reply),
  );
  await assert.rejects(
    runWorkflow({}, { env: { ...process.env, DIFY_WORKFLOW_API_KEY: "" } }),
    /DIFY_WORKFLOW_API_KEY/,
  );
  assert.equal(fetch.mock.callCount(), 0);

  const env = {
    ...process.env,
    DIFY_WORKFLOW_API_KEY: "k",
    DIFY_API_BASE_URL: "http://dify.test/v1",
  };
  assert.deepEqual(await runWorkflow({ task: "prep" }, { env }), { prep: {} });
  const [url, init] = fetch.mock.calls[0]!.arguments as unknown as [
    string,
    RequestInit,
  ];
  assert.equal(url, "http://dify.test/v1/workflows/run");
  assert.deepEqual(JSON.parse(String(init.body)).inputs, { task: "prep" });
});
