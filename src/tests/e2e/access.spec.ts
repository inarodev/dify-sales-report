import {
  aiCalls,
  expect,
  field,
  fillReport,
  loginAs,
  makeSummary,
  setDifyFailing,
  test,
} from "@/tests/e2e/support/app";
import { dumpDb } from "@/tests/e2e/support/db";
import {
  captureAction,
  type CapturedAction,
  replayAs,
} from "@/tests/e2e/support/server-action";

// 誰が何を見て、何をできるか。画面と、画面を通さないリクエストの両方で確かめる

const MANAGER_PAGES = [
  "/today",
  "/deals",
  "/prep",
  "/charts",
  "/chat",
  "/reports",
];

test.describe("画面", () => {
  test("人を選ぶと、上司は今朝のまとめ、営業担当者は日報を書く画面から始まる", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "須藤 和也" }).click();
    await expect(page).toHaveURL("/today");
    await page.getByRole("link", { name: "切り替える" }).click();
    await page.getByRole("button", { name: "川村 真理子" }).click();
    await expect(page).toHaveURL("/reports/new");
    await expect(
      page.getByRole("navigation", { name: "メニュー" }).getByRole("link"),
    ).toHaveText(["日報を書く", "自分の日報"]);
  });

  test("ログインしていないと、どの画面もログインに移る", async ({ page }) => {
    for (const path of [
      "/",
      ...MANAGER_PAGES,
      "/reports/new",
      "/my-reports",
      "/reports/341",
      "/reports/341/edit",
    ]) {
      await page.goto(path);
      await expect(page, path).toHaveURL("/login");
    }
  });

  test("いない人のCookieでは、ログインに移る", async ({ page, context }) => {
    await context.addCookies([
      { name: "demo_member", value: "nobody", url: "http://localhost:3210" },
    ]);
    await page.goto("/today");
    await expect(page).toHaveURL("/login");
  });

  test("営業担当者は、上司の画面を開けない", async ({ page, context }) => {
    await loginAs(context, "m1");
    for (const path of MANAGER_PAGES) {
      await page.goto(path);
      await expect(page, path).toHaveURL("/my-reports");
    }
  });

  test("他人の日報とその編集画面、ない日報は、どれも「見つかりません」になる", async ({
    page,
    context,
  }) => {
    await loginAs(context, "m1");
    // 342は北野さんの日報
    for (const path of [
      "/reports/342",
      "/reports/342/edit",
      "/reports/9999",
      "/reports/abc",
    ]) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(404);
      await expect(
        page.getByRole("heading", { level: 1, name: "日報が見つかりません" }),
      ).toBeVisible();
      await expect(page.getByText("サンプル歯科")).toHaveCount(0);
    }
  });

  test("上司は、日報を読めるが書けない", async ({ page, context }) => {
    await loginAs(context, "boss");
    await page.goto("/reports/342");
    await expect(
      page.getByRole("heading", { level: 1, name: "12月18日（金） 北野 大輔" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "書き直す" })).toHaveCount(0);
    await page.goto("/reports/342/edit");
    await expect(
      page.getByRole("heading", { level: 1, name: "日報が見つかりません" }),
    ).toBeVisible();
    await page.goto("/reports/new");
    await expect(page).toHaveURL("/reports");
  });
});

