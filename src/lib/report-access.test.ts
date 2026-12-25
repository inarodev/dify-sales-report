import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { findMember } from "@/queries/member";
import { listReports } from "@/queries/report";
import type { Member } from "@/types/member";
import { seededDb } from "@/tests/support/db";
import { present } from "@/tests/support/present";

// next/headersなどは、Node.jsだけでは拡張子がないと見つからない。Cookieを読む処理は、ここでは呼ばない
registerHooks({
  resolve: (specifier, context, nextResolve) =>
    nextResolve(
      /^next\/(headers|navigation)$/.test(specifier)
        ? `${specifier}.js`
        : specifier,
      context,
    ),
});
const { homeOf } = await import("@/lib/session");
const { canRead, loadOwnReport, loadReport } =
  await import("@/lib/report-access");

const db = seededDb();
// getDbが手元のapp.dbを開かないよう、先にメモリ上のDBを入れておく
globalThis.appDb = db;

const SALES = present(findMember(db, "m1"));
const OTHER = present(findMember(db, "m2"));
const MANAGER: Member = { ...SALES, id: "boss", role: "manager" };
const [OWN] = listReports(db, { memberId: "m1" }, { limit: 1, offset: 0 });
const NOT_FOUND = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

test("日報を読めるのは、本人と上司だけ", () => {
  assert.equal(canRead(SALES, OWN), true);
  assert.equal(canRead(OTHER, OWN), false);
  assert.equal(canRead(MANAGER, OWN), true);
});

test("最初の画面は、役割で変わる", () => {
  assert.equal(homeOf(SALES), "/reports/new");
  assert.equal(homeOf(MANAGER), "/today");
});

test("URLのIDから日報を取る。他人の日報は、ない日報と同じ「見つかりません」になる", () => {
  assert.equal(loadReport(String(OWN.id), SALES).id, OWN.id);
  assert.equal(loadReport(String(OWN.id), MANAGER).id, OWN.id);
  assert.throws(() => loadReport(String(OWN.id), OTHER), NOT_FOUND);
  assert.throws(() => loadReport("999999999", MANAGER), NOT_FOUND);
});

test("数字でないIDや大きすぎるIDは、「見つかりません」にする", () => {
  for (const id of [
    "",
    "abc",
    "-1",
    "1.5",
    "1e2",
    `${OWN.id} OR 1=1`,
    "9".repeat(30),
  ])
    assert.throws(() => loadReport(id, MANAGER), NOT_FOUND, id);
});

test("書き直せるのは本人だけ。上司が開いても「見つかりません」になる", () => {
  assert.equal(loadOwnReport(String(OWN.id), SALES).id, OWN.id);
  assert.throws(() => loadOwnReport(String(OWN.id), MANAGER), NOT_FOUND);
  assert.throws(() => loadOwnReport(String(OWN.id), OTHER), NOT_FOUND);
});
