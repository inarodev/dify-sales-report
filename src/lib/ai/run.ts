// 日報をDifyに渡し、答えを確かめて返す。画面のServer Actionから呼ぶ
import { nowIso } from "../dates.ts";
import type { Db } from "../db/client.ts";
import { saveSummary } from "../db/summaries.ts";
import { runWorkflow } from "../dify/workflow.ts";
import type { ReportInput } from "../report-input.ts";
import { checkInput, prepInput, summaryInput } from "./inputs.ts";
import { type Check, checkSchema, cleanDigest, cleanJudgements, cleanPrep, digestSchema, judgementsSchema, type Prep, prepSchema } from "./results.ts";

type Run = typeof runWorkflow;

/** 毎朝のまとめを作って保存する。runは、テストでDifyの代わりを渡すため */
export async function makeSummary(db: Db, date: string, run: Run = runWorkflow) {
  const input = summaryInput(db, date);
  const out = await run(input.inputs);
  const digest = cleanDigest(digestSchema.parse(out.digest), input.reportIds, input.stalledConcerns);
  const deals = cleanJudgements(judgementsSchema.parse(out.judgements), input.dealIds, input.reportIds);
  saveSummary(db, date, digest, deals, nowIso());
}

/** 会議（memberIdなし）・1on1の準備 */
export async function makePrep(db: Db, date: string, memberId?: string, run: Run = runWorkflow): Promise<Prep["items"]> {
  const { inputs, reportIds } = prepInput(db, date, memberId);
  return cleanPrep(prepSchema.parse((await run(inputs)).prep), reportIds);
}

/** 提出前のひと声。待たせすぎないよう、20秒であきらめる */
export async function makeHints(input: ReportInput, customerName: (id: string) => string, run: Run = runWorkflow): Promise<Check["hints"]> {
  const { inputs } = checkInput(input, customerName);
  const { hints } = checkSchema.parse((await run(inputs, { timeoutMs: 20_000 })).check);
  // 存在しない活動の番号は、全体への指摘（0）として扱う
  return hints.slice(0, 3).map((h) => ({ ...h, activity: input.activities[h.activity - 1] ? h.activity : 0 }));
}
