import Link from "next/link";
import { Container } from "@/components/layout/container";
import { NavLink } from "@/components/layout/nav-link";
import { ButtonLink } from "@/components/ui/button-link";
import { NAV, SITE_NAME } from "@/config/site";
import { ROLES } from "@/lib/domain";
import type { Member } from "@/types/member";

export function SiteHeader({ member }: { member: Member }) {
  return (
    <header className="border-b border-border bg-card">
      {/* アプリのしるしの帯。柄と色だけを、アプリごとに変える */}
      <div aria-hidden="true" className="h-1 bg-primary" />
      <Container className="flex flex-wrap items-center gap-x-6 gap-y-1 py-2">
        <Link href="/" className="py-1 text-lg font-semibold">
          {SITE_NAME}
        </Link>
        {/* スマホでは名前の下に置き、入りきらない分は折り返して全部見せる */}
        <nav
          aria-label="メニュー"
          className="order-last w-full py-1 md:order-none md:w-auto"
        >
          <ul className="flex flex-wrap gap-1">
            {NAV[member.role].map(({ href, label }) => (
              <li key={href}>
                <NavLink href={href}>{label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <p className="flex grow items-center justify-end gap-3 text-sm">
          <span>
            {member.name}
            {/* スマホでは、長い名前でも1段に収まるように役割を省く */}
            <span className="hidden text-muted-foreground md:inline">
              （{ROLES[member.role]}）
            </span>
          </span>
          <ButtonLink href="/login" variant="outline" size="sm">
            切り替える
          </ButtonLink>
        </p>
      </Container>
    </header>
  );
}
