import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { type Db, openDb } from "@/lib/db/client";
import { findMember, listReports } from "@/lib/db/queries";
import { resetDb } from "@/lib/db/seed";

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
const { canRead, homeOf } = await import("@/lib/session");
const { loadReport } = await import("@/lib/report-access");

const db = openDb(":memory:");
resetDb(db);
// getDbが手元のapp.dbを開かないよう、先にメモリ上のDBを入れておく
(globalThis as unknown as { appDb?: Db }).appDb = db;

const sales = findMember(db, "m1")!;
const other = findMember(db, "m2")!;
const manager = { ...sales, id: "boss", role: "manager" as const };
const own = listReports(db, { memberId: "m1" }, { limit: 1, offset: 0 })[0]!;
const notFound = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

test("日報を読めるのは、本人と上司だけ", () => {
  assert.equal(canRead(sales, own), true);
  assert.equal(canRead(other, own), false);
  assert.equal(canRead(manager, own), true);
});

test("最初の画面は、役割で変わる", () => {
  assert.equal(homeOf(sales), "/reports/new");
  assert.equal(homeOf(manager), "/today");
});

test("URLのIDから日報を取る。他人の日報は、ない日報と同じ「見つかりません」になる", () => {
  assert.equal(loadReport(String(own.id), sales).id, own.id);
  assert.equal(loadReport(String(own.id), manager).id, own.id);
  assert.throws(() => loadReport(String(own.id), other), notFound);
  assert.throws(() => loadReport("999999999", manager), notFound);
});

test("数字でないIDや大きすぎるIDは、「見つかりません」にする", () => {
  for (const id of [
    "",
    "abc",
    "-1",
    "1.5",
    "1e2",
    `${own.id} OR 1=1`,
    "9".repeat(30),
  ])
    assert.throws(() => loadReport(id, manager), notFound, id);
});
