"use server";

import { getDb } from "@/lib/db/client";
import { createSession } from "@/lib/session";
import { findMember } from "@/queries/member";
import { loginSchema } from "@/schemas/auth";
import type { ActionState } from "@/types/action-state";

export async function loginAction(formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  const member = parsed.success
    ? findMember(getDb(), parsed.data.memberId)
    : undefined;
  if (!member) {
    return { status: "error", message: "使う人を選び直してください。" };
  }
  await createSession(member);
  return { status: "success" };
}
