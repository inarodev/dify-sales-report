// Geminiが書いた日報を、骨組みと見比べて機械的に確かめる。
// 仕込んだ出来事が入っているか、仕込んでいない出来事（競合・不満・異動など）や、渡していない金額を足していないか
import { CUSTOMERS } from "@/scripts/seed/world";
import type { RenderedDay } from "@/schemas/seed";
import type { DayPlan } from "@/types/seed";

/** 仕込んだ活動・所感にだけ出てよい言葉。予定（facts・said・noteFacts）にない活動に出たら問題にする */
const CONTROLLED_WORDS = [
  "ジムラク",
  "ゼンカン",
  "異動",
  "解約",
  "乗り換え",
  "読み取り",
  "紙に戻",
  "予算が半分",
  "先送り",
];

/** 仕込んだ活動に、必ず入っていてほしい言葉（日付|担当者 → 言葉）。所感に入るものは"note:"を付ける */
const MUST_INCLUDE: Record<string, string[]> = {
  "2026-12-10|m3": ["ジムラク"],
  "2026-12-15|m6": ["ジムラク"],
  "2026-12-17|m1": ["ジムラク", "更新"],
  "2026-12-18|m2": ["ジムラク"],
  "2026-12-03|m6": ["領収書"],
  "2026-12-09|m1": ["領収書", "保留"],
  "2026-12-16|m4": ["note:領収書"],
  "2026-12-18|m5": ["領収書"],
  "2026-12-18|m4": ["note:異動", "note:田中"],
  "2026-12-04|m4": ["note:予算"],
  "2026-11-25|m4": ["ログイン"],
  "2026-12-18|m3": ["100,800"],
};

const plannedText = (p: DayPlan) =>
  [
    ...p.activities.flatMap((a) => [...a.facts, a.said ?? "", a.next ?? ""]),
    ...p.noteFacts,
  ].join("\n");

/** 文章の中の金額を、円の数にして取り出す（「1,036,000円」「50万円」「10万800円」「100.8万円」） */
export function yenValues(text: string): number[] {
  const num = (s: string) => Number(s.replace(/[,，]/g, ""));
  const values: number[] = [];
  for (const m of text.matchAll(
    /(\d[\d,，.]*)万(\d[\d,，]*)?円|(\d[\d,，]*)円/g,
  )) {
    const [, man, rest, plain] = m;
    if (plain !== undefined) values.push(num(plain));
    else values.push(Math.round(num(man) * 10_000) + num(rest ?? "0"));
  }
  return values;
}

/** 予定と違っても、機械的に直せるところを直す（「週次的」はGeminiがよく間違える）。指定のない顧客の発言は、AIの作り話なので消す */
export function tidyDay(plan: DayPlan, day: RenderedDay): RenderedDay {
  return {
    ...day,
    activities: day.activities.map((a, i) => ({
      ...a,
      content: a.content.replaceAll("週次的", "週次の"),
      customer_said: plan.activities[i]?.said ? a.customer_said : "",
    })),
    note: plan.member === "m2" && plan.noteFacts.length === 0 ? "" : day.note,
  };
}

/** 渡した情報の書き写しや、不自然な日本語 */
const ODD_TEXT =
  /（[^）]*(従業員|既存のお客)[^）]*）|(新規|追加|更新)：|社内ニート|指定なし/;

export function checkDay(
  plan: DayPlan,
  day: RenderedDay | undefined,
): string[] {
  const where = `${plan.date} ${plan.member}`;
  if (!day) return [`${where}：日報がありません`];
  const problems: string[] = [];
  if (day.activities.length !== plan.activities.length) {
    problems.push(
      `${where}：活動の数が違う（予定${plan.activities.length}件、日報${day.activities.length}件）`,
    );
    return problems;
  }

  const planned = plannedText(plan);
  // 料金表の単価（とジムラクの400円）は、くせで書き足してもよい
  const allowedYen = new Set([...yenValues(planned), 600, 1200, 1800, 400]);

  day.activities.forEach((a, i) => {
    const p = plan.activities[i];
    const text = [a.content, a.customer_said, a.next_action].join("\n");
    const own = [...p.facts, p.said ?? "", p.next ?? ""].join("\n");
    for (const w of CONTROLLED_WORDS) {
      if (text.includes(w) && !own.includes(w))
        problems.push(`${where} 活動${i + 1}：予定にない「${w}」が出ている`);
    }
    for (const yen of yenValues(text)) {
      if (!allowedYen.has(yen))
        problems.push(
          `${where} 活動${i + 1}：予定にない金額（${yen.toLocaleString("ja-JP")}円）`,
        );
    }
    if (p.next === null && a.next_action.trim() !== "")
      problems.push(`${where} 活動${i + 1}：次のアクションは空欄の予定`);
    if (plan.member === "m2" && a.content.length > 40)
      problems.push(
        `${where} 活動${i + 1}：北野の日報が長い（${a.content.length}字）`,
      );
    for (const m of text.matchAll(
      /サンプル[^\s、。，．・（）()「」『』\d]+/g,
    )) {
      if (!CUSTOMERS.some((c) => m[0].startsWith(c.name)))
        problems.push(`${where} 活動${i + 1}：知らない会社名「${m[0]}」`);
    }
  });

  const odd = [...day.activities.map((a) => a.content), day.note]
    .join("\n")
    .match(ODD_TEXT);
  if (odd) problems.push(`${where}：不自然な書き方「${odd[0]}」`);

  // その日の活動で聞いた話は、所感で触れてもよい
  const noteAllowed = planned;
  for (const w of CONTROLLED_WORDS) {
    if (day.note.includes(w) && !noteAllowed.includes(w))
      problems.push(`${where} 所感：予定にない「${w}」が出ている`);
  }
  if (plan.member === "m2" && day.note.trim() !== "")
    problems.push(`${where} 所感：北野は所感を書かない`);

  for (const word of MUST_INCLUDE[`${plan.date}|${plan.member}`] ?? []) {
    const inNote = word.startsWith("note:");
    const w = word.replace(/^note:/, "");
    const target = inNote
      ? day.note
      : day.activities
          .map((a) => [a.content, a.customer_said, a.next_action].join("\n"))
          .join("\n");
    if (!target.includes(w))
      problems.push(
        `${where}：仕込んだ「${w}」が${inNote ? "所感" : "活動"}にない`,
      );
  }
  return problems;
}
