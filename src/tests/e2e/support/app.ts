// どのテストも、DBとDifyの代わりのサーバーを初期状態に戻してから始める
import {
  type BrowserContext,
  expect,
  type Page,
  test as base,
} from "@playwright/test";
import { z } from "zod";
import { resetE2eDb } from "@/tests/e2e/support/db";
import type { MemberId } from "@/types/seed";

const FAKE_DIFY_URL = "http://localhost:3211";

/** 失敗させるかどうかを切り替える。届いた依頼の記録も消える */
export async function setDifyFailing(failing: boolean) {
  const res = await fetch(`${FAKE_DIFY_URL}/__mode`, {
    method: "POST",
    body: JSON.stringify({ failing }),
  });
  expect(res.ok).toBe(true);
}

const callsSchema = z.array(
  z.object({
    path: z.string(),
    body: z.object({
      query: z.string().optional(),
      conversation_id: z.string().optional(),
      inputs: z.record(z.string(), z.string()).optional(),
    }),
  }),
);

/** Difyに届いた、AIへの依頼。保存のあとに裏で動くナレッジの同期は除く */
export async function aiCalls() {
  const res = await fetch(`${FAKE_DIFY_URL}/__calls`);
  const calls = callsSchema.parse(await res.json());
  return calls.filter(
    (c) => c.path === "/workflows/run" || c.path === "/chat-messages",
  );
}

export const test = base.extend<{ freshState: void }>({
  freshState: [
    async ({}, use) => {
      resetE2eDb();
      await setDifyFailing(false);
      await use();
    },
    { auto: true },
  ],
});
export { expect };

/** ログインの画面を通さず、Cookieで人を選ぶ（ログインの画面はaccess.spec.tsで確かめる） */
export async function loginAs(context: BrowserContext, id: MemberId) {
  await context.addCookies([
    { name: "demo_member", value: id, url: "http://localhost:3210" },
  ]);
}

/** 画面から送るServer Actionを、返した関数を呼ぶまで止めておく */
export async function holdActions(page: Page): Promise<() => void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  await page.route("**/*", async (route) => {
    if (route.request().method() === "POST") await promise;
    await route.fallback();
  });
  return resolve;
}

/** 入力欄。見出しに「なくてもよい」やエラーが続くので、先頭で探す */
export function field(page: Page, label: string) {
  return page.getByRole("textbox", { name: new RegExp(`^${label}`) });
}

/** 選ぶ欄。探し方はfieldと同じ */
export function choice(page: Page, label: string) {
  return page.getByRole("combobox", { name: new RegExp(`^${label}`) });
}

/** 訪問先と商談内容を入れる。次のアクションを入れなければ、ひと声が返る */
export async function fillReport(
  page: Page,
  { content = "条件を確認した。", nextAction = "" } = {},
) {
  await choice(page, "訪問先").selectOption({ label: "サンプル精機" });
  await field(page, "商談内容").fill(content);
  await field(page, "次のアクション").fill(nextAction);
}

/** 上司として、前日分のまとめを作る */
export async function makeSummary(page: Page) {
  await page.goto("/today");
  await page.getByRole("button", { name: "前日分をまとめる" }).click();
  await expect(page.getByRole("heading", { name: "気になる点" })).toBeVisible();
}
