// 案件の活動の、種類ごとの決まった中身
import type { ActivityType } from "@/lib/domain";
import { dealAmount, quoteOf, yen } from "@/scripts/seed/quote";
import { rng } from "@/scripts/seed/random";
import { COMPANY, CUSTOMERS } from "@/scripts/seed/world";
import type { CustomerId, Deal, SeedCustomer, Step } from "@/types/seed";

function customerOf(id: CustomerId): SeedCustomer {
  const c = CUSTOMERS.find((x) => x.id === id);
  if (!c) throw new Error(`顧客${id}がありません`);
  return c;
}

export function templateFacts(deal: Deal, step: Step): string[] {
  const c = customerOf(deal.customer);
  const q = quoteOf(deal);
  const planText =
    deal.plan && deal.users ? `${deal.plan} ${deal.users}名` : "";
  if (step.outcome === "失注")
    return [`失注。理由：${deal.lost?.detail ?? "不明"}`];
  if (step.outcome === "受注") {
    const amount = dealAmount(deal);
    const total = amount ? `、合計${yen(amount)}` : "";
    const detail = planText ? `（${planText}${total}）` : "";
    return [`受注。申込書を受け取った${detail}`];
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
export function nextOf(deal: Deal, step: Step): string | null {
  if (step.next !== undefined) return step.next;
  if (step.outcome === "失注") return null;
  // 北野（一言だけ）は書かない。坂口（書き忘れる）は半分ほど書かない
  if (deal.member === "m2") return null;
  if (deal.member === "m5" && rng(`${deal.id}|${step.date}`)() < 0.5)
    return null;
  if (step.outcome === "受注") return "導入のキックオフの日程を決める";
  return DEFAULT_NEXT[step.type] ?? null;
}
