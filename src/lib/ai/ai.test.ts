import assert from "node:assert/strict";
import { test } from "node:test";
import { openDb } from "@/lib/db/client";
import { resetDb } from "@/lib/db/seed";
import {
  checkInput,
  mentionsIn,
  prepInput,
  rivalsText,
  summaryInput,
} from "@/lib/ai/inputs";
import { cleanDigest, cleanJudgements, cleanPrep } from "@/lib/ai/results";

const db = openDb(":memory:");
resetDb(db);

test("12月18日のまとめ：6人の日報と、進行中の16件の案件を渡す。前日の日報は参考の側に入る", () => {
  const { inputs, dealIds, reportIds, reportCount } = summaryInput(
    db,
    "2026-12-18",
  );
  assert.equal(reportCount, 6);
  assert.equal(dealIds.length, 16);
  assert.match(inputs.reports, /異動/);
  assert.match(inputs.recent_reports, /2026-12-17/);
  assert.doesNotMatch(inputs.recent_reports, /日報ID:\d+ 2026-12-18/);
  assert.match(inputs.deals, /案件ID:d28 .*\n最後の活動：2026-12-02（16日前/);
  assert.ok(Object.values(inputs).every((v) => v.length < 200_000));
  for (const [, id] of inputs.deals.matchAll(/日報ID:(\d+)/g))
    assert.ok(reportIds.has(Number(id)));
});

test("過去の日のまとめには、その日より後のことが混ざらない", () => {
  const { inputs } = summaryInput(db, "2026-11-25");
  assert.doesNotMatch(
    Object.values(inputs).join("\n"),
    /2026-12-|2026-11-2[6-9]|2026-11-30/,
  );
});

test("上司が確定した判定は、次の日から渡す", () => {
  const own = openDb(":memory:");
  resetDb(own);
  own.exec(`INSERT INTO deal_assessments (deal_id, target_date, ai_judgement, ai_reason, evidence_report_ids, confirmed_judgement, confirmed_note, confirmed_at)
            VALUES ('d28', '2026-12-17', '止まっている', '', '[]', '失注しそう', '来週電話する', '2026-12-18T09:00:00+09:00')`);
  assert.match(
    summaryInput(own, "2026-12-18").inputs.deals,
    /確定した判定（2026-12-17）：失注しそう／来週電話する/,
  );
  assert.doesNotMatch(
    summaryInput(own, "2026-12-17").inputs.deals,
    /確定した判定/,
  );
});

test("1on1の準備は、その担当者の日報と案件だけ", () => {
  const { inputs } = prepInput(db, "2026-12-18", "m4");
  assert.match(inputs.target, /小池/);
  assert.ok(
    [...inputs.reports.matchAll(/^日報ID:.*担当者：(\S+ \S+)/gm)].every(
      (m) => m[1] === "小池 健一",
    ),
  );
  assert.match(inputs.reports, /担当者：小池/);
  assert.doesNotMatch(inputs.deals, /担当：(?!小池)/);
});

test("ない日報のIDを外し、根拠のない気になる点は出さない。答えのない案件は不明にする", () => {
  const concern = { type: "その他" as const, title: "", detail: "" };
  const digest = cleanDigest(
    {
      overall: "",
      members: [],
      recurring_topics: [],
      concerns: [
        { ...concern, report_ids: [1, 1, 99] },
        { ...concern, report_ids: [99] },
      ],
    },
    new Set([1]),
  );
  assert.deepEqual(
    digest.concerns.map((c) => c.report_ids),
    [[1]],
  );
  const deals = cleanJudgements(
    {
      deals: [
        { deal_id: "d01", judgement: "順調", reason: "", report_ids: [99] },
        { deal_id: "ない", judgement: "順調", reason: "", report_ids: [] },
      ],
    },
    ["d01", "d02"],
    new Set([1]),
  );
  assert.deepEqual(
    deals.map((d) => [d.deal_id, d.judgement, d.report_ids]),
    [
      ["d01", "順調", []],
      ["d02", "不明", []],
    ],
  );
});

test("所感に埋もれた会社の話を、案件に付けて渡す。14日以上動きのない案件だけに印を付ける", () => {
  assert.equal(
    mentionsIn("疲れた。A社が異動らしい。後任は未定。昼はカレー！", "A社"),
    "A社が異動らしい。後任は未定。",
  );
  assert.match(
    summaryInput(db, "2026-12-04").inputs.deals,
    /所感での言及（2026-12-04、日報ID:\d+）：.*サンプル観光バス.*予算が半分/,
  );
  const stalled = summaryInput(db, "2026-12-18")
    .inputs.deals.split("\n\n")
    .filter((d) => d.includes("★"));
  assert.deepEqual(
    stalled.map((d) => d.slice(5, 8)),
    ["d12", "d28"],
  );
});

test("動きのない案件は、AIの答えによらず気になる点に出る", () => {
  const { stalledConcerns } = summaryInput(db, "2026-12-18");
  const digest = cleanDigest(
    { overall: "", members: [], recurring_topics: [], concerns: [] },
    new Set(),
    stalledConcerns,
  );
  assert.equal(digest.concerns.length, 1);
  assert.match(
    digest.concerns[0]!.detail,
    /サンプル建設（北野 大輔）は11月19日（木）.*サンプル化粧品（.*）は12月2日（水）/,
  );
});

