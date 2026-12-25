"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function NavLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const isActive = usePathname() === href;

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "block border-b-2 border-transparent py-3 text-primary-foreground/80 hover:text-primary-foreground",
        isActive &&
          "border-primary-foreground font-semibold text-primary-foreground",
      )}
    >
      {children}
    </Link>
  );
}
