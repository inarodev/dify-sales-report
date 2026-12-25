import type { ChatActionState } from "@/types/action-state";

/** 質問1つと、その答え。nullは答えを待っている */
export type ChatTurn = { question: string; result: ChatActionState | null };
