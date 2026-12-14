"use client";

import { type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes, useEffect, useRef, useState } from "react";
import { currency } from "@/lib/i18n";
import { useT } from "@/lib/client/lang";

export function Field({
  label,
  hint,
  error,
  children,
  className = "",
  right,
}: {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  className?: string;
  right?: ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      {(label || right) && (
        <span className="mb-1.5 flex items-center justify-between gap-2 px-1 text-[13px] font-medium text-muted">
          <span>{label}</span>
          {right}
        </span>
      )}
      {children}
      {error ? (
        <span className="mt-1.5 block px-1 text-[13px] text-danger">{error}</span>
      ) : hint ? (
        <span className="mt-1.5 block px-1 text-[13px] text-faint">{hint}</span>
      ) : null}
    </label>
  );
}

const inputBase =
  "w-full rounded-2xl bg-bg2 px-4 text-[16px] text-text outline-none placeholder:text-faint transition-shadow focus:shadow-[0_0_0_2px_var(--accent)]";

export function Input({
  className = "",
  invalid,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      className={`${inputBase} h-12 ${invalid ? "shadow-[0_0_0_2px_var(--danger)]" : ""} ${className}`}
      {...rest}
    />
  );
}

export function Textarea({
  className = "",
  invalid,
  autoGrow = true,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean; autoGrow?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !autoGrow) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [rest.value, autoGrow]);
  return (
    <textarea
      ref={ref}
      rows={rest.rows ?? 3}
      className={`${inputBase} resize-none py-3 leading-snug ${invalid ? "shadow-[0_0_0_2px_var(--danger)]" : ""} ${className}`}
      {...rest}
    />
  );
}

/** Pul miqdori kiritish: "250 000" ko'rinishida formatlanadi */
export function MoneyInput({
  value,
  onChange,
  placeholder = "0",
  suffix,
  invalid,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  placeholder?: string;
  suffix?: string;
  invalid?: boolean;
}) {
  const { lang, num } = useT();
  const formatNumber = num;
  const [text, setText] = useState(value != null ? formatNumber(value) : "");
  useEffect(() => {
    const parsed = Number(text.replace(/\D/g, "")) || null;
    if (parsed !== value) setText(value != null ? formatNumber(value) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, lang]);
  return (
    <div className="relative">
      <Input
        inputMode="numeric"
        value={text}
        invalid={invalid}
        placeholder={placeholder}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
          const n = digits ? Number(digits) : null;
          setText(n != null ? formatNumber(n) : "");
          onChange(n);
        }}
        className="pr-16 tabular"
      />
      <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[15px] text-faint">{suffix ?? currency(lang)}</span>
    </div>
  );
}

/** +998 (90) 123-45-67 ko'rinishidagi telefon kiritish */
export function PhoneInput({
  value,
  onChange,
  invalid,
}: {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
}) {
  const format = (raw: string) => {
    let d = raw.replace(/\D/g, "");
    if (d.startsWith("998")) d = d.slice(3);
    d = d.slice(0, 9);
    let out = "+998";
    if (d.length) out += ` (${d.slice(0, 2)}`;
    if (d.length >= 2) out += ")";
    if (d.length > 2) out += ` ${d.slice(2, 5)}`;
    if (d.length > 5) out += `-${d.slice(5, 7)}`;
    if (d.length > 7) out += `-${d.slice(7, 9)}`;
    return out;
  };
  return (
    <Input
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      value={value ? format(value) : ""}
      placeholder="+998 (90) 123-45-67"
      invalid={invalid}
      onFocus={() => {
        if (!value) onChange("+998");
      }}
      onChange={(e) => {
        const d = e.target.value.replace(/\D/g, "");
        const local = (d.startsWith("998") ? d.slice(3) : d).slice(0, 9);
        onChange(local ? `+998${local}` : "+998");
      }}
      className="tabular"
    />
  );
}

export function Select({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputBase} h-12 appearance-none pr-10`}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <svg
        className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-faint"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </div>
  );
}
