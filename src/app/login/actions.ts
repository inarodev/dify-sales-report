"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { findMember } from "@/lib/db/queries";
import { homeOf, SESSION_COOKIE } from "@/lib/session";

export async function login(formData: FormData) {
  const member = findMember(getDb(), String(formData.get("memberId")));
  if (!member) redirect("/login");
  (await cookies()).set(SESSION_COOKIE, member.id, {
    httpOnly: true,
    sameSite: "lax",
  });
  redirect(homeOf(member));
}
