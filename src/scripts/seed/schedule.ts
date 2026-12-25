// 日報の骨組みを作る：営業日ごと・担当者ごとに、その日の活動（顧客・案件・種類・事実）を決める。
// 文章にはしない（文章はgenerate.tsでGeminiが担当者のくせで書く）。乱数は種を固定し、何度作っても同じ骨組みにする
import { PLANS, initialFee, type ActivityType } from "@/lib/domain";
import { DEALS, type Deal, type Step } from "@/scripts/seed/deals";
import {
  COMPANY,
  CUSTOMERS,
  MEMBERS,
  type Customer,
  type CustomerId,
  type MemberId,
} from "@/scripts/seed/world";

export const PERIOD = { from: "2026-09-24", to: "2026-12-18" } as const;

// 期間の祝日（土日は別に除く）。9月22日は祝日に挟まれた国民の休日
const HOLIDAYS = [
  "2026-09-21",
  "2026-09-22",
  "2026-09-23",
  "2026-10-12",
  "2026-11-03",
  "2026-11-23",
];

export type PlannedActivity = {
  customerId: CustomerId | null;
  dealId: string | null;
  type: ActivityType;
  /** 文章に必ず入れる事実 */
  facts: string[];
  /** 顧客に言われたこと（決めてあるもの）。undefinedなら文章を書くときに考えてよい */
  said?: string;
  /** 次のアクション。nullは空欄にする */
  next: string | null;
};

export type DayPlan = {
  date: string;
  member: MemberId;
  activities: PlannedActivity[];
  /** 所感に必ず入れること（仕込んだ出来事） */
  noteFacts: string[];
};

// ---- 日付 ----

/** "MM-DD"を2026年の"YYYY-MM-DD"にする */
export const ymd = (mmdd: string) => `2026-${mmdd}`;

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isBusinessDay(date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day !== 0 && day !== 6 && !HOLIDAYS.includes(date);
}

export function businessDays(
  from: string = PERIOD.from,
  to: string = PERIOD.to,
): string[] {
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1))
    if (isBusinessDay(d)) days.push(d);
  return days;
}

/** その週の月曜日の日付（週ごとに日報を書くときの区切り） */
export function weekOf(date: string): string {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((day + 6) % 7));
}

// ---- 乱数（種を固定） ----

function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const pick = <T>(r: () => number, items: readonly T[]): T =>
  items[Math.floor(r() * items.length)]!;

// ---- 金額 ----

const yen = (n: number) => `${n.toLocaleString("ja-JP")}円`;

export type Quote = {
  monthlyPrice: number;
  annual: number;
  init: number;
  total: number;
};

/** 見積もりの金額（値引き前）。プランや人数が決まっていない案件はnull */
export function quoteOf(deal: Deal): Quote | null {
  if (!deal.plan || !deal.users) return null;
  const monthlyPrice =
    PLANS[deal.plan].monthlyPrice -
    (deal.upgradeFrom ? PLANS[deal.upgradeFrom].monthlyPrice : 0);
  const annual = monthlyPrice * deal.users * 12;
  const init = deal.kind === "新規" ? initialFee(deal.users) : 0;
  return { monthlyPrice, annual, init, total: annual + init };
}

/** 案件の金額（値引き後）。DBのdealsに入れる */
export function dealAmount(deal: Deal): number | null {
  const q = quoteOf(deal);
  return q ? q.total - (deal.discount ?? 0) : null;
}

// ---- 活動の決まった中身 ----

const customerOf = (id: CustomerId): Customer => {
  const c = CUSTOMERS.find((x) => x.id === id);
  if (!c) throw new Error(`顧客${id}がありません`);
  return c;
};

function templateFacts(deal: Deal, step: Step): string[] {
  const c = customerOf(deal.customer);
  const q = quoteOf(deal);
  const planText =
    deal.plan && deal.users ? `${deal.plan} ${deal.users}名` : "";
  if (step.outcome === "失注")
    return [`失注。理由：${deal.lost?.detail ?? "不明"}`];
  if (step.outcome === "受注") {
    const amount = dealAmount(deal);
    return [
      `受注。申込書を受け取った${planText ? `（${planText}${amount ? `、合計${yen(amount)}` : ""}）` : ""}`,
    ];
  }
  switch (step.type) {
    case "新規訪問":
      return [
        `初回訪問。${c.contact ? `${c.contact}に` : ""}会社の状況と課題をヒアリング${c.pain ? `。課題：${c.pain}` : ""}`,
      ];
    case "ヒアリング":
      return [`${c.contact}に要件をくわしくヒアリング`];
    case "デモ":
      return [
        `${COMPANY.product}のデモ${planText ? `（${planText}を想定）` : ""}`,
      ];
    case "見積もり提出": {
      if (!q || !deal.plan || !deal.users) return ["見積もりを提出"];
      const base = `${deal.plan}${deal.upgradeFrom ? `（${deal.upgradeFrom}からの切り替え、差額 月${yen(q.monthlyPrice)}）` : ""} ${deal.users}名 × 月${yen(q.monthlyPrice)} × 12か月 ＝ 年額${yen(q.annual)}`;
      if (deal.kind === "新規")
        return [
          `見積もりを提出：${base}、初期設定費${yen(q.init)}、合計${yen(q.total)}`,
        ];
      return [
        `${deal.kind === "追加" ? "追加分の" : "更新の"}見積もりを提出：${base}（初期設定費なし）`,
      ];
    }
    case "条件交渉":
      return ["見積もりへの反応と条件を確認"];
    case "導入支援":
      return ["導入の支援（初期設定と、管理者向けの使い方の説明）"];
    case "既存フォロー":
      return ["訪問して利用状況を確認"];
    default:
      return [];
  }
}

