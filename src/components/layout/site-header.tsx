import Link from "next/link";
import { Container } from "@/components/layout/container";
import { NavLink } from "@/components/layout/nav-link";
import { NAV, SITE_NAME } from "@/config/site";
import { ROLES } from "@/lib/domain";
import type { Member } from "@/types/member";

export function SiteHeader({ member }: { member: Member }) {
  return (
    // フォーカスの枠は紺なので、紺の背景の上では白にする
    <header className="bg-primary-strong text-primary-foreground **:focus-visible:outline-primary-foreground">
      <Container className="flex flex-wrap items-center gap-x-8">
        <Link href="/" className="py-3 text-lg font-semibold">
          {SITE_NAME}
        </Link>
        <nav aria-label="メニュー">
          <ul className="flex flex-wrap gap-x-5">
            {NAV[member.role].map(({ href, label }) => (
              <li key={href}>
                <NavLink href={href}>{label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <p className="flex grow items-center justify-end gap-4 py-3 text-sm">
          <span>
            {member.name}（{ROLES[member.role]}）
          </span>
          <Link href="/login" className="underline underline-offset-4">
            切り替える
          </Link>
        </p>
      </Container>
    </header>
  );
}
