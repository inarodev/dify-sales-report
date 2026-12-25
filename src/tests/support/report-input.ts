import type { ReportInput } from "@/schemas/report";

/** 担当のお客さんへの訪問と社内作業の、2件の活動がある日報 */
export const INPUT: ReportInput = {
  reportDate: "2026-12-21",
  note: "",
  activities: [
    {
      activityType: "既存フォロー",
      customerId: "c01",
      dealId: null,
      content: "定期訪問",
      customerSaid: "",
      nextAction: "",
    },
    {
      activityType: "社内作業",
      customerId: null,
      dealId: null,
      content: "資料作成",
      customerSaid: "",
      nextAction: "",
    },
  ],
};
