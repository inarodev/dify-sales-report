// 日報をDifyに渡し、答えを確かめて返す。画面のServer Actionから呼ぶ
import { nowIso } from "@/lib/dates";
import type { Db } from "@/lib/db/client";
import { listCustomers } from "@/lib/db/queries";
import { saveSummary } from "@/lib/db/summaries";
import { runWorkflow } from "@/lib/dify/workflow";
import type { ReportInput } from "@/lib/report-input";
import { checkInput, prepInput, summaryInput } from "@/lib/ai/inputs";
import { misspelledNames } from "@/lib/ai/names";
import {
  type Check,
  checkSchema,
  cleanDigest,
  cleanJudgements,
  cleanPrep,
  digestSchema,
  judgementsSchema,
  type Prep,
  prepSchema,
} from "@/lib/ai/results";

type Run = typeof runWorkflow;

/** 会社名の書き誤りがあったときに、作り直す回数を含めた上限 */
const MAX_TRIES = 3;

/** AIに頼み、答えに会社名の書き誤りがあれば作り直す。直らなければ、誤ったまま見せずにエラーにする */
async function withCorrectNames<T>(db: Db, make: () => Promise<T>): Promise<T> {
  const names = listCustomers(db).map((c) => c.name);
  for (let i = 1; ; i++) {
    const result = await make();
    const wrong = misspelledNames(JSON.stringify(result), names);
    if (wrong.length === 0) return result;
    console.warn(
      `AIの答えに、ない会社名がありました（${i}回目）：${wrong.join("、")}`,
    );
    if (i >= MAX_TRIES) throw new Error("会社名の誤りが直りませんでした");
  }
}

/** 毎朝のまとめを作って保存する。runは、テストでDifyの代わりを渡すため */
export async function makeSummary(
  db: Db,
  date: string,
  run: Run = runWorkflow,
) {
  const input = summaryInput(db, date);
  const { digest, deals } = await withCorrectNames(db, async () => {
    const out = await run(input.inputs);
    return {
      digest: cleanDigest(
        digestSchema.parse(out.digest),
        input.reportIds,
        input.stalledConcerns,
      ),
      deals: cleanJudgements(
        judgementsSchema.parse(out.judgements),
        input.dealIds,
        input.reportIds,
      ),
    };
  });
  saveSummary(db, date, digest, deals, nowIso());
}

/** 会議（memberIdなし）・1on1の準備 */
export async function makePrep(
  db: Db,
  date: string,
  memberId?: string,
  run: Run = runWorkflow,
): Promise<Prep["items"]> {
  const { inputs, reportIds } = prepInput(db, date, memberId);
  return withCorrectNames(db, async () =>
    cleanPrep(prepSchema.parse((await run(inputs)).prep), reportIds),
  );
}

/** 提出前のひと声。待たせすぎないよう、20秒であきらめる */
export async function makeHints(
  input: ReportInput,
  customerName: (id: string) => string,
  run: Run = runWorkflow,
): Promise<Check["hints"]> {
  const { inputs } = checkInput(input, customerName);
  const { hints } = checkSchema.parse(
    (await run(inputs, { timeoutMs: 20_000 })).check,
  );
  // 存在しない活動の番号は、全体への指摘（0）として扱う
  return hints
    .slice(0, 3)
    .map((h) => ({
      ...h,
      activity: input.activities[h.activity - 1] ? h.activity : 0,
    }));
}
