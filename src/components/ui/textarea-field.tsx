import type { ComponentProps } from "react";
import { Field } from "@/components/ui/field";

type Props = Omit<ComponentProps<"textarea">, "id" | "className"> &
  Omit<ComponentProps<typeof Field>, "children">;

export function TextareaField({
  label,
  labelVariant,
  isOptional,
  error,
  className,
  ...props
}: Props) {
  return (
    <Field {...{ label, labelVariant, isOptional, error, className }}>
      {(control) => <textarea {...props} {...control} />}
    </Field>
  );
}
