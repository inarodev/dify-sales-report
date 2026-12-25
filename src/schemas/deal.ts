import { z } from "zod";
import { isYmd } from "@/lib/dates";
import { JUDGEMENTS } from "@/lib/domain";

export const MAX_NOTE_LENGTH = 200;

/** 上司が確定する、案件の判定 */
export const judgementFormSchema = z.object({
  dealId: z.string().min(1),
  date: z.string().refine(isYmd),
  judgement: z.enum(JUDGEMENTS, "判定を選んでください"),
  note: z
    .string()
    .trim()
    .max(MAX_NOTE_LENGTH, `メモは${MAX_NOTE_LENGTH}字までです`),
});
