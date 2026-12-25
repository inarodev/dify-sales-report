import { useRouter } from "next/navigation";
import {
  startTransition,
  type SubmitEvent,
  useActionState,
  useRef,
} from "react";
import { callAction } from "@/lib/call-action";
import type { ActionState } from "@/types/action-state";

const INITIAL_STATE: ActionState = { status: "idle" };

/** nextPathを渡すと、成功したときにそのページへ移動する */
export function useActionForm(
  action: (formData: FormData) => Promise<ActionState>,
  nextPath?: string,
) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  async function submit(
    _previous: ActionState,
    formData: FormData,
  ): Promise<ActionState> {
    const result = await callAction(() => action(formData));
    if (result.status === "success" && nextPath) {
      formRef.current?.reset();
      router.push(nextPath);
    }
    return result;
  }

  const [state, formAction, isPending] = useActionState(submit, INITIAL_STATE);

  // actionだけだと、送信が終わったときにReactがフォームを元の値に戻し、入力が消える
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // submitterを渡すと、押したボタンのnameとvalueも入る
    const formData = new FormData(event.currentTarget, event.submitter);
    startTransition(() => formAction(formData));
  }

  // 送信中に消さないと、同じエラーが続いたとき、2回目が読み上げられない
  const error = state.status === "error" && !isPending ? state : undefined;
  return { error, isPending, formRef, formAction, handleSubmit };
}
