// 公開したDifyのワークフローを、3種類とも1回以上動かして確かめる：npm run dify:try
// 1回でDifyの実行を5回使う（まとめ1・会議1・1on1が1・ひと声2）
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkInput, prepInput, summaryInput } from "@/lib/ai/inputs";
import { cleanDigest, cleanJudgements, cleanPrep } from "@/lib/ai/results";
import { openDb } from "@/lib/db/client";
import { resetDb } from "@/lib/db/seed";
import { runWorkflow } from "@/lib/dify/workflow";
import { errorMessage } from "@/lib/error-message";
import { prepSchema } from "@/schemas/prep";
import { type ActivityInput, checkSchema } from "@/schemas/report";
import { digestSchema, judgementsSchema } from "@/schemas/summary";
import { reportDir } from "@/scripts/lib/report-dir";

const DATE = "2026-12-18";
const db = openDb(":memory:");
resetDb(db);
const outDir = reportDir("dify");

async function trySummary() {
  const { inputs, reportIds, dealIds, stalledConcerns } = summaryInput(
    db,
    DATE,
  );
  const outputs = await runWorkflow(inputs);
  return {
    digest: cleanDigest(
      digestSchema.parse(outputs.digest),
      reportIds,
      stalledConcerns,
    ),
    deals: cleanJudgements(
      judgementsSchema.parse(outputs.judgements),
      dealIds,
      reportIds,
    ),
  };
}

async function tryPrep(memberId?: string) {
  const { inputs, reportIds } = prepInput(db, DATE, memberId);
  const outputs = await runWorkflow(inputs);
  return cleanPrep(prepSchema.parse(outputs.prep), reportIds);
}

async function tryCheck(change: Partial<ActivityInput>) {
  const activity: ActivityInput = {
    activityType: "見積もり提出",
    customerId: "c",
    dealId: null,
    content: "",
    customerSaid: "",
    nextAction: "",
    ...change,
  };
  const { inputs } = checkInput(
    { reportDate: DATE, note: "", activities: [activity] },
    () => "サンプル商事",
  );
  const outputs = await runWorkflow(inputs);
  return checkSchema.parse(outputs.check);
}

const JOBS: Record<string, () => Promise<unknown>> = {
  毎朝のまとめ: trySummary,
  営業会議の準備: () => tryPrep(),
  小池さんとの1on1: () => tryPrep("m4"),
  "ひと声（書き忘れあり）": () => tryCheck({ content: "見積もりを出した。" }),
  "ひと声（足りている）": () =>
    tryCheck({
      content: "スタンダード50名、月75,000円の見積もりを総務部長に提出した。",
      customerSaid: "予算内なので社内で検討する",
      nextAction: "12月22日に電話で検討状況を聞く",
    }),
};

await Promise.all(
  Object.entries(JOBS).map(async ([name, run]) => {
    const start = Date.now();
    try {
      const result = await run();
      writeFileSync(
        join(outDir, `${name}.json`),
        `${JSON.stringify(result, null, 2)}\n`,
      );
      console.log(`○ ${name}（${Math.round((Date.now() - start) / 1000)}秒）`);
    } catch (error) {
      process.exitCode = 1;
      console.log(`× ${name}：${errorMessage(error).slice(0, 600)}`);
    }
  }),
);
