// 会議・1on1の準備を、チーム全体と担当者6人分作って読む：npm run eval:prep [-- team m4 ...]。同じ対象を何度も書くと、その回数だけ作る
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { prepInput } from "@/lib/ai/inputs";
import { openDb } from "@/lib/db/client";
import { resetDb } from "@/lib/db/seed";
import { RIVALS } from "@/lib/domain";
import { errorMessage } from "@/lib/error-message";
import { listSalesMembers } from "@/queries/member";
import { listReports } from "@/queries/report";
import { type Prep, prepSchema } from "@/schemas/prep";
import { runNode } from "@/scripts/eval/node";
import { reportDir } from "@/scripts/lib/report-dir";

const DATE = "2026-12-18";
/** 引数で、営業会議を指す名前 */
const TEAM = "team";

const db = openDb(":memory:");
resetDb(db);
const outDir = reportDir("eval");
const activities = listReports(
  db,
  { from: "2026-09-01", to: DATE },
  { limit: 1000, offset: 0 },
).flatMap((r) => r.activities);
const companies = [
  ...new Set(activities.flatMap((a) => a.customer_name ?? [])),
];

/** 競合の名前と会社が並んでいたら、その会社の活動に本当に競合の名前が出ているかを確かめる */
function wrongRivals(text: string): string[] {
  return RIVALS.filter((rival) => text.includes(rival)).flatMap((rival) =>
    companies
      .filter(
        (company) =>
          text.includes(company) &&
          !activities.some(
            (a) =>
              a.customer_name === company && JSON.stringify(a).includes(rival),
          ),
      )
      .map((company) => `${company}に${rival}の話はない`),
  );
}

type Context = { isTeam: boolean; reportIds: Set<number>; source: string };

function problemsOf(
  item: Prep["items"][number],
  { isTeam, reportIds, source }: Context,
): string[] {
  const text = item.title + item.detail;
  const problems = wrongRivals(text);
  if ((item.kind === "聞くこと") === isTeam) {
    problems.push(`種類が違う：${item.kind}`);
  }
  if (!item.report_ids.some((id) => reportIds.has(id))) {
    problems.push(`根拠がない：${item.title}`);
  }
  if (/\bd\d{2}\b|日報ID/.test(text)) {
    problems.push(`文中にIDがある：${item.title}`);
  }
  for (const yen of text.match(/[\d,]+円/g) ?? []) {
    if (!source.includes(yen)) problems.push(`日報にない金額：${yen}`);
  }
  return problems;
}

async function evaluate(target: string) {
  const isTeam = target === TEAM;
  const { inputs, reportIds } = prepInput(
    db,
    DATE,
    isTeam ? undefined : target,
  );
  const { items } = await runNode("prep", inputs, prepSchema);
  writeFileSync(
    join(outDir, `prep-${target}.json`),
    `${JSON.stringify(items, null, 2)}\n`,
  );
  const context = {
    isTeam,
    reportIds,
    source: inputs.reports + inputs.deals,
  };
  const problems = items.flatMap((item) => problemsOf(item, context));
  if (items.length < 3 || items.length > 7) {
    problems.push(`${items.length}件（3〜7件のはず）`);
  }
  return {
    problemCount: problems.length,
    lines: [
      `\n## ${inputs.target}`,
      ...items.map(
        (i) =>
          `- [${i.kind}] ${i.title}\n    ${i.detail}（${i.report_ids.join("、")}）`,
      ),
      ...problems.map((problem) => `× ${problem}`),
    ],
  };
}

const args = process.argv.slice(2);
const targets =
  args.length > 0 ? args : [TEAM, ...listSalesMembers(db).map((m) => m.id)];
// 混雑で一部が失敗しても、できた分は表示する
const results = await Promise.all(
  targets.map((target) =>
    evaluate(target).catch((error: unknown) => ({
      problemCount: 1,
      lines: [`\n× 失敗：${errorMessage(error).slice(0, 150)}`],
    })),
  ),
);
for (const { lines } of results) console.log(lines.join("\n"));
const problemCount = results.reduce((sum, r) => sum + r.problemCount, 0);
console.log(
  `\n問題：${problemCount}件（内容が日報どおりかは、読んで確かめる）`,
);
