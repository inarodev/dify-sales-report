import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, formatDate, formatShort, isYmd, nowIso } from "@/lib/dates";

test("実在する日付だけを通す。うるう年は年ごとに見分ける", () => {
  for (const ok of ["2026-12-31", "2028-02-29", "2000-02-29"])
    assert.equal(isYmd(ok), true, ok);
  for (const bad of [
    "2026-02-29",
    "2100-02-29",
    "2026-04-31",
    "2026-13-01",
    "2026-00-10",
    "2026-01-00",
  ])
    assert.equal(isYmd(bad), false, bad);
});

test("桁や区切りが違う文字列、前後に余分な文字があるものは通さない", () => {
  for (const bad of [
    "",
    "2026-1-5",
    "2026/01/05",
    "20260105",
    " 2026-01-05",
    "2026-01-05\n",
    "2026-01-05T00:00:00Z",
  ])
    assert.equal(isYmd(bad), false, bad);
});

test("日数の足し引きが、月・年・うるう日をまたいでも合う", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2027-01-01", -1), "2026-12-31");
  assert.equal(addDays("2026-02-28", 1), "2026-03-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addDays("2026-12-04", -14), "2026-11-20");
  assert.equal(addDays("2026-12-04", 0), "2026-12-04");
});

test("表示用の日付は、月と日の頭の0を外し、曜日が合う", () => {
  assert.equal(formatShort("2026-01-05"), "1/5");
  assert.equal(formatShort("2026-10-20"), "10/20");
  assert.equal(formatDate("2027-01-03"), "1月3日（日）");
  assert.equal(formatDate("2026-10-31"), "10月31日（土）");
});

test("いまの日時は、日付がデモの今日、時刻が日本時間になる", (t) => {
  const before = process.env.DEMO_TODAY;
  t.after(() => {
    if (before === undefined) delete process.env.DEMO_TODAY;
    else process.env.DEMO_TODAY = before;
  });
  // 日本時間では翌日の0時30分
  t.mock.timers.enable({
    apis: ["Date"],
    now: new Date("2026-06-01T15:30:00Z"),
  });
  delete process.env.DEMO_TODAY;
  assert.equal(nowIso(), "2026-12-21T00:30:00+09:00");
  process.env.DEMO_TODAY = "2026-11-02";
  assert.equal(nowIso(), "2026-11-02T00:30:00+09:00");
});
