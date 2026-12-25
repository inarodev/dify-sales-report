import type { ComponentProps } from "react";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";

type Props = Omit<ComponentProps<"input">, "id" | "className"> &
  Omit<ComponentProps<typeof FormField>, "children">;

export function TextField({
  label,
  labelVariant,
  isOptional,
  error,
  className,
  ...props
}: Props) {
  return (
    <FormField {...{ label, labelVariant, isOptional, error, className }}>
      {(control) => <Input {...props} {...control} />}
    </FormField>
  );
}
