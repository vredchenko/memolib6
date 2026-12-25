import { RadioGroup } from "radix-ui";
import type { ReactNode } from "react";

interface Option<V extends string> {
  value: V;
  label: ReactNode;
  ariaLabel?: string;
}

interface Props<V extends string> {
  value: V;
  onChange: (value: V) => void;
  options: Option<V>[];
  disabled?: boolean | undefined;
  /** Accessible name of the group, read before the selected option. */
  ariaLabel?: string | undefined;
}

/**
 * A row of mutually exclusive options. A Radix radio group: one tab stop,
 * arrow keys move the selection.
 */
export function Segmented<V extends string>({
  value,
  onChange,
  options,
  disabled,
  ariaLabel,
}: Props<V>) {
  return (
    <RadioGroup.Root
      className="m6-seg"
      orientation="horizontal"
      value={value}
      onValueChange={(v) => onChange(v as V)}
      disabled={disabled ?? false}
      aria-label={ariaLabel}
    >
      {options.map((opt) => (
        <RadioGroup.Item key={opt.value} value={opt.value} aria-label={opt.ariaLabel}>
          {opt.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
