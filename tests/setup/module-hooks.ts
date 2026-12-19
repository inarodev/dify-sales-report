// ユニットテスト（npm test）で、アプリのコード（src/）をNode.jsでそのまま読み込めるようにする設定。
// package.jsonのtestスクリプトで、`node --import ./tests/setup/module-hooks.ts --test ...`として読み込む。
//
// アプリのコードはNext.js（バンドラー）向けの書き方で、Node.jsだけでは次の3つが読み込めない。
// アプリのコードは変えずに、テストのときだけNode.jsの読み込み方を足して解決する。
//   1. "@/lib/..."：tsconfig.jsonのpaths（@/* → src/*）の別名
//   2. "./business-days"：拡張子のない相対import（Node.jsのESMは拡張子まで書く決まり）
//   3. "../../data/products.json"：JSONのimport（Node.jsでは`with { type: "json" }`を付ける決まり）
//
// registerHooksは、importのたびに呼ばれる関数（フック）を登録するNode.jsの機能。
// 同じスレッドで同期的に動くので、別スレッドで動くmodule.register（非推奨）より扱いやすい。
import { registerHooks } from "node:module";
import { extname } from "node:path";

const srcUrl = new URL("../../src/", import.meta.url);

registerHooks({
  resolve(specifier, context, nextResolve) {
    // 1. "@/"で始まる別名を、src/のファイルのURLに置き換える
    const target = specifier.startsWith("@/") ? new URL(specifier.slice(2), srcUrl).href : specifier;

    let resolved;
    try {
      resolved = nextResolve(target, context);
    } catch (error) {
      // 2. 見つからなかった拡張子のないパスは、.tsを付けて探し直す
      const notFound = (error as NodeJS.ErrnoException).code === "ERR_MODULE_NOT_FOUND";
      const isPath = target.startsWith(".") || target.startsWith("file:");
      const fromApp = !context.parentURL?.includes("/node_modules/");
      if (!notFound || !isPath || !fromApp || extname(target) !== "") throw error;
      resolved = nextResolve(`${target}.ts`, context);
    }

    // 3. JSONのファイルは、import属性`type: "json"`が付いていたものとして扱う
    if (resolved.url.endsWith(".json")) {
      return { ...resolved, importAttributes: { ...context.importAttributes, type: "json" } };
    }
    return resolved;
  },
});
