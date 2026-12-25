// 骨組みとGeminiが書いた日報をまとめ、チェックしてから、シードのJSONをdata/seed/に書き出す（npm run seed:build）。
// チェックで問題が見つかったら書き出さない。その週をnpm run seed:generate -- <担当者-週>で作り直す
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { DealPhase } from "@/lib/domain";
import { type RenderedDay, renderedDaySchema } from "@/schemas/seed";
import { PERIOD, weekOf, ymd } from "@/scripts/seed/calendar";
import { checkDay, tidyDay } from "@/scripts/seed/check";
import { DEALS } from "@/scripts/seed/deals";
import { EVAL_CASES, EVENTS } from "@/scripts/seed/events";
import { cacheFile, groupByWeek } from "@/scripts/seed/generate";
import { dealAmount } from "@/scripts/seed/quote";
import { buildSchedule } from "@/scripts/seed/schedule";
import { COMPANY, COMPETITORS, CUSTOMERS, MEMBERS } from "@/scripts/seed/world";
import type { DayPlan, Deal, ReportRef } from "@/types/seed";

const OUT = join(import.meta.dirname, "../../../data/seed");

/** 0以上1未満の数を、文字列から決まった値で作る（送信時刻をばらけさせるため） */
function hash01(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

const PHASE_BY_LAST_STEP: Partial<Record<string, DealPhase>> = {
  新規訪問: "ヒアリング",
  ヒアリング: "ヒアリング",
  既存フォロー: "ヒアリング",
  デモ: "デモ",
  見積もり提出: "見積もり",
  条件交渉: "交渉",
};

/** 期間の終わり（12月18日）の時点のフェーズ */
function phaseOf(deal: Deal): { phase: DealPhase; closedDate: string | null } {
  for (const { outcome, date } of deal.steps) {
    if (outcome) return { phase: outcome, closedDate: ymd(date) };
  }
  const lastType = deal.steps.at(-1)?.type ?? "";
  return {
    phase: PHASE_BY_LAST_STEP[lastType] ?? "アプローチ",
    closedDate: null,
  };
}

function keyOf({ date, member }: ReportRef): string {
  return `${date}|${member}`;
}

/** Geminiが書いた日報を、日付と担当者で引けるようにする */
function readRendered(plans: DayPlan[]): Map<string, RenderedDay> {
  const weeks = [...groupByWeek(plans).keys()];
  const missing = weeks.filter((week) => !existsSync(cacheFile(week)));
  if (missing.length > 0) {
    throw new Error(
      `まだ文章になっていない週があります（npm run seed:generate）：${missing.join(", ")}`,
    );
  }
  const rendered = new Map<string, RenderedDay>();
  for (const week of weeks) {
    const [member] = week.split("-");
    const json = JSON.parse(readFileSync(cacheFile(week), "utf8"));
    for (const day of z.array(renderedDaySchema).parse(json)) {
      rendered.set(`${day.date.slice(0, 10)}|${member}`, day);
    }
  }
  return rendered;
}

type WrittenDay = { plan: DayPlan; day: RenderedDay };

/** 骨組みと日報を組にする。チェックで問題が見つかったら、ここで止める */
function writtenDays(plans: DayPlan[]): WrittenDay[] {
  const rendered = readRendered(plans);
  const written: WrittenDay[] = [];
  const problems: string[] = [];
  const badWeeks = new Set<string>();
  for (const plan of plans) {
    const raw = rendered.get(keyOf(plan));
    const day = raw && tidyDay(plan, raw);
    const found = checkDay(plan, day);
    if (day) written.push({ plan, day });
    if (found.length === 0) continue;
    problems.push(...found);
    badWeeks.add(`${plan.member}-${weekOf(plan.date)}`);
  }
  if (problems.length > 0) {
    throw new Error(
      `チェックで${problems.length}件の問題がありました。週ごとに作り直してください\n${problems.join("\n")}\n\n作り直すコマンド：npm run seed:generate -- ${[...badWeeks].join(" ")}`,
    );
  }
  return written;
}

function submittedAt({ date, member }: DayPlan): string {
  const minutes = 17 * 60 + 15 + Math.floor(hash01(`${date}${member}`) * 150);
  const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
  const minute = String(minutes % 60).padStart(2, "0");
  return `${date}T${hour}:${minute}:00+09:00`;
}

/** 日報IDは、日付順・担当者順に1から振る */
function reportRows(days: WrittenDay[]) {
  return days.map(({ plan, day }, i) => ({
    id: i + 1,
    member_id: plan.member,
    report_date: plan.date,
    submitted_at: submittedAt(plan),
    note: day.note.trim(),
    activities: plan.activities.map((planned, j) => {
      const { content, customer_said, next_action } = day.activities[j];
      return {
        seq: j + 1,
        customer_id: planned.customerId,
        deal_id: planned.dealId,
        activity_type: planned.type,
        content: content.trim(),
        customer_said: planned.customerId ? customer_said.trim() : "",
        next_action: planned.next === null ? "" : next_action.trim(),
      };
    }),
  }));
}

function dealRow(deal: Deal) {
  const { phase, closedDate } = phaseOf(deal);
  return {
    id: deal.id,
    customer_id: deal.customer,
    member_id: deal.member,
    kind: deal.kind,
    title: deal.title,
    plan: deal.plan ?? null,
    users: deal.users ?? null,
    amount: dealAmount(deal),
    phase,
    first_visit_date: ymd(deal.firstVisit),
    closed_date: closedDate,
    lost_reason: deal.lost?.reason ?? null,
    lost_detail: deal.lost?.detail ?? null,
  };
}

/** 仕込んだ出来事と評価の正解データに、日報のIDを付ける */
function eventsWithIds(days: WrittenDay[]) {
  const ids = new Map(days.map(({ plan }, i) => [keyOf(plan), i + 1]));
  const withId = (ref: ReportRef) => {
    const id = ids.get(keyOf(ref));
    if (!id) throw new Error(`${ref.date}の${ref.member}の日報がありません`);
    return { ...ref, report_id: id };
  };
  return {
    period: PERIOD,
    events: EVENTS.map((event) => ({
      ...event,
      reports: event.reports.map(withId),
    })),
    eval_cases: EVAL_CASES.map((evalCase) => ({
      ...evalCase,
      concerns: evalCase.concerns.map((concern) => ({
        ...concern,
        cite: concern.cite.map(withId),
      })),
    })),
  };
}

function writeSeed(name: string, data: unknown) {
  writeFileSync(join(OUT, name), `${JSON.stringify(data, null, 2)}\n`);
}

const days = writtenDays(buildSchedule());
const reports = reportRows(days);
writeSeed("company.json", { ...COMPANY, competitors: COMPETITORS });
writeSeed(
  "members.json",
  MEMBERS.map(({ id, name, call, role, email }) => ({
    id,
    name,
    call_name: call,
    role,
    email,
  })),
);
writeSeed(
  "customers.json",
  CUSTOMERS.map((c) => ({
    id: c.id,
    name: c.name,
    industry: c.industry,
    employees: c.employees,
    owner_id: c.owner,
    contact: c.contact,
    contract_plan: c.contract?.plan ?? null,
    contract_users: c.contract?.users ?? null,
    renewal_month: c.contract?.renewal ?? null,
  })),
);
writeSeed("deals.json", DEALS.map(dealRow));
writeSeed("reports.json", reports);
writeSeed("events.json", eventsWithIds(days));

const activityCount = reports.flatMap((r) => r.activities).length;
console.log(
  `data/seed/に書き出しました：日報${reports.length}件（活動${activityCount}件）、案件${DEALS.length}件、顧客${CUSTOMERS.length}社`,
);
