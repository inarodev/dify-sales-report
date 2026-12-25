import type { Page } from "@playwright/test";
import {
  aiCalls,
  choice,
  expect,
  holdActions,
  loginAs,
  makeSummary,
  setDifyFailing,
  test,
} from "@/tests/e2e/support/app";
import { countRows, withDb } from "@/tests/e2e/support/db";

// 上司の画面。件数や日数の期待値は、data/seedのダミーデータから数えたもの

test.beforeEach(async ({ context }) => {
  await loginAs(context, "boss");
});

/** 見出しにその文字がある、一覧の1項目 */
const item = (page: Page, heading: string) =>
  page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: heading, exact: true }) });

test.describe("今朝のまとめ", () => {
  test("まとめを作ると、要約・気になる点・担当者ごとが出て、根拠の日報を開ける", async ({
    page,
  }) => {
    await page.goto("/today");
    await expect(
      page.getByText("12月18日（金）の日報が6件届いています。"),
    ).toBeVisible();
    await page.getByRole("button", { name: "前日分をまとめる" }).click();
    await expect(page.getByText("全体の要約の文章です。")).toBeVisible();
    await expect(item(page, "小池 健一")).toContainText("小池さんの要約です。");

    const concern = item(page, "サンプル物流の部長の異動");
    await expect(concern).toContainText("先方の体制の変化");
    // AIが挙げたない日報（9999）は、リンクにならない
    await expect(concern.getByRole("link")).toHaveCount(1);
    await expect(page.locator('a[href*="9999"]')).toHaveCount(0);
    await expect(page.getByText("9999")).toHaveCount(0);

    // 止まっている案件は、AIが挙げなくてもアプリが計算して必ず出す
    await expect(
      page.getByRole("heading", { name: /14日以上、動きのない案件が\d+件/ }),
    ).toBeVisible();

    await concern.getByRole("link", { name: "12/18 小池" }).click();
    await expect(page).toHaveURL("/reports/344");
    await expect(
      page.getByRole("heading", { level: 1, name: "12月18日（金） 小池 健一" }),
    ).toBeVisible();
  });

  test("AIが失敗したらその旨を出し、もう一度押すと作れる", async ({ page }) => {
    await setDifyFailing(true);
    await page.goto("/today");
    const button = page.getByRole("button", { name: "前日分をまとめる" });
    await button.click();
    const alert = page
      .getByRole("alert")
      .filter({ hasText: "まとめの作成に失敗しました。" });
    await expect(alert).toContainText("もう一度お試しください");
    expect(countRows("daily_summaries")).toBe(0);

    await setDifyFailing(false);
    await button.click();
    await expect(page.getByText("全体の要約の文章です。")).toBeVisible();
    await expect(alert).toBeHidden();
  });

  test("まとめ直すと新しい内容に変わり、失敗したときは前の内容が残る", async ({
    page,
  }) => {
    await makeSummary(page);
    withDb((db) =>
      db.exec("UPDATE daily_summaries SET overall = '前に作った要約'"),
    );
    await page.reload();
    await expect(page.getByText("前に作った要約")).toBeVisible();

    await setDifyFailing(true);
    await page.getByRole("button", { name: "まとめ直す" }).click();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "まとめの作成に失敗しました。" }),
    ).toBeVisible();
    await expect(page.getByText("前に作った要約")).toBeVisible();

    await setDifyFailing(false);
    await page.getByRole("button", { name: "まとめ直す" }).click();
    await expect(page.getByText("全体の要約の文章です。")).toBeVisible();
    await expect(page.getByText("前に作った要約")).toHaveCount(0);
  });
});

test.describe("案件の判定", () => {
  test("まとめを作る前は、今朝のまとめへ案内する", async ({ page }) => {
    await page.goto("/deals");
    await page
      .getByRole("main")
      .getByRole("link", { name: "今朝のまとめ" })
      .click();
    await expect(page).toHaveURL("/today");
  });

  test("確定・修正でき、読み込み直してもまとめ直しても残る", async ({
    page,
  }) => {
    await makeSummary(page);
    await page.goto("/deals");
    const deal = item(page, "サンプル歯科");
    const judgement = deal.getByLabel("サンプル歯科の判定");
    const note = deal.getByLabel("サンプル歯科のメモ");
    await expect(judgement).toHaveValue("失注しそう");
    await expect(deal).toContainText("競合と比べられている。");
    await expect(
      deal.getByRole("link", { name: "12/18 北野" }),
    ).toHaveAttribute("href", "/reports/342");
    await expect(page.getByText("（確定済み0件）")).toBeVisible();

    // AIの判定のまま確定する
    await deal.getByRole("button", { name: "確定する" }).click();
    await expect(deal.getByRole("status")).toHaveText("確定済み");
    await expect(page.getByText("（確定済み1件）")).toBeVisible();

    // 直して確定する
    await judgement.selectOption("もう一押し");
    await note.fill("部長に直接会う");
    await deal.getByRole("button", { name: "直して確定する" }).click();

    const expectConfirmed = async () => {
      await expect(deal.getByRole("status")).toHaveText("確定済み");
      await expect(judgement).toHaveValue("もう一押し");
      await expect(note).toHaveValue("部長に直接会う");
      await expect(deal).toContainText("AIの判定は「失注しそう」でした");
      // 確定した判定の見出しの下に移る
      const group = page.locator("section").filter({
        has: page.getByRole("heading", { level: 2, name: "もう一押し" }),
      });
      await expect(
        item(page, "サンプル歯科").and(group.getByRole("listitem")),
      ).toBeVisible();
    };
    await expectConfirmed();
    await page.reload();
    await expectConfirmed();

    withDb((db) =>
      db.exec("UPDATE daily_summaries SET overall = '前に作った要約'"),
    );
    await page.goto("/today");
    await page.getByRole("button", { name: "まとめ直す" }).click();
    await expect(page.getByText("全体の要約の文章です。")).toBeVisible();
    await page.goto("/deals");
    await expectConfirmed();
  });
});

