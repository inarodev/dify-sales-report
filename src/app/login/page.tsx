import type { Metadata } from "next";
import { connection } from "next/server";
import { LoginPanel } from "@/components/auth/login-panel";
import { getDb } from "@/lib/db/client";
import { listMembers } from "@/queries/member";

export const metadata: Metadata = {
  title: "ログイン",
  description: "営業日報を使う人を選びます。",
};

export default async function LoginPage() {
  // Cookieなどを読まないページなので、これがないとビルドした時のDBの中身で固定される
  await connection();

  return <LoginPanel members={listMembers(getDb())} />;
}
