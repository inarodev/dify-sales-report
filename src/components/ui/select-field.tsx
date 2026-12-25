import type { ComponentProps } from "react";
import { FormField } from "@/components/ui/form-field";
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from "@/components/ui/native-select";
import type { SelectOption, SelectOptionGroup } from "@/types/field";

type Props = Omit<
  ComponentProps<"select">,
  "id" | "className" | "children" | "size"
> &
  Omit<ComponentProps<typeof FormField>, "children"> & {
    options: SelectOption[];
    /** optionsの後ろに、見出しを付けて並べる */
    groups?: SelectOptionGroup[];
  };

function Options({ options }: { options: SelectOption[] }) {
  return options.map(({ value, label }) => (
    <NativeSelectOption key={value} value={value}>
      {label}
    </NativeSelectOption>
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
    <FormField {...{ label, labelVariant, isOptional, error, className }}>
      {(control) => (
        <NativeSelect className="w-full" {...props} {...control}>
          <Options options={options} />
          {groups.map((group) => (
            <NativeSelectOptGroup key={group.label} label={group.label}>
              <Options options={group.options} />
            </NativeSelectOptGroup>
          ))}
        </NativeSelect>
      )}
    </FormField>
  );
}
