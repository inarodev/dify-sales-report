import { z } from "zod";

/** AIの答えの各項目に付ける、根拠の日報 */
export const evidenceSchema = z
  .array(z.number())
  .describe(
    "根拠にした日報のID（「日報ID:123」の数字）。渡された日報にあるものだけ",
  );
