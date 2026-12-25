import type { z } from "zod";

/** 入力欄ごとのエラー（"activities.0.content" → エラーの文）。1つの欄にいくつもあるときは最初の1つだけ見せる */
export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues)
    errors[issue.path.join(".")] ??= issue.message;
  return errors;
}
