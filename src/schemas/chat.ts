import { z } from "zod";

export const MAX_QUERY_LENGTH = 500;

export const questionSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, "質問を入れてください")
    .max(MAX_QUERY_LENGTH, `質問は${MAX_QUERY_LENGTH}字までで入れてください`),
  /** 会話の続きだとDifyに伝えるための番号。最初の質問では空 */
  conversationId: z.string().max(64),
});