test.describe("会議・1on1の準備", () => {
  test("会議と1on1の案を作れて、切り替えても前の結果が残る", async ({
    page,
  }) => {
    await page.goto("/prep");
    await page.getByRole("button", { name: "準備を作る" }).click();
    const meeting = item(page, "次の営業会議の話題");
    await expect(meeting).toContainText("決めること");
    await expect(
      meeting.getByRole("link", { name: "12/18 小池" }),
    ).toHaveAttribute("href", "/reports/344");

    await choice(page, "何の準備をしますか").selectOption({
      label: "小池 健一との1on1",
    });
    await expect(meeting).toBeHidden();
    await page.getByRole("button", { name: "準備を作る" }).click();
    await expect(item(page, "小池 健一との1on1の話題")).toContainText(
      "聞くこと",
    );
    expect((await aiCalls()).map((c) => c.body.inputs?.target)).toEqual([
      "次の営業会議",
      "小池 健一との1on1",
    ]);

    await choice(page, "何の準備をしますか").selectOption({
      label: "次の営業会議",
    });
    await expect(meeting).toBeVisible();
  });

  test("AIが失敗したらその旨を出し、もう一度押すと作れる", async ({ page }) => {
    await setDifyFailing(true);
    await page.goto("/prep");
    await page.getByRole("button", { name: "準備を作る" }).click();
    const alert = page
      .getByRole("alert")
      .filter({ hasText: "準備の作成に失敗しました。" });
    await expect(alert).toBeVisible();
    await setDifyFailing(false);
    await page.getByRole("button", { name: "準備を作る" }).click();
    await expect(item(page, "次の営業会議の話題")).toBeVisible();
    await expect(alert).toBeHidden();
  });
});

test("グラフに、失注10件の理由と、新規の受注8件の日数が出る", async ({
  page,
}) => {
  await page.goto("/charts");
  const section = (name: string) =>
    page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name }) });

  const lost = section("失注の理由（10件）");
  await expect(lost.locator("tbody tr")).toHaveCount(10);
  await expect(
    lost.getByRole("row").filter({ hasText: "サンプル塗装" }),
  ).toContainText("12/2");
  // 棒の上から順に、軸の名前と件数
  await expect(
    lost.locator(".recharts-yAxis-tick-labels text, .recharts-yAxis text"),
  ).toHaveText(["価格", "機能不足", "競合", "予算・時期"]);
  await expect(lost.locator(".recharts-label-list text")).toHaveText([
    "4件",
    "3件",
    "2件",
    "1件",
  ]);

  const won = section("初回訪問から受注までの日数（新規8件）");
  await expect(
    won.getByText("短い順に並べると、真ん中は49日です。"),
  ).toBeVisible();
  await expect(won.locator(".recharts-label-list text")).toHaveText([
    "17日",
    "39日",
    "41日",
    "48日",
    "50日",
    "52日",
    "57日",
    "64日",
  ]);
  await expect(
    won.locator(".recharts-yAxis-tick-labels text, .recharts-yAxis text"),
  ).toHaveText([
    "サンプルIT",
    "サンプルホーム",
    "サンプル楽器",
    "サンプル電設",
    "サンプル工務店",
    "サンプル保育園",
    "サンプル学習塾",
    "サンプル清掃サービス",
  ]);
});

