"use client";

import { loginAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/error-text";
import { COMPANY_LABEL, SITE_NAME } from "@/config/site";
import { useActionForm } from "@/hooks/use-action-form";
import { ROLES } from "@/lib/domain";
import type { Member } from "@/types/member";

export function LoginPanel({ members }: { members: Member[] }) {
  // トップページは、役割ごとの最初の画面へ移す
  const { error, isPending, formRef, formAction, handleSubmit } = useActionForm(
    loginAction,
    "/",
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">{COMPANY_LABEL}</p>
          <h1 className="text-2xl font-semibold">{SITE_NAME}</h1>
        </div>
        <p>デモなので、パスワードはありません。使う人を選んでください。</p>
      </div>
      <form
        ref={formRef}
        action={formAction}
        onSubmit={handleSubmit}
        className="flex flex-col gap-8"
      >
        {Object.entries(ROLES).map(([role, title]) => (
          <section key={role} className="flex flex-col gap-2">
            <h2 className="font-semibold">{title}</h2>
            <ul className="grid gap-2 md:grid-cols-3">
              {members
                .filter((member) => member.role === role)
                .map(({ id, name }) => (
                  <li key={id}>
                    <Button
                      type="submit"
                      name="memberId"
                      value={id}
                      disabled={isPending}
                      className="w-full py-3"
                    >
                      {name}
                    </Button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
        <ErrorText message={error?.message} />
      </form>
    </div>
  );
}
