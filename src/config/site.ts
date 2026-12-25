import type { Role } from "@/lib/domain";

export const SITE_NAME = "営業日報";
export const SITE_DESCRIPTION =
  "営業日報をAIでまとめ、上司に毎朝届ける（ポートフォリオ用の作成例）";
export const COMPANY_LABEL = "SAMPLE CLOUD 営業部 法人営業課（架空の会社）";

type NavItem = { href: string; label: string };

export const NAV: Record<Role, NavItem[]> = {
  sales: [
    { href: "/reports/new", label: "日報を書く" },
    { href: "/my-reports", label: "自分の日報" },
  ],
  manager: [
    { href: "/today", label: "今朝のまとめ" },
    { href: "/deals", label: "案件" },
    { href: "/prep", label: "会議・1on1の準備" },
    { href: "/charts", label: "グラフ" },
    { href: "/chat", label: "日報に質問" },
    { href: "/reports", label: "日報の一覧" },
  ],
};
