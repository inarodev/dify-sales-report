"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import type { z } from "zod";
import { SALES_ONLY_ERROR } from "@/lib/action-errors";
import { makeHints } from "@/lib/ai/run";
import { getDb } from "@/lib/db/client";
import { createReport, updateReport } from "@/lib/db/report-store";
import { syncAfterSave } from "@/lib/dify/knowledge";
import { findDateProblem, findReferenceProblem } from "@/lib/report-rules";
import { currentMember } from "@/lib/session";
import { nowIso } from "@/lib/today";
import { fieldErrorsOf } from "@/lib/zod-errors";
import { listCustomers } from "@/queries/customer";
import { findReport } from "@/queries/report";
import { reportFormSchema, savedReportIdSchema } from "@/schemas/report";
import type {
  CheckReportActionState,
  ReportError,
  SaveReportActionState,
} from "@/types/action-state";
import type { Db } from "@/types/db";
import type { Member } from "@/types/member";

type SavedReport = { id: number; date: string };

function invalidReportError(error: z.ZodError): ReportError {
  return {
    status: "error",
    message: "入力を確かめてください",
    fieldErrors: fieldErrorsOf(error),
  };
}

function finishSaving(
  db: Db,
  member: Member,
  { id, date }: SavedReport,
): SaveReportActionState {
  // ナレッジへの同期を待たせないよう、画面を返したあとに動かす
  after(() =>
    syncAfterSave(db, { memberId: member.id, month: date.slice(0, 7) }),
  );
  revalidatePath("/my-reports");
  revalidatePath(`/reports/${id}`);
  return { status: "success", reportId: id };
}

/** 日報を保存する。reportIdがあれば書き直し */
export async function saveReportAction(
  reportId: number | null,
  formData: FormData,
): Promise<SaveReportActionState> {
  const member = await currentMember();
  if (member?.role !== "sales") return SALES_ONLY_ERROR;

  const parsed = reportFormSchema.safeParse(formData.get("report"));
  if (!parsed.success) return invalidReportError(parsed.error);
  const input = parsed.data;
  const db = getDb();
  const referenceProblem = findReferenceProblem(db, member.id, input);
  if (referenceProblem) return { status: "error", message: referenceProblem };

  const parsedId = savedReportIdSchema.safeParse(reportId);
  if (parsedId.data === null) {
    const dateProblem = findDateProblem(db, member.id, input);
    if (dateProblem) return dateProblem;
    const id = createReport(db, member.id, input, nowIso());
    return finishSaving(db, member, { id, date: input.reportDate });
  }

  const report = parsedId.data ? findReport(db, parsedId.data) : undefined;
  if (report?.member_id !== member.id) {
    return { status: "error", message: "日報が見つかりません" };
  }
  updateReport(db, report.id, input, nowIso());
  return finishSaving(db, member, { id: report.id, date: report.report_date });
}

/**
 * 提出する前に、書き忘れがないかをAIに読んでもらう（ひと声）。
 * AIが使えないときも提出を止めないよう、失敗したら指摘なしとして返す
 */
export async function checkReportAction(
  formData: FormData,
): Promise<CheckReportActionState> {
  const member = await currentMember();
  if (member?.role !== "sales") return SALES_ONLY_ERROR;

  const parsed = reportFormSchema.safeParse(formData.get("report"));
  if (!parsed.success) return invalidReportError(parsed.error);
  const input = parsed.data;
  const db = getDb();
  const dateProblem = findDateProblem(db, member.id, input);
  if (dateProblem) return dateProblem;

  const names = new Map(listCustomers(db).map((c) => [c.id, c.name]));
  try {
    const hints = await makeHints(input, (id) => names.get(id) ?? "不明");
    return { status: "success", hints };
  } catch (error) {
    console.error("ひと声を作れませんでした：", error);
    return { status: "success", hints: [] };
  }
}
