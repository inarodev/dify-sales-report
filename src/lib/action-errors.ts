import type { ActionError } from "@/types/action-state";

// ログイン画面へ移すと書きかけの内容が消えるので、移さずに知らせる
export const MANAGER_ONLY_ERROR: ActionError = {
  status: "error",
  message:
    "この操作は上司だけができます。別のタブで上司に切り替えてから、もう一度お試しください。",
};

export const SALES_ONLY_ERROR: ActionError = {
  status: "error",
  message:
    "日報を書けるのは営業担当者だけです。別のタブで営業担当者に切り替えてから、もう一度お試しください。",
};

/** AIへの依頼の失敗。詳しい内容はサーバーの記録にだけ残し、画面には次にすることを出す */
export function aiError(what: string, error: unknown): ActionError {
  console.error(`${what}に失敗しました：`, error);
  return {
    status: "error",
    message: `${what}に失敗しました。AIが混み合っていることがあります。少し待って、もう一度お試しください。`,
  };
}
