// 会議・1on1の準備を、チーム全体と担当者6人分作って読む：npm run eval:prep [-- team m4 ...]。同じ対象を何度も書くと、その回数だけ作る
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { prepInput } from "@/lib/ai/inputs";
import { prepSchema } from "@/lib/ai/results";
import { openDb } from "@/lib/db/client";
import { listMembers, listReports } from "@/lib/db/queries";
import { resetDb } from "@/lib/db/seed";
import { RIVALS } from "@/lib/domain";
import { runNode } from "@/scripts/eval/node";

const DATE = "2026-12-18";
const db = openDb(":memory:");
resetDb(db);
// 競合の名前と会社が並んでいたら、その会社の活動に本当に競合の名前が出ているかを確かめる
const activities = listReports(
  db,
  { from: "2026-09-01", to: DATE },
  { limit: 1000, offset: 0 },
).flatMap((r) => r.activities);
const companies = [
  ...new Set(activities.map((a) => a.customer_name).filter((n) => n !== null)),
];
const wrongRivals = (text: string) =>
  RIVALS.filter((rival) => text.includes(rival)).flatMap((rival) =>
    companies
      .filter(
        (c) =>
          text.includes(c) &&
          !activities.some(
            (a) => a.customer_name === c && JSON.stringify(a).includes(rival),
          ),
      )
      .map((c) => `${c}に${rival}の話はない`),
  );
const outDir = join(import.meta.dirname, "../../../reports/eval");
mkdirSync(outDir, { recursive: true });

const only = process.argv.slice(2);
const all = [
  "team",
  ...listMembers(db)
    .filter((m) => m.role === "sales")
    .map((m) => m.id),
];
const targets = (only.length > 0 ? only : all).map((id) =>
  id === "team" ? undefined : id,
);
// 混雑で一部が失敗しても、できた分は表示する
const settled = await Promise.allSettled(
  targets.map(async (memberId) => {
    const { inputs, reportIds } = prepInput(db, DATE, memberId);
    const { items } = prepSchema.parse(await runNode("prep", inputs));
    writeFileSync(
      join(outDir, `prep-${memberId ?? "team"}.json`),
      `${JSON.stringify(items, null, 2)}\n`,
    );
    const source = inputs.reports + inputs.deals;
    const problems = [
      ...(items.length < 3 || items.length > 7
        ? [`${items.length}件（3〜7件のはず）`]
        : []),
      ...items
        .filter((i) => (i.kind === "聞くこと") !== (memberId !== undefined))
        .map((i) => `種類が違う：${i.kind}`),
      ...items
        .filter((i) => !i.report_ids.some((id) => reportIds.has(id)))
        .map((i) => `根拠がない：${i.title}`),
      ...items
        .filter((i) => /\bd\d{2}\b|日報ID/.test(i.title + i.detail))
        .map((i) => `文中にIDがある：${i.title}`),
      ...items.flatMap((i) => wrongRivals(i.title + i.detail)),
      ...items
        .flatMap((i) => (i.title + i.detail).match(/[\d,]+円/g) ?? [])
        .filter((yen) => !source.includes(yen))
        .map((yen) => `日報にない金額：${yen}`),
    ];
    const lines = items.map(
      (i) =>
        `- [${i.kind}] ${i.title}\n    ${i.detail}（${i.report_ids.join("、")}）`,
    );
    return {
      problems,
      text: [
        `\n## ${inputs.target}`,
        ...lines,
        ...problems.map((p) => `× ${p}`),
      ].join("\n"),
    };
  }),
);
const texts = settled.map((r) =>
  r.status === "fulfilled"
    ? r.value
    : {
        problems: ["失敗"],
        text: `\n× 失敗：${String(r.reason).slice(0, 150)}`,
      },
);
for (const t of texts) console.log(t.text);
const count = texts.reduce((sum, t) => sum + t.problems.length, 0);
console.log(`\n問題：${count}件（内容が日報どおりかは、読んで確かめる）`);
