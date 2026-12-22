// 毎朝のまとめを、仕込んだ出来事の正解データと照らし合わせる：npm run eval [-- 2026-12-18 ...]
// dify/sales-report.ymlのLLMノードと同じプロンプト・答えの形で、Geminiを直接呼ぶ。
// Difyに読み込み直さずにプロンプトを直せて、Difyの月500回の実行も使わない
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildWorkflow } from "../../dify/workflow.ts";
import { summaryInput } from "../../src/lib/ai/inputs.ts";
import { cleanDigest, cleanJudgements, digestSchema, judgementsSchema } from "../../src/lib/ai/results.ts";
import { openDb } from "../../src/lib/db/client.ts";
import { resetDb } from "../../src/lib/db/seed.ts";
import { generateJson } from "../lib/gemini.ts";
import { EVAL_CASES } from "../seed/events.ts";

type LlmData = {
  model: { name: string; completion_params: { thinking_level: string } };
  prompt_template: { role: string; text: string }[];
  structured_output: { schema: Record<string, unknown> };
};
const nodes = buildWorkflow().workflow.graph.nodes as unknown as { id: string; data: LlmData }[];

/** DSLのLLMノードを、変数を埋めてGeminiで動かす */
function runNode(id: string, inputs: Record<string, string>): Promise<unknown> {
  const { model, prompt_template, structured_output } = nodes.find((n) => n.id === id)!.data;
  const text = (role: string) =>
    prompt_template.find((p) => p.role === role)!.text.replace(/\{\{#start\.(\w+)#\}\}/g, (_, name: string) => inputs[name] ?? "");
  return generateJson({
    model: model.name,
    system: text("system"),
    user: text("user"),
    schema: structured_output.schema,
    thinkingLevel: model.completion_params.thinking_level.toLowerCase() as "low",
  });
}

const db = openDb(":memory:");
resetDb(db);
const reportIdAt = db.prepare("SELECT id FROM daily_reports WHERE report_date = ? AND member_id = ?");
const outDir = join(import.meta.dirname, "../../reports/eval");
mkdirSync(outDir, { recursive: true });

const only = process.argv.slice(2);
const results = await Promise.all(
  EVAL_CASES.filter((c) => only.length === 0 || only.includes(c.date)).map(async (c) => {
    const { inputs, reportIds, dealIds, stalledConcerns } = summaryInput(db, c.date);
    const [digestRaw, judgeRaw] = await Promise.all([runNode("digest", inputs), runNode("judge", inputs)]);
    const digest = cleanDigest(digestSchema.parse(digestRaw), reportIds, stalledConcerns);
    const deals = cleanJudgements(judgementsSchema.parse(judgeRaw), dealIds, reportIds);
    writeFileSync(join(outDir, `${c.date}.json`), `${JSON.stringify({ digest, deals }, null, 2)}\n`);

    const lines = [`\n## ${c.date}`];
    let misses = 0;
    const report = (ok: boolean, required: boolean, text: string) => {
      if (!ok && required) misses++;
      lines.push(`${ok ? "○" : required ? "× 必須" : "△"} ${text}`);
    };
    for (const expected of c.concerns) {
      // 根拠に正解の日報が1つでも入り、種類も合っていれば、拾えたとみなす
      const ids = expected.cite.map((ref) => (reportIdAt.get(ref.date, ref.member) as { id: number }).id);
      const hit = digest.concerns.find((x) => (expected.types as string[]).includes(x.type) && x.report_ids.some((id) => ids.includes(id)));
      report(hit !== undefined, expected.required, `${expected.id}：${hit ? hit.title : expected.about}`);
    }
    for (const expected of c.judgements) {
      const actual = deals.find((d) => d.deal_id === expected.deal)!;
      report((expected.accept as string[]).includes(actual.judgement), expected.required, `${expected.deal}：${actual.judgement}（${expected.accept.join("・")}）${actual.reason}`);
    }
    lines.push(...c.mustNot.map((m) => `目で確かめる：${m}`));
    return { misses, text: lines.join("\n") };
  }),
);
for (const r of results) console.log(r.text);
const misses = results.reduce((sum, r) => sum + r.misses, 0);
console.log(`\n必須の見落とし：${misses}件（答えの全文はreports/eval/）`);
