import type { ComponentProps } from "react";
import { Field, type FieldProps } from "@/components/ui/field";

export type SelectOption = { value: string; label: string };

type OptionGroup = { label: string; options: SelectOption[] };

type Props = Omit<ComponentProps<"select">, "id" | "className" | "children"> &
  FieldProps & {
    options: SelectOption[];
    /** optionsの後ろに、見出しを付けて並べる */
    groups?: OptionGroup[];
  };

function Options({ options }: { options: SelectOption[] }) {
  return options.map(({ value, label }) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}

export function SelectField({
  label,
  labelVariant,
  isOptional,
  error,
  className,
  options,
  groups = [],
  ...props
}: Props) {
  return (
    <Field {...{ label, labelVariant, isOptional, error, className }}>
      {(control) => (
        <select {...props} {...control}>
          <Options options={options} />
          {groups.map((group) => (
            <optgroup key={group.label} label={group.label}>
              <Options options={group.options} />
            </optgroup>
          ))}
        </select>
      )}
    </Field>
  );
}
