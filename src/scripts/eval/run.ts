// 毎朝のまとめを、仕込んだ出来事の正解データと照らし合わせる：npm run eval [-- 2026-12-18 ...]
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { summaryInput } from "@/lib/ai/inputs";
import { cleanDigest, cleanJudgements } from "@/lib/ai/results";
import { openDb } from "@/lib/db/client";
import { resetDb } from "@/lib/db/seed";
import { listCustomers } from "@/queries/customer";
import { findReportIdByDate } from "@/queries/report";
import {
  type Digest,
  digestSchema,
  type Judgements,
  judgementsSchema,
} from "@/schemas/summary";
import { runNode } from "@/scripts/eval/node";
import { reportDir } from "@/scripts/lib/report-dir";
import { EVAL_CASES } from "@/scripts/seed/events";
import type { EvalCase } from "@/types/seed";

type Check = { isOk: boolean; isRequired: boolean; text: string };

const db = openDb(":memory:");
resetDb(db);
const customerNames = listCustomers(db).map((c) => c.name);
const outDir = reportDir("eval");

/** 根拠に正解の日報が1つでも入り、種類も合っていれば、拾えたとみなす */
function checkConcerns(evalCase: EvalCase, digest: Digest): Check[] {
  return evalCase.concerns.map((expected) => {
    const ids = expected.cite.map((ref) =>
      findReportIdByDate(db, ref.member, ref.date),
    );
    const hit = digest.concerns.find(
      (concern) =>
        expected.types.includes(concern.type) &&
        concern.report_ids.some((id) => ids.includes(id)),
    );
    return {
      isOk: hit !== undefined,
      isRequired: expected.required,
      text: `${expected.id}：${hit?.title ?? expected.about}`,
    };
  });
}

function checkJudgements(
  evalCase: EvalCase,
  deals: Judgements["deals"],
): Check[] {
  return evalCase.judgements.map((expected) => {
    const actual = deals.find((d) => d.deal_id === expected.deal);
    return {
      isOk: actual !== undefined && expected.accept.includes(actual.judgement),
      isRequired: expected.required,
      text: `${expected.deal}：${actual?.judgement ?? "判定がない"}（${expected.accept.join("・")}）${actual?.reason ?? ""}`,
    };
  });
}

/** 見つかったら必ず直すこと */
function checkText(text: string): Check[] {
  const problems: string[] = [];
  // ダミーの会社名はどれも「サンプル」で始まるので、DBにない名前（1字違いなど）を見つけられる
  for (const name of new Set(text.match(/サンプル[一-龠ァ-ヶーA-Z]+/g))) {
    if (!customerNames.some((customer) => name.startsWith(customer))) {
      problems.push(`知らない会社名：${name}`);
    }
  }
  if (/異動(する|になる)予定|異動が決ま/.test(text)) {
    problems.push("異動の話を、決まったことのように書いている");
  }
  return problems.map((problem) => ({
    isOk: false,
    isRequired: true,
    text: problem,
  }));
}

function markOf({ isOk, isRequired }: Check): string {
  if (isOk) return "○";
  return isRequired ? "× 必須" : "△";
}

async function evaluate(evalCase: EvalCase) {
  const { date, mustNot } = evalCase;
  const { inputs, reportIds, dealIds, stalledConcerns } = summaryInput(
    db,
    date,
  );
  const [rawDigest, rawJudgements] = await Promise.all([
    runNode("digest", inputs, digestSchema),
    runNode("judge", inputs, judgementsSchema),
  ]);
  const digest = cleanDigest(rawDigest, reportIds, stalledConcerns);
  const deals = cleanJudgements(rawJudgements, dealIds, reportIds);
  writeFileSync(
    join(outDir, `${date}.json`),
    `${JSON.stringify({ digest, deals }, null, 2)}\n`,
  );

  const checks = [
    ...checkConcerns(evalCase, digest),
    ...checkJudgements(evalCase, deals),
    ...checkText(JSON.stringify(digest) + JSON.stringify(deals)),
  ];
  return {
    missCount: checks.filter((c) => !c.isOk && c.isRequired).length,
    lines: [
      `\n## ${date}`,
      ...checks.map((check) => `${markOf(check)} ${check.text}`),
      ...mustNot.map((text) => `目で確かめる：${text}`),
    ],
  };
}

const dates = process.argv.slice(2);
const targets =
  dates.length > 0
    ? EVAL_CASES.filter((c) => dates.includes(c.date))
    : EVAL_CASES;
const results = await Promise.all(targets.map(evaluate));
for (const { lines } of results) console.log(lines.join("\n"));
const missCount = results.reduce((sum, r) => sum + r.missCount, 0);
console.log(`\n必須の見落とし：${missCount}件（答えの全文はreports/eval/）`);
