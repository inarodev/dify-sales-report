import type {
  ActivityType,
  DealKind,
  DealPhase,
  Judgement,
  LostReason,
} from "@/lib/domain";

export type DealOption = {
  id: string;
  customer_id: string;
  kind: DealKind;
  title: string;
  phase: DealPhase;
};

export type DealProgress = {
  id: string;
  kind: DealKind;
  title: string;
  member_id: string;
  member_name: string;
  customer_name: string;
  first_visit_date: string;
  last_report_id: number;
  last_date: string;
  last_type: ActivityType;
  last_content: string;
  last_said: string;
  last_next: string;
  /** 最後の活動から何日たったか */
  idle_days: number;
  confirmed_judgement: Judgement | null;
  confirmed_note: string | null;
  confirmed_date: string | null;
};

export type ClosedDeal = {
  id: string;
  kind: DealKind;
  title: string;
  customer_name: string;
  member_name: string;
  first_visit_date: string;
  closed_date: string;
  /** 初回訪問からの日数 */
  days: number;
  lost_reason: LostReason | null;
  lost_detail: string | null;
};

export type Assessment = {
  deal_id: string;
  deal_kind: DealKind;
  deal_title: string;
  amount: number | null;
  customer_name: string;
  member_name: string;
  ai_judgement: Judgement;
  ai_reason: string;
  report_ids: number[];
  confirmed_judgement: Judgement | null;
  confirmed_note: string | null;
  confirmed_at: string | null;
};
