"use client";

import { useId, useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { PixelIcon } from "./pixel-icon";

/** Type, then Enter or a comma. Pasted lists are split too. */
export function TagInput({
  id,
  label,
  hint,
  values,
  onChange,
  disabled,
  max = 20,
}: {
  id?: string;
  label: string;
  hint?: string;
  values: string[];
  onChange: (values: string[]) => void;
  disabled?: boolean;
  max?: number;
}) {
  const { t } = useI18n();
  const generated = useId();
  const field = id ?? generated;
  const [text, setText] = useState("");

  function add(raw: string) {
    const next = raw
      .split(/[,;\n]/)
      .map((part) => part.replace(/\s+/g, " ").trim().slice(0, 40))
      .filter(Boolean);
    setText("");
    if (next.length > 0) onChange([...new Set([...values, ...next])].slice(0, max));
  }

  return (
    <div>
      <label htmlFor={field} className="mb-1.5 block font-semibold leading-snug">
        {label}
      </label>
      <div className="field flex flex-wrap items-center gap-2 !p-[6px]">
        {values.map((value) => (
          <span
            key={value}
            className="inline-flex max-w-full items-center border-2 border-ink bg-row text-[16px] font-semibold"
          >
            <span className="truncate py-0.5 pl-2.5 pr-1">{value}</span>
            {!disabled && (
              <button
                type="button"
                aria-label={t("tags.remove", { tag: value })}
                onClick={() => onChange(values.filter((v) => v !== value))}
                className="grid h-8 w-8 place-items-center hover:bg-deep hover:text-white"
              >
                <PixelIcon name="cross" size={1.5} />
              </button>
            )}
          </span>
        ))}
        <input
          id={field}
          value={text}
          disabled={disabled || values.length >= max}
          aria-describedby={hint ? `${field}-note` : undefined}
          autoCapitalize="none"
          onChange={(event) =>
            /[,;\n]/.test(event.target.value) ? add(event.target.value) : setText(event.target.value)
          }
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              add(text);
            } else if (event.key === "Backspace" && !text && values.length) {
              onChange(values.slice(0, -1));
            }
          }}
          onBlur={() => add(text)}
          className="min-w-[120px] flex-1 bg-transparent px-1.5 py-1 outline-0"
        />
      </div>
      {hint && (
        <p id={`${field}-note`} className="mt-1.5 text-[15px] leading-snug text-dim">
          {hint}
        </p>
      )}
    </div>
  );
}
