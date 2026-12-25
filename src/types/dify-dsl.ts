/** ノードの設定。形はノードの種類ごとに違い、Difyが読むだけなので細かい型は付けない */
export type Data = Record<string, unknown>;

/** 変数の指し方。[ノードのID, 変数名, ...] */
export type Selector = string[];

/** LLMの答えの形（JSONスキーマ）のうち、テストで確かめる項目 */
export type JsonSchemaNode = {
  type?: string;
  required?: string[];
  additionalProperties?: unknown;
  properties?: Record<string, JsonSchemaNode>;
  items?: JsonSchemaNode;
};
