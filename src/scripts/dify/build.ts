// DifyのDSLを作り、dify/*.ymlに書き出す：npm run build:dify
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildChatflow, CHAT_APP_NAME } from "@/dify/chatflow";
import { toYaml } from "@/dify/graph";
import { APP_NAME, buildWorkflow } from "@/dify/workflow";

const NOTE =
  "npm run build:difyで作るファイル。直接編集せず、dify/prompts/とsrc/dify/の元のファイルを直して作り直す";
const FILES = [
  {
    file: "sales-report.yml",
    dsl: buildWorkflow(),
    title: `${APP_NAME}（Difyのワークフロー）`,
  },
  {
    file: "sales-chat.yml",
    dsl: buildChatflow(),
    title: `${CHAT_APP_NAME}（Difyのチャットフロー）`,
  },
];

for (const { file, dsl, title } of FILES) {
  writeFileSync(
    join(import.meta.dirname, "../../../dify", file),
    toYaml(dsl, [title, NOTE, ""]),
  );
  console.log(`dify/${file}を書き出しました`);
}
