import type { Metadata } from "next";
import { PrepPanel } from "@/components/prep-panel";
import { getDb } from "@/lib/db/client";
import { listMembers } from "@/lib/db/queries";
import { requireManager } from "@/lib/session";

export const metadata: Metadata = { title: "会議・1on1の準備" };

export default async function PrepPage() {
  await requireManager();
  const sales = listMembers(getDb()).filter((m) => m.role === "sales");
  return (
    <>
      <h1 className="text-2xl font-semibold">会議・1on1の準備</h1>
      <p className="mt-1 text-sm text-ink-soft">
        直近2週間の日報と進行中の案件から、AIが議題や聞くことの案を作ります。
      </p>
      <PrepPanel
        targets={[
          { id: "", label: "次の営業会議" },
          ...sales.map((m) => ({ id: m.id, label: `${m.name}との1on1` })),
        ]}
      />
    </>
  );
}
