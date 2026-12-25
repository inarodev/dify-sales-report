// 画面とスクリプトから使う、DBの読み書き。dbを引数で受け取り、テストではメモリ上のDBを渡す
import type { SQLInputValue } from "node:sqlite";
import type { ActivityType, DealKind, DealPhase } from "@/lib/domain";
import type { ReportInput } from "@/lib/report-input";
import { type Db, transaction } from "@/lib/db/client";

export type Member = {
  id: string;
  name: string;
  call_name: string;
  role: "sales" | "manager";
  email: string;
};

export type CustomerOption = { id: string; name: string; owner_id: string };
export type DealOption = {
  id: string;
  customer_id: string;
  kind: DealKind;
  title: string;
  phase: DealPhase;
};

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

// node:sqliteの結果には型が付かないので、SELECTした列に合わせてここで型を付ける。
// 結果はプロトタイプのない特殊なオブジェクトで、そのままではClient Componentに渡せないため、普通のオブジェクトに写す
export const all = <T>(db: Db, sql: string, ...params: SQLInputValue[]) =>
  db
    .prepare(sql)
    .all(...params)
    .map((row) => ({ ...row }) as T);
export const get = <T>(db: Db, sql: string, ...params: SQLInputValue[]) =>
  all<T>(db, sql, ...params)[0];

export const listMembers = (db: Db) =>
  all<Member>(db, "SELECT * FROM members ORDER BY role DESC, id");
export const findMember = (db: Db, id: string) =>
  get<Member>(db, "SELECT * FROM members WHERE id = ?", id);

export const listCustomers = (db: Db) =>
  all<CustomerOption>(
    db,
    "SELECT id, name, owner_id FROM customers ORDER BY id",
  );

/** 担当者の案件 */
export const listDealsOf = (db: Db, memberId: string) =>
  all<DealOption>(
    db,
    "SELECT id, customer_id, kind, title, phase FROM deals WHERE member_id = ? ORDER BY id",
    memberId,
  );

export type ReportFilter = {
  memberId?: string;
  customerId?: string;
  from?: string;
  to?: string;
  keyword?: string;
};

/** LIKEで特別な意味を持つ文字（%と_）を、ただの文字として探す */
const likePattern = (keyword: string) =>
  `%${keyword.replace(/[\\%_]/g, "\\$&")}%`;

function whereOf(filter: ReportFilter) {
  const conditions: string[] = [];
  const params: SQLInputValue[] = [];
  const add = (sql: string, ...values: SQLInputValue[]) => {
    conditions.push(sql);
    params.push(...values);
  };
  if (filter.memberId) add("r.member_id = ?", filter.memberId);
  if (filter.from) add("r.report_date >= ?", filter.from);
  if (filter.to) add("r.report_date <= ?", filter.to);
  if (filter.customerId) {
    add(
      "EXISTS (SELECT 1 FROM report_activities a WHERE a.report_id = r.id AND a.customer_id = ?)",
      filter.customerId,
    );
  }
  if (filter.keyword) {
    const p = likePattern(filter.keyword);
    add(
      `(r.note LIKE ? ESCAPE '\\' OR EXISTS (
        SELECT 1 FROM report_activities a LEFT JOIN customers c ON c.id = a.customer_id
        WHERE a.report_id = r.id
          AND (a.content LIKE ? ESCAPE '\\' OR a.customer_said LIKE ? ESCAPE '\\' OR a.next_action LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\')
      ))`,
      p,
      p,
      p,
      p,
      p,
    );
  }
  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
    params,
  };
}

export function countReports(db: Db, filter: ReportFilter): number {
  const { where, params } = whereOf(filter);
  return get<{ n: number }>(
    db,
    `SELECT count(*) AS n FROM daily_reports r ${where}`,
    ...params,
  )!.n;
}

const REPORT_COLUMNS =
  "r.id, r.member_id, m.name AS member_name, r.report_date, r.note, r.submitted_at, r.updated_at";

function withActivities(
  db: Db,
  reports: Omit<Report, "activities">[],
): Report[] {
  if (reports.length === 0) return [];
  // 日報ごとに問い合わせず、1回でまとめて取る
  const rows = all<Activity & { report_id: number }>(
    db,
    `SELECT a.report_id, a.seq, a.customer_id, c.name AS customer_name, a.deal_id, d.kind AS deal_kind, d.title AS deal_title,
            a.activity_type, a.content, a.customer_said, a.next_action
     FROM report_activities a
     LEFT JOIN customers c ON c.id = a.customer_id
     LEFT JOIN deals d ON d.id = a.deal_id
     WHERE a.report_id IN (${reports.map(() => "?").join(", ")})
     ORDER BY a.report_id, a.seq`,
    ...reports.map((r) => r.id),
  );
  const byReport = Map.groupBy(rows, (row) => row.report_id);
  return reports.map((r) => ({ ...r, activities: byReport.get(r.id) ?? [] }));
}

