import type { Page } from "@playwright/test";
import {
  aiCalls,
  choice,
  expect,
  field,
  fillReport,
  holdActions,
  loginAs,
  test,
} from "@/tests/e2e/support/app";
import { countRows } from "@/tests/e2e/support/db";

// 営業担当者が日報を出すまで。川村さん（m1）は12月18日まで提出済みで、今日（12月21日）はまだ

const submit = (page: Page) =>
  page.getByRole("button", { name: "提出する", exact: true });
const saved = (page: Page) =>
  page.getByRole("status").filter({ hasText: "日報を保存しました。" });
const countToday = () =>
  countRows("daily_reports", "member_id = 'm1' AND report_date = '2026-12-21'");

test.beforeEach(async ({ context }) => {
  await loginAs(context, "m1");
});

test("空のまま提出すると欄ごとにエラーが出て、直した欄のエラーだけが消える", async ({
  page,
}) => {
  await page.goto("/reports/new");
  await submit(page).click();
  const alert = page
    .getByRole("alert")
    .filter({ hasText: "入力を確かめてください" });
  const customerError = page.getByText("訪問先を選んでください");
  const contentError = page.getByText("商談内容を入れてください");
  await expect(alert).toBeVisible();
  await expect(customerError).toBeVisible();
  await expect(contentError).toBeVisible();
  await expect(field(page, "商談内容")).toHaveAttribute("aria-invalid", "true");

  await field(page, "商談内容").fill("条件を確認した。");
  await expect(contentError).toBeHidden();
  await expect(field(page, "商談内容")).toHaveAttribute(
    "aria-invalid",
    "false",
  );
  await expect(customerError).toBeVisible();

  await choice(page, "訪問先").selectOption({ label: "サンプル精機" });
  await expect(customerError).toBeHidden();
  await expect(alert).toBeHidden();
  expect(await aiCalls()).toEqual([]);
  expect(countToday()).toBe(0);
});

test("訪問先の要らない活動に変えると、訪問先のエラーが消える", async ({
  page,
}) => {
  await page.goto("/reports/new");
  await submit(page).click();
  await expect(page.getByText("訪問先を選んでください")).toBeVisible();
  await choice(page, "活動の種類").selectOption("社内作業");
  await expect(page.getByText("訪問先を選んでください")).toBeHidden();
  await expect(page.getByText("商談内容を入れてください")).toBeVisible();
});

test("先の日付では提出できない", async ({ page }) => {
  await page.goto("/reports/new");
  await page.getByLabel(/^日付/).fill("2026-12-22");
  await fillReport(page, { nextAction: "見積もりを送る" });
  await submit(page).click();
  await expect(page.getByText("先の日付の日報は書けません")).toBeVisible();
  await page.getByLabel(/^日付/).fill("2026-12-21");
  await expect(page.getByText("先の日付の日報は書けません")).toBeHidden();
  await submit(page).click();
  await expect(saved(page)).toBeVisible();
});

test("ひと声が出たあと、直さずにそのまま提出できる", async ({ page }) => {
  await page.goto("/reports/new");
  await fillReport(page);
  await submit(page).click();
  const voice = page
    .getByRole("status")
    .filter({ hasText: "AIからのひと声（まだ提出していません）" });
  await expect(voice).toContainText("活動1：次のアクションが書かれていません");
  expect(countToday()).toBe(0);

  await page.getByRole("button", { name: "この内容で提出する" }).click();
  await expect(saved(page)).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: "12月21日（月） 川村 真理子" }),
  ).toBeVisible();
  await expect(page.getByText("条件を確認した。")).toBeVisible();
  // ひと声は1回だけ聞く
  expect(await aiCalls()).toHaveLength(1);
  expect(countToday()).toBe(1);
});

test("指摘がなければ、1回押すだけで保存される", async ({ page }) => {
  await page.goto("/reports/new");
  await fillReport(page, { nextAction: "見積もりを送る" });
  await submit(page).click();
  await expect(saved(page)).toBeVisible();
  await expect(page.getByText("見積もりを送る")).toBeVisible();
  const calls = await aiCalls();
  expect(calls.map((c) => c.body.inputs?.task)).toEqual(["check"]);
  expect(calls[0].body.inputs?.reports).toContain("訪問先：サンプル精機");

  await page.goto("/my-reports");
  await expect(
    page.getByRole("link", { name: "12月21日（月） 川村 真理子の日報を開く" }),
  ).toBeVisible();
});

test("AIが失敗しても提出できる", async ({ page }) => {
  await page.goto("/reports/new");
  await fillReport(page, { content: "AI失敗" });
  await submit(page).click();
  await expect(saved(page)).toBeVisible();
  expect(await aiCalls()).toHaveLength(1);
  expect(countToday()).toBe(1);
});

test("同じ日の日報は2つ出せず、書き直しの画面に移れる", async ({ page }) => {
  await page.goto("/reports/new");
  await page.getByLabel(/^日付/).fill("2026-12-18");
  await fillReport(page, { nextAction: "見積もりを送る" });
  await submit(page).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "この日の日報は、もう提出しています" }),
  ).toBeVisible();
  await expect(page.getByLabel(/^日付/)).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  // 書いた内容は消えない
  await expect(field(page, "商談内容")).toHaveValue("条件を確認した。");
  await page.getByRole("link", { name: "その日報を書き直す" }).click();
  await expect(page).toHaveURL("/reports/341/edit");
  await expect(
    page.getByRole("heading", { level: 1, name: "日報を書き直す" }),
  ).toBeVisible();
});

