"use server";

import { aiError, MANAGER_ONLY_ERROR } from "@/lib/action-errors";
import { getDb } from "@/lib/db/client";
import { askDify, splitCitations } from "@/lib/dify/chat";
import { currentMember } from "@/lib/session";
import { today } from "@/lib/today";
import { fieldErrorsOf } from "@/lib/zod-errors";
import { listReportRefs } from "@/queries/report";
import { questionSchema } from "@/schemas/chat";
import type { ChatActionState } from "@/types/action-state";

export async function askReportsAction(
  formData: FormData,
): Promise<ChatActionState> {
  const member = await currentMember();
  if (member?.role !== "manager") return MANAGER_ONLY_ERROR;

  const parsed = questionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors = fieldErrorsOf(parsed.error);
    return { status: "error", message: fieldErrors.query, fieldErrors };
  }

  try {
    const { answer, conversationId } = await askDify({
      ...parsed.data,
      today: today(),
      user: member.id,
    });
    // 画面ではMarkdownを使わないので、太字の印は外す
    const parts = splitCitations(answer.replaceAll("**", ""));
    const reportIds = parts.filter((part) => typeof part === "number");
    return {
      status: "success",
      parts,
      refs: listReportRefs(getDb(), reportIds),
      conversationId,
    };
  } catch (error) {
    return aiError("質問への回答", error);
  }
}
