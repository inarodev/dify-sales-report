import {
  startTransition,
  useActionState,
  useOptimistic,
  useState,
} from "react";
import { askReportsAction } from "@/actions/chat";
import { callAction } from "@/lib/call-action";
import type { ChatTurn } from "@/types/chat";

/** 会話の続きだとDifyに伝えるための番号。答えられたときに届く */
function conversationIdOf(turns: ChatTurn[]): string {
  const answered = turns.findLast(({ result }) => result?.status === "success");
  return answered?.result?.status === "success"
    ? answered.result.conversationId
    : "";
}

export function useChat() {
  const [query, setQuery] = useState("");
  const [answeredTurns, formAction, isPending] = useActionState(answer, []);
  // 答えを待つ間も、質問を先に並べる
  const [turns, addWaitingTurn] = useOptimistic(
    answeredTurns,
    (current: ChatTurn[], question: string) => [
      ...current,
      { question, result: null },
    ],
  );

  async function answer(
    previous: ChatTurn[],
    formData: FormData,
  ): Promise<ChatTurn[]> {
    const question = String(formData.get("query") ?? "");
    addWaitingTurn(question);
    formData.set("conversationId", conversationIdOf(previous));
    const result = await callAction(() => askReportsAction(formData));
    // 聞き直せるように、質問を入力欄に戻す。待つ間に次の質問を書き始めていたら、そちらを残す
    if (result.status === "error") setQuery((current) => current || question);
    return [...previous, { question, result }];
  }

  function ask(question: string) {
    if (!question.trim() || isPending) return;
    const formData = new FormData();
    formData.set("query", question);
    setQuery("");
    startTransition(() => formAction(formData));
  }

  return { turns, query, setQuery, isPending, formAction, ask };
}
