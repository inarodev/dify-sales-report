import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { z } from "zod";
import { findMailConfig } from "@/config/env";
import { saveSummary } from "@/lib/db/summary-store";
import { mailSummary } from "@/lib/mail";
import { buildMail } from "@/lib/mail-content";
import { findSummary } from "@/queries/summary";
import { seededDb } from "@/tests/support/db";
import { mockFetch } from "@/tests/support/fetch";

const DATE = "2026-12-18";
const NOW = "2026-12-21T09:00:00+09:00";
const ENV = {
  RESEND_API_KEY: "key",
  MAIL_TO: "me@example.com",
  APP_BASE_URL: "http://localhost:3000/",
};

const mailSchema = z.object({
  to: z.array(z.string()),
  subject: z.string(),
  html: z.string(),
});

/** まとめを1つ保存し、Resendの代わりを用意する。sentは、送ろうとしたメール */
function setup(t: TestContext, status = 200) {
  const db = seededDb();
  saveSummary(db, {
    date: DATE,
    digest: {
      overall: "全体の要約",
      members: [],
      recurring_topics: [],
      concerns: [
        {
          type: "競合の動き",
          title: "<b>ジムラク</b>",
          detail: "d",
          report_ids: [342, 9999],
        },
      ],
    },
    deals: [],
    now: NOW,
  });
  const calls = mockFetch(t, () => new Response("{}", { status }));
  const send = (env: Record<string, string> = ENV) =>
    mailSummary(db, { date: DATE, now: NOW }, env);
  const sent = () =>
    calls.map(({ body }) => mailSchema.parse(JSON.parse(body)));
  return { db, send, sent };
}

test("MAIL_TOにだけ1回送り、まとめ直しても2通目は送らない", async (t) => {
  const { db, send, sent } = setup(t);
  await send();
  await send();
  const mails = sent();
  assert.equal(mails.length, 1);
  assert.deepEqual(mails[0].to, ["me@example.com"]);
  assert.equal(
    mails[0].subject,
    "12月18日（金）の日報のまとめ（気になる点1件）",
  );
  assert.equal(findSummary(db, DATE)?.mailed_at, NOW);
});

test("本文は記号をそのままの文字として出し、ある日報にだけリンクする", async (t) => {
  const { send, sent } = setup(t);
  await send();
  const [{ html }] = sent();
  assert.match(html, /&lt;b&gt;ジムラク/);
  assert.match(html, /http:\/\/localhost:3000\/reports\/342"/);
  assert.doesNotMatch(html, /9999/);
});

test("設定がなければ送らず、失敗したら送信済みにしない", async (t) => {
  const { db, send, sent } = setup(t, 403);
  await send({});
  assert.equal(sent().length, 0);
  await assert.rejects(send(), /403/);
  assert.equal(findSummary(db, DATE)?.mailed_at, null);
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
  assert.equal(findMailConfig(ENV)?.appBaseUrl, "http://localhost:3000");
  assert.equal(findMailConfig({ ...ENV, MAIL_TO: "" }), null);
  assert.equal(findMailConfig({ ...ENV, RESEND_API_KEY: undefined }), null);
});
