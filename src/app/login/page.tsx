import type { Metadata } from "next";
import { connection } from "next/server";
import { getDb } from "@/lib/db/client";
import { listMembers, type Member } from "@/lib/db/queries";
import { login } from "@/app/login/actions";

export const metadata: Metadata = { title: "ログイン" };

export default async function LoginPage() {
  // DBは毎回読むので、ビルド時に固定のページにしない
  await connection();
  const members = listMembers(getDb());
  return (
    <main className="mx-auto max-w-2xl px-5 py-16">
      <p className="text-sm text-ink-soft">
        SAMPLE CLOUD 営業部 法人営業課（架空の会社）
      </p>
      <h1 className="mt-1 text-2xl font-semibold">営業日報</h1>
      <p className="mt-4">
        デモなので、パスワードはありません。使う人を選んでください。
      </p>
      {/* どのボタンを押したかは、ボタンのnameとvalueで送られる */}
      <form action={login} className="mt-8 space-y-8">
        <MemberGroup
          title="上司"
          members={members.filter((m) => m.role === "manager")}
        />
        <MemberGroup
          title="営業担当者"
          members={members.filter((m) => m.role === "sales")}
        />
      </form>
    </main>
  );
}

function MemberGroup({ title, members }: { title: string; members: Member[] }) {
  return (
    <section>
      <h2 className="font-semibold">{title}</h2>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {members.map((m) => (
          <button
            key={m.id}
            name="memberId"
            value={m.id}
            className="button py-3"
          >
            {m.name}
          </button>
        ))}
      </div>
    </section>
  );
}
