import { z } from "zod";

// DifyのDSLのうち、テスト（src/dify/dsl.test.ts）と評価（src/scripts/eval/）で使う項目だけを読む

/** LLMの答えの形（JSONスキーマ） */
const jsonSchemaNodeSchema = z.looseObject({
  additionalProperties: z.unknown().optional(),
  type: z.string().optional(),
  required: z.array(z.string()).optional(),
  get properties() {
    return z.record(z.string(), jsonSchemaNodeSchema).optional();
  },
  get items() {
    return jsonSchemaNodeSchema.optional();
  },
});

export type JsonSchemaNode = z.infer<typeof jsonSchemaNodeSchema>;

const selectorSchema = z.array(z.string());

const llmDataSchema = z.looseObject({
  type: z.literal("llm"),
  model: z.object({
    name: z.string(),
    completion_params: z.object({ thinking_level: z.string() }),
  }),
  prompt_template: z.array(z.object({ role: z.string(), text: z.string() })),
  structured_output: z.object({ schema: jsonSchemaNodeSchema }).optional(),
});

const nodeDataSchema = z.discriminatedUnion("type", [
  z.looseObject({
    type: z.literal("start"),
    variables: z.array(z.object({ variable: z.string() })),
  }),
  z.looseObject({
    type: z.literal("if-else"),
    cases: z.array(z.object({ case_id: z.string() })),
  }),
  llmDataSchema,
  z.looseObject({
    type: z.literal("knowledge-retrieval"),
    metadata_filtering_conditions: z.object({
      conditions: z.array(z.object({ name: z.string(), value: z.string() })),
    }),
  }),
  z.looseObject({ type: z.literal("answer") }),
  z.looseObject({
    type: z.literal("end"),
    outputs: z.array(
      z.object({ variable: z.string(), value_selector: selectorSchema }),
    ),
  }),
]);

const dslNodeSchema = z.looseObject({ id: z.string(), data: nodeDataSchema });
export type DslNode = z.infer<typeof dslNodeSchema>;

const dslEdgeSchema = z.looseObject({
  source: z.string(),
  sourceHandle: z.string(),
  target: z.string(),
});

export const dslSchema = z.looseObject({
  app: z.looseObject({ mode: z.string() }),
  workflow: z.looseObject({
    graph: z.looseObject({
      nodes: z.array(dslNodeSchema),
      edges: z.array(dslEdgeSchema),
    }),
  }),
});
