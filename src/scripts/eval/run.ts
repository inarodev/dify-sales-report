// 毎朝のまとめを、仕込んだ出来事の正解データと照らし合わせる：npm run eval [-- 2026-12-18 ...]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { summaryInput } from "@/lib/ai/inputs";
import {
  cleanDigest,
  cleanJudgements,
  digestSchema,
  judgementsSchema,
} from "@/lib/ai/results";
import { openDb } from "@/lib/db/client";
import { listCustomers } from "@/lib/db/queries";
import { resetDb } from "@/lib/db/seed";
import { EVAL_CASES } from "@/scripts/seed/events";
import { runNode } from "@/scripts/eval/node";

const db = openDb(":memory:");
resetDb(db);
const reportIdAt = db.prepare(
  "SELECT id FROM daily_reports WHERE report_date = ? AND member_id = ?",
);
const customers = listCustomers(db).map((c) => c.name);
const outDir = join(import.meta.dirname, "../../../reports/eval");
mkdirSync(outDir, { recursive: true });

const only = process.argv.slice(2);
const results = await Promise.all(
  EVAL_CASES.filter((c) => only.length === 0 || only.includes(c.date)).map(
    async (c) => {
      const { inputs, reportIds, dealIds, stalledConcerns } = summaryInput(
        db,
        c.date,
      );
      const [digestRaw, judgeRaw] = await Promise.all([
        runNode("digest", inputs),
        runNode("judge", inputs),
      ]);
      const digest = cleanDigest(
        digestSchema.parse(digestRaw),
        reportIds,
        stalledConcerns,
      );
      const deals = cleanJudgements(
        judgementsSchema.parse(judgeRaw),
        dealIds,
        reportIds,
      );
      writeFileSync(
        join(outDir, `${c.date}.json`),
        `${JSON.stringify({ digest, deals }, null, 2)}\n`,
      );

      const lines = [`\n## ${c.date}`];
      let misses = 0;
      const report = (ok: boolean, required: boolean, text: string) => {
        if (!ok && required) misses++;
        lines.push(`${ok ? "○" : required ? "× 必須" : "△"} ${text}`);
      };
      for (const expected of c.concerns) {
        // 根拠に正解の日報が1つでも入り、種類も合っていれば、拾えたとみなす
        const ids = expected.cite.map(
          (ref) => (reportIdAt.get(ref.date, ref.member) as { id: number }).id,
        );
        const hit = digest.concerns.find(
          (x) =>
            (expected.types as string[]).includes(x.type) &&
            x.report_ids.some((id) => ids.includes(id)),
        );
        report(
          hit !== undefined,
          expected.required,
          `${expected.id}：${hit ? hit.title : expected.about}`,
        );
      }
      for (const expected of c.judgements) {
        const actual = deals.find((d) => d.deal_id === expected.deal)!;
        report(
          (expected.accept as string[]).includes(actual.judgement),
          expected.required,
          `${expected.deal}：${actual.judgement}（${expected.accept.join("・")}）${actual.reason}`,
        );
      }
      // ダミーの会社名はどれも「サンプル」で始まるので、DBにない名前（1字違いなど）を見つけられる
      const text = JSON.stringify(digest) + JSON.stringify(deals);
      for (const m of new Set(text.match(/サンプル[一-龠ァ-ヶーA-Z]+/g))) {
        if (!customers.some((name) => m.startsWith(name)))
          report(false, true, `知らない会社名：${m}`);
      }
      if (/異動(する|になる)予定|異動が決ま/.test(text))
        report(false, true, "異動の話を、決まったことのように書いている");
      lines.push(...c.mustNot.map((m) => `目で確かめる：${m}`));
      return { misses, text: lines.join("\n") };
    },
  ),
);
for (const r of results) console.log(r.text);
const misses = results.reduce((sum, r) => sum + r.misses, 0);
console.log(`\n必須の見落とし：${misses}件（答えの全文はreports/eval/）`);