test("競合の名前が出た会社は、コードで集計して渡す。関係のない会社は混ざらない", () => {
  const rivals = prepInput(db, "2026-12-18").inputs.deals.split(
    "# 競合の名前が出た会社",
  )[1]!;
  for (const name of [
    "サンプル水産",
    "サンプル商事",
    "サンプル歯科",
    "サンプル運輸",
  ])
    assert.match(rivals, new RegExp(name));
  assert.doesNotMatch(rivals, /サンプル金属/);
});

test("会議・1on1の準備：案件のIDは渡さず、知らない担当者はエラーにする", () => {
  assert.doesNotMatch(prepInput(db, "2026-12-18", "m5").inputs.deals, /案件ID/);
  assert.throws(
    () => prepInput(db, "2026-12-18", "koike"),
    /担当者が見つかりません/,
  );
});

test("会議・1on1の準備：渡していない日報のIDと、根拠のない項目を外す", () => {
  const item = { kind: "聞くこと" as const, title: "t", detail: "d" };
  const items = cleanPrep(
    {
      items: [
        { ...item, report_ids: [1, 99] },
        { ...item, report_ids: [99] },
      ],
    },
    new Set([1]),
  );
  assert.deepEqual(
    items.map((i) => i.report_ids),
    [[1]],
  );
});

test("最後の活動からちょうど14日で止まっている扱いにし、13日ではしない", () => {
  // d28の最後の活動は12月2日
  const d28 = (date: string) => {
    const { inputs, stalledConcerns } = summaryInput(db, date);
    const text = inputs.deals
      .split("\n\n")
      .find((d) => d.startsWith("案件ID:d28 "))!;
    return {
      text,
      listed: stalledConcerns.some((c) => c.detail.includes("サンプル化粧品")),
    };
  };
  const day13 = d28("2026-12-15");
  assert.match(day13.text, /13日前/);
  assert.doesNotMatch(day13.text, /★/);
  assert.equal(day13.listed, false);
  const day14 = d28("2026-12-16");
  assert.match(day14.text, /14日前/);
  assert.match(day14.text, /★14日以上、動きがない/);
  assert.equal(day14.listed, true);
});

test("日報のない日のまとめは、0件とわかる形になり、案件と前の日報は渡す", () => {
  const { inputs, reportCount, dealIds } = summaryInput(db, "2026-12-19");
  assert.equal(reportCount, 0);
  assert.equal(inputs.reports, "（なし）");
  assert.match(inputs.recent_reports, /^日報ID:\d+ 2026-12-18 /m);
  assert.ok(dealIds.length > 0);
});

test("日報が1件もない時期は、日報も案件も「なし」で、気になる点も作らない", () => {
  const { inputs, reportIds, stalledConcerns } = summaryInput(db, "2020-01-01");
  assert.deepEqual(
    [inputs.reports, inputs.recent_reports, inputs.deals],
    ["（なし）", "（なし）", "（なし）"],
  );
  assert.equal(reportIds.size, 0);
  assert.deepEqual(stalledConcerns, []);
});

test("参考に渡す日報は前の14日分、準備に使う日報は当日を含む14日分", () => {
  const datesIn = (text: string) =>
    [...text.matchAll(/^日報ID:\d+ (\S+)/gm)].map((m) => m[1]!).sort();
  // 境目の12月4日（14日前）と12月5日（土）の前後を、日報を足して確かめる
  const own = openDb(":memory:");
  resetDb(own);
  own.exec(`INSERT INTO daily_reports (member_id, report_date, submitted_at) VALUES
    ('m1', '2026-12-05', '2026-12-05T18:00:00+09:00')`);
  const recent = datesIn(summaryInput(own, "2026-12-18").inputs.recent_reports);
  assert.deepEqual([recent[0], recent.at(-1)], ["2026-12-04", "2026-12-17"]);
  const prep = datesIn(prepInput(own, "2026-12-18").inputs.reports);
  assert.deepEqual([prep[0], prep.at(-1)], ["2026-12-05", "2026-12-18"]);
});

test("競合の名前が出ていなければ「なし」にする", () => {
  assert.equal(rivalsText([]), "（なし）");
});

test("ひと声には、空欄の項目と訪問先のない活動がわかる形で渡す", () => {
  const { inputs } = checkInput(
    {
      reportDate: "2026-12-21",
      note: "",
      activities: [
        {
          activityType: "デモ",
          customerId: "c01",
          dealId: null,
          content: "説明した",
          customerSaid: "高い",
          nextAction: "",
        },
        {
          activityType: "社内作業",
          customerId: null,
          dealId: null,
          content: "資料作成",
          customerSaid: "",
          nextAction: "送る",
        },
      ],
    },
    (id) => `${id}社`,
  );
  const [first, second, note] = inputs.reports.split("\n\n");
  assert.equal(
    first,
    "活動1：デモ／訪問先：c01社\n商談内容：説明した\n顧客に言われたこと：高い\n次のアクション：（空欄）",
  );
  assert.match(
    second!,
    /^活動2：社内作業／訪問先：なし\n[\s\S]*顧客に言われたこと：（空欄）\n次のアクション：送る$/,
  );
  assert.equal(note, "所感：（空欄）");
});
