// dify/sales-report.ymlのLLMノードと同じプロンプト・答えの形で、Geminiを直接呼ぶ。
// Difyに読み込み直さずにプロンプトを直せて、Difyの月500回の実行も使わない
import type { z } from "zod";
import { buildWorkflow } from "@/dify/workflow";
import { dslSchema } from "@/schemas/dify-dsl";
import { generateJson, thinkingLevelSchema } from "@/scripts/lib/gemini";
import type { WorkflowInputs } from "@/types/dify";

const { nodes } = dslSchema.parse(buildWorkflow()).workflow.graph;

function llmNode(id: string) {
  const data = nodes.find((n) => n.id === id)?.data;
  if (data?.type !== "llm" || !data.structured_output) {
    throw new Error(`決めた形で答えるLLMのノードがありません：${id}`);
  }
  return { ...data, schema: data.structured_output.schema };
}

/** DSLのLLMノードを、変数を埋めてGeminiで動かす。outputは、答えを確かめるスキーマ */
export function runNode<T>(
  id: string,
  inputs: WorkflowInputs,
  output: z.ZodType<T>,
): Promise<T> {
  const { model, prompt_template, schema } = llmNode(id);
  const values = new Map(Object.entries(inputs));
  const textOf = (role: string) =>
    (prompt_template.find((p) => p.role === role)?.text ?? "").replace(
      /\{\{#start\.(\w+)#\}\}/g,
      (_, name: string) => values.get(name) ?? "",
    );
  return generateJson({
    model: model.name,
    system: textOf("system"),
    user: textOf("user"),
    schema,
    output,
    thinkingLevel: thinkingLevelSchema.parse(
      model.completion_params.thinking_level.toLowerCase(),
    ),
  });
}