/** 新しい日付から順に、日報を活動と一緒に取る */
export function listReports(
  db: Db,
  filter: ReportFilter,
  page: { limit: number; offset: number },
): Report[] {
  const { where, params } = whereOf(filter);
  const reports = all<Omit<Report, "activities">>(
    db,
    `SELECT ${REPORT_COLUMNS} FROM daily_reports r JOIN members m ON m.id = r.member_id
     ${where} ORDER BY r.report_date DESC, r.member_id LIMIT ? OFFSET ?`,
    ...params,
    page.limit,
    page.offset,
  );
  return withActivities(db, reports);
}

export function findReport(db: Db, id: number): Report | undefined {
  const report = get<Omit<Report, "activities">>(
    db,
    `SELECT ${REPORT_COLUMNS} FROM daily_reports r JOIN members m ON m.id = r.member_id WHERE r.id = ?`,
    id,
  );
  return report && withActivities(db, [report])[0];
}

export const findReportIdByDate = (db: Db, memberId: string, date: string) =>
  get<{ id: number }>(
    db,
    "SELECT id FROM daily_reports WHERE member_id = ? AND report_date = ?",
    memberId,
    date,
  )?.id;

/** 入力された訪問先と案件が、選べるものか（案件は本人のもので、訪問先と合っていること） */
export function checkReferences(
  db: Db,
  memberId: string,
  input: ReportInput,
): string | null {
  const customers = new Set(listCustomers(db).map((c) => c.id));
  const deals = new Map(listDealsOf(db, memberId).map((d) => [d.id, d]));
  for (const [i, a] of input.activities.entries()) {
    if (a.customerId !== null && !customers.has(a.customerId))
      return `活動${i + 1}の訪問先が見つかりません`;
    if (a.dealId !== null && deals.get(a.dealId)?.customer_id !== a.customerId)
      return `活動${i + 1}の案件が訪問先と合っていません`;
  }
  return null;
}

function insertActivities(db: Db, reportId: number, input: ReportInput) {
  const statement = db.prepare(
    `INSERT INTO report_activities (report_id, seq, customer_id, deal_id, activity_type, content, customer_said, next_action)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  input.activities.forEach((a, i) => {
    statement.run(
      reportId,
      i + 1,
      a.customerId,
      a.dealId,
      a.activityType,
      a.content,
      a.customerSaid,
      a.nextAction,
    );
  });
}

export function createReport(
  db: Db,
  memberId: string,
  input: ReportInput,
  now: string,
): number {
  return transaction(db, () => {
    const { lastInsertRowid } = db
      .prepare(
        "INSERT INTO daily_reports (member_id, report_date, note, submitted_at) VALUES (?, ?, ?, ?)",
      )
      .run(memberId, input.reportDate, input.note, now);
    const id = Number(lastInsertRowid);
    insertActivities(db, id, input);
    return id;
  });
}

/** 日報を書き直す。日付と提出した日時は変えない */
export function updateReport(
  db: Db,
  id: number,
  input: ReportInput,
  now: string,
) {
  transaction(db, () => {
    db.prepare(
      "UPDATE daily_reports SET note = ?, updated_at = ? WHERE id = ?",
    ).run(input.note, now, id);
    db.prepare("DELETE FROM report_activities WHERE report_id = ?").run(id);
    insertActivities(db, id, input);
  });
}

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
  confirmed_judgement: string | null;
  confirmed_note: string | null;
  confirmed_date: string | null;
};

/**
 * dateの時点で進行中の案件と、最後の活動。受注・失注した案件は、その日から外す。
 * 案件のフェーズの列は「いま」の値なので、過去の日のまとめに混ざらないよう、ここでは返さない
 */
export const listDealProgress = (db: Db, date: string) =>
  all<DealProgress>(
    db,
    `WITH last AS (
       SELECT a.*, r.report_date,
              row_number() OVER (PARTITION BY a.deal_id ORDER BY r.report_date DESC, a.seq DESC) AS n
       FROM report_activities a JOIN daily_reports r ON r.id = a.report_id
       WHERE a.deal_id IS NOT NULL AND r.report_date <= :date
     ), confirmed AS (
       SELECT *, row_number() OVER (PARTITION BY deal_id ORDER BY target_date DESC) AS n
       FROM deal_assessments WHERE confirmed_at IS NOT NULL AND target_date < :date
     )
     SELECT d.id, d.kind, d.title, d.member_id, m.name AS member_name, c.name AS customer_name, d.first_visit_date,
            l.report_id AS last_report_id, l.report_date AS last_date, l.activity_type AS last_type,
            l.content AS last_content, l.customer_said AS last_said, l.next_action AS last_next,
            CAST(julianday(:date) - julianday(l.report_date) AS INTEGER) AS idle_days,
            k.confirmed_judgement, k.confirmed_note, k.target_date AS confirmed_date
     FROM deals d
     JOIN last l ON l.deal_id = d.id AND l.n = 1
     JOIN members m ON m.id = d.member_id
     JOIN customers c ON c.id = d.customer_id
     LEFT JOIN confirmed k ON k.deal_id = d.id AND k.n = 1
     WHERE d.closed_date IS NULL OR d.closed_date > :date
     ORDER BY d.id`.replaceAll(":date", "?1"),
    date,
  );
