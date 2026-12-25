// Difyのストリーミングの返事を受け取る。まとめて受け取る形（blocking）は、長くかかると途中で切られるので使わない
import "server-only";
import { toDifyError } from "@/lib/dify/client";
import { type DifyEvent, difyEventSchema } from "@/schemas/dify";
import type { DifyConfig } from "@/types/dify";

/** 1行ずつの「data: {...}」を読む */
export function parseEvents(stream: string): DifyEvent[] {
  return stream
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => difyEventSchema.parse(JSON.parse(line.slice(5))));
}

type Request = {
  path: string;
  body: Record<string, unknown>;
  timeoutMs: number;
};

export async function postStream(
  { apiKey, baseUrl }: DifyConfig,
  { path, body, timeoutMs }: Request,
): Promise<string> {
  const res = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ...body, response_mode: "streaming" }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  if (!res.ok) throw toDifyError(res.status, text);
  return text;
}
