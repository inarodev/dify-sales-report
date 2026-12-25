// 日報の骨組みを作る：営業日ごと・担当者ごとに、その日の活動（顧客・案件・種類・事実）を決める。
// 文章にはしない（文章はgenerate.tsでGeminiが担当者のくせで書く）。乱数は種を固定し、何度作っても同じ骨組みにする
import { businessDays, PERIOD, weekOf, ymd } from "@/scripts/seed/calendar";
import { DEALS } from "@/scripts/seed/deals";
import { EXTRAS, NOTES } from "@/scripts/seed/planted";
import { pick, rng } from "@/scripts/seed/random";
import { nextOf, templateFacts } from "@/scripts/seed/templates";
import { CUSTOMERS, MEMBERS } from "@/scripts/seed/world";
import type {
  CustomerId,
  DayPlan,
  MemberId,
  PlannedActivity,
} from "@/types/seed";

// 既存のお客さんへのフォローの話題。仕込んだ出来事とまぎれないよう、不満・競合・異動・解約の話は入れない
const FOLLOW_TOPICS = [
  "定期訪問。利用状況を確認し、特に問題なし",
  "アカウントの追加と削除の方法を説明",
  "承認ルートの変更の相談に対応",
  "CSVでの出力の方法を説明",
  "有給休暇の付与の設定を一緒に確認",
  "新しく入った担当者向けに、管理画面の使い方を説明",
  "電話で、申請の差し戻しの操作の質問に対応",
  "年末年始の勤務の設定方法を説明",
];

const WEEKLY_MEETING = "週次の営業会議（先週の実績と今週の予定を共有）";

const DAILY_COUNT: Record<MemberId, [min: number, max: number]> = {
  m1: [2, 3],
  m2: [1, 2],
  m3: [2, 3],
  m4: [1, 3],
  m5: [1, 2],
  m6: [2, 3],
  boss: [0, 0], // 上司は日報を書かない
};

/** 骨組みを作る。DEALSとEXTRASの日付が営業日でない・休みの日に当たるなどの誤りは、ここで止める */
export function buildSchedule(): DayPlan[] {
  const days = businessDays();
  const plans = new Map<string, DayPlan>();
  const key = (date: string, member: MemberId) => `${date}|${member}`;
  const sales = MEMBERS.filter((m) => m.role === "sales");

  for (const date of days) {
    for (const m of sales) {
      if (m.daysOff?.includes(date)) continue;
      plans.set(key(date, m.id), {
        date,
        member: m.id,
        activities: [],
        noteFacts: [],
      });
    }
  }
  const planOf = (date: string, member: MemberId, what: string) => {
    const p = plans.get(key(date, member));
    if (!p)
      throw new Error(
        `${what}：${date}は${member}の営業日ではありません（土日・祝日・休み）`,
      );
    return p;
  };

  // 案件の流れ
  for (const deal of DEALS) {
    for (const step of deal.steps) {
      const date = ymd(step.date);
      if (date < PERIOD.from || date > PERIOD.to) continue;
      const facts = [
        ...(step.noTemplate ? [] : templateFacts(deal, step)),
        ...(step.facts ?? []),
      ];
      planOf(date, deal.member, deal.id).activities.push({
        customerId: deal.customer,
        dealId: deal.id,
        type: step.type,
        facts,
        said: step.said,
        next: nextOf(deal, step),
      });
    }
  }
  for (const e of EXTRAS)
    planOf(ymd(e.date), e.member, "EXTRAS").activities.push(e.activity);
  for (const n of NOTES)
    planOf(ymd(n.date), n.member, "NOTES").noteFacts.push(...n.facts);

  // すき間を埋める
  for (const p of plans.values()) {
    const r = rng(key(p.date, p.member));
    const isFirstDayOfWeek =
      days.find((d) => weekOf(d) === weekOf(p.date)) === p.date;
    if (isFirstDayOfWeek) {
      p.activities.unshift({
        customerId: null,
        dealId: null,
        type: "社内作業",
        facts: [WEEKLY_MEETING],
        next: null,
      });
    }
    const [min, max] = DAILY_COUNT[p.member];
    const target = min + Math.floor(r() * (max - min + 1));
    const followable = followableCustomers(p.member, p.date);
    while (
      p.activities.filter((a) => a.facts[0] !== WEEKLY_MEETING).length < target
    ) {
      const roll = r();
      const used = new Set(p.activities.map((a) => a.customerId));
      const candidates = followable.filter((c) => !used.has(c));
      if (roll < 0.45 && candidates.length > 0) {
        p.activities.push({
          customerId: pick(r, candidates),
          dealId: null,
          type: "既存フォロー",
          facts: [pick(r, FOLLOW_TOPICS)],
          next: null,
        });
      } else if (
        roll < 0.8 &&
        !p.activities.some((a) => a.type === "テレアポ")
      ) {
        p.activities.push(teleapo(p.member, r));
      } else if (
        !p.activities.some(
          (a) => a.type === "社内作業" && a.facts[0] !== WEEKLY_MEETING,
        )
      ) {
        p.activities.push({
          customerId: null,
          dealId: null,
          type: "社内作業",
          facts: [
            pick(r, [
              "提案書と見積もりの作成",
              "導入事例の資料の整理",
              "見込み客のリストの整理",
            ]),
          ],
          next: null,
        });
      } else {
        break;
      }
    }
  }

  return [...plans.values()].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      memberOrder(a.member) - memberOrder(b.member),
  );
}

function memberOrder(id: MemberId): number {
  return MEMBERS.findIndex((m) => m.id === id);
}

/** その日にフォローできるお客さん：担当している既存のお客さんと、その日までに受注した新規のお客さん */
function followableCustomers(member: MemberId, date: string): CustomerId[] {
  const existing = CUSTOMERS.filter(
    (c) => c.owner === member && c.contract,
  ).map((c) => c.id);
  const won = DEALS.filter((d) => d.member === member && d.kind === "新規")
    .filter((d) =>
      d.steps.some((s) => s.outcome === "受注" && ymd(s.date) < date),
    )
    .map((d) => d.customer);
  // 仕込んだ不満のあるお客さん（c01・c03・c05・c06）にも、ふだんのフォローは入れてよい（話題に不満を入れていないため）
  return [...existing, ...won];
}

function teleapo(member: MemberId, r: () => number): PlannedActivity {
  const calls = 20 + Math.floor(r() * 21);
  const connected = 3 + Math.floor(r() * 6);
  // 栗田（数字中心）だけ件数を事実として渡す。ほかの人は件数を書かない
  const facts =
    member === "m3"
      ? [
          `新規の見込み客のリストに電話。架電${calls}件、担当者につながった${connected}件、アポ0件`,
        ]
      : ["新規の見込み客のリストに電話（アポは取れず）"];
  return {
    customerId: null,
    dealId: null,
    type: "テレアポ",
    facts,
    next: null,
  };
}
