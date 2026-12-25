"use server";

import { refresh } from "next/cache";
import { MANAGER_ONLY_ERROR } from "@/lib/action-errors";
import { getDb } from "@/lib/db/client";
import { confirmAssessment } from "@/lib/db/summary-store";
import { currentMember } from "@/lib/session";
import { nowIso } from "@/lib/today";
import { fieldErrorsOf } from "@/lib/zod-errors";
import { judgementFormSchema } from "@/schemas/deal";
import type { ActionState } from "@/types/action-state";

export async function confirmJudgementAction(
  formData: FormData,
): Promise<ActionState> {
  if ((await currentMember())?.role !== "manager") return MANAGER_ONLY_ERROR;

  const parsed = judgementFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsOf(parsed.error) };
  }
  if (!confirmAssessment(getDb(), { ...parsed.data, now: nowIso() })) {
    return { status: "error", message: "案件の判定が見つかりません" };
  }

  refresh();
  return { status: "success" };
}
