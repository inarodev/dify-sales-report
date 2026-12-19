import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // チェックしないファイル
  globalIgnores([
    // Next.jsのビルド成果物と、自動で作られる型定義
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Playwrightの実行結果とレポート
    "test-results/**",
    "playwright-report/**",
  ]),
  {
    // Difyのコードノードは、main関数を定義すればDifyが呼ぶ。ファイルの中では使わないので警告しない
    files: ["dify/code/*.js"],
    rules: { "@typescript-eslint/no-unused-vars": ["warn", { varsIgnorePattern: "^main$" }] },
  },
]);

export default eslintConfig;
