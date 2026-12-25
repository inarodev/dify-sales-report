// 日報の骨組み（schedule.ts）を、担当者ごと・週ごとにGeminiで文章にする（npm run seed:generate）。
// 結果はdata/seed/.cache/に1週ずつ保存し、すでにある週は作り直さない（途中で止まっても続きから作れる）。
//   npm run seed:generate                       まだない週だけ作る
//   npm run seed:generate -- m4-2026-12-14      その週だけ作り直す（複数書ける）
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generateJson } from "@/scripts/lib/gemini";
import { buildSchedule, weekOf, type DayPlan } from "@/scripts/seed/schedule";
import { COMPANY, CUSTOMERS, MEMBERS, type Member } from "@/scripts/seed/world";
import { DEALS } from "@/scripts/seed/deals";

export const CACHE_DIR = join(import.meta.dirname, "../../../data/seed/.cache");
const MODEL = process.env.SEED_MODEL ?? "gemini-3.5-flash-lite";
// 無料枠は1分に15回。少し余裕を持たせる
const INTERVAL_MS = 5_000;
/** 同時に返事を待つ数 */
const CONCURRENCY = 6;

export type RenderedActivity = {
  no: number;
  content: string;
  customer_said: string;
  next_action: string;
};
export type RenderedDay = {
  date: string;
  activities: RenderedActivity[];
  note: string;
};

const SCHEMA = {
  type: "object",
  properties: {
    days: {
      type: "array",
      items: {
        type: "object",
        properties: {
          date: { type: "string" },
          activities: {
            type: "array",
            items: {
              type: "object",
              properties: {
                no: { type: "integer" },
                content: { type: "string" },
                customer_said: { type: "string" },
                next_action: { type: "string" },
              },
              required: ["no", "content", "customer_said", "next_action"],
            },
          },
          note: { type: "string" },
        },
        required: ["date", "activities", "note"],
      },
    },
  },
  required: ["days"],
};

const WEEKDAYS = "日月火水木金土";

/** Geminiに渡す1週間分の予定 */
function weekInput(days: DayPlan[]) {
  return days.map((d) => ({
    date: `${d.date}（${WEEKDAYS[new Date(`${d.date}T00:00:00Z`).getUTCDay()]}）`,
    activities: d.activities.map((a, i) => {
      const c = CUSTOMERS.find((x) => x.id === a.customerId);
      const deal = DEALS.find((x) => x.id === a.dealId);
      return {
        no: i + 1,
        type: a.type,
        customer: c?.name ?? "なし",
        customer_profile: c
          ? `${c.industry}、従業員${c.employees}名${c.contract ? "、既存のお客さん" : ""}`
          : "なし",
        contact: c?.contact || "（わからない）",
        deal: deal ? `${deal.kind}：${deal.title}` : "なし",
        facts: a.facts,
        customer_said: a.said ?? "（指定なし）",
        next_action: a.next ?? "空欄",
      };
    }),
    note_must_include: d.noteFacts,
  }));
}

function systemPrompt(member: Member): string {
  const template = readFileSync(
    join(import.meta.dirname, "render-prompt.md"),
    "utf8",
  );
  const values: Record<string, string> = {
    company: COMPANY.name,
    company_description: COMPANY.description,
    team: COMPANY.team,
    product: COMPANY.product,
    product_description: COMPANY.productDescription,
    name: member.name,
    style: member.style ?? "",
  };
  return template.replace(/\{\{(\w+)\}\}/g, (_, k: string) => values[k] ?? "");
}

/** 1週分の結果のファイル。keyは「m1-2026-09-21」のような、担当者と週の月曜日 */
export const cacheFile = (key: string) => join(CACHE_DIR, `${key}.json`);

/** 担当者・週ごとに骨組みを分ける */
export function groupByWeek(plans: DayPlan[]): Map<string, DayPlan[]> {
  const groups = new Map<string, DayPlan[]>();
  for (const p of plans) {
    const key = `${p.member}-${weekOf(p.date)}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return groups;
}

async function main() {
  mkdirSync(CACHE_DIR, { recursive: true });
  const only = process.argv.slice(2);
  const groups = groupByWeek(buildSchedule());
  const targets = [...groups.entries()].filter(([key]) =>
    only.length > 0 ? only.includes(key) : !existsSync(cacheFile(key)),
  );
  console.log(`${targets.length}週分を作ります（モデル：${MODEL}）`);

  let done = 0;
  const renderWeek = async ([key, days]: [string, DayPlan[]]) => {
    const member = MEMBERS.find((m) => m.id === days[0]!.member)!;
    const started = Date.now();
    const result = await generateJson<{ days: RenderedDay[] }>({
      model: MODEL,
      system: systemPrompt(member),
      user: `1週間分の活動の予定です。日報をJSONで書いてください。\n\n${JSON.stringify(weekInput(days), null, 2)}`,
      schema: SCHEMA,
      thinkingLevel: "low",
    });
    writeFileSync(cacheFile(key), `${JSON.stringify(result.days, null, 2)}\n`);
    console.log(
      `[${++done}/${targets.length}] ${key}（${member.call}）${((Date.now() - started) / 1000).toFixed(0)}秒`,
    );
  };

  // 返事を待つ間に次の週も頼む。頼み始める間隔はINTERVAL_MSより空けて、1分あたりの上限を守る
  const queue = [...targets];
  const failed: string[] = [];
  let nextStart = Date.now();
  const worker = async () => {
    for (let target = queue.shift(); target; target = queue.shift()) {
      const wait = nextStart - Date.now();
      nextStart = Math.max(nextStart, Date.now()) + INTERVAL_MS;
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      try {
        await renderWeek(target);
      } catch (error) {
        // 1週の失敗で、ほかの週まで止めない
        failed.push(target[0]);
        console.error(`${target[0]}：${(error as Error).message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  if (failed.length > 0) {
    console.error(
      `${failed.length}週分を作れませんでした。作り直すコマンド：npm run seed:generate -- ${failed.join(" ")}`,
    );
    process.exitCode = 1;
    return;
  }
  console.log(
    "できたら npm run seed:build で、チェックしてdata/seed/*.jsonにまとめます",
  );
}

if (import.meta.main) await main();
