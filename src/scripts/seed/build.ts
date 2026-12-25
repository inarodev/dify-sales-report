// 骨組みとGeminiが書いた日報をまとめ、チェックしてから、シードのJSONをdata/seed/に書き出す（npm run seed:build）。
// チェックで問題が見つかったら書き出さない。その週をnpm run seed:generate -- <担当者-週>で作り直す
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkDay, tidyDay } from "@/scripts/seed/check";
import { DEALS, type Deal } from "@/scripts/seed/deals";
import { EVAL_CASES, EVENTS, type ReportRef } from "@/scripts/seed/events";
import {
  cacheFile,
  groupByWeek,
  type RenderedDay,
} from "@/scripts/seed/generate";
import {
  buildSchedule,
  dealAmount,
  PERIOD,
  weekOf,
  ymd,
  type DayPlan,
} from "@/scripts/seed/schedule";
import { COMPANY, COMPETITORS, CUSTOMERS, MEMBERS } from "@/scripts/seed/world";
import type { DealPhase } from "@/lib/domain";

const OUT = join(import.meta.dirname, "../../../data/seed");

/** 0以上1未満の数を、文字列から決まった値で作る（送信時刻をばらけさせるため） */
function hash01(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

/** 期間の終わり（12月18日）の時点のフェーズ */
function phaseOf(deal: Deal): { phase: DealPhase; closedDate: string | null } {
  const closed = deal.steps.find((s) => s.outcome);
  if (closed) return { phase: closed.outcome!, closedDate: ymd(closed.date) };
  const last = deal.steps.at(-1)!;
  const byType: Partial<Record<string, DealPhase>> = {
    新規訪問: "ヒアリング",
    ヒアリング: "ヒアリング",
    既存フォロー: "ヒアリング",
    デモ: "デモ",
    見積もり提出: "見積もり",
    条件交渉: "交渉",
  };
  return { phase: byType[last.type] ?? "アプローチ", closedDate: null };
}

function main() {
  const plans = buildSchedule();
  const groups = groupByWeek(plans);
  const missing = [...groups.keys()].filter(
    (key) => !existsSync(cacheFile(key)),
  );
  if (missing.length > 0) {
    console.error(
      `まだ文章になっていない週があります（npm run seed:generate）：${missing.join(", ")}`,
    );
    process.exit(1);
  }

  // 日報IDは、日付順・担当者順に1から振る
  const rendered = new Map<string, RenderedDay>();
  for (const key of groups.keys()) {
    const [member] = key.split("-");
    const days = JSON.parse(
      readFileSync(cacheFile(key), "utf8"),
    ) as RenderedDay[];
    for (const d of days) rendered.set(`${d.date.slice(0, 10)}|${member}`, d);
  }

  for (const p of plans) {
    const key = `${p.date}|${p.member}`;
    const day = rendered.get(key);
    if (day) rendered.set(key, tidyDay(p, day));
  }

  const problems = plans.flatMap((p) =>
    checkDay(p, rendered.get(`${p.date}|${p.member}`)),
  );
  if (problems.length > 0) {
    console.error(
      `チェックで${problems.length}件の問題がありました。週ごとに作り直してください\n${problems.join("\n")}`,
    );
    const weeks = [
      ...new Set(
        problems
          .map((p) => p.match(/^(\S+) (m\d)/))
          .filter(Boolean)
          .map((m) => `${m![2]}-${weekOf(m![1]!)}`),
      ),
    ];
    console.error(
      `\n作り直すコマンド：npm run seed:generate -- ${weeks.join(" ")}`,
    );
    process.exit(1);
  }

  const reportId = new Map<string, number>();
  const reports = plans.map((p: DayPlan, i) => {
    const id = i + 1;
    reportId.set(`${p.date}|${p.member}`, id);
    const day = rendered.get(`${p.date}|${p.member}`)!;
    const minutes =
      17 * 60 + 15 + Math.floor(hash01(`${p.date}${p.member}`) * 150);
    return {
      id,
      member_id: p.member,
      report_date: p.date,
      submitted_at: `${p.date}T${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00+09:00`,
      note: day.note.trim(),
      activities: p.activities.map((a, j) => ({
        seq: j + 1,
        customer_id: a.customerId,
        deal_id: a.dealId,
        activity_type: a.type,
        content: day.activities[j]!.content.trim(),
        customer_said: a.customerId
          ? day.activities[j]!.customer_said.trim()
          : "",
        next_action:
          a.next === null ? "" : day.activities[j]!.next_action.trim(),
      })),
    };
  });

  const deals = DEALS.map((d) => {
    const { phase, closedDate } = phaseOf(d);
    return {
      id: d.id,
      customer_id: d.customer,
      member_id: d.member,
      kind: d.kind,
      title: d.title,
      plan: d.plan ?? null,
      users: d.users ?? null,
      amount: dealAmount(d),
      phase,
      first_visit_date: ymd(d.firstVisit),
      closed_date: closedDate,
      lost_reason: d.lost?.reason ?? null,
      lost_detail: d.lost?.detail ?? null,
    };
  });

  const idOf = (ref: ReportRef) => {
    const id = reportId.get(`${ref.date}|${ref.member}`);
    if (!id) throw new Error(`${ref.date}の${ref.member}の日報がありません`);
    return id;
  };
  const events = {
    period: PERIOD,
    events: EVENTS.map((e) => ({
      ...e,
      reports: e.reports.map((ref) => ({ ...ref, report_id: idOf(ref) })),
    })),
    eval_cases: EVAL_CASES.map((c) => ({
      ...c,
      concerns: c.concerns.map((x) => ({
        ...x,
        cite: x.cite.map((ref) => ({ ...ref, report_id: idOf(ref) })),
      })),
    })),
  };

  const write = (name: string, data: unknown) =>
    writeFileSync(join(OUT, name), `${JSON.stringify(data, null, 2)}\n`);
  write("company.json", { ...COMPANY, competitors: COMPETITORS });
  write(
    "members.json",
    MEMBERS.map(({ id, name, call, role, email }) => ({
      id,
      name,
      call_name: call,
      role,
      email,
    })),
  );
  write(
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
  write("deals.json", deals);
  write("reports.json", reports);
  write("events.json", events);
  const activities = reports.reduce((n, r) => n + r.activities.length, 0);
  console.log(
    `data/seed/に書き出しました：日報${reports.length}件（活動${activities}件）、案件${deals.length}件、顧客${CUSTOMERS.length}社`,
  );
}

main();
