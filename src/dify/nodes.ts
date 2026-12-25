// DifyのDSLのノードを作る部品。ノードの形は、Difyのソースコード（web/app/components/workflow/nodes/*と、
// ワークフローのエンジンgraphon 0.9.0）と、前の作成例（dify-meeting-minutes）で読み込めた形に合わせている。
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Document, isScalar, visit } from "yaml";
import { z } from "zod";

const ROOT = join(import.meta.dirname, "../..");

export type Data = Record<string, unknown>;
export type Selector = string[];
type NodeSpec = { id: string; col: number; row: number; data: Data };
type EdgeSpec = { source: string; sourceHandle: string; target: string };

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

/** zodの形をJSONスキーマにする。$schemaはDifyで使わないので外す */
export function jsonSchema(schema: z.ZodType): Data {
  const json: Data = { ...z.toJSONSchema(schema) };
  delete json.$schema;
  return json;
}

// ---- ノード ----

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

// ---- グラフとDSL全体 ----

export class Graph {
  nodes: NodeSpec[] = [];
  edges: EdgeSpec[] = [];
  add(id: string, col: number, row: number, data: Data) {
    this.nodes.push({ id, col, row, data });
  }
  link(source: string, target: string, sourceHandle = "source") {
    this.edges.push({ source, sourceHandle, target });
  }
  chain(...ids: string[]) {
    ids.slice(1).forEach((id, i) => this.link(ids[i]!, id));
  }
}

type AppInfo = {
  name: string;
  description: string;
  icon: string;
  mode: "workflow" | "advanced-chat";
};

/** DSL全体（YAMLにする前のオブジェクト）。modeはworkflow（ワークフロー）かadvanced-chat（チャットフロー） */
export function difyDsl(app: AppInfo, graph: Graph) {
  const typeOf = new Map(graph.nodes.map((n) => [n.id, String(n.data.type)]));
  const nodes = graph.nodes.map((n) => {
    const position = { x: 80 + n.col * 320, y: 80 + n.row * 160 };
    return {
      data: n.data,
      id: n.id,
      position,
      positionAbsolute: position,
      sourcePosition: "right",
      targetPosition: "left",
      type: "custom",
      width: 242,
      zIndex: 0,
    };
  });
  const edges = graph.edges.map((e) => ({
    data: {
      isInIteration: false,
      isInLoop: false,
      sourceType: typeOf.get(e.source),
      targetType: typeOf.get(e.target),
    },
    id: `${e.source}-${e.sourceHandle}-${e.target}-target`,
    source: e.source,
    sourceHandle: e.sourceHandle,
    target: e.target,
    targetHandle: "target",
    type: "custom",
    zIndex: 0,
  }));
  const icon = {
    icon: app.icon,
    icon_background: "#E4FBCC",
    icon_type: "emoji",
    use_icon_as_answer_icon: false,
  };

  return {
    app: {
      description: app.description,
      ...icon,
      mode: app.mode,
      name: app.name,
    },
    dependencies: [],
    kind: "app",
    // 公開したページ（Difyの画面でワークフローを実行するページ）の設定。日本語の画面にする
    site: {
      chat_color_theme: null,
      chat_color_theme_inverted: false,
      copyright: null,
      custom_disclaimer: "",
      default_language: "ja-JP",
      description: null,
      ...icon,
      input_placeholder: null,
      privacy_policy: null,
      show_workflow_steps: true,
      title: app.name,
    },
    version: "0.7.0",
    workflow: {
      conversation_variables: [],
      environment_variables: [],
      features: {
        // ファイルは開始ノードの変数で受け取るので、ここの添付は使わない。中身はDifyの書き出しと同じ
        file_upload: {
          allowed_file_extensions: [
            ".JPG",
            ".JPEG",
            ".PNG",
            ".GIF",
            ".WEBP",
            ".SVG",
          ],
          allowed_file_types: ["image"],
          allowed_file_upload_methods: ["local_file", "remote_url"],
          enabled: false,
          fileUploadConfig: {
            attachment_image_file_size_limit: 2,
            audio_file_size_limit: 50,
            batch_count_limit: 5,
            file_size_limit: 15,
            file_upload_limit: 50,
            image_file_batch_limit: 10,
            image_file_size_limit: 10,
            knowledge_file_size_limit: 15,
            single_chunk_attachment_limit: 10,
            skill_file_size_limit: 50,
            video_file_size_limit: 100,
            workflow_file_upload_limit: 10,
          },
          image: {
            enabled: false,
            number_limits: 3,
            transfer_methods: ["local_file", "remote_url"],
          },
          number_limits: 3,
        },
        opening_statement: "",
        retriever_resource: { enabled: false },
        sensitive_word_avoidance: { enabled: false },
        speech_to_text: { enabled: false },
        suggested_questions: [],
        suggested_questions_after_answer: { enabled: false },
        text_to_speech: { enabled: false, language: "", voice: "" },
      },
      graph: { edges, nodes, viewport: { x: 0, y: 0, zoom: 0.6 } },
      rag_pipeline_variables: [],
    },
  };
}

/** YAMLの文字列にする。headerはファイルの先頭のコメント */
export function toYaml(dsl: object, header: string[]): string {
  // PyYAML（Difyの読み込み）はyes・noを真偽値として読むので、YAML 1.1の形で書いて引用符を付けさせる
  const doc = new Document(dsl, {
    aliasDuplicateObjects: false,
    version: "1.1",
  });
  // 文字列や数だけの配列（["start", "meeting_file"]など）は1行で書き、ファイルを読みやすくする
  visit(doc, {
    Seq(_, node) {
      if (node.items.every(isScalar)) node.flow = true;
    },
  });
  return (
    header.map((line) => (line ? `# ${line}` : "")).join("\n") +
    "\n" +
    doc.toString({ lineWidth: 0, blockQuote: "literal" })
  );
}
