import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays } from "@/lib/dates";
import {
  fieldErrors,
  type ReportInput,
  reportInputSchema,
} from "@/lib/report-input";
import { openDb } from "@/lib/db/client";
import {
  checkReferences,
  countReports,
  createReport,
  findReport,
  listDealProgress,
  listMembers,
  listReports,
  updateReport,
} from "@/lib/db/queries";
import { resetDb } from "@/lib/db/seed";

function seededDb() {
  const db = openDb(":memory:");
  resetDb(db);
  return db;
}

const input: ReportInput = {
  reportDate: "2026-12-21",
  note: "",
  activities: [
    {
      activityType: "既存フォロー",
      customerId: "c01",
      dealId: null,
      content: "定期訪問",
      customerSaid: "",
      nextAction: "",
    },
    {
      activityType: "社内作業",
      customerId: null,
      dealId: null,
      content: "資料作成",
      customerSaid: "",
      nextAction: "",
    },
  ],
};

test("シードを2回入れても、同じ初期状態になる", () => {
  const db = seededDb();
  createReport(db, "m1", input, "2026-12-21T18:00:00+09:00");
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

test("日報を作り、書き直せる。1人1日1件まで", () => {
  const db = seededDb();
  const id = createReport(db, "m1", input, "2026-12-21T18:00:00+09:00");
  assert.equal(
    findReport(db, id)!.activities[0]!.customer_name,
    "サンプル精機",
  );
  assert.throws(
    () => createReport(db, "m1", input, "2026-12-21T18:01:00+09:00"),
    /UNIQUE/,
  );
  updateReport(
    db,
    id,
    { ...input, note: "追記", activities: [input.activities[1]!] },
    "2026-12-21T19:00:00+09:00",
  );
  const updated = findReport(db, id)!;
  assert.equal(updated.note, "追記");
  assert.deepEqual(
    updated.activities.map((a) => a.content),
    ["資料作成"],
  );
  assert.equal(updated.submitted_at, "2026-12-21T18:00:00+09:00");
});

test("途中で失敗したら、日報ごと元に戻る", () => {
  const db = seededDb();
  const bad = {
    ...input,
    activities: [{ ...input.activities[0]!, customerId: "ない顧客" }],
  };
  assert.throws(
    () => createReport(db, "m1", bad, "2026-12-21T18:00:00+09:00"),
    /FOREIGN KEY/,
  );
  assert.equal(countReports(db, {}), 346);
});

test("ほかの担当者の案件や、訪問先と合わない案件は選べない", () => {
  const db = seededDb();
  const withDeal = (customerId: string, dealId: string) => ({
    ...input,
    activities: [{ ...input.activities[0]!, customerId, dealId }],
  });
  assert.equal(checkReferences(db, "m1", withDeal("c25", "d01")), null);
  assert.match(
    checkReferences(db, "m1", withDeal("c01", "d01"))!,
    /合っていません/,
  );
  assert.match(
    checkReferences(db, "m2", withDeal("c25", "d01"))!,
    /合っていません/,
  );
});

test("入力の決まり：訪問先と商談内容が要る。社内作業は訪問先がなくてよい", () => {
  assert.ok(reportInputSchema.safeParse(input).success);
  const bad = reportInputSchema.safeParse({
    ...input,
    reportDate: "2026-02-30",
    activities: [{ ...input.activities[0]!, customerId: null, content: " " }],
  });
  assert.deepEqual(Object.keys(fieldErrors(bad.error!)).sort(), [
    "activities.0.content",
    "activities.0.customerId",
    "reportDate",
  ]);
});

test("書き直しの途中で失敗したら、所感も活動も元のまま残る", () => {
  const db = seededDb();
  const id = createReport(db, "m1", input, "2026-12-21T18:00:00+09:00");
  const before = findReport(db, id);
  // 1件目の活動は書けて、2件目で失敗する
  const bad = {
    ...input,
    note: "追記",
    activities: [
      input.activities[0]!,
      { ...input.activities[1]!, customerId: "ない顧客" },
    ],
  };
  assert.throws(
    () => updateReport(db, id, bad, "2026-12-21T19:00:00+09:00"),
    /FOREIGN KEY/,
  );
  assert.deepEqual(findReport(db, id), before);
  // 失敗のあとも、続けて書き込める
  updateReport(db, id, { ...input, note: "追記" }, "2026-12-21T19:00:00+09:00");
  assert.equal(findReport(db, id)!.note, "追記");
});

test("検索の%・_・\\は、ただの文字として探す", () => {
  const db = seededDb();
  const dates = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07"];
  const notes = ["値引き10%まで", "型番A_1", "型番AB1", "C:\\data"];
  notes.forEach((note, i) =>
    createReport(
      db,
      "m1",
      { ...input, reportDate: dates[i]!, note },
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
  const activity = input.activities[0]!;
  const id = createReport(
    db,
    "m1",
    {
      ...input,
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

test("ない顧客・ない案件は選べず、何番目の活動かを伝える", () => {
  const db = seededDb();
  const second = (change: object) => ({
    ...input,
    activities: [input.activities[0]!, { ...input.activities[0]!, ...change }],
  });
  assert.equal(checkReferences(db, "m1", input), null);
  assert.equal(
    checkReferences(db, "m1", second({ customerId: "c99" })),
    "活動2の訪問先が見つかりません",
  );
  assert.equal(
    checkReferences(db, "m1", second({ customerId: "" })),
    "活動2の訪問先が見つかりません",
  );
  assert.equal(
    checkReferences(db, "m1", second({ dealId: "d99" })),
    "活動2の案件が訪問先と合っていません",
  );
});

test("進行中の案件は、終わった日から外れ、その前の日までは残る", () => {
  const db = seededDb();
  const closed = db
    .prepare(
      "SELECT id, closed_date AS date FROM deals WHERE closed_date IS NOT NULL ORDER BY id LIMIT 1",
    )
    .get() as { id: string; date: string };
  const has = (date: string) =>
    listDealProgress(db, date).some((d) => d.id === closed.id);
  assert.equal(has(addDays(closed.date, -1)), true);
  assert.equal(has(closed.date), false);
});
