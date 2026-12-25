"use server";

import { refresh } from "next/cache";
import { aiError, MANAGER_ONLY_ERROR } from "@/lib/action-errors";
import { makeSummary } from "@/lib/ai/run";
import { getDb } from "@/lib/db/client";
import { mailSummary } from "@/lib/mail";
import { currentMember } from "@/lib/session";
import { nowIso, today } from "@/lib/today";
import { previousReportDate } from "@/queries/report";
import type { ActionState } from "@/types/action-state";

export async function makeSummaryAction(): Promise<ActionState> {
  if ((await currentMember())?.role !== "manager") return MANAGER_ONLY_ERROR;

  const db = getDb();
  const date = previousReportDate(db, today());
  if (!date) return { status: "error", message: "まとめる日報がありません" };
  try {
    await makeSummary(db, date);
  } catch (error) {
    return aiError("まとめの作成", error);
  }
  // メールが送れなくても、まとめは画面で見られるようにする
  try {
    await mailSummary(db, { date, now: nowIso() });
  } catch (error) {
    console.error("まとめのメールを送れませんでした：", error);
  }

  refresh();
  return { status: "success" };
}
