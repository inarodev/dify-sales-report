"use client";

import {
  startTransition,
  type SubmitEvent,
  useActionState,
  useState,
} from "react";
import { makePrepAction } from "@/actions/prep";
import { PrepResult } from "@/components/prep/prep-result";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorText } from "@/components/ui/error-text";
import { SelectField } from "@/components/ui/select-field";
import { WaitNotice } from "@/components/ui/wait-notice";
import { callAction } from "@/lib/call-action";
import type { PrepActionState } from "@/types/action-state";
import type { SelectOption } from "@/types/field";

/** 作った結果を対象ごとに覚え、切り替えても消えないようにする */
type Results = Record<string, PrepActionState | undefined>;

export function PrepPanel({ targets }: { targets: SelectOption[] }) {
  const [target, setTarget] = useState(targets[0].value);
  const [results, formAction, isPending] = useActionState(makePrep, {});
  const result = results[target];
  const title = targets.find(({ value }) => value === target)?.label ?? "";
  const label = result?.status === "success" ? "作り直す" : "準備を作る";

  async function makePrep(
    previous: Results,
    formData: FormData,
  ): Promise<Results> {
    const next = await callAction(() => makePrepAction(formData));
    return { ...previous, [target]: next };
  }

  // actionだけだと、送信が終わったときにReactがフォームを元の値に戻し、選んだ対象が消える
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-5">
        <form action={formAction} onSubmit={handleSubmit}>
          <Card>
            <CardContent className="flex flex-col gap-3 md:flex-row md:items-end">
              <SelectField
                label="何の準備をしますか"
                name="memberId"
                options={targets}
                value={target}
                disabled={isPending}
                onChange={(event) => setTarget(event.target.value)}
                className="md:w-64"
              />
              <Button type="submit" disabled={isPending}>
                {isPending ? "日報を読んでいます" : label}
              </Button>
              {isPending && <WaitNotice />}
            </CardContent>
          </Card>
        </form>
        {/* 送信中に消さないと、同じエラーが続いたとき、2回目が読み上げられない */}
        {result?.status === "error" && !isPending && (
          <ErrorText message={result.message} />
        )}
      </div>
      {result?.status === "success" && (
        <PrepResult title={title} items={result.items} refs={result.refs} />
      )}
    </div>
  );
}
