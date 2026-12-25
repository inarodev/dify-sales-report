import type { Page } from "@playwright/test";
import {
  expect,
  fillReport,
  loginAs,
  makeSummary,
  setDifyFailing,
  test,
} from "@/tests/e2e/support/app";
import { findA11yViolations } from "@/tests/e2e/support/axe";
import type { MemberId } from "@/types/seed";

// 全画面を、パソコンとスマホの幅で調べる。axe（WCAG 2のA・AA）の違反がなく、横にはみ出さないこと

type Screen = {
  name: string;
  as?: MemberId;
  open: (page: Page) => Promise<void>;
};

const heading = (page: Page, name: string) =>
  expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

const SCREENS: Screen[] = [
  {
    name: "ログイン",
    open: async (page) => {
      await page.goto("/login");
      await heading(page, "営業日報");
    },
  },
  {
    name: "日報を書く",
    as: "m1",
    open: async (page) => {
      await page.goto("/reports/new");
      await heading(page, "日報を書く");
    },
  },
  {
    name: "日報を書く（エラー）",
    as: "m1",
    open: async (page) => {
      await page.goto("/reports/new");
      await page.getByRole("button", { name: "提出する" }).click();
      await expect(page.getByText("商談内容を入れてください")).toBeVisible();
    },
  },
  {
    name: "日報を書く（ひと声）",
    as: "m1",
    open: async (page) => {
      await page.goto("/reports/new");
      await fillReport(page);
      await page.getByRole("button", { name: "提出する" }).click();
      await expect(
        page.getByText("AIからのひと声（まだ提出していません）"),
      ).toBeVisible();
    },
  },
  {
    name: "日報を書き直す",
    as: "m1",
    open: async (page) => {
      await page.goto("/reports/341/edit");
      await heading(page, "日報を書き直す");
    },
  },
  {
    name: "自分の日報",
    as: "m1",
    open: async (page) => {
      await page.goto("/my-reports");
      await heading(page, "自分の日報");
    },
  },
  {
    name: "日報の詳細（保存した直後）",
    as: "m1",
    open: async (page) => {
      await page.goto("/reports/341?saved=1");
      await expect(page.getByText("日報を保存しました。")).toBeVisible();
    },
  },
  {
    name: "見つからない画面",
    as: "m1",
    open: async (page) => {
      await page.goto("/reports/342");
      await heading(page, "日報が見つかりません");
    },
  },
  {
    name: "今朝のまとめ（作る前）",
    as: "boss",
    open: async (page) => {
      await page.goto("/today");
      await expect(
        page.getByRole("button", { name: "前日分をまとめる" }),
      ).toBeVisible();
    },
  },
  {
    name: "今朝のまとめ（失敗）",
    as: "boss",
    open: async (page) => {
      await setDifyFailing(true);
      await page.goto("/today");
      await page.getByRole("button", { name: "前日分をまとめる" }).click();
      await expect(
        page.getByText("まとめの作成に失敗しました。"),
      ).toBeVisible();
    },
  },
  { name: "今朝のまとめ（作った後）", as: "boss", open: makeSummary },
  {
    name: "案件（確定済みを含む）",
    as: "boss",
    open: async (page) => {
      await makeSummary(page);
      await page.goto("/deals");
      await page.getByRole("button", { name: "確定する" }).first().click();
      await expect(
        page.getByRole("status").filter({ hasText: "確定済み" }),
      ).toBeVisible();
    },
  },
  {
    name: "会議・1on1の準備の結果",
    as: "boss",
    open: async (page) => {
      await page.goto("/prep");
      await page.getByRole("button", { name: "準備を作る" }).click();
      await expect(
        page.getByRole("heading", { name: "次の営業会議の話題" }),
      ).toBeVisible();
    },
  },
  {
    name: "グラフ",
    as: "boss",
    open: async (page) => {
      await page.goto("/charts");
      // グラフは画面の幅を測ってから描かれる
      await expect(page.getByText("64日", { exact: true })).toBeVisible();
    },
  },
  {
    name: "日報に質問（答え）",
    as: "boss",
    open: async (page) => {
      await page.goto("/chat");
      await page
        .getByRole("textbox", { name: "質問" })
        .fill("サンプル物流の件は？");
      await page.getByRole("button", { name: "質問する" }).click();
      await expect(
        page.getByRole("log").getByRole("link", { name: "12/18 小池" }),
      ).toBeVisible();
    },
  },
  {
    name: "日報の一覧",
    as: "boss",
    open: async (page) => {
      await page.goto("/reports");
      await expect(page.getByRole("article").first()).toBeVisible();
    },
  },
];

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 375, height: 667 },
  // 拡大して使う人のために、幅320pxでも横に動かさず読めるようにする（WCAG 1.4.10）
  { width: 320, height: 568 },
]) {
  test.describe(`幅${viewport.width}`, () => {
    test.use({ viewport });
    for (const { name, as, open } of SCREENS) {
      test(name, async ({ page, context }) => {
        if (as) await loginAs(context, as);
        await open(page);
        // Server Actionのあとの描き直しで、タイトルが一瞬なくなることがある。出そろってから調べる
        await expect(page).toHaveTitle(/./);
        const { scroll, client } = await page.evaluate(() => ({
          scroll: document.documentElement.scrollWidth,
          client: document.documentElement.clientWidth,
        }));
        expect.soft(scroll, "横にはみ出している").toBeLessThanOrEqual(client);
        expect(await findA11yViolations(page)).toEqual([]);
      });
    }
  });
}

// axeでは見つけられないので、輪の色が変わることを確かめる
test("エラーの出ている欄でも、フォーカスの位置が見える", async ({
  page,
  context,
}) => {
  await loginAs(context, "m1");
  await page.goto("/reports/new");
  await page.getByRole("button", { name: "提出する" }).click();
  await expect(page.getByText("訪問先を選んでください")).toBeVisible();

  for (const field of [
    page.getByRole("combobox", { name: /^訪問先/ }),
    page.getByRole("textbox", { name: /^商談内容/ }),
  ]) {
    await field.blur();
    await expect(field).toHaveAttribute("aria-invalid", "true");
    const ring = await field.evaluate((el) => getComputedStyle(el).boxShadow);
    await page.keyboard.press("Tab");
    await field.focus();
    await expect(field).not.toHaveCSS("box-shadow", ring);
  }
});
