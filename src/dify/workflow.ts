// 社内アプリから呼ぶワークフロー（dify/sales-report.yml）。入力の「種類」で3つに分かれる：
//   summary：毎朝のまとめ（要約と気になる点、案件の判定を、2つのLLMで同時に作る）
//   prep   ：会議・1on1の準備
//   check  ：日報を出す前のひと声
// 日報や案件を文章にするのと、答えの確かめ（ない日報のIDを外すなど）は、社内アプリ側（src/lib/ai/）で行う
import { difyDsl, Graph } from "@/dify/graph";
import {
  end,
  gemini,
  ifElse,
  prompt,
  start,
  structuredLlm,
} from "@/dify/nodes";
import { jsonSchema } from "@/lib/json-schema";
import { WORKFLOW_TASKS } from "@/lib/domain";
import { prepSchema } from "@/schemas/prep";
import { checkSchema } from "@/schemas/report";
import { digestSchema, judgementsSchema } from "@/schemas/summary";

export const APP_NAME = "営業日報AIまとめ";

// 無料枠だけで動かす。無料枠の回数はモデルごとに別なので、回数の多いひと声だけ分ける。
// 考える深さは、まとめる側をLow、ひと声は最小にする
const WRITE_MODEL = gemini("gemini-3.5-flash-lite", { thinking_level: "Low" });
// 会議の準備は、多くの日報から話題を選ぶので、もう1段深く考えさせる（要約は、深くすると小さな話題を省きすぎた）
const DEEP_MODEL = gemini("gemini-3.5-flash-lite", {
  thinking_level: "Medium",
});
const CHECK_MODEL = gemini("gemini-3.1-flash-lite");

const REPORTS =
  "対象：{{#start.target#}}\n\n# 対象の日報\n\n{{#start.reports#}}";
const RECENT = "# それより前の2週間の日報\n\n{{#start.recent_reports#}}";
const DEALS = "# 進行中の案件\n\n{{#start.deals#}}";

export function buildWorkflow() {
  const g = new Graph();
  const text = (variable: string, label: string, required = false) =>
    ({
      variable,
      label,
      type: "paragraph",
      required,
      max_length: 200_000,
    }) as const;

  g.add(
    "start",
    0,
    1.5,
    start("開始", [
      {
        variable: "task",
        label: `種類（${WORKFLOW_TASKS.join("・")}）`,
        type: "text-input",
        required: true,
        max_length: 20,
      },
      {
        variable: "target",
        label: "対象",
        type: "text-input",
        required: true,
        max_length: 100,
      },
      text("reports", "日報", true),
      text("recent_reports", "前の2週間の日報"),
      text("deals", "進行中の案件"),
    ]),
  );
  g.add(
    "task_kind",
    1,
    1.5,
    ifElse(
      "種類で分ける",
      WORKFLOW_TASKS.map((task) => [
        task,
        [{ selector: ["start", "task"], operator: "is", value: task }],
      ]),
    ),
  );
  g.link("start", "task_kind");

  // 要約と判定は、頼むことを1つに絞るため別々のLLMにし、同時に動かす
  g.add(
    "digest",
    2,
    0,
    structuredLlm(
      "要約と気になる点",
      WRITE_MODEL,
      prompt("digest.md"),
      [REPORTS, RECENT, DEALS].join("\n\n"),
      jsonSchema(digestSchema),
    ),
  );
  g.add(
    "judge",
    2,
    1,
    structuredLlm(
      "案件の判定",
      WRITE_MODEL,
      prompt("judge.md"),
      [REPORTS, RECENT, DEALS].join("\n\n"),
      jsonSchema(judgementsSchema),
    ),
  );
  g.add(
    "end_summary",
    3,
    0.5,
    end("終了：毎朝のまとめ", [
      ["digest", ["digest", "structured_output"]],
      ["judgements", ["judge", "structured_output"]],
    ]),
  );
  for (const id of ["digest", "judge"]) {
    g.link("task_kind", id, "summary");
    g.link(id, "end_summary");
  }

  g.add(
    "prep",
    2,
    2,
    structuredLlm(
      "会議・1on1の準備",
      DEEP_MODEL,
      prompt("prep.md"),
      [REPORTS, DEALS].join("\n\n"),
      jsonSchema(prepSchema),
    ),
  );
  g.add(
    "end_prep",
    3,
    2,
    end("終了：会議・1on1の準備", [["prep", ["prep", "structured_output"]]]),
  );
  g.link("task_kind", "prep", "prep");
  g.link("prep", "end_prep");

  g.add(
    "check",
    2,
    3,
    structuredLlm(
      "ひと声",
      CHECK_MODEL,
      prompt("check.md"),
      "{{#start.reports#}}",
      jsonSchema(checkSchema),
    ),
  );
  g.add(
    "end_check",
    3,
    3,
    end("終了：ひと声", [["check", ["check", "structured_output"]]]),
  );
  g.link("task_kind", "check", "check");
  g.link("check", "end_check");

  g.add(
    "end_unknown",
    2,
    4,
    end("終了：知らない種類", [["unknown_task", ["start", "task"]]]),
  );
  g.link("task_kind", "end_unknown", "false");

  return difyDsl(
    {
      mode: "workflow",
      name: APP_NAME,
      description:
        "営業日報から、毎朝のまとめ・会議の準備・提出前のひと声を作る（ポートフォリオ用の作成例）",
      icon: "📋",
    },
    g,
  );
}
