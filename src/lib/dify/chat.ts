// Difyのチャットフロー「営業日報チャット」に質問する（サーバー側だけで使う）
import { parseEvents, postStream } from "@/lib/dify/stream";

export type ChatReply = { answer: string; conversationId: string };

/** ストリーミングの返事から、少しずつ届いた答えをつなげる */
export function readAnswer(stream: string): ChatReply {
  let answer = "";
  let conversationId = "";
  let ended = false;
  for (const e of parseEvents(stream)) {
    if (e.event === "error")
      throw new Error(`Difyのチャットのエラー：${e.message}`);
    if (typeof e.conversation_id === "string")
      conversationId = e.conversation_id;
    if (e.event === "message") answer += String(e.answer);
    if (e.event === "message_replace") answer = String(e.answer);
    if (e.event === "message_end") ended = true;
  }
  if (!ended || !answer)
    throw new Error("Difyのチャットの答えが、途中で切れました");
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
  const apiKey = env.DIFY_CHAT_API_KEY;
  if (!apiKey)
    throw new Error("DIFY_CHAT_API_KEYが設定されていません（.env.local）");
  const body = {
    query,
    conversation_id: conversationId,
    inputs: { today },
    user,
    auto_generate_name: false,
  };
  return readAnswer(
    await postStream({
      path: "/chat-messages",
      apiKey,
      baseUrl: env.DIFY_API_BASE_URL,
      body,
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
