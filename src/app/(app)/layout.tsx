import Link from "next/link";
import { NavLink } from "@/components/nav-link";
import { requireMember } from "@/lib/session";

const MENU = {
  sales: [
    { href: "/reports/new", label: "日報を書く" },
    { href: "/my-reports", label: "自分の日報" },
  ],
  manager: [
    { href: "/today", label: "今朝のまとめ" },
    { href: "/deals", label: "案件" },
    { href: "/prep", label: "会議・1on1の準備" },
    { href: "/charts", label: "グラフ" },
    { href: "/chat", label: "日報に質問" },
    { href: "/reports", label: "日報の一覧" },
  ],
};

/** ログインした後の画面に共通の枠。(app)のかっこは、URLに出ないフォルダの印 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const member = await requireMember();
  return (
    <>
      <header className="bg-navy-deep text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-8 px-5">
          <Link href="/" className="py-3 text-lg font-semibold">
            営業日報
          </Link>
          <nav className="flex flex-wrap gap-x-5" aria-label="メニュー">
            {MENU[member.role].map((item) => (
              <NavLink key={item.href} href={item.href}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <p className="ml-auto flex items-center gap-4 py-3 text-sm">
            <span>
              {member.name}（{member.role === "manager" ? "上司" : "営業担当者"}
              ）
            </span>
            <Link href="/login" className="underline underline-offset-4">
              切り替える
            </Link>
          </p>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-8">{children}</main>
    </>
  );
}
