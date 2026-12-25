import type { Metadata } from "next";
import Link from "next/link";
import { Pager, ReportList } from "@/components/report-list";
import { getDb } from "@/lib/db/client";
import {
  countReports,
  listCustomers,
  listMembers,
  listReports,
} from "@/lib/db/queries";
import { parseReportQuery, reportListHref } from "@/lib/search-params";
import { requireManager } from "@/lib/session";

export const metadata: Metadata = { title: "日報の一覧" };

// 6人の3日分ほど
const PAGE_SIZE = 18;

export default async function ReportsPage({
  searchParams,
}: PageProps<"/reports">) {
  await requireManager();

  const { filter, page } = parseReportQuery(await searchParams);
  const db = getDb();
  const count = countReports(db, filter);
  const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const reports = listReports(db, filter, {
    limit: PAGE_SIZE,
    offset: (current - 1) * PAGE_SIZE,
  });

  return (
    <>
      <h1 className="text-2xl font-semibold">日報の一覧</h1>
      {/* method="get"のフォーム。送ると、入力がURLの?以降に入る。keyで、URLが変わったら入力欄も作り直す */}
      <form
        key={JSON.stringify(filter)}
        className="mt-5 grid gap-3 rounded border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_1.5fr_auto] lg:items-end"
      >
        <label>
          <span className="text-sm text-ink-soft">担当者</span>
          <select
            name="member"
            defaultValue={filter.memberId ?? ""}
            className="field"
          >
            <option value="">全員</option>
            {listMembers(db)
              .filter((m) => m.role === "sales")
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          <span className="text-sm text-ink-soft">訪問先</span>
          <select
            name="customer"
            defaultValue={filter.customerId ?? ""}
            className="field"
          >
            <option value="">すべて</option>
            {listCustomers(db).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="text-sm text-ink-soft">いつから</span>
          <input
            type="date"
            name="from"
            defaultValue={filter.from}
            className="field"
          />
        </label>
        <label>
          <span className="text-sm text-ink-soft">いつまで</span>
          <input
            type="date"
            name="to"
            defaultValue={filter.to}
            className="field"
          />
        </label>
        <label>
          <span className="text-sm text-ink-soft">含まれる言葉</span>
          <input
            type="search"
            name="q"
            defaultValue={filter.keyword}
            className="field"
          />
        </label>
        <button className="button button-primary">絞り込む</button>
      </form>
      <p className="mt-5 mb-4 flex gap-4 text-ink-soft">
        {count}件
        {Object.values(filter).some(Boolean) && (
          <Link
            href="/reports"
            className="text-navy underline underline-offset-4"
          >
            絞り込みをやめる
          </Link>
        )}
      </p>
      {count === 0 ? (
        <p>条件に合う日報はありません。条件を減らしてみてください。</p>
      ) : (
        <ReportList reports={reports} showMember />
      )}
      <Pager
        page={current}
        pageCount={pageCount}
        hrefOf={(p) => reportListHref("/reports", filter, p)}
      />
    </>
  );
}