test.describe("日報に質問", () => {
  const input = (page: Page) => page.getByRole("textbox", { name: "質問" });
  const ask = (page: Page) => page.getByRole("button", { name: "質問する" });

  test("答えから日報を開け、2問目は会話の続きとして送る", async ({ page }) => {
    await page.goto("/chat");
    await input(page).fill("1問目の質問");
    await ask(page).click();
    const log = page.getByRole("log");
    await expect(log).toContainText("「1問目の質問」への答えです");
    await expect(log).not.toContainText("日報ID");
    await expect(input(page)).toHaveValue("");

    await input(page).fill("2問目の質問");
    await ask(page).click();
    await expect(log).toContainText("「2問目の質問」への答えです");
    await expect(log).toContainText("「1問目の質問」への答えです");
    expect(
      (await aiCalls()).map((c) => [c.body.query, c.body.conversation_id]),
    ).toEqual([
      ["1問目の質問", ""],
      ["2問目の質問", "conversation-1"],
    ]);

    await log.getByRole("link", { name: "12/18 小池" }).last().click();
    await expect(page).toHaveURL("/reports/344");
  });

  test("質問の例を押すと、そのまま質問できる", async ({ page }) => {
    await page.goto("/chat");
    await page
      .getByRole("button", { name: "サンプル観光バスの件、どうなってる？" })
      .click();
    await expect(page.getByRole("log")).toContainText(
      "「サンプル観光バスの件、どうなってる？」への答えです",
    );
  });

  test("失敗したら質問が入力欄に戻り、そのまま聞き直せる", async ({ page }) => {
    await setDifyFailing(true);
    await page.goto("/chat");
    await input(page).fill("消えてほしくない質問");
    await ask(page).click();
    await expect(page.getByRole("log")).toContainText(
      "質問への回答に失敗しました。",
    );
    await expect(input(page)).toHaveValue("消えてほしくない質問");
    await setDifyFailing(false);
    await ask(page).click();
    await expect(page.getByRole("log")).toContainText(
      "「消えてほしくない質問」への答えです",
    );
  });
});

test("質問が失敗しても、待つ間に書き始めた次の質問は消えない", async ({
  page,
}) => {
  await setDifyFailing(true);
  await page.goto("/chat");
  const release = await holdActions(page);
  const input = page.getByRole("textbox", { name: "質問" });
  await input.fill("先の質問");
  await page.getByRole("button", { name: "質問する" }).click();
  await input.fill("次の質問");
  release();
  await expect(page.getByRole("log")).toContainText(
    "質問への回答に失敗しました。",
  );
  await expect(input).toHaveValue("次の質問");
});

test.describe("日報の一覧", () => {
  const filter = (page: Page) =>
    page.getByRole("button", { name: "絞り込む" }).click();

  test("担当者・期間・言葉・訪問先で絞り込め、やめると全部に戻る", async ({
    page,
  }) => {
    await page.goto("/reports");
    await expect(page.getByText("346件", { exact: true })).toBeVisible();

    await choice(page, "担当者").selectOption({ label: "栗田 彩花" });
    await page.getByLabel("いつから").fill("2026-12-01");
    await page.getByLabel("いつまで").fill("2026-12-18");
    await filter(page);
    await expect(page.getByText("14件")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(14);
    await expect(
      page.getByRole("article").getByRole("heading", { name: "栗田 彩花" }),
    ).toHaveCount(14);
    await expect(choice(page, "担当者")).toHaveValue("m3");

    await page.getByRole("link", { name: "絞り込みをやめる" }).click();
    await expect(page).toHaveURL("/reports");
    await expect(page.getByText("346件", { exact: true })).toBeVisible();
    await expect(choice(page, "担当者")).toHaveValue("");

    await page
      .getByRole("searchbox", { name: "含まれる言葉" })
      .fill("ジムラク");
    await filter(page);
    await expect(page.getByRole("article")).toHaveCount(7);
    for (const article of await page.getByRole("article").all())
      await expect(article).toContainText("ジムラク");

    await choice(page, "訪問先").selectOption({ label: "サンプル歯科" });
    await filter(page);
    await expect(page.getByRole("searchbox")).toHaveValue("ジムラク");
    await expect(
      page.getByRole("link", { name: "12月18日（金） 北野 大輔の日報を開く" }),
    ).toBeVisible();
    for (const article of await page.getByRole("article").all())
      await expect(article).toContainText("サンプル歯科");
  });

  test("当てはまる日報がなければ、その旨を出す", async ({ page }) => {
    // %は、何にでも当てはまる記号ではなく、ただの文字として探す
    await page.goto("/reports");
    await page.getByRole("searchbox", { name: "含まれる言葉" }).fill("%_%");
    await filter(page);
    await expect(page.getByText("条件に合う日報はありません。")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
  });

  test("ページを送っても絞り込みが残り、最後のページで止まる", async ({
    page,
  }) => {
    await page.goto("/reports?member=m1");
    const pager = page.getByRole("navigation", { name: "ページ" });
    await expect(pager).toContainText("1 / 4ページ");
    await expect(page.getByRole("article")).toHaveCount(18);
    await expect(pager.getByRole("link", { name: "新しい日報" })).toHaveCount(
      0,
    );
    const first = await page
      .getByRole("article")
      .first()
      .getByRole("link")
      .getAttribute("href");

    await pager.getByRole("link", { name: "前の日報" }).click();
    await expect(pager).toContainText("2 / 4ページ");
    await expect(page).toHaveURL("/reports?member=m1&page=2");
    expect(
      await page
        .getByRole("article")
        .first()
        .getByRole("link")
        .getAttribute("href"),
    ).not.toBe(first);

    // 58件なので、最後は4件。行きすぎたページの番号でも最後のページを出す
    await page.goto("/reports?member=m1&page=99");
    await expect(pager).toContainText("4 / 4ページ");
    await expect(page.getByRole("article")).toHaveCount(4);
    await expect(pager.getByRole("link", { name: "前の日報" })).toHaveCount(0);
  });
});
