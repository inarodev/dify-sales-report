// DifyのAPIを呼ぶ共通の部品（サーバー側だけで使う。APIキーをブラウザに出さないため）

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

export type DifyRequest = <T>(
  method: "GET" | "POST" | "DELETE",
  path: string,
  body?: unknown,
) => Promise<T>;

type Options = {
  apiKey: string;
  baseUrl?: string | undefined;
  /** 1回の返事を待つ時間 */
  timeoutMs?: number;
  /** やり直す前に待つ時間。空ならやり直さない */
  retryWaitsMs?: number[];
  shouldRetry?: (error: DifyError) => boolean;
};

export function difyRequest({
  apiKey,
  baseUrl,
  timeoutMs = 60_000,
  retryWaitsMs = [],
  shouldRetry,
}: Options): DifyRequest {
  const base = (baseUrl || "https://api.dify.ai/v1").replace(/\/$/, "");
  return async <T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> => {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(`${base}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const text = await res.text();
      if (res.ok) return (text ? JSON.parse(text) : undefined) as T;

      const error = toError(res.status, text);
      if (attempt >= retryWaitsMs.length || !shouldRetry?.(error)) throw error;
      await new Promise((r) => setTimeout(r, retryWaitsMs[attempt]));
    }
  };
}

function toError(status: number, text: string): DifyError {
  let code: string | undefined;
  let message = text.slice(0, 300);
  try {
    const json = JSON.parse(text) as { code?: string; message?: string };
    code = json.code;
    message = json.message ?? message;
  } catch {
    // JSONでなければ、本文をそのまま使う
  }
  return new DifyError(
    `Difyのエラー（${status}${code ? ` ${code}` : ""}）：${message}`,
    status,
    code,
  );
}
