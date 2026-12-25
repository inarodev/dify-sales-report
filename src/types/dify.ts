import type { z } from "zod";
import type { WorkflowTask } from "@/lib/domain";

export type DifyConfig = { apiKey: string; baseUrl: string };

/** 返事は、schemaで確かめてから返す */
export type DifyRequest = <T>(
  schema: z.ZodType<T>,
  method: "GET" | "POST" | "DELETE",
  path: string,
  body?: unknown,
) => Promise<T>;

/** ワークフロー「営業日報AIまとめ」の開始ノードに渡す値 */
export type WorkflowInputs = {
  task: WorkflowTask;
  target: string;
  reports: string;
  recent_reports: string;
  deals: string;
};