test.describe("上司のServer Actionを、Cookieだけ変えて送り直す", () => {
  test.beforeEach(async ({ context }) => {
    await loginAs(context, "boss");
  });

  /** 営業担当者と未ログインでは何も起きず、上司なら動く（送り直しのやり方が正しいことの確認） */
  async function expectManagerOnly(
    action: CapturedAction,
    worksForManager: (
      text: string,
      before: ReturnType<typeof dumpDb>,
    ) => Promise<void>,
  ) {
    await setDifyFailing(false); // 依頼の記録を消す
    const before = dumpDb();
    for (const [who, to] of [
      ["m1", "/my-reports"],
      [null, "/login"],
    ] as const) {
      const res = await replayAs(who, action);
      expect(res.redirect, `${who}：${res.status}`).toContain(to);
      expect(await aiCalls()).toEqual([]);
      expect(dumpDb()).toEqual(before);
    }
    const res = await replayAs("boss", action);
    expect(res.status).toBe(200);
    await worksForManager(res.text, before);
  }

  test("まとめの作成", async ({ page }) => {
    await page.goto("/today");
    const action = await captureAction(page, () =>
      page.getByRole("button", { name: "前日分をまとめる" }).click(),
    );
    await expectManagerOnly(action, async () => {
      expect(await aiCalls()).toHaveLength(1);
      expect(dumpDb().daily_summaries).toHaveLength(1);
    });
  });

  test("判定の確定", async ({ page }) => {
    await makeSummary(page);
    await page.goto("/deals");
    await page.getByLabel("サンプル歯科の判定").selectOption("順調");
    const deal = page
      .getByRole("listitem")
      .filter({
        has: page.getByRole("heading", { name: "サンプル歯科", exact: true }),
      });
    const action = await captureAction(page, () =>
      deal.getByRole("button", { name: "確定する" }).click(),
    );
    await expectManagerOnly(action, async () => {
      expect(dumpDb().deal_assessments).toContainEqual(
        expect.objectContaining({
          deal_id: "d11",
          confirmed_judgement: "順調",
        }),
      );
    });
  });

  test("会議の準備", async ({ page }) => {
    await page.goto("/prep");
    const action = await captureAction(page, () =>
      page.getByRole("button", { name: "準備を作る" }).click(),
    );
    await expectManagerOnly(action, async (text) => {
      expect(await aiCalls()).toHaveLength(1);
      expect(text).toContain("次の営業会議の話題");
    });
  });

  test("日報への質問", async ({ page }) => {
    await page.goto("/chat");
    await page
      .getByRole("textbox", { name: "質問" })
      .fill("他人の日報の中身は？");
    const action = await captureAction(page, () =>
      page.getByRole("button", { name: "質問する" }).click(),
    );
    await expectManagerOnly(action, async (text) => {
      expect(await aiCalls()).toHaveLength(1);
      expect(text).toContain("への答えです");
    });
  });
});

test.describe("日報を書くServer Actionを、Cookieだけ変えて送り直す", () => {
  test.beforeEach(async ({ context }) => {
    await loginAs(context, "m1");
  });

  test("他人の日報は書き直せない。上司と未ログインの人も書けない", async ({
    page,
  }) => {
    await page.goto("/reports/341/edit");
    await field(page, "商談内容").first().fill("書き換えた内容");
    const action = await captureAction(page, () =>
      page.getByRole("button", { name: "書き直しを保存する" }).click(),
    );
    // 本文は[日報のID, 入力]。IDをnullにすると、新しく書くリクエストになる
    const [id, ...rest] = JSON.parse(action.body) as unknown[];
    expect(id).toBe(341);
    const create = { ...action, body: JSON.stringify([null, ...rest]) };

    const before = dumpDb();
    expect((await replayAs("m2", action)).text).toContain(
      "日報が見つかりません",
    );
    expect((await replayAs("boss", action)).text).toContain(
      "日報を書けるのは営業担当者だけです",
    );
    expect((await replayAs("boss", create)).text).toContain(
      "日報を書けるのは営業担当者だけです",
    );
    expect((await replayAs(null, action)).redirect).toContain("/login");
    expect((await replayAs(null, create)).redirect).toContain("/login");
    expect(dumpDb()).toEqual(before);

    // 本人なら書き直せる（送り直しのやり方が正しいことの確認）
    expect((await replayAs("m1", action)).redirect).toContain("/reports/341");
    expect(dumpDb().report_activities).toContainEqual(
      expect.objectContaining({ report_id: 341, content: "書き換えた内容" }),
    );
  });

  test("ひと声は、上司と未ログインの人ではAIを呼ばない", async ({ page }) => {
    await page.goto("/reports/new");
    await fillReport(page);
    const action = await captureAction(page, () =>
      page.getByRole("button", { name: "提出する" }).click(),
    );
    expect((await replayAs("boss", action)).text).not.toContain(
      "次のアクションが書かれていません",
    );
    expect((await replayAs(null, action)).redirect).toContain("/login");
    expect(await aiCalls()).toEqual([]);
    expect((await replayAs("m1", action)).text).toContain(
      "次のアクションが書かれていません",
    );
  });
});
