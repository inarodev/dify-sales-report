"use client";

import { loginAction } from "@/actions/auth";
import { Section } from "@/components/layout/section";
import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/error-text";
import { useActionForm } from "@/hooks/use-action-form";
import { ROLES } from "@/lib/domain";
import type { Member } from "@/types/member";

export function LoginForm({ members }: { members: Member[] }) {
  // トップページは、役割ごとの最初の画面へ移す
  const { error, isPending, formRef, formAction, handleSubmit } = useActionForm(
    loginAction,
    "/",
  );

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={handleSubmit}
      className="flex flex-col gap-8"
    >
      {Object.entries(ROLES).map(([role, title]) => (
        <Section
          key={role}
          id={role}
          title={title}
          titleSize="base"
          className="gap-2"
        >
          <ul className="grid gap-2 md:grid-cols-3">
            {members
              .filter((member) => member.role === role)
              .map(({ id, name }) => (
                <li key={id}>
                  <Button
                    variant="outline"
                    size="lg"
                    type="submit"
                    name="memberId"
                    value={id}
                    disabled={isPending}
                    className="w-full"
                  >
                    {name}
                  </Button>
                </li>
              ))}
          </ul>
        </Section>
      ))}
      <ErrorText message={error?.message} />
    </form>
  );
}
