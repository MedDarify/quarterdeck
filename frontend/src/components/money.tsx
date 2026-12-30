"use client";

import { useState } from "react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { usd } from "@/lib/format";

/** "1,250.5" is 125050 cents. Undefined when it is not an amount. */
export const centsOf = (text: string) => {
  const clean = text.replace(/[\s,$]/g, "");
  return /^\d+(\.\d{0,2})?$/.test(clean) ? Math.round(Number(clean) * 100) : undefined;
};
const textOf = (cents: number) => usd(cents).slice(1);

/** An amount of money. Outside it is whole cents, inside it is what the person types. */
export function MoneyInput({ value, onChange, className, ...rest }: { value: number; onChange: (cents: number) => void; className?: string } & Omit<React.ComponentProps<"input">, "value" | "onChange">) {
  const [text, setText] = useState(textOf(value));
  const [known, setKnown] = useState(value);
  if (known !== value) {
    setKnown(value);
    if (centsOf(text) !== value) setText(textOf(value));
  }
  return (
    <InputGroup className={className}>
      <InputGroupAddon>$</InputGroupAddon>
      <InputGroupInput
        {...rest}
        inputMode="decimal"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const cents = e.target.value.trim() === "" ? 0 : centsOf(e.target.value);
          if (cents === undefined) return;
          setKnown(cents);
          onChange(cents);
        }}
        onBlur={() => setText(textOf(value))}
      />
    </InputGroup>
  );
}
