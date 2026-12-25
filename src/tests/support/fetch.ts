import type { TestContext } from "node:test";

type Call = { url: string; headers: Record<string, string>; body: string };

/** fetchを差し替え、送ろうとした中身を記録する。replyは、何回目か（0から）を受け取って返事を作る */
export function mockFetch(
  t: TestContext,
  reply: (index: number) => Response,
): Call[] {
  const calls: Call[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      const response = reply(calls.length);
      calls.push({
        url: request.url,
        headers: Object.fromEntries(request.headers),
        body: await request.text(),
      });
      return response;
    },
  );
  return calls;
}

/** ストリーミングの返事の1行 */
export function eventLine(event: unknown): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}
