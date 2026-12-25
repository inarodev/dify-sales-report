import "server-only";
import { difyErrorSchema } from "@/schemas/dify";
import type { DifyConfig, DifyRequest } from "@/types/dify";

export class DifyError extends Error {
  // Node.jsでそのまま動かせるよう、コンストラクターの引数でプロパティを作る書き方は使わない
  readonly status: number;
  readonly code: string | undefined;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type Options = {
  /** 1回の返事を待つ時間 */
  timeoutMs?: number;
  /** やり直す前に待つ時間。空ならやり直さない */
  retryWaitsMs?: number[];
  shouldRetry?: (error: DifyError) => boolean;
};

export function difyRequest(
  { apiKey, baseUrl }: DifyConfig,
  { timeoutMs = 60_000, retryWaitsMs = [], shouldRetry }: Options = {},
): DifyRequest {
  return async (schema, method, path, body) => {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          ...(body !== undefined && { "Content-Type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const text = await res.text();
      if (res.ok) return schema.parse(text ? JSON.parse(text) : undefined);

      const error = toDifyError(res.status, text);
      if (attempt >= retryWaitsMs.length || !shouldRetry?.(error)) throw error;
      await new Promise((r) => setTimeout(r, retryWaitsMs[attempt]));
    }
  };
}

function parseError(text: string) {
  try {
    return difyErrorSchema.safeParse(JSON.parse(text)).data;
  } catch {
    // JSONでなければ、本文をそのまま使う
    return undefined;
  }
}

export function toDifyError(status: number, text: string): DifyError {
  const { code, message } = parseError(text) ?? {};
  return new DifyError(
    `Difyのエラー（${status}${code ? ` ${code}` : ""}）：${message ?? text.slice(0, 300)}`,
    status,
    code,
  );
}
