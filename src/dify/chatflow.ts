// 過去の日報に質問するチャットフロー（dify/sales-chat.yml）。
// 質問から検索の条件（担当者・月）を決める → ナレッジを絞り込んで検索 → 根拠の日報を付けて答える
import { z } from "zod";
import {
  type Data,
  difyDsl,
  gemini,
  Graph,
  jsonSchema,
  llm,
  prompt,
  start,
  structuredLlm,
} from "@/dify/nodes";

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

const memory = (size: number) => ({
  query_prompt_template: "{{#sys.query#}}",
  role_prefix: { assistant: "", user: "" },
  window: { enabled: true, size },
});

const BUSY =
  "ただいまAIが混み合っています。少し時間をおいて、もう一度お試しください。";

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

  // 記憶を使うLLMは、質問（sys.query）を記憶の側で渡すので、userの文を置かない
  const chatLlm = (node: Data, size: number) => ({
    ...node,
    prompt_template: (node.prompt_template as { role: string }[]).filter(
      (p) => p.role === "system",
    ),
    memory: memory(size),
  });
  const minimal = gemini("gemini-3.5-flash-lite");
  g.add(
    "plan",
    1,
    0,
    chatLlm(
      structuredLlm(
        "検索の条件を決める",
        minimal,
        prompt("chat-plan.md"),
        "",
        jsonSchema(planSchema),
      ),
      6,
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
          embedding_provider_name: "langgenius/gemini/google",
          embedding_model_name: "gemini-embedding-001",
        },
        keyword_setting: { keyword_weight: 0.4 },
      },
    },
    metadata_filtering_mode: "manual",
    // 「含む」にしておくと、空の文字列のときはどの日報にも当たり、絞り込みなしになる
    metadata_filtering_conditions: {
      logical_operator: "and",
      conditions: (["member", "month"] as const).map((name) => ({
        id: FIELD_IDS[name],
        metadata_id: FIELD_IDS[name],
        name,
        comparison_operator: "contains",
        value: `{{#plan.structured_output.${name}#}}`,
      })),
    },
  });

  g.add("write", 3, 0, {
    ...chatLlm(
      llm(
        "日報をもとに答える",
        gemini("gemini-3.5-flash-lite", { thinking_level: "Low" }),
        prompt("chat-answer.md"),
        "",
      ),
      6,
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
