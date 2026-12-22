"use server";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { Check } from "@/lib/ai/results";
import { makeHints } from "@/lib/ai/run";
import { nowIso, today } from "@/lib/dates";
import { getDb } from "@/lib/db/client";
import { checkReferences, createReport, findReport, findReportIdByDate, listCustomers, updateReport } from "@/lib/db/queries";
import { syncAfterSave } from "@/lib/dify/knowledge";
import { type FieldErrors, fieldErrors, reportInputSchema } from "@/lib/report-input";
import { requireMember } from "@/lib/session";

export type SaveResult = { message: string; errors?: FieldErrors; existingId?: number };

/**
 * 日報を保存する。reportIdがあれば書き直し。
 * うまくいくと日報の画面に移り、だめなときだけ理由を返す。
 * 画面を通さずに呼ばれることもあるので、本人の日報かどうかも必ずここで確かめる
 */
export async function saveReport(reportId: number | null, raw: unknown): Promise<SaveResult> {
  const member = await requireMember();
  if (member.role !== "sales") return { message: "日報を書けるのは営業担当者だけです" };

  const parsed = reportInputSchema.safeParse(raw);
  if (!parsed.success) return { message: "入力を確かめてください", errors: fieldErrors(parsed.error) };
  const input = parsed.data;

  const db = getDb();
  const invalid = checkReferences(db, member.id, input);
  if (invalid) return { message: invalid };

  let id: number;
  let date = input.reportDate;
  if (reportId === null) {
    if (input.reportDate > today()) {
      return { message: "入力を確かめてください", errors: { reportDate: "先の日付の日報は書けません" } };
    }
    const existingId = findReportIdByDate(db, member.id, input.reportDate);
    if (existingId) return { message: "この日の日報は、もう提出しています", existingId };
    id = createReport(db, member.id, input, nowIso());
  } else {
    const report = findReport(db, reportId);
    if (!report || report.member_id !== member.id) return { message: "日報が見つかりません" };
    updateReport(db, reportId, input, nowIso());
    id = reportId;
    date = report.report_date;
  }
  // afterの中は、画面を返したあとに動く。ナレッジへの同期を待たせないため
  after(() => syncAfterSave(db, { memberId: member.id, month: date.slice(0, 7) }));
  redirect(`/reports/${id}?saved=1`);
}

/**
 * 提出する前に、書き忘れがないかをAIに読んでもらう（ひと声）。
 * AIが使えないときも提出を止めないよう、失敗したら指摘なしとして返す
 */
export async function checkReport(raw: unknown): Promise<Check["hints"]> {
  const member = await requireMember();
  const parsed = reportInputSchema.safeParse(raw);
  if (member.role !== "sales" || !parsed.success) return [];
  const names = new Map(listCustomers(getDb()).map((c) => [c.id, c.name]));
  try {
    return await makeHints(parsed.data, (id) => names.get(id) ?? "不明");
  } catch (error) {
    console.error("ひと声を作れませんでした：", error);
    return [];
  }
}
