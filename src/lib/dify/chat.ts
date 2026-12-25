import "server-only";
import { difyConfigFromEnv } from "@/config/env";
import { parseEvents, postStream } from "@/lib/dify/stream";

type ChatReply = { answer: string; conversationId: string };

/** ストリーミングの返事から、少しずつ届いた答えをつなげる */
export function readAnswer(stream: string): ChatReply {
  let answer = "";
  let conversationId = "";
  let isEnded = false;
  for (const event of parseEvents(stream)) {
    if (event.event === "error") {
      throw new Error(`Difyのチャットのエラー：${event.message}`);
    }
    conversationId = event.conversation_id ?? conversationId;
    if (event.event === "message") answer += event.answer ?? "";
    if (event.event === "message_replace") answer = event.answer ?? "";
    if (event.event === "message_end") isEnded = true;
  }
  if (!isEnded || !answer) {
    throw new Error("Difyのチャットの答えが、途中で切れました");
  }
  return { answer, conversationId };
}

type Question = {
  query: string;
  conversationId: string;
  today: string;
  user: string;
};

export async function askDify(
  { query, conversationId, today, user }: Question,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ChatReply> {
  const config = difyConfigFromEnv("DIFY_CHAT_API_KEY", env);
  return readAnswer(
    await postStream(config, {
      path: "/chat-messages",
      body: {
        query,
        conversation_id: conversationId,
        inputs: { today },
        user,
        auto_generate_name: false,
      },
      timeoutMs: 120_000,
    }),
  );
}

/** 答えの中の【日報ID:123】を、文章と日報のIDに分ける */
export function splitCitations(answer: string): (string | number)[] {
  return answer
    .split(/【日報ID[:：]\s*(\d+)】/)
    .map((part, i) => (i % 2 === 1 ? Number(part) : part))
    .filter((part) => part !== "");
}
