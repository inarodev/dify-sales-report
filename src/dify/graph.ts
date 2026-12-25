// ノードをつないだグラフと、DSL全体（YAML）を組み立てる
import { Document, isScalar, visit } from "yaml";
import type { Data } from "@/types/dify-dsl";

type NodeSpec = { id: string; col: number; row: number; data: Data };
type EdgeSpec = { source: string; sourceHandle: string; target: string };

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
    ids.slice(1).forEach((id, i) => this.link(ids[i], id));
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
