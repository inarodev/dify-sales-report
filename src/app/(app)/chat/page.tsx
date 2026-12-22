import type { Metadata } from "next";
import { ChatPanel } from "@/components/chat-panel";
import { requireManager } from "@/lib/session";

export const metadata: Metadata = { title: "日報に質問" };

export default async function ChatPage() {
  await requireManager();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold">日報に質問</h1>
      <p className="mt-1 text-sm text-ink-soft">
        過去の日報を探して、AIが答えます。答えの中のリンクから、もとの日報を開けます。件数や合計は、見つかった日報の範囲での答えです。
      </p>
      <ChatPanel />
    </div>
  );
}
