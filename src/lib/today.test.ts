import assert from "node:assert/strict";
import { test } from "node:test";
import { nowIso } from "@/lib/today";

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
