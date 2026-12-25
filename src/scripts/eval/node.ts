// dify/sales-report.ymlのLLMノードと同じプロンプト・答えの形で、Geminiを直接呼ぶ。
// Difyに読み込み直さずにプロンプトを直せて、Difyの月500回の実行も使わない
import { buildWorkflow } from "@/dify/workflow";
import { generateJson } from "@/scripts/lib/gemini";

type LlmData = {
  model: { name: string; completion_params: { thinking_level: string } };
  prompt_template: { role: string; text: string }[];
  structured_output: { schema: Record<string, unknown> };
};
const nodes = buildWorkflow().workflow.graph.nodes as unknown as {
  id: string;
  data: LlmData;
}[];

/** DSLのLLMノードを、変数を埋めてGeminiで動かす */
export function runNode(
  id: string,
  inputs: Record<string, string>,
): Promise<unknown> {
  const { model, prompt_template, structured_output } = nodes.find(
    (n) => n.id === id,
  )!.data;
  const text = (role: string) =>
    prompt_template
      .find((p) => p.role === role)!
      .text.replace(
        /\{\{#start\.(\w+)#\}\}/g,
        (_, name: string) => inputs[name] ?? "",
      );
  return generateJson({
    model: model.name,
    system: text("system"),
    user: text("user"),
    schema: structured_output.schema,
    thinkingLevel:
      model.completion_params.thinking_level.toLowerCase() as "low",
  });
}
