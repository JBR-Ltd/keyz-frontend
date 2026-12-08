"use client";

import type { ReactElement } from "react";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

// === Types

export interface PhoneTabOption<TValue extends string> {
  value: TValue;
  label: string;
}

interface PhoneTabSelectProps<TValue extends string> {
  ariaLabel: string;
  className?: string;
  onChange: (value: TValue) => void;
  options: ReadonlyArray<PhoneTabOption<TValue>>;
  value: TValue;
}

// === Component

/**
 * A row of tabs becomes this on phones, where buttons wrap into a loose cloud or scroll
 * off the edge. Pair it with the tab row wrapped in "hidden sm:flex" so wider screens
 * keep the buttons.
 */
export function PhoneTabSelect<TValue extends string>({
  ariaLabel,
  className,
  onChange,
  options,
  value,
}: PhoneTabSelectProps<TValue>): ReactElement {
  return (
    <div className={cn("sm:hidden", className)}>
      <Select
        ariaLabel={ariaLabel}
        value={value}
        onValueChange={(next) => {
          const chosen = options.find((option) => option.value === next);

          if (chosen) onChange(chosen.value);
        }}
        options={options.map((option) => ({
          value: option.value,
          label: option.label,
        }))}
        className="min-h-12 rounded-xl border border-border bg-bg px-4 font-bold focus-visible:ring-2 focus-visible:ring-accent"
      />
    </div>
  );
}