const DEFAULT_NEXT: Partial<Record<ActivityType, string>> = {
  新規訪問: "デモの日程を調整する",
  ヒアリング: "提案内容をまとめ、デモの準備をする",
  デモ: "見積もりを作って提出する",
  見積もり提出: "検討状況を確認する",
  条件交渉: "条件を社内で相談して回答する",
  導入支援: "利用状況を確認する",
};

/** 次のアクション。決めてあればそれを使い、なければ種類ごとの決まった文にする。書き方のくせで空欄にもする */
function nextOf(deal: Deal, step: Step): string | null {
  if (step.next !== undefined) return step.next;
  if (step.outcome === "失注") return null;
  // 北野（一言だけ）は書かない。坂口（書き忘れる）は半分ほど書かない
  if (deal.member === "m2") return null;
  if (deal.member === "m5" && rng(`${deal.id}|${step.date}`)() < 0.5)
    return null;
  if (step.outcome === "受注") return "導入のキックオフの日程を決める";
  return DEFAULT_NEXT[step.type] ?? null;
}

// ---- 仕込んだ出来事のうち、案件の流れにないもの ----

type Extra = { date: string; member: MemberId; activity: PlannedActivity };

const EXTRAS: Extra[] = [
  // 同じ機能（スマホでの領収書の読み取り）への不満。1件目・4件目（2件目はd05、3件目は小池の所感）
  {
    date: "12-03",
    member: "m6",
    activity: {
      customerId: "c03",
      dealId: null,
      type: "既存フォロー",
      facts: ["定期訪問。経理の中川さんと面談"],
      said: "スマホで領収書を撮っても、読み取りに失敗することが多い。結局、経理で手直ししている",
      next: "開発チームに、読み取りの失敗について確認して回答する",
    },
  },
  {
    date: "12-16",
    member: "m4",
    activity: {
      customerId: "c05",
      dealId: null,
      type: "既存フォロー",
      facts: ["定期訪問。西村事務長と面談"],
      next: null,
    },
  },
  {
    date: "12-18",
    member: "m5",
    activity: {
      customerId: "c06",
      dealId: null,
      type: "既存フォロー",
      facts: ["定期訪問。総務の松井さんと面談"],
      said: "スマホで領収書を撮ると、読み取りに時間がかかるし失敗も多い。改善の予定はあるか",
      next: null,
    },
  },
];

/** 所感に入れること（愚痴の中に埋もれる大事な話） */
const NOTES: { date: string; member: MemberId; facts: string[] }[] = [
  {
    date: "12-04",
    member: "m4",
    facts: [
      "サンプル観光バスの島田課長と電話で雑談していたら、来期の予算が半分に削られるらしい（さらっと書く）",
    ],
  },
  {
    date: "12-16",
    member: "m4",
    facts: [
      "サンプル介護サービスの西村事務長に、またスマホでの領収書の読み取りの件で言われた。読み取りが失敗して手入力になると（愚痴として書く）",
    ],
  },
  {
    date: "12-18",
    member: "m4",
    facts: [
      "サンプル物流の田中部長が、来月で異動になるらしい。後任はまだわからない（愚痴の途中でさらっと書く）",
    ],
  },
];

// ---- ふだんの活動（骨組みのすき間を埋める） ----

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

const DAILY_COUNT: Record<Exclude<MemberId, "boss">, [number, number]> = {
  m1: [2, 3],
  m2: [1, 2],
  m3: [2, 3],
  m4: [1, 3],
  m5: [1, 2],
  m6: [2, 3],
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
    const [min, max] = DAILY_COUNT[p.member as Exclude<MemberId, "boss">];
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

  return [...plans.values()].sort((a, b) =>
    a.date === b.date
      ? memberOrder(a.member) - memberOrder(b.member)
      : a.date < b.date
        ? -1
        : 1,
  );
}

const memberOrder = (id: MemberId) => MEMBERS.findIndex((m) => m.id === id);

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
