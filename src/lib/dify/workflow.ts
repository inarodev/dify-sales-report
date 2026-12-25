// Difyのワークフロー「営業日報AIまとめ」を動かす（サーバー側だけで使う）
import { parseEvents, postStream } from "@/lib/dify/stream";

/** ストリーミングの返事から、最後の結果を取り出す */
export function readOutputs(stream: string): Record<string, unknown> {
  const events = parseEvents(stream);
  const error = events.find((e) => e.event === "error");
  if (error) throw new Error(`Difyのワークフローのエラー：${error.message}`);
  const finished = events.find((e) => e.event === "workflow_finished");
  if (!finished)
    throw new Error("Difyのワークフローの結果が、途中で切れました");
  const data = finished.data as {
    status: string;
    error?: string | null;
    outputs?: Record<string, unknown> | null;
  };
  // partial-succeededは、ノードが混雑で失敗し、やり直して最後まで進んだとき。中身の形は、呼ぶ側がzodで確かめる
  if (data.status !== "succeeded" && data.status !== "partial-succeeded") {
    throw new Error(
      `Difyのワークフローが失敗しました（${data.status}）：${data.error ?? ""}`,
    );
  }
  return data.outputs ?? {};
}

export async function runWorkflow(
  inputs: Record<string, string>,
  { timeoutMs = 240_000, env = process.env } = {},
) {
  const apiKey = env.DIFY_WORKFLOW_API_KEY;
  if (!apiKey)
    throw new Error("DIFY_WORKFLOW_API_KEYが設定されていません（.env.local）");
  return readOutputs(
    await postStream({
      path: "/workflows/run",
      apiKey,
      baseUrl: env.DIFY_API_BASE_URL,
      body: { inputs, user: "sales-report-app" },
      timeoutMs,
    }),
  );
}
