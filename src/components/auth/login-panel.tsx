import { LoginForm } from "@/components/auth/login-form";
import { COMPANY_LABEL, SITE_NAME } from "@/config/site";
import type { Member } from "@/types/member";

export function LoginPanel({ members }: { members: Member[] }) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">{COMPANY_LABEL}</p>
          <h1 className="text-2xl font-semibold">{SITE_NAME}</h1>
        </div>
        <p>デモなので、パスワードはありません。使う人を選んでください。</p>
      </div>
      <LoginForm members={members} />
    </div>
  );
}
