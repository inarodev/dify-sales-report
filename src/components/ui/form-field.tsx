import { type ReactNode, useId } from "react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";

const LABEL_VARIANTS = {
  strong: "",
  muted: "font-normal text-muted-foreground",
  hidden: "sr-only",
};

type ControlProps = {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

type Props = {
  label: string;
  /** hiddenは、見た目でわかる入力欄。ラベルは読み上げだけにする */
  labelVariant?: keyof typeof LABEL_VARIANTS;
  isOptional?: boolean;
  error?: string;
  /** 欄全体の幅など、置く側が決めること */
  className?: string;
  children: (control: ControlProps) => ReactNode;
};

/** ラベル・入力欄・エラー文のまとまり。idと読み上げの属性を結び付ける */
export function FormField({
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
    <Field data-invalid={Boolean(error)} className={className}>
      <FieldLabel htmlFor={id} className={LABEL_VARIANTS[labelVariant]}>
        {label}
        {isOptional && (
          <span className="font-normal text-muted-foreground">
            なくてもよい
          </span>
        )}
      </FieldLabel>
      {children({
        id,
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? errorId : undefined,
      })}
      {/* 送信のエラーは1つの文で知らせるので、欄ごとには読み上げない（role="alert"を外す） */}
      {error && (
        <FieldError id={errorId} role={undefined}>
          {error}
        </FieldError>
      )}
    </Field>
  );
}
