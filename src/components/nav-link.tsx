"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** 開いている画面に印を付けるリンク */
export function NavLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`border-b-2 py-3 ${active ? "border-white font-semibold" : "border-transparent text-white/80 hover:text-white"}`}
    >
      {children}
    </Link>
  );
}
