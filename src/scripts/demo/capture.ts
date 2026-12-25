// 紹介用のスクリーンショットを撮る：画面を実際に操作し、本物のDifyの答えを載せる。
// 実行：`npm run db:reset`と`npm run build`のあと、`DIFY_DATASET_API_KEY= npm run start`で起動しておき、`npm run demo:capture`
//   一部だけ撮る：npm run demo:capture -- hint chat
// 書き出し先：demo-output/。Difyの実行を5回使う。
// 日報は、ひと声が出たところで止めて提出しない。ただしAIの混雑でひと声が出ないとそのまま提出されるので、
// ナレッジのキーを空にして起動し、撮影用の日報がDifyに入らないようにする
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const BASE = process.env.DEMO_URL || "http://localhost:3000";
const OUT = join(import.meta.dirname, "../../../demo-output");
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

/** その人でログインした、新しい画面 */
async function open(memberId: string, path: string) {
  const context = await browser.newContext({
    viewport: { width: 1200, height: 800 },
    deviceScaleFactor: 2,
    locale: "ja-JP",
  });
  context.setDefaultTimeout(120_000);
  await context.addCookies([
    { name: "demo_member", value: memberId, url: BASE },
  ]);
  const page = await context.newPage();
  await page.goto(BASE + path);
  const shot = (name: string) =>
    // ボタンが押せる色に戻る途中で写らないよう、動きは終わらせてから撮る
    page.screenshot({ path: join(OUT, `${name}.png`), animations: "disabled" });
  return { page, shot };
}

async function hint() {
  const { page, shot } = await open("m5", "/reports/new");
  await page
    .getByRole("combobox", { name: /^活動の種類/ })
    .selectOption("見積もり提出");
  await page
    .getByRole("combobox", { name: /^訪問先/ })
    .selectOption({ label: "サンプル広告" });
  await page
    .getByRole("textbox", { name: /^商談内容/ })
    .fill("プロへの切り替えの見積もりについて、野口さんと電話で話しました。");
  await page.getByRole("button", { name: "提出する" }).click();
  await page.getByText("AIからのひと声").waitFor();
  // 入力欄の最後（所感）までが1枚に入る高さにする
  await page.setViewportSize({ width: 1200, height: 880 });
  await shot("01-hint");
}

async function summary() {
  const { page, shot } = await open("boss", "/today");
  await page.getByRole("button", { name: "前日分をまとめる" }).click();
  await page.getByRole("heading", { name: "気になる点" }).waitFor();
  await shot("02-today");

  await page.goto(`${BASE}/deals`);
  // AIの「失注しそう」を上司が直し、メモを付けて確定したところ
  await page.getByLabel("サンプル歯科の判定").selectOption("もう一押し");
  await page.getByLabel("サンプル歯科のメモ").fill("週明けに同行する");
  await page
    .locator("form", { has: page.getByLabel("サンプル歯科の判定") })
    .getByRole("button")
    .click();
  await page.getByText("確定済み1件").waitFor();
  await page
    .getByLabel("サンプル歯科の判定")
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  await shot("03-deals");
}

async function prep() {
  const { page, shot } = await open("boss", "/prep");
  await page
    .getByLabel("何の準備をしますか")
    .selectOption({ label: "小池 健一との1on1" });
  await page.getByRole("button", { name: "準備を作る" }).click();
  await page.getByRole("heading", { name: "小池 健一との1on1" }).waitFor();
  await shot("04-prep");
}

async function charts() {
  const { page, shot } = await open("boss", "/charts");
  await page.locator(".recharts-bar-rectangle").first().waitFor();
  await shot("05-charts");
}

async function chat() {
  const { page, shot } = await open("boss", "/chat");
  await page.getByRole("button", { name: /サンプル観光バス/ }).click();
  await page.getByRole("log").getByRole("link").first().waitFor();
  await shot("06-chat");
}

const SCENES = { hint, summary, prep, charts, chat };
const only = process.argv.slice(2);
await Promise.all(
  Object.entries(SCENES).map(([name, run]) =>
    only.length === 0 || only.includes(name) ? run() : undefined,
  ),
);
await browser.close();
console.log("demo-output/に書き出しました");
