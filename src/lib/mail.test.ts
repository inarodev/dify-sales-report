import assert from "node:assert/strict";
import { test } from "node:test";
import { openDb } from "@/lib/db/client";
import { resetDb } from "@/lib/db/seed";
import { findSummary, saveSummary } from "@/lib/db/summaries";
import { buildMail, mailReady, mailSummary } from "@/lib/mail";

const DATE = "2026-12-18";
const NOW = "2026-12-21T09:00:00+09:00";
const env = {
  RESEND_API_KEY: "key",
  MAIL_TO: "me@example.com",
  APP_BASE_URL: "http://localhost:3000/",
};

function setup() {
  const db = openDb(":memory:");
  resetDb(db);
  const concerns = [
    {
      type: "競合の動き" as const,
      title: "<b>ジムラク</b>",
      detail: "d",
      report_ids: [342, 9999],
    },
  ];
  saveSummary(
    db,
    DATE,
    { overall: "全体の要約", members: [], recurring_topics: [], concerns },
    [],
    NOW,
  );
  const sent: { to: string[]; subject: string; html: string; text: string }[] =
    [];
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
  assert.equal(
    sent[0]!.subject,
    "12月18日（金）の日報のまとめ（気になる点1件）",
  );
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

test("AIの書いた文は、どの欄でもHTMLとして働かない", () => {
  const evil = `<img src="x" onerror="alert(1)">&`;
  const { html } = buildMail(
    {
      target_date: DATE,
      overall: evil,
      members: [],
      concerns: [
        { type: "その他", title: evil, detail: evil, report_ids: [1] },
      ],
      created_at: NOW,
      mailed_at: null,
    },
    { 1: { date: DATE, name: evil } },
    "http://localhost:3000",
  );
  assert.doesNotMatch(html, /<img/);
  assert.equal(
    html.split(
      "&lt;img src=&quot;x&quot; onerror=&quot;alert(1)&quot;&gt;&amp;",
    ).length - 1,
    4,
  );
});

test("気になる点がない日は、そう書いて送る", () => {
  const mail = buildMail(
    {
      target_date: DATE,
      overall: "平穏",
      members: [],
      concerns: [],
      created_at: NOW,
      mailed_at: null,
    },
    {},
    "http://localhost:3000",
  );
  for (const body of [mail.html, mail.text])
    assert.match(body, /気になる点は見つかりませんでした/);
});

test("キーと宛先の両方がそろったときだけ、送る設定とみなす", () => {
  assert.equal(mailReady(env), true);
  assert.equal(mailReady({ ...env, MAIL_TO: "" }), false);
  assert.equal(mailReady({ ...env, RESEND_API_KEY: undefined }), false);
});
