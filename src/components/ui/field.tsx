import { type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";

const LABEL_VARIANTS = {
  strong: "font-semibold",
  muted: "text-muted-foreground",
  hidden: "sr-only",
};

type ControlProps = {
  id: string;
  className: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

export type FieldProps = {
  label: string;
  /** hiddenは、見た目でわかる入力欄。ラベルは読み上げだけにする */
  labelVariant?: keyof typeof LABEL_VARIANTS;
  isOptional?: boolean;
  error?: string;
  /** 欄全体の幅など、置く側が決めること */
  className?: string;
};

type Props = FieldProps & { children: (control: ControlProps) => ReactNode };

export function Field({
  label,
  labelVariant = "strong",
  isOptional = false,
  error,
  className,
  children,
}: Props) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label
        htmlFor={id}
        className={cn(
          "flex items-baseline gap-2 text-sm",
          LABEL_VARIANTS[labelVariant],
        )}
      >
        {label}
        {isOptional && (
          <span className="font-normal text-muted-foreground">
            なくてもよい
          </span>
        )}
      </label>
      {children({
        id,
        className:
          "w-full rounded-sm border border-input bg-card px-2.5 py-2 aria-invalid:border-destructive",
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? errorId : undefined,
      })}
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
