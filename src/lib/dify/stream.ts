// Difyのストリーミングの返事を受け取る。まとめて受け取る形（blocking）は、長くかかると途中で切られるので使わない
import { DifyError } from "@/lib/dify/client";

export type StreamEvent = { event: string; [key: string]: unknown };

/** 1行ずつの「data: {...}」を読む */
export function parseEvents(stream: string): StreamEvent[] {
  return stream
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => JSON.parse(line.slice(5)) as StreamEvent);
}

type Options = {
  path: string;
  apiKey: string;
  baseUrl?: string | undefined;
  body: Record<string, unknown>;
  timeoutMs: number;
};

export async function postStream({
  path,
  apiKey,
  baseUrl,
  body,
  timeoutMs,
}: Options): Promise<string> {
  const base = (baseUrl || "https://api.dify.ai/v1").replace(/\/$/, "");
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ...body, response_mode: "streaming" }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  if (!res.ok)
    throw new DifyError(
      `Difyのエラー（${res.status}）：${text.slice(0, 300)}`,
      res.status,
    );
  return text;
}
