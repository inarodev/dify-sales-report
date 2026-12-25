import "server-only";
import { difyConfigFromEnv } from "@/config/env";
import { parseEvents, postStream } from "@/lib/dify/stream";
import { workflowResultSchema } from "@/schemas/dify";
import type { WorkflowInputs } from "@/types/dify";

// partial-succeededは、ノードが混雑で失敗し、やり直して最後まで進んだとき
const FINISHED_STATUSES = ["succeeded", "partial-succeeded"];

/** ストリーミングの返事から、最後の結果を取り出す。中身の形は、呼ぶ側がZodで確かめる */
export function readOutputs(stream: string): Record<string, unknown> {
  const events = parseEvents(stream);
  const error = events.find((e) => e.event === "error");
  if (error) {
    throw new Error(`Difyのワークフローのエラー：${error.message}`);
  }
  const finished = events.find((e) => e.event === "workflow_finished");
  if (!finished) {
    throw new Error("Difyのワークフローの結果が、途中で切れました");
  }
  const result = workflowResultSchema.parse(finished.data);
  if (!FINISHED_STATUSES.includes(result.status)) {
    throw new Error(
      `Difyのワークフローが失敗しました（${result.status}）：${result.error ?? ""}`,
    );
  }
  return result.outputs ?? {};
}

export async function runWorkflow(
  inputs: WorkflowInputs,
  { timeoutMs = 240_000, env = process.env } = {},
): Promise<Record<string, unknown>> {
  const config = difyConfigFromEnv("DIFY_WORKFLOW_API_KEY", env);
  return readOutputs(
    await postStream(config, {
      path: "/workflows/run",
      body: { inputs, user: "sales-report-app" },
      timeoutMs,
    }),
  );
}
