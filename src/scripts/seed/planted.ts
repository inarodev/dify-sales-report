// 仕込んだ出来事のうち、案件の流れ（deals.ts）にないもの
import type { MemberId, PlannedActivity } from "@/types/seed";

type Extra = { date: string; member: MemberId; activity: PlannedActivity };

export const EXTRAS: Extra[] = [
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
export const NOTES: { date: string; member: MemberId; facts: string[] }[] = [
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
