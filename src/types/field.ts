export type SelectOption = { value: string; label: string };

/** 見出しを付けてまとめた選択肢 */
export type SelectOptionGroup = { label: string; options: SelectOption[] };
