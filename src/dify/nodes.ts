// DifyのDSLのノードを作る部品。ノードの形は、Difyのソースコード（web/app/components/workflow/nodes/*と、
// ワークフローのエンジンgraphon 0.9.0）と、前の作成例（dify-meeting-minutes）で読み込めた形に合わせている。
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Data, Selector } from "@/types/dify-dsl";

const ROOT = join(import.meta.dirname, "../..");

// GeminiはDifyのプラグイン（langgenius/gemini）。Gemini 3系は考える深さ（thinking_level）を選ぶ
const GEMINI = "langgenius/gemini/google";
export function gemini(name: string, params: Record<string, unknown> = {}) {
  return {
    provider: GEMINI,
    name,
    mode: "chat",
    completion_params: { thinking_level: "Minimal", ...params },
  };
}

/** 同じ名前からは毎回同じIDを作る（DSLを作り直しても差分が出ないようにするため） */
export function stableId(name: string): string {
  const h = createHash("sha256")
    .update(`dify-sales-report:${name}`)
    .digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** dify/prompts/のファイルを読む */
export function prompt(fileName: string): string {
  return readFileSync(join(ROOT, "dify/prompts", fileName), "utf8").trim();
}

type StartVariable = {
  variable: string;
  label: string;
  type: "file" | "text-input" | "paragraph";
  required: boolean;
  max_length?: number;
  allowed_file_types?: string[];
};

export function start(title: string, variables: StartVariable[]) {
  return {
    type: "start",
    title,
    desc: "",
    variables: variables.map((v) => ({
      variable: v.variable,
      label: v.label,
      type: v.type,
      required: v.required,
      hide: false,
      max_length: v.max_length ?? (v.type === "file" ? 48 : 256),
      options: [],
      allowed_file_types: v.allowed_file_types ?? [],
      allowed_file_extensions: [],
      allowed_file_upload_methods:
        v.type === "file" ? ["local_file", "remote_url"] : [],
    })),
  };
}

type Condition = {
  selector: Selector;
  operator: "is" | "in" | "contains" | "end with";
  value: string | string[];
};

/**
 * IF/ELSE。casesは[線の名前, 条件]。条件が複数のときはどれか1つに当たれば（or）その線に進む。
 * どれにも当たらないときは"false"の線に進む。
 * ファイルの属性（種類・拡張子）は、変数を[ノード, 変数, 属性]の3つで指す
 */
export function ifElse(title: string, cases: [string, Condition[]][]) {
  return {
    type: "if-else",
    title,
    desc: "",
    cases: cases.map(([caseId, conditions]) => ({
      case_id: caseId,
      id: caseId,
      logical_operator: "or",
      conditions: conditions.map((c, i) => ({
        id: stableId(`${title}:${caseId}:${i}`),
        varType: "string",
        variable_selector: c.selector,
        comparison_operator: c.operator,
        value: c.value,
      })),
    })),
  };
}

// LLMが失敗したとき（Geminiの混雑など）は、2秒おいて3回までやり直す
const RETRY = { retry_enabled: true, max_retries: 3, retry_interval: 2000 };

type Model = ReturnType<typeof gemini>;

/** 文章を書くLLM。userには、ファイルの変数（{{#start.meeting_file#}}）を入れられる */
export function llm(title: string, model: Model, system: string, user: string) {
  return {
    type: "llm",
    title,
    desc: "",
    model,
    prompt_template: [
      { id: stableId(`${title}:system`), role: "system", text: system },
      { id: stableId(`${title}:user`), role: "user", text: user },
    ],
    context: { enabled: false, variable_selector: [] },
    vision: { enabled: false },
    retry_config: RETRY,
  };
}

/**
 * 決めた形（JSON）で答えるLLM。各項目は「structured_output」から使う。
 * 質問分類器・パラメーター抽出のノードは失敗したときに再試行できないため、LLMノードで作る
 */
export function structuredLlm(
  title: string,
  model: Model,
  system: string,
  user: string,
  schema: Data,
) {
  return {
    ...llm(title, model, system, user),
    structured_output_enabled: true,
    structured_output: { schema },
  };
}

/** 終了。outputsは[出力の名前, 参照する変数] */
export function end(title: string, outputs: [string, Selector][]) {
  return {
    type: "end",
    title,
    desc: "",
    outputs: outputs.map(([variable, value_selector]) => ({
      variable,
      value_selector,
    })),
  };
}
