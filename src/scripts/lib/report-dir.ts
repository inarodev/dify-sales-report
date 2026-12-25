import { mkdirSync } from "node:fs";
import { join } from "node:path";

/** 結果の書き出し先（reports/の中。コミットしない）。なければ作る */
export function reportDir(name: string): string {
  const path = join(import.meta.dirname, "../../../reports", name);
  mkdirSync(path, { recursive: true });
  return path;
}
