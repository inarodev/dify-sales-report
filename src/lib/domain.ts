// 社内アプリとスクリプト（ダミーデータ・評価）で共通に使う区分。
// `as const`を付けると、配列の中身がそのまま型になる（例：ActivityTypeは"新規訪問" | "テレアポ" | ...）

/** 社内アプリを使う人の役割 */
export const ROLES = { manager: "上司", sales: "営業担当者" } as const;
export type Role = keyof typeof ROLES;

/** 日報の活動の種類 */
export const ACTIVITY_TYPES = [
  "新規訪問",
  "テレアポ",
  "ヒアリング",
  "デモ",
  "見積もり提出",
  "条件交渉",
  "契約手続き",
  "既存フォロー",
  "導入支援",
  "社内作業",
  "その他",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

/** 案件の種類。新規のお客さん、既存のお客さんへの追加、契約の更新 */
export const DEAL_KINDS = ["新規", "追加", "更新"] as const;
export type DealKind = (typeof DEAL_KINDS)[number];

/** 案件のフェーズ（担当者が日報から更新する、事実としての進み具合） */
export const DEAL_PHASES = [
  "アプローチ",
  "ヒアリング",
  "デモ",
  "見積もり",
  "交渉",
  "受注",
  "失注",
] as const;
export type DealPhase = (typeof DEAL_PHASES)[number];

/** AIの案件の判定（上司が確認・修正して確定する） */
export const JUDGEMENTS = [
  "順調",
  "もう一押し",
  "止まっている",
  "失注しそう",
  "不明",
] as const;
export type Judgement = (typeof JUDGEMENTS)[number];

/** Difyのワークフローに頼むことの種類。毎朝のまとめ、会議・1on1の準備、入力時のひと声 */
export const WORKFLOW_TASKS = ["summary", "prep", "check"] as const;
export type WorkflowTask = (typeof WORKFLOW_TASKS)[number];

/** 毎朝のまとめの「気になる点」の種類 */
export const CONCERN_TYPES = [
  "顧客の不満・要望",
  "競合の動き",
  "解約の気配",
  "止まっている案件",
  "先方の体制の変化",
  "複数の担当者から出ている話題",
  "その他",
] as const;
export type ConcernType = (typeof CONCERN_TYPES)[number];

/** 失注理由の分類（グラフで使う） */
export const LOST_REASONS = [
  "価格",
  "機能不足",
  "競合",
  "予算・時期",
  "その他",
] as const;
export type LostReason = (typeof LOST_REASONS)[number];

/** 料金プラン（1ユーザーあたりの月額、税抜） */
export const PLANS = {
  ライト: { monthlyPrice: 600, features: "勤怠管理、申請・承認" },
  スタンダード: {
    monthlyPrice: 1200,
    features:
      "ライトの機能、経費精算（スマホで領収書を読み取り）、請求書の発行",
  },
  プロ: {
    monthlyPrice: 1800,
    features: "スタンダードの機能、案件・工数管理、会計ソフトとの連携",
  },
} as const;
export type PlanName = keyof typeof PLANS;

/** 初期設定費（新規の契約だけ）。人数で決まる */
export function initialFee(users: number): number {
  if (users <= 50) return 100_000;
  if (users <= 150) return 200_000;
  return 300_000;
}

/** 競合の製品名（どちらも架空）。どの会社の商談で名前が出たかを、AIに任せずコードで拾う */
export const RIVALS = ["ジムラク", "ゼンカン"] as const;
