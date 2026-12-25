import { z } from "zod";

/** Zodの形を、AIに答えの形として渡すJSONスキーマにする。$schemaは使わないので外す */
export function jsonSchema(schema: z.ZodType): Record<string, unknown> {
  const json: Record<string, unknown> = { ...z.toJSONSchema(schema) };
  delete json.$schema;
  return json;
}
