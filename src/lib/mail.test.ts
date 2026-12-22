import assert from "node:assert/strict";
import { test } from "node:test";
import { openDb } from "./db/client.ts";
import { resetDb } from "./db/seed.ts";
import { findSummary, saveSummary } from "./db/summaries.ts";
import { mailSummary } from "./mail.ts";

const DATE = "2026-12-18";
const NOW = "2026-12-21T09:00:00+09:00";
const env = { RESEND_API_KEY: "key", MAIL_TO: "me@example.com", APP_BASE_URL: "http://localhost:3000/" };

function setup() {
  const db = openDb(":memory:");
  resetDb(db);
  const concerns = [{ type: "競合の動き" as const, title: "<b>ジムラク</b>", detail: "d", report_ids: [342, 9999] }];
  saveSummary(db, DATE, { overall: "全体の要約", members: [], recurring_topics: [], concerns }, [], NOW);
  const sent: { to: string[]; subject: string; html: string; text: string }[] = [];
  const post = (status: number) =>
    (async (_url: unknown, init?: RequestInit) => {
      sent.push(JSON.parse(String(init!.body)));
      return new Response("{}", { status });
    }) as typeof fetch;
  return { db, sent, post };
}

test("MAIL_TOにだけ1回送り、まとめ直しても2通目は送らない", async () => {
  const { db, sent, post } = setup();
  await mailSummary(db, DATE, NOW, env, post(200));
  await mailSummary(db, DATE, NOW, env, post(200));
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0]!.to, ["me@example.com"]);
  assert.equal(sent[0]!.subject, "12月18日（金）の日報のまとめ（気になる点1件）");
  assert.equal(findSummary(db, DATE)!.mailed_at, NOW);
});

test("本文は記号をそのままの文字として出し、ある日報にだけリンクする", async () => {
  const { db, sent, post } = setup();
  await mailSummary(db, DATE, NOW, env, post(200));
  const { html } = sent[0]!;
  assert.match(html, /&lt;b&gt;ジムラク/);
  assert.match(html, /http:\/\/localhost:3000\/reports\/342"/);
  assert.doesNotMatch(html, /9999/);
});

test("設定がなければ送らず、失敗したら送信済みにしない", async () => {
  const { db, sent, post } = setup();
  await mailSummary(db, DATE, NOW, {}, post(200));
  assert.equal(sent.length, 0);
  await assert.rejects(mailSummary(db, DATE, NOW, env, post(403)), /403/);
  assert.equal(findSummary(db, DATE)!.mailed_at, null);
});
