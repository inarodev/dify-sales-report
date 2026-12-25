import type { Metadata } from "next";
import { ChatPanel } from "@/components/chat/chat-panel";
import { Container } from "@/components/layout/container";
import { PageHeading } from "@/components/layout/page-heading";
import { requireManager } from "@/lib/session";

export const metadata: Metadata = {
  title: "日報に質問",
  description: "過去の日報を探して、AIが質問に答えます。",
};

export default async function ChatPage() {
  await requireManager();

  return (
    <Container className="flex max-w-202 flex-col gap-6">
      <PageHeading title="日報に質問">
        <p>
          過去の日報を探して、AIが答えます。答えの中のリンクから、もとの日報を開けます。件数や合計は、見つかった日報の範囲での答えです。
        </p>
      </PageHeading>
      <ChatPanel />
    </Container>
  );
}
