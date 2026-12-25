// DSL（dify/*.yml）を、Difyに読み込む前に確かめる
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { buildChatflow } from "@/dify/chatflow";
import { toYaml } from "@/dify/graph";
import { buildWorkflow } from "@/dify/workflow";
import { type DslNode, dslSchema } from "@/schemas/dify-dsl";
import { present } from "@/tests/support/present";
import type { JsonSchemaNode } from "@/types/dify-dsl";

const { nodes, edges } = dslSchema.parse(buildWorkflow()).workflow.graph;
const byId = new Map(nodes.map((n) => [n.id, n]));

/** 線を逆にたどって着く、先に動くノード */
function ancestors(id: string): Set<string> {
  const seen = new Set<string>();
  const stack = [id];
  for (let current = stack.pop(); current; current = stack.pop()) {
    for (const { source, target } of edges) {
      if (target !== current || seen.has(source)) continue;
      seen.add(source);
      stack.push(source);
    }
  }
  return seen;
}

function outputsOf({ data }: DslNode): string[] {
  if (data.type === "start") return data.variables.map((v) => v.variable);
  return data.type === "llm" ? ["text", "structured_output"] : [];
}

function referencesOf({ data }: DslNode): string[][] {
  const refs = [...JSON.stringify(data).matchAll(/\{\{#([^#]+)#\}\}/g)].map(
    (m) => m[1].split("."),
  );
  if (data.type === "end") {
    refs.push(...data.outputs.map((o) => o.value_selector));
  }
  return refs;
}

function assertLatest(fileName: string, dsl: object) {
  const path = join(import.meta.dirname, "../../dify", fileName);
  const file = readFileSync(path, "utf8");
  assert.equal(
    file.slice(file.indexOf("\napp:") + 1),
    toYaml(dsl, []).trimStart(),
  );
}

test("dify/の2つのDSLが最新（npm run build:dify で作り直したもの）", () => {
  assertLatest("sales-report.yml", buildWorkflow());
  assertLatest("sales-chat.yml", buildChatflow());
});

test("線は実在するノードをつなぎ、分岐のどの線にも行き先がある", () => {
  assert.equal(byId.size, nodes.length);
  for (const e of edges) {
    assert.ok(
      byId.has(e.source) && byId.has(e.target),
      `${e.source}→${e.target}`,
    );
  }
  for (const { id, data } of nodes) {
    const outgoing = edges.filter((e) => e.source === id);
    if (data.type !== "start") {
      assert.ok(ancestors(id).has("start"), `開始からたどり着けない：${id}`);
    }
    if (data.type !== "end") {
      assert.ok(outgoing.length > 0, `次がない：${id}`);
    }
    if (data.type !== "if-else") continue;
    const handles = [...data.cases.map((c) => c.case_id), "false"];
    assert.deepEqual(
      [...new Set(outgoing.map((e) => e.sourceHandle))].sort(),
      handles.sort(),
    );
  }
});

test("参照する変数は、先に動くノードの実在する出力", () => {
  for (const node of nodes) {
    for (const [source, name] of referencesOf(node)) {
      assert.ok(ancestors(node.id).has(source), `${node.id} → ${source}`);
      assert.ok(
        outputsOf(present(byId.get(source))).includes(name),
        `${node.id} → ${source}.${name}`,
      );
    }
  }
});

test("終了ノードの出力の名前は重ならない（重なるとDifyで公開できない）", () => {
  const names = nodes.flatMap(({ data }) =>
    data.type === "end" ? data.outputs.map((o) => o.variable) : [],
  );
  assert.equal(new Set(names).size, names.length);
});

test("LLMの答えの形は、どの項目も必須で、余分な項目を許さない", () => {
  const visit = (schema: JsonSchemaNode) => {
    if (schema.type === "object") {
      const properties = present(schema.properties);
      assert.deepEqual(schema.required, Object.keys(properties));
      assert.equal(schema.additionalProperties, false);
      Object.values(properties).forEach(visit);
    }
    if (schema.type === "array") visit(present(schema.items));
  };
  const schemas = nodes.flatMap(({ data }) =>
    data.type === "llm" ? [present(data.structured_output).schema] : [],
  );
  assert.equal(schemas.length, 4);
  schemas.forEach(visit);
});

test("チャットフローは、開始から回答まで1本につながり、担当者と月で絞り込む", () => {
  const chat = dslSchema.parse(buildChatflow());
  assert.equal(chat.app.mode, "advanced-chat");
  assert.deepEqual(
    chat.workflow.graph.edges.map((e) => `${e.source}→${e.target}`),
    ["start→plan", "plan→search", "search→write", "write→answer"],
  );
  const conditions = chat.workflow.graph.nodes.flatMap(({ data }) =>
    data.type === "knowledge-retrieval"
      ? data.metadata_filtering_conditions.conditions
      : [],
  );
  assert.deepEqual(
    conditions.map((c) => c.value),
    [
      "{{#plan.structured_output.member#}}",
      "{{#plan.structured_output.month#}}",
    ],
  );
});
