// 公開したDifyのワークフローを、3種類とも1回以上動かして確かめる：npm run dify:try
// 1回でDifyの実行を5回使う（まとめ1・会議1・1on1が1・ひと声2）
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkInput, prepInput, summaryInput } from "@/lib/ai/inputs";
import {
  checkSchema,
  cleanDigest,
  cleanJudgements,
  cleanPrep,
  digestSchema,
  judgementsSchema,
  prepSchema,
} from "@/lib/ai/results";
import { openDb } from "@/lib/db/client";
import { resetDb } from "@/lib/db/seed";
import { runWorkflow } from "@/lib/dify/workflow";
import type { ActivityInput } from "@/lib/report-input";

const DATE = "2026-12-18";
const db = openDb(":memory:");
resetDb(db);

const summary = summaryInput(db, DATE);
const team = prepInput(db, DATE);
const oneOnOne = prepInput(db, DATE, "m4");
const activity = (a: Partial<ActivityInput>): ActivityInput => ({
  activityType: "見積もり提出",
  customerId: "c",
  dealId: null,
  content: "",
  customerSaid: "",
  nextAction: "",
  ...a,
});
const check = (activities: ActivityInput[]) =>
  checkInput({ reportDate: DATE, note: "", activities }, () => "サンプル商事")
    .inputs;

const jobs: Record<string, () => Promise<unknown>> = {
  毎朝のまとめ: async () => {
    const out = await runWorkflow(summary.inputs);
    return {
      digest: cleanDigest(
        digestSchema.parse(out.digest),
        summary.reportIds,
        summary.stalledConcerns,
      ),
      deals: cleanJudgements(
        judgementsSchema.parse(out.judgements),
        summary.dealIds,
        summary.reportIds,
      ),
    };
  },
  営業会議の準備: async () =>
    cleanPrep(
      prepSchema.parse((await runWorkflow(team.inputs)).prep),
      team.reportIds,
    ),
  小池さんとの1on1: async () =>
    cleanPrep(
      prepSchema.parse((await runWorkflow(oneOnOne.inputs)).prep),
      oneOnOne.reportIds,
    ),
  "ひと声（書き忘れあり）": async () =>
    checkSchema.parse(
      (await runWorkflow(check([activity({ content: "見積もりを出した。" })])))
        .check,
    ),
  "ひと声（足りている）": async () =>
    checkSchema.parse(
      (
        await runWorkflow(
          check([
            activity({
              content:
                "スタンダード50名、月75,000円の見積もりを総務部長に提出した。",
              customerSaid: "予算内なので社内で検討する",
              nextAction: "12月22日に電話で検討状況を聞く",
            }),
          ]),
        )
      ).check,
    ),
};

const outDir = join(import.meta.dirname, "../../../reports/dify");
mkdirSync(outDir, { recursive: true });
let failed = 0;
await Promise.all(
  Object.entries(jobs).map(async ([name, job]) => {
    const start = Date.now();
    try {
      const result = await job();
      writeFileSync(
        join(outDir, `${name}.json`),
        `${JSON.stringify(result, null, 2)}\n`,
      );
      console.log(`○ ${name}（${Math.round((Date.now() - start) / 1000)}秒）`);
    } catch (error) {
      failed++;
      console.log(`× ${name}：${(error as Error).message.slice(0, 600)}`);
    }
  }),
);
process.exitCode = failed > 0 ? 1 : 0;
