// DSL（dify/*.yml）を、Difyに読み込む前に確かめる
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { buildChatflow } from "@/dify/chatflow";
import { toYaml } from "@/dify/nodes";
import { buildWorkflow } from "@/dify/workflow";

type Node = { id: string; data: Record<string, unknown> & { type: string } };
type Edge = { source: string; sourceHandle: string; target: string };

const dsl = buildWorkflow();
const nodes = dsl.workflow.graph.nodes as unknown as Node[];
const edges = dsl.workflow.graph.edges as Edge[];
const byId = new Map(nodes.map((n) => [n.id, n]));

function ancestors(id: string): Set<string> {
  const seen = new Set<string>();
  const stack = [id];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const e of edges.filter(
      (x) => x.target === current && !seen.has(x.source),
    )) {
      seen.add(e.source);
      stack.push(e.source);
    }
  }
  return seen;
}

function outputsOf({ data }: Node): string[] {
  if (data.type === "start")
    return (data.variables as { variable: string }[]).map((v) => v.variable);
  return data.type === "llm" ? ["text", "structured_output"] : [];
}

test("sales-report.ymlが最新（npm run build:dify で作り直したもの）", () => {
  const file = readFileSync(
    join(import.meta.dirname, "../../dify/sales-report.yml"),
    "utf8",
  );
  assert.equal(
    file.slice(file.indexOf("\napp:") + 1),
    toYaml(dsl, []).trimStart(),
  );
});

test("線は実在するノードをつなぎ、分岐のどの線にも行き先がある", () => {
  assert.equal(byId.size, nodes.length);
  for (const e of edges)
    assert.ok(
      byId.has(e.source) && byId.has(e.target),
      `${e.source}→${e.target}`,
    );
  for (const n of nodes) {
    if (n.data.type !== "start")
      assert.ok(
        ancestors(n.id).has("start"),
        `開始からたどり着けない：${n.id}`,
      );
    if (n.data.type !== "end")
      assert.ok(
        edges.some((e) => e.source === n.id),
        `次がない：${n.id}`,
      );
    if (n.data.type !== "if-else") continue;
    const handles = [
      ...(n.data.cases as { case_id: string }[]).map((c) => c.case_id),
      "false",
    ];
    assert.deepEqual(
      [
        ...new Set(
          edges.filter((e) => e.source === n.id).map((e) => e.sourceHandle),
        ),
      ].sort(),
      handles.sort(),
    );
  }
});

test("参照する変数は、先に動くノードの実在する出力", () => {
  for (const n of nodes) {
    const refs = [...JSON.stringify(n.data).matchAll(/\{\{#([^#]+)#\}\}/g)].map(
      (m) => m[1]!.split("."),
    );
    if (n.data.type === "end")
      refs.push(
        ...(n.data.outputs as { value_selector: string[] }[]).map(
          (o) => o.value_selector,
        ),
      );
    for (const [source, name] of refs) {
      assert.ok(ancestors(n.id).has(source!), `${n.id} → ${source}`);
      assert.ok(
        outputsOf(byId.get(source!)!).includes(name!),
        `${n.id} → ${source}.${name}`,
      );
    }
  }
});

test("終了ノードの出力の名前は重ならない（重なるとDifyで公開できない）", () => {
  const names = nodes
    .filter((n) => n.data.type === "end")
    .flatMap((n) =>
      (n.data.outputs as { variable: string }[]).map((o) => o.variable),
    );
  assert.equal(new Set(names).size, names.length);
});

test("LLMの答えの形は、どの項目も必須で、余分な項目を許さない", () => {
  const visit = (s: Record<string, unknown>) => {
    if (s.type === "object") {
      assert.deepEqual(s.required, Object.keys(s.properties as object));
      assert.equal(s.additionalProperties, false);
      Object.values(
        s.properties as Record<string, Record<string, unknown>>,
      ).forEach(visit);
    }
    if (s.type === "array") visit(s.items as Record<string, unknown>);
  };
  const llms = nodes.filter((n) => n.data.type === "llm");
  assert.equal(llms.length, 4);
  for (const n of llms)
    visit(
      (n.data.structured_output as { schema: Record<string, unknown> }).schema,
    );
});

test("sales-chat.ymlが最新で、開始から回答まで1本につながり、担当者と月で絞り込む", () => {
  const chat = buildChatflow();
  const file = readFileSync(
    join(import.meta.dirname, "../../dify/sales-chat.yml"),
    "utf8",
  );
  assert.equal(
    file.slice(file.indexOf("\napp:") + 1),
    toYaml(chat, []).trimStart(),
  );
  assert.equal(chat.app.mode, "advanced-chat");
  assert.deepEqual(
    (chat.workflow.graph.edges as Edge[]).map((e) => `${e.source}→${e.target}`),
    ["start→plan", "plan→search", "search→write", "write→answer"],
  );
  const search = (chat.workflow.graph.nodes as unknown as Node[]).find(
    (n) => n.id === "search",
  )!.data;
  const { conditions } = search.metadata_filtering_conditions as {
    conditions: { name: string; value: string }[];
  };
  assert.deepEqual(
    conditions.map((c) => c.value),
    [
      "{{#plan.structured_output.member#}}",
      "{{#plan.structured_output.month#}}",
    ],
  );
});
