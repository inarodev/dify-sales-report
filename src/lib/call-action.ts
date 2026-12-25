import type { ActionError } from "@/types/action-state";

/** Server Actionを呼ぶ。通信に失敗したときも、同じ形のエラーで返す */
export async function callAction<T>(
  action: () => Promise<T>,
): Promise<T | ActionError> {
  try {
    return await action();
  } catch {
    return {
      status: "error",
      message: "通信に失敗しました。もう一度お試しください。",
    };
  }
}
