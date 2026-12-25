import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

/**
 * 今のページをaxeで調べ、WCAG 2のA・AAの違反を一覧にして返す。違反がなければ空の配列。
 * 失敗したときにどこが悪いか読めるよう、「ルール・影響度・内容・要素」だけに絞る
 */
export async function findA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    // 開発サーバーのときだけNext.jsが出す表示（エラーの表示や開発用のボタン）。本番には出ないので外す
    .exclude("nextjs-portal")
    .analyze();

  return results.violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    help: v.help,
    elements: v.nodes.map((n) => ({
      target: n.target.join(" "),
      summary: n.failureSummary,
    })),
  }));
}
