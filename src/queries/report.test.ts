import assert from "node:assert/strict";
import { test } from "node:test";
import { createReport } from "@/lib/db/report-store";
import { resetDb } from "@/lib/db/seed";
import { listMembers } from "@/queries/member";
import {
  countReports,
  getReportPage,
  listReportRefs,
  listReports,
  previousReportDate,
} from "@/queries/report";
import { seededDb } from "@/tests/support/db";
import { INPUT } from "@/tests/support/report-input";

test("シードを2回入れても、同じ初期状態になる", () => {
  const db = seededDb();
  createReport(db, "m1", INPUT, "2026-12-21T18:00:00+09:00");
  assert.equal(countReports(db, {}), 347);
  resetDb(db);
  assert.equal(countReports(db, {}), 346);
  assert.equal(listMembers(db).length, 7);
});

test("担当者・日付・言葉で絞り込める", () => {
  const db = seededDb();
  const day = listReports(
    db,
    { from: "2026-12-18", to: "2026-12-18" },
    { limit: 50, offset: 0 },
  );
  assert.deepEqual(
    day.map((r) => r.member_id),
    ["m1", "m2", "m3", "m4", "m5", "m6"],
  );
  assert.ok(day.every((r) => r.activities.length > 0));
  const hits = listReports(
    db,
    { keyword: "ジムラク" },
    { limit: 50, offset: 0 },
  );
  assert.ok(
    hits.length >= 4 &&
      hits.every((r) => JSON.stringify(r).includes("ジムラク")),
  );
  assert.equal(countReports(db, { keyword: "%" }), 0); // 記号は、ただの文字として探す
});

test("検索の%・_・\\は、ただの文字として探す", () => {
  const db = seededDb();
  const dates = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07"];
  const notes = ["値引き10%まで", "型番A_1", "型番AB1", "C:\\data"];
  notes.forEach((note, i) =>
    createReport(
      db,
      "m1",
      { ...INPUT, reportDate: dates[i], note },
      "2027-01-07T18:00:00+09:00",
    ),
  );
  const found = (keyword: string) =>
    listReports(
      db,
      { keyword, from: "2027-01-01" },
      { limit: 50, offset: 0 },
    ).map((r) => r.note);
  assert.deepEqual(found("0%ま"), ["値引き10%まで"]);
  assert.deepEqual(found("1%で"), []);
  assert.deepEqual(found("A_1"), ["型番A_1"]);
  assert.deepEqual(found(":\\d"), ["C:\\data"]);
  assert.deepEqual(found("' OR 1=1 --"), []);
});

test("言葉は、所感・商談内容・顧客の言葉・次のアクション・顧客名のどれにあっても見つかる", () => {
  const db = seededDb();
  const activity = INPUT.activities[0];
  const id = createReport(
    db,
    "m1",
    {
      ...INPUT,
      note: "語い",
      activities: [
        {
          ...activity,
          content: "語ろ",
          customerSaid: "語は",
          nextAction: "語に",
        },
      ],
    },
    "2026-12-21T18:00:00+09:00",
  );
  for (const keyword of ["語い", "語ろ", "語は", "語に", "サンプル精機"]) {
    assert.deepEqual(
      listReports(
        db,
        { keyword, from: "2026-12-21" },
        { limit: 50, offset: 0 },
      ).map((r) => r.id),
      [id],
      keyword,
    );
  }
});

test("訪問先・担当者・期間の条件は、すべてに当てはまる日報だけに絞る。件数も一覧と合う", () => {
  const db = seededDb();
  const filter = {
    customerId: "c01",
    memberId: "m1",
    from: "2026-10-01",
    to: "2026-11-30",
  };
  const rows = listReports(db, filter, { limit: 500, offset: 0 });
  assert.ok(rows.length > 0);
  for (const r of rows) {
    assert.ok(
      r.member_id === "m1" &&
        r.report_date >= filter.from &&
        r.report_date <= filter.to,
    );
    assert.ok(r.activities.some((a) => a.customer_id === "c01"));
  }
  assert.equal(countReports(db, filter), rows.length);
  assert.equal(
    countReports(db, { ...filter, memberId: "m2" }) + rows.length,
    countReports(db, { ...filter, memberId: undefined }),
  );
});

test("ページを分けても、重なりも抜けもない", () => {
  const db = seededDb();
  const ids = (limit: number, offset: number) =>
    listReports(db, {}, { limit, offset }).map((r) => r.id);
  assert.deepEqual([...ids(20, 0), ...ids(20, 20)], ids(40, 0));
  assert.deepEqual(ids(20, 346), []);
});

test("前日分は、土日をとばして日報がある最後の日", () => {
  const db = seededDb();
  assert.equal(previousReportDate(db, "2026-12-21"), "2026-12-18");
  assert.equal(previousReportDate(db, "2020-01-01"), null);
});

test("根拠の日報へのリンクの情報は、DBにある日報の分だけ返す", () => {
  const db = seededDb();
  assert.deepEqual(listReportRefs(db, [344, 344, 9999]), {
    344: { date: "2026-12-18", name: "小池" },
  });
  assert.deepEqual(listReportRefs(db, []), {});
});

test("行きすぎたページの番号は、最後のページにする", () => {
  const db = seededDb();
  const last = getReportPage(db, { memberId: "m1" }, { page: 99, size: 18 });
  assert.deepEqual(
    [last.page, last.pageCount, last.count, last.reports.length],
    [4, 4, 58, 4],
  );
  const none = getReportPage(
    db,
    { keyword: "ない言葉" },
    { page: 2, size: 18 },
  );
  assert.deepEqual([none.page, none.pageCount, none.count], [1, 1, 0]);
});
