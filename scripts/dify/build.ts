// DifyのDSLを作り、dify/*.ymlに書き出す：npm run build:dify
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { toYaml } from "../../dify/nodes.ts";
import { APP_NAME, buildWorkflow } from "../../dify/workflow.ts";

export const HEADER = [`${APP_NAME}（Difyのワークフロー）`, "npm run build:difyで作るファイル。直接編集せず、dify/の元のファイルを直して作り直す", ""];

writeFileSync(join(import.meta.dirname, "../../dify/sales-report.yml"), toYaml(buildWorkflow(), HEADER));
console.log("dify/sales-report.ymlを書き出しました");