test("書き直しでは、次のアクションが空でもひと声を聞かずに保存する", async ({
  page,
}) => {
  await page.goto("/reports/341");
  await page.getByRole("link", { name: "書き直す" }).click();
  await field(page, "商談内容").first().fill("書き直した商談内容。");
  await field(page, "次のアクション").first().fill("");
  await page.getByRole("button", { name: "書き直しを保存する" }).click();
  await expect(saved(page)).toBeVisible();
  await expect(page).toHaveURL(/\/reports\/341\?/);
  await expect(page.getByText("書き直した商談内容。")).toBeVisible();
  await expect(
    page.getByText(/12月21日（月）\d\d:\d\dに書き直し/),
  ).toBeVisible();
  expect(await aiCalls()).toEqual([]);
});

test("活動を足して、途中の活動を消しても、残りの内容が入れ替わらない", async ({
  page,
}) => {
  await page.goto("/reports/new");
  await fillReport(page, {
    content: "消すほうの活動",
    nextAction: "消すほうの予定",
  });
  await page.getByRole("button", { name: "活動を足す" }).click();
  await choice(page, "活動の種類").nth(1).selectOption("社内作業");
  await field(page, "商談内容").nth(1).fill("残すほうの活動");
  await field(page, "次のアクション").nth(1).fill("残すほうの予定");
  await page.getByRole("button", { name: "活動1を消す" }).click();
  await expect(field(page, "商談内容")).toHaveValue("残すほうの活動");
  await submit(page).click();
  await expect(saved(page)).toBeVisible();
  await expect(page.getByText("残すほうの活動")).toBeVisible();
  await expect(page.getByText("消すほうの活動")).toHaveCount(0);
});

test("HTMLや改行を入れても、入れた文字のまま表示する", async ({ page }) => {
  const dialogs: string[] = [];
  page.on("dialog", async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  const text = `<img src="x" onerror="alert(1)"><b>太字</b>&amp;\n2行目`;
  await page.goto("/reports/new");
  await fillReport(page, {
    content: text,
    nextAction: "<script>alert(2)</script>",
  });
  await field(page, "顧客に言われたこと").fill("<i>値段</i>\n高い");
  await field(page, "所感").fill("<u>所感</u>\n2行目");
  await submit(page).click();
  await expect(saved(page)).toBeVisible();

  const main = page.getByRole("main");
  // innerTextは、画面で折り返して見える改行だけを改行として返す
  const shown = await main.innerText();
  for (const expected of [
    text,
    "<script>alert(2)</script>",
    "<i>値段</i>\n高い",
    "<u>所感</u>\n2行目",
  ])
    expect(shown).toContain(expected);
  await expect(main.locator("img, b, i, u, script")).toHaveCount(0);
  expect(dialogs).toEqual([]);
});

test("先の日付と同じ日の重複は、AIに聞く前に止まる", async ({
  page,
  context,
}) => {
  await loginAs(context, "m1");
  await page.goto("/reports/new");
  await fillReport(page);
  await page.getByLabel("日付").fill("2026-12-22");
  await page.getByRole("button", { name: "提出する" }).click();
  await expect(page.getByText("先の日付の日報は書けません")).toBeVisible();
  // ダミーデータに日報がある日
  await page.getByLabel("日付").fill("2026-12-18");
  await page.getByRole("button", { name: "提出する" }).click();
  await expect(
    page.getByText("この日の日報は、もう提出しています"),
  ).toBeVisible();
  expect(await aiCalls()).toEqual([]);
});

test("ひと声のあと、指摘された活動を書き直すと印が付き、その活動を消すと指摘も消える", async ({
  page,
  context,
}) => {
  await loginAs(context, "m1");
  await page.goto("/reports/new");
  await fillReport(page);
  await page.getByRole("button", { name: "提出する" }).click();
  const hint = page
    .getByRole("listitem")
    .filter({ hasText: "次のアクションが書かれていません" });
  await expect(hint).toBeVisible();
  await expect(hint).not.toContainText("書き直しました");
  await field(page, "次のアクション").fill("来週電話する");
  await expect(hint).toContainText("書き直しました");

  await page.getByRole("button", { name: "活動を足す" }).click();
  await page.getByRole("button", { name: "活動1を消す" }).click();
  await expect(hint).toBeHidden();
});

test("AIが読んでいる間は書き足せない（古い内容だけが保存され、書き足しが消えるのを防ぐ）", async ({
  page,
}) => {
  await page.goto("/reports/new");
  await fillReport(page, { nextAction: "見積もりを送る" });
  const release = await holdActions(page);
  await submit(page).click();
  await expect(
    page.getByRole("button", { name: "AIが読んでいます" }),
  ).toBeDisabled();
  await expect(field(page, "商談内容")).toBeDisabled();
  release();
  await expect(saved(page)).toBeVisible();
});

test("日付を変えると重複のエラーが消え、活動を消すと残りのエラーも消える", async ({
  page,
}) => {
  await page.goto("/reports/new");
  await page.getByLabel(/^日付/).fill("2026-12-18");
  await fillReport(page);
  await submit(page).click();
  const alert = page.getByText("この日の日報は、もう提出しています");
  await expect(alert).toBeVisible();
  await page.getByLabel(/^日付/).fill("2026-12-21");
  await expect(alert).toBeHidden();

  await page.getByRole("button", { name: "活動を足す" }).click();
  await submit(page).click();
  const error = page.getByText("商談内容を入れてください");
  await expect(error).toBeVisible();
  await page.getByRole("button", { name: "活動2を消す" }).click();
  await expect(error).toBeHidden();
  await expect(page.getByText("入力を確かめてください")).toBeHidden();
});
