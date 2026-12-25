import type {
  ActivityType,
  ConcernType,
  DealKind,
  Judgement,
  LostReason,
  PlanName,
  Role,
} from "@/lib/domain";

// ダミーデータを作るスクリプト（src/scripts/seed/）の型

export type Competitor = { name: string; description: string };

export type MemberId = "m1" | "m2" | "m3" | "m4" | "m5" | "m6" | "boss";

export type SeedMember = {
  id: MemberId;
  name: string;
  /** 日報やまとめで呼ぶときの名前（名字） */
  call: string;
  role: Role;
  /** ダミーのアドレス。メールの実際の送り先は.env.localのMAIL_TOにする */
  email: string;
  /** 日報の書き方のくせ（ダミーデータの生成で使う） */
  style?: string;
  /** 休んだ日（日報なし） */
  daysOff?: string[];
};

export type CustomerId = `c${string}`;

export type SeedCustomer = {
  id: CustomerId;
  name: string;
  industry: string;
  employees: number;
  /** 担当の営業 */
  owner: MemberId;
  /** 先方の窓口（わからなければ空） */
  contact: string;
  /** 既存のお客さんの契約（新規の見込み客はなし） */
  contract?: {
    plan: PlanName;
    users: number;
    renewal: string;
  };
  /** 抱えている課題（新規訪問・ヒアリングで話す内容） */
  pain?: string;
};

export type Step = {
  /** 2026年の月日（MM-DD） */
  date: string;
  type: ActivityType;
  /** 決まった中身に足す事実 */
  facts?: string[];
  /** 顧客に言われたこと（決めておくもの） */
  said?: string;
  /** 次のアクション。nullは書かない（書き忘れ・書くことがない） */
  next?: string | null;
  outcome?: "受注" | "失注";
  /** trueなら種類ごとの決まった中身を使わず、factsだけにする（見積もりの再提出など） */
  noTemplate?: boolean;
};

export type Deal = {
  id: string;
  customer: CustomerId;
  member: MemberId;
  kind: DealKind;
  title: string;
  /** 新規・更新は契約全体、追加は増える分。わからない案件は書かない */
  plan?: PlanName;
  users?: number;
  /** 追加で、プランの差額だけがかかるとき（例：スタンダードからプロへの切り替え） */
  upgradeFrom?: PlanName;
  /** 値引き（円）。案件の金額は、見積もりの合計から引いた額にする */
  discount?: number;
  /** 初回訪問日（2026年の月日）。期間より前のこともある */
  firstVisit: string;
  steps: Step[];
  lost?: { reason: LostReason; detail: string };
};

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

export type ReportRef = { date: string; member: MemberId };

export type PlantedEvent = {
  id: string;
  /** 仕様書の「仕込んでおく出来事」のどれか */
  kind: string;
  description: string;
  reports: ReportRef[];
};

type ExpectedConcern = {
  id: string;
  /** どれかの種類で出ていればよい */
  types: ConcernType[];
  /** 採点役のLLMに渡す、拾うべき内容 */
  about: string;
  /** 根拠として、このどれかの日報を挙げていること */
  cite: ReportRef[];
  /** falseなら、拾えていれば加点するだけ */
  required: boolean;
};

type ExpectedJudgement = {
  deal: string;
  accept: Judgement[];
  required: boolean;
};

export type EvalCase = {
  /** まとめる日（前日分の日報の日付） */
  date: string;
  concerns: ExpectedConcern[];
  judgements: ExpectedJudgement[];
  /** まとめに書いてはいけないこと（採点役のLLMが確かめる） */
  mustNot: string[];
};
