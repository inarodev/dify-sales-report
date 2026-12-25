import assert from "node:assert/strict";
import { test } from "node:test";
import { checkDay, tidyDay, yenValues } from "@/scripts/seed/check";
import { DEALS } from "@/scripts/seed/deals";
import { EVAL_CASES, EVENTS } from "@/scripts/seed/events";
import { businessDays, isBusinessDay } from "@/scripts/seed/calendar";
import { dealAmount } from "@/scripts/seed/quote";
import { buildSchedule } from "@/scripts/seed/schedule";
import { present } from "@/tests/support/present";

const plans = buildSchedule();
const planOf = (date: string, member: string) =>
  plans.find((p) => p.date === date && p.member === member);
const requirePlan = (date: string, member: string) =>
  present(planOf(date, member));

test("期間は59営業日で、土日と祝日を除く", () => {
  const days = businessDays();
  assert.equal(days.length, 59);
  assert.equal(days[0], "2026-09-24");
  assert.equal(days.at(-1), "2026-12-18");
  assert.equal(isBusinessDay("2026-09-22"), false); // 国民の休日
  assert.equal(isBusinessDay("2026-11-23"), false); // 勤労感謝の日
});

test("休みの日には日報がなく、それ以外の日は全員に1件以上の活動がある", () => {
  assert.equal(planOf("2026-10-30", "m1"), undefined);
  assert.equal(planOf("2026-12-11", "m4"), undefined);
  for (const p of plans)
    assert.ok(p.activities.length >= 1, `${p.date} ${p.member}`);
});

test("案件の金額：値引きと、プランの切り替えの差額", () => {
  const amount = (id: string) =>
    dealAmount(present(DEALS.find((d) => d.id === id)));
  assert.equal(amount("d19"), 100_800); // 7名 × 1,200円 × 12か月（追加は初期設定費なし）
  assert.equal(amount("d20"), 1_036_000); // 初期設定費を10万円値引き
  assert.equal(amount("d12"), 648_000); // ライトからスタンダードへ：差額600円 × 90名 × 12か月
  assert.equal(amount("d13"), null); // プランも人数もわからない
});

test("仕込んだ出来事と評価の正解データが指す日報は、すべて骨組みにある", () => {
  const refs = [
    ...EVENTS.flatMap((e) => e.reports),
    ...EVAL_CASES.flatMap((c) => c.concerns.flatMap((x) => x.cite)),
  ];
  for (const ref of refs)
    assert.ok(planOf(ref.date, ref.member), `${ref.date} ${ref.member}`);
  for (const c of EVAL_CASES)
    for (const j of c.judgements)
      assert.ok(
        DEALS.some((d) => d.id === j.deal),
        j.deal,
      );
});

test("止まっている案件は、最後の活動のあとに日報に出てこない", () => {
  for (const [dealId, lastDate] of [
    ["d28", "2026-12-02"],
    ["d12", "2026-11-19"],
  ] as const) {
    const later = plans.filter(
      (p) => p.date > lastDate && p.activities.some((a) => a.dealId === dealId),
    );
    assert.deepEqual(later, [], dealId);
    assert.ok(plans.some((p) => p.date === lastDate));
  }
  const { activities } = requirePlan("2026-12-02", "m5");
  const stalled = present(activities.find((a) => a.dealId === "d28"));
  assert.equal(stalled.next, null);
});

test("北野は次のアクションを書かない（決めてあるものを除く）", () => {
  const kitano = plans
    .filter((p) => p.member === "m2")
    .flatMap((p) => p.activities.filter((a) => a.dealId));
  assert.ok(kitano.every((a) => a.next === null));
});

test("チェック：予定にない競合の名前や金額、仕込みの抜けを見つける", () => {
  const plan = requirePlan("2026-12-18", "m2");
  const ok = {
    date: plan.date,
    note: "",
    activities: plan.activities.map((a, i) => ({
      no: i + 1,
      content:
        a.dealId === "d11"
          ? "サンプル歯科訪問。ジムラク入れるかも。"
          : "サンプル眼鏡、初訪問。感触よし。",
      customer_said: "",
      next_action: "",
    })),
  };
  assert.deepEqual(checkDay(plan, ok), []);

  const bad = structuredClone(ok);
  bad.activities[0].content = "サンプル歯科訪問。";
  bad.activities[1].content = "サンプル眼鏡、初訪問。ゼンカン使用中。50万円";
  const problems = checkDay(plan, bad);
  assert.ok(problems.some((p) => p.includes("「ゼンカン」")));
  assert.ok(problems.some((p) => p.includes("予定にない金額（500,000円）")));
  assert.ok(problems.some((p) => p.includes("仕込んだ「ジムラク」")));
});

test("金額の取り出し：カンマ・万の書き方をそろえる", () => {
  assert.deepEqual(
    yenValues("合計1,036,000円、初期費用10万円"),
    [1_036_000, 100_000],
  );
  assert.deepEqual(
    yenValues("年額100.8万円（10万800円）"),
    [1_008_000, 100_800],
  );
});

test("予定にない顧客の発言と、北野の所感は消す。予定にある発言は残す", () => {
  const render = (p: (typeof plans)[number]) =>
    tidyDay(p, {
      date: p.date,
      activities: p.activities.map((_, i) => ({
        no: i + 1,
        content: "週次的営業会議",
        customer_said: "発言",
        next_action: "",
      })),
      note: "以上。",
    });
  const kitano = requirePlan("2026-12-18", "m2");
  const day = render(kitano);
  assert.equal(day.note, "");
  assert.deepEqual(
    day.activities.map((a) => a.customer_said),
    kitano.activities.map((a) => (a.said ? "発言" : "")),
  );
  assert.ok(
    day.activities.some((a) => a.customer_said) &&
      day.activities.some((a) => !a.customer_said),
  );
  assert.equal(day.activities[0].content, "週次の営業会議");
});
