import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const BASE =
  "inline-flex items-center justify-center rounded-sm border px-4 py-2 font-semibold disabled:opacity-60";

const VARIANTS = {
  primary:
    "border-primary bg-primary text-primary-foreground hover:bg-primary-strong",
  outline: "border-input bg-card hover:bg-accent",
};

type Style = { variant?: keyof typeof VARIANTS };

export function Button({
  variant = "outline",
  type = "button",
  className,
  ...props
}: ComponentProps<"button"> & Style) {
  return (
    <button
      type={type}
      className={cn(BASE, VARIANTS[variant], className)}
      {...props}
    />
  );
}

export function ButtonLink({
  variant = "outline",
  className,
  ...props
}: ComponentProps<typeof Link> & Style) {
  return <Link className={cn(BASE, VARIANTS[variant], className)} {...props} />;
}
