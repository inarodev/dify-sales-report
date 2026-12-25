// デモ用のログイン。選んだ人のIDをCookieに入れるだけで、パスワードはない
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/lib/db/client";
import { findMember } from "@/queries/member";
import type { Member } from "@/types/member";

const COOKIE = "demo_member";

export async function createSession(member: Member): Promise<void> {
  (await cookies()).set(COOKIE, member.id, { httpOnly: true, sameSite: "lax" });
}

/** ログイン中の人。選んでいなければundefined */
export const currentMember = cache(async (): Promise<Member | undefined> => {
  const id = (await cookies()).get(COOKIE)?.value;
  return id ? findMember(getDb(), id) : undefined;
});

/** 画面で使う。人を選んでいなければ、選ぶ画面に移る */
export async function requireMember(): Promise<Member> {
  const member = await currentMember();
  if (!member) redirect("/login");
  return member;
}

/** 上司だけの画面で使う。営業担当者が開いたら、自分の日報に移る */
export async function requireManager(): Promise<Member> {
  const member = await requireMember();
  if (member.role !== "manager") redirect("/my-reports");
  return member;
}

/** 営業担当者だけの画面で使う。上司が開いたら、日報の一覧に移る */
export async function requireSales(): Promise<Member> {
  const member = await requireMember();
  if (member.role !== "sales") redirect("/reports");
  return member;
}

/** 最初に開く画面。営業担当者は書くこと、上司は読むことから始まる */
export function homeOf(member: Member): string {
  return member.role === "manager" ? "/today" : "/reports/new";
}
