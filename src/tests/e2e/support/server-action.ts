// ブラウザが送ったServer Actionのリクエストを捕まえ、別の人のCookieで送り直す
import { expect, type Page, request } from "@playwright/test";
import type { MemberId } from "@/tests/e2e/support/app";

export type CapturedAction = {
  url: string;
  headers: Record<string, string>;
  body: string;
};

/** triggerで送られるServer Actionを、サーバーに届く前に捕まえて止める */
export async function captureAction(
  page: Page,
  trigger: () => Promise<void>,
): Promise<CapturedAction> {
  const { promise, resolve } = Promise.withResolvers<CapturedAction>();
  await page.route("**/*", async (route) => {
    const req = route.request();
    if (req.method() !== "POST" || !req.headers()["next-action"])
      return route.fallback();
    resolve({
      url: req.url(),
      headers: req.headers(),
      body: req.postData() ?? "",
    });
    await route.abort();
  });
  await trigger();
  const action = await promise;
  await page.unrouteAll({ behavior: "wait" });
  expect(action.body).not.toBe("");
  return action;
}

/** whoがnullなら未ログイン。Cookie以外は、捕まえたリクエストと同じにする */
export async function replayAs(who: MemberId | null, action: CapturedAction) {
  const headers = { ...action.headers };
  for (const name of ["cookie", "content-length", "host"]) delete headers[name];
  if (who) headers.cookie = `demo_member=${who}`;
  const api = await request.newContext();
  try {
    const res = await api.fetch(action.url, {
      method: "POST",
      headers,
      data: Buffer.from(action.body),
      maxRedirects: 0,
    });
    return {
      status: res.status(),
      redirect:
        res.headers()["x-action-redirect"] ?? res.headers()["location"] ?? "",
      text: await res.text(),
    };
  } finally {
    await api.dispose();
  }
}
