import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const BOX =
  "inline-flex items-center justify-center rounded-sm border px-4 py-2 font-semibold";

const VARIANTS = {
  primary: `${BOX} border-primary bg-primary text-primary-foreground hover:bg-primary-strong`,
  outline: `${BOX} border-input bg-card hover:bg-accent`,
  danger: "text-sm text-destructive underline underline-offset-4",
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
      className={cn("disabled:opacity-60", VARIANTS[variant], className)}
      {...props}
    />
  );
}

export function ButtonLink({
  variant = "outline",
  className,
  ...props
}: ComponentProps<typeof Link> & Style) {
  return (
    <Link
      className={cn("disabled:opacity-60", VARIANTS[variant], className)}
      {...props}
    />
  );
}
