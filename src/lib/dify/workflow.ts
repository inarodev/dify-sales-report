// Difyのワークフロー「営業日報AIまとめ」を動かす（サーバー側だけで使う）
import { DifyError } from "./client.ts";

/** ストリーミングの返事（1行ずつのdata: {...}）から、最後の結果を取り出す */
export function readOutputs(stream: string): Record<string, unknown> {
  for (const line of stream.split("\n")) {
    if (!line.startsWith("data:")) continue;
    const event = JSON.parse(line.slice(5)) as {
      event: string;
      message?: string;
      data?: { status: string; error?: string | null; outputs?: Record<string, unknown> | null };
    };
    if (event.event === "error") throw new Error(`Difyのワークフローのエラー：${event.message}`);
    if (event.event !== "workflow_finished") continue;
    // partial-succeededは、ノードが混雑で失敗し、やり直して最後まで進んだとき。中身の形は、呼ぶ側がzodで確かめる
    if (event.data?.status !== "succeeded" && event.data?.status !== "partial-succeeded") {
      throw new Error(`Difyのワークフローが失敗しました（${event.data?.status}）：${event.data?.error ?? ""}`);
    }
    return event.data.outputs ?? {};
  }
  throw new Error("Difyのワークフローの結果が、途中で切れました");
}

export async function runWorkflow(inputs: Record<string, string>, env: NodeJS.ProcessEnv = process.env) {
  const apiKey = env.DIFY_WORKFLOW_API_KEY;
  if (!apiKey) throw new Error("DIFY_WORKFLOW_API_KEYが設定されていません（.env.local）");
  const base = (env.DIFY_API_BASE_URL || "https://api.dify.ai/v1").replace(/\/$/, "");
  const res = await fetch(`${base}/workflows/run`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    // まとめて受け取る形（blocking）は、長くかかると途中で切られるので使わない
    body: JSON.stringify({ inputs, response_mode: "streaming", user: "sales-report-app" }),
    signal: AbortSignal.timeout(240_000),
  });
  const text = await res.text();
  if (!res.ok) throw new DifyError(`Difyのエラー（${res.status}）：${text.slice(0, 300)}`, res.status);
  return readOutputs(text);
}
