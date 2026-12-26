"use client";

import { useId } from "react";
import { cx } from "@/lib/cx";

type Shared = {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  className?: string;
  /** For a lone field whose window title already says what it is. */
  hideLabel?: boolean;
};

function useFieldIds(id: string | undefined, hint: unknown, error: unknown) {
  const generated = useId();
  const field = id ?? generated;
  return { field, note: hint || error ? `${field}-note` : undefined };
}

function Frame({
  field,
  note,
  label,
  hint,
  error,
  className,
  hideLabel,
  children,
}: Shared & { field: string; note?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={field} className={hideLabel ? "sr-only" : "mb-1.5 block font-semibold leading-snug"}>
        {label}
      </label>
      {children}
      {(error || hint) && (
        <p
          id={note}
          className={cx("mt-1.5 text-[15px] leading-snug", error ? "font-semibold text-stop" : "text-dim")}
        >
          {error || hint}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  hint,
  error,
  className,
  inputClassName,
  hideLabel,
  id,
  ...input
}: Shared & { inputClassName?: string } & React.ComponentProps<"input">) {
  const { field, note } = useFieldIds(id, hint, error);
  return (
    <Frame {...{ field, note, label, hint, error, className, hideLabel }}>
      <input
        id={field}
        aria-describedby={note}
        aria-invalid={error ? true : undefined}
        className={cx("field", inputClassName)}
        {...input}
      />
    </Frame>
  );
}

export function TextArea({
  label,
  hint,
  error,
  className,
  hideLabel,
  id,
  ...input
}: Shared & React.ComponentProps<"textarea">) {
  const { field, note } = useFieldIds(id, hint, error);
  return (
    <Frame {...{ field, note, label, hint, error, className, hideLabel }}>
      <textarea
        id={field}
        aria-describedby={note}
        aria-invalid={error ? true : undefined}
        className="field"
        {...input}
      />
    </Frame>
  );
}
