// Node.jsだけで動かすとき（npm testとsrc/scripts/）に、Next.js向けの書き方のコードをそのまま読めるようにする
import { registerHooks } from "node:module";
import { extname } from "node:path";

const srcUrl = new URL("../", import.meta.url);

function resolveAlias(specifier: string): string {
  if (!specifier.startsWith("@/")) return specifier;
  const { href } = new URL(specifier.slice(2), srcUrl);
  return extname(href) === "" ? `${href}.ts` : href;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    // server-onlyはNext.jsが中で用意している目印なので、Node.jsでは空のモジュールにする
    if (specifier === "server-only") {
      return { url: "data:text/javascript,", shortCircuit: true };
    }
    const resolved = nextResolve(resolveAlias(specifier), context);
    if (!resolved.url.endsWith(".json")) return resolved;
    // Node.jsは、JSONのimportに属性`type: "json"`がないと読まない
    return {
      ...resolved,
      importAttributes: { ...context.importAttributes, type: "json" },
    };
  },
});
