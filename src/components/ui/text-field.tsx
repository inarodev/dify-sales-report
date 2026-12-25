import type { ComponentProps } from "react";
import { Field, type FieldProps } from "@/components/ui/field";

type Props = Omit<ComponentProps<"input">, "id" | "className"> & FieldProps;

export function TextField({
  label,
  labelVariant,
  isOptional,
  error,
  className,
  ...props
}: Props) {
  return (
    <Field {...{ label, labelVariant, isOptional, error, className }}>
      {(control) => <input {...props} {...control} />}
    </Field>
  );
}
