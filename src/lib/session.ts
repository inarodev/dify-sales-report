// デモ用のログイン。選んだ人のIDをCookieに入れるだけで、パスワードはない
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "./db/client";
import { findMember, type Member } from "./db/queries";

export const SESSION_COOKIE = "demo_member";

/** ログイン中の人。選んでいなければ、選ぶ画面に移る */
export async function requireMember(): Promise<Member> {
  const id = (await cookies()).get(SESSION_COOKIE)?.value;
  const member = id ? findMember(getDb(), id) : undefined;
  if (!member) redirect("/login");
  return member;
}

/** 最初に開く画面。営業担当者は書くこと、上司は読むことから始まる */
export const homeOf = (member: Member) => (member.role === "manager" ? "/reports" : "/reports/new");

/** 日報を見られるか。営業担当者は自分の分だけ */
export const canRead = (member: Member, report: { member_id: string }) =>
  member.role === "manager" || report.member_id === member.id;
