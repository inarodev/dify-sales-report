import type { ComponentProps } from "react";
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/textarea";

type Props = Omit<ComponentProps<"textarea">, "id" | "className"> &
  Omit<ComponentProps<typeof FormField>, "children">;

export function TextareaField({
  label,
  labelVariant,
  isOptional,
  error,
  className,
  ...props
}: Props) {
  return (
    <FormField {...{ label, labelVariant, isOptional, error, className }}>
      {(control) => <Textarea {...props} {...control} />}
    </FormField>
  );
}
