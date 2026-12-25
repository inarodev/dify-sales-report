// 過去の日報に質問するチャットフロー（dify/sales-chat.yml）。
// 質問から検索の条件（担当者・月）を決める → ナレッジを絞り込んで検索 → 根拠の日報を付けて答える
import { z } from "zod";
import { difyDsl, Graph } from "@/dify/graph";
import { gemini, llm, prompt, start, structuredLlm } from "@/dify/nodes";
import { jsonSchema } from "@/lib/json-schema";
import { EMBEDDING } from "@/lib/dify/knowledge-api";

export const CHAT_APP_NAME = "営業日報チャット";

/** npm run knowledge:syncで作ったナレッジ「営業日報」と、その絞り込みの項目のID（Difyの中だけで使う番号で、秘密ではない） */
const DATASET_ID = "f7ba25dc-9a91-47a4-9716-7ce25f2b7709";
const FIELD_IDS = {
  member: "1a1974d8-8e4d-4035-a09f-278d3f85c708",
  month: "981e5765-4854-4d10-948a-49ab44826acc",
};

const planSchema = z.object({
  query: z.string().describe("日報を探すための短い文"),
  member: z.string().describe("担当者の氏名。絞らないなら空"),
  month: z.string().describe("2026-11の形。絞らないなら空"),
});

/** 覚えておく、前のやりとりの数 */
const MEMORY_SIZE = 6;

const BUSY =
  "ただいまAIが混み合っています。少し時間をおいて、もう一度お試しください。";

type LlmNode = ReturnType<typeof llm>;

/** 会話の記憶を使うLLM。質問（sys.query）は記憶の側で渡すので、userの文を置かない */
function withMemory<T extends LlmNode>(node: T) {
  return {
    ...node,
    prompt_template: node.prompt_template.filter((p) => p.role === "system"),
    memory: {
      query_prompt_template: "{{#sys.query#}}",
      role_prefix: { assistant: "", user: "" },
      window: { enabled: true, size: MEMORY_SIZE },
    },
  };
}

export function buildChatflow() {
  const g = new Graph();
  g.add(
    "start",
    0,
    0,
    start("開始", [
      {
        variable: "today",
        label: "今日の日付",
        type: "text-input",
        required: true,
        max_length: 20,
      },
    ]),
  );

  g.add(
    "plan",
    1,
    0,
    withMemory(
      structuredLlm(
        "検索の条件を決める",
        gemini("gemini-3.5-flash-lite"),
        prompt("chat-plan.md"),
        "",
        jsonSchema(planSchema),
      ),
    ),
  );

  g.add("search", 2, 0, {
    type: "knowledge-retrieval",
    title: "日報を検索",
    desc: "",
    dataset_ids: [DATASET_ID],
    query_variable_selector: ["plan", "structured_output", "query"],
    query_attachment_selector: [],
    retrieval_mode: "multiple",
    multiple_retrieval_config: {
      top_k: 10,
      score_threshold: null,
      reranking_enable: false,
      reranking_mode: "weighted_score",
      weights: {
        weight_type: "customized",
        vector_setting: {
          vector_weight: 0.6,
          embedding_provider_name: EMBEDDING.provider,
          embedding_model_name: EMBEDDING.model,
        },
        keyword_setting: { keyword_weight: 0.4 },
      },
    },
    metadata_filtering_mode: "manual",
    // 「含む」にしておくと、空の文字列のときはどの日報にも当たり、絞り込みなしになる
    metadata_filtering_conditions: {
      logical_operator: "and",
      conditions: Object.entries(FIELD_IDS).map(([name, id]) => ({
        id,
        metadata_id: id,
        name,
        comparison_operator: "contains",
        value: `{{#plan.structured_output.${name}#}}`,
      })),
    },
  });

  g.add("write", 3, 0, {
    ...withMemory(
      llm(
        "日報をもとに答える",
        gemini("gemini-3.5-flash-lite", { thinking_level: "Low" }),
        prompt("chat-answer.md"),
        "",
      ),
    ),
    context: { enabled: true, variable_selector: ["search", "result"] },
    error_strategy: "default-value",
    default_value: [{ key: "text", type: "string", value: BUSY }],
  });
  g.add("answer", 4, 0, {
    type: "answer",
    title: "回答",
    desc: "",
    answer: "{{#write.text#}}",
    variables: [],
  });
  g.chain("start", "plan", "search", "write", "answer");

  return difyDsl(
    {
      name: CHAT_APP_NAME,
      description:
        "過去の営業日報に質問し、根拠の日報を付けて答える（ポートフォリオ用の作成例）",
      icon: "💬",
      mode: "advanced-chat",
    },
    g,
  );
}
