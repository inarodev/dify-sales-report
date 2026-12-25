// 日報をDifyに渡し、答えを確かめて返す
import "server-only";
import { checkInput, prepInput, summaryInput } from "@/lib/ai/inputs";
import { misspelledNames } from "@/lib/ai/names";
import { cleanDigest, cleanJudgements, cleanPrep } from "@/lib/ai/results";
import { saveSummary } from "@/lib/db/summary-store";
import { runWorkflow } from "@/lib/dify/workflow";
import { nowIso } from "@/lib/today";
import { listCustomers } from "@/queries/customer";
import { type Prep, prepSchema } from "@/schemas/prep";
import { type Check, checkSchema, type ReportInput } from "@/schemas/report";
import { digestSchema, judgementsSchema } from "@/schemas/summary";
import type { Db } from "@/types/db";

/** テストでは、Difyの代わりを渡す */
type Run = typeof runWorkflow;

/** 会社名の書き誤りがあったときに、作り直す回数を含めた上限 */
const MAX_TRIES = 3;
/** ひと声は提出を止めて待つので、早めにあきらめる */
const HINTS_TIMEOUT_MS = 20_000;
const MAX_HINTS = 3;

/** AIに頼み、答えに会社名の書き誤りがあれば作り直す。直らなければ、誤ったまま見せずにエラーにする */
async function withCorrectNames<T>(db: Db, make: () => Promise<T>): Promise<T> {
  const names = listCustomers(db).map((c) => c.name);
  for (let i = 1; i <= MAX_TRIES; i++) {
    const result = await make();
    const wrong = misspelledNames(JSON.stringify(result), names);
    if (wrong.length === 0) return result;
    console.warn(
      `AIの答えに、ない会社名がありました（${i}回目）：${wrong.join("、")}`,
    );
  }
  throw new Error("会社名の誤りが直りませんでした");
}

/** 毎朝のまとめを作って保存する */
export async function makeSummary(
  db: Db,
  date: string,
  run: Run = runWorkflow,
) {
  const input = summaryInput(db, date);
  const { digest, deals } = await withCorrectNames(db, async () => {
    const outputs = await run(input.inputs);
    return {
      digest: cleanDigest(
        digestSchema.parse(outputs.digest),
        input.reportIds,
        input.stalledConcerns,
      ),
      deals: cleanJudgements(
        judgementsSchema.parse(outputs.judgements),
        input.dealIds,
        input.reportIds,
      ),
    };
  });
  saveSummary(db, { date, digest, deals, now: nowIso() });
}

type PrepTarget = { date: string; memberId?: string };

/** 会議（memberIdなし）・1on1の準備 */
export async function makePrep(
  db: Db,
  { date, memberId }: PrepTarget,
  run: Run = runWorkflow,
): Promise<Prep["items"]> {
  const { inputs, reportIds } = prepInput(db, date, memberId);
  return withCorrectNames(db, async () => {
    const outputs = await run(inputs);
    return cleanPrep(prepSchema.parse(outputs.prep), reportIds);
  });
}

/** 提出前のひと声 */
export async function makeHints(
  input: ReportInput,
  customerName: (id: string) => string,
  run: Run = runWorkflow,
): Promise<Check["hints"]> {
  const { inputs } = checkInput(input, customerName);
  const outputs = await run(inputs, { timeoutMs: HINTS_TIMEOUT_MS });
  const { hints } = checkSchema.parse(outputs.check);
  // 存在しない活動の番号は、全体への指摘（0）として扱う
  return hints.slice(0, MAX_HINTS).map((hint) => ({
    ...hint,
    activity: input.activities[hint.activity - 1] ? hint.activity : 0,
  }));
}
