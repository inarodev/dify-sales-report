import "server-only";
import type { SQLInputValue } from "node:sqlite";
import { placeholders, selectAll, selectOne } from "@/lib/db/rows";
import type { Db } from "@/types/db";
import type {
  Activity,
  Report,
  ReportFilter,
  ReportPage,
  ReportRefs,
} from "@/types/report";

type ReportRow = Omit<Report, "activities">;

const SELECT_REPORTS = `SELECT r.id, r.member_id, m.name AS member_name, r.report_date, r.note, r.submitted_at, r.updated_at
  FROM daily_reports r JOIN members m ON m.id = r.member_id`;

/** LIKEで特別な意味を持つ文字（%と_）を、ただの文字として探す */
function likePattern(keyword: string): string {
  return `%${keyword.replace(/[\\%_]/g, "\\$&")}%`;
}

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
    const pattern = likePattern(filter.keyword);
    add(
      `(r.note LIKE ? ESCAPE '\\' OR EXISTS (
        SELECT 1 FROM report_activities a LEFT JOIN customers c ON c.id = a.customer_id
        WHERE a.report_id = r.id
          AND (a.content LIKE ? ESCAPE '\\' OR a.customer_said LIKE ? ESCAPE '\\' OR a.next_action LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\')
      ))`,
      pattern,
      pattern,
      pattern,
      pattern,
      pattern,
    );
  }
  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
    params,
  };
}

export function countReports(db: Db, filter: ReportFilter): number {
  const { where, params } = whereOf(filter);
  const row = selectOne<{ n: number }>(
    db,
    `SELECT count(*) AS n FROM daily_reports r ${where}`,
    ...params,
  );
  return row?.n ?? 0;
}

function withActivities(db: Db, reports: ReportRow[]): Report[] {
  if (reports.length === 0) return [];
  // 日報ごとに問い合わせず、1回でまとめて取る
  const rows = selectAll<Activity & { report_id: number }>(
    db,
    `SELECT a.report_id, a.seq, a.customer_id, c.name AS customer_name, a.deal_id, d.kind AS deal_kind, d.title AS deal_title,
            a.activity_type, a.content, a.customer_said, a.next_action
     FROM report_activities a
     LEFT JOIN customers c ON c.id = a.customer_id
     LEFT JOIN deals d ON d.id = a.deal_id
     WHERE a.report_id IN (${placeholders(reports)})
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
  const reports = selectAll<ReportRow>(
    db,
    `${SELECT_REPORTS} ${where} ORDER BY r.report_date DESC, r.member_id LIMIT ? OFFSET ?`,
    ...params,
    page.limit,
    page.offset,
  );
  return withActivities(db, reports);
}

/** 絞り込んだ日報の1ページ分。行きすぎたページの番号なら、最後のページにする */
export function getReportPage(
  db: Db,
  filter: ReportFilter,
  { page, size }: { page: number; size: number },
): ReportPage {
  const count = countReports(db, filter);
  const pageCount = Math.max(1, Math.ceil(count / size));
  const currentPage = Math.min(page, pageCount);
  const reports = listReports(db, filter, {
    limit: size,
    offset: (currentPage - 1) * size,
  });
  return { reports, count, page: currentPage, pageCount };
}

export function findReport(db: Db, id: number): Report | undefined {
  const report = selectOne<ReportRow>(
    db,
    `${SELECT_REPORTS} WHERE r.id = ?`,
    id,
  );
  return report && withActivities(db, [report])[0];
}

export function findReportIdByDate(
  db: Db,
  memberId: string,
  date: string,
): number | undefined {
  return selectOne<{ id: number }>(
    db,
    "SELECT id FROM daily_reports WHERE member_id = ? AND report_date = ?",
    memberId,
    date,
  )?.id;
}

/** 日報がある、担当者と月の組。古い順 */
export function listReportMonths(
  db: Db,
): { memberId: string; month: string }[] {
  return selectAll(
    db,
    "SELECT DISTINCT member_id AS memberId, substr(report_date, 1, 7) AS month FROM daily_reports ORDER BY month, memberId",
  );
}

/** 「前日分」の日付。土日や休みをとばすため、dateより前で日報がある最後の日にする */
export function previousReportDate(db: Db, date: string): string | null {
  const row = selectOne<{ date: string | null }>(
    db,
    "SELECT max(report_date) AS date FROM daily_reports WHERE report_date < ?",
    date,
  );
  return row?.date ?? null;
}

export function listReportRefs(db: Db, ids: number[]): ReportRefs {
  const uniqueIds = [...new Set(ids)];
  if (uniqueIds.length === 0) return {};
  const rows = selectAll<{ id: number; date: string; name: string }>(
    db,
    `SELECT r.id, r.report_date AS date, m.call_name AS name FROM daily_reports r JOIN members m ON m.id = r.member_id
     WHERE r.id IN (${placeholders(uniqueIds)})`,
    ...uniqueIds,
  );
  return Object.fromEntries(
    rows.map(({ id, date, name }) => [id, { date, name }]),
  );
}
