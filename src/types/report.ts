import type { ActivityType, DealKind } from "@/lib/domain";

export type Activity = {
  seq: number;
  customer_id: string | null;
  customer_name: string | null;
  deal_id: string | null;
  deal_kind: DealKind | null;
  deal_title: string | null;
  activity_type: ActivityType;
  content: string;
  customer_said: string;
  next_action: string;
};

export type Report = {
  id: number;
  member_id: string;
  member_name: string;
  report_date: string;
  note: string;
  submitted_at: string;
  updated_at: string | null;
  activities: Activity[];
};

export type ReportFilter = {
  memberId?: string;
  customerId?: string;
  from?: string;
  to?: string;
  keyword?: string;
};

/** 根拠の日報へのリンクに出す情報。日報のIDから引く */
export type ReportRefs = Record<
  number,
  { date: string; name: string } | undefined
>;

/** 一覧の1ページ分。countは、絞り込みに合う全部の件数 */
export type ReportPage = {
  reports: Report[];
  count: number;
  page: number;
  pageCount: number;
};

/** 入力中の活動。確かめるのは送るときなので、種類は選んだ文字のまま持つ */
export type ActivityDraft = {
  activityType: string;
  customerId: string | null;
  dealId: string | null;
  content: string;
  customerSaid: string;
  nextAction: string;
};

export type ReportDraft = {
  reportDate: string;
  note: string;
  activities: ActivityDraft[];
};

/** isEditedは、指摘されたあとに、その活動を書き直したか */
export type ReportHint = {
  /** 何番目の活動か（1から）。所感など全体のことなら0 */
  activity: number;
  message: string;
  isEdited: boolean;
};

type FormOption = { value: string; label: string };

/** 日報の入力で選べるもの */
export type ReportFormOptions = {
  customerGroups: { label: string; options: FormOption[] }[];
  deals: { id: string; customerId: string; label: string }[];
};
