"use server";

import { aiError, MANAGER_ONLY_ERROR } from "@/lib/action-errors";
import { makePrep } from "@/lib/ai/run";
import { getDb } from "@/lib/db/client";
import { currentMember } from "@/lib/session";
import { today } from "@/lib/today";
import { findMember } from "@/queries/member";
import { listReportRefs, previousReportDate } from "@/queries/report";
import { prepTargetSchema } from "@/schemas/prep";
import type { PrepActionState } from "@/types/action-state";

export async function makePrepAction(
  formData: FormData,
): Promise<PrepActionState> {
  if ((await currentMember())?.role !== "manager") return MANAGER_ONLY_ERROR;

  const db = getDb();
  const parsed = prepTargetSchema.safeParse(Object.fromEntries(formData));
  const memberId = parsed.data?.memberId;
  const isKnownTarget =
    memberId === "" || (memberId && findMember(db, memberId)?.role === "sales");
  if (!isKnownTarget) {
    return { status: "error", message: "担当者が見つかりません" };
  }
  const date = previousReportDate(db, today());
  if (!date) return { status: "error", message: "もとにする日報がありません" };

  try {
    const items = await makePrep(db, { date, memberId: memberId || undefined });
    const reportIds = items.flatMap((item) => item.report_ids);
    return { status: "success", items, refs: listReportRefs(db, reportIds) };
  } catch (error) {
    return aiError("準備の作成", error);
  }
}
