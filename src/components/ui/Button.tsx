"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline" | "soft";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-accent text-accent-fg",
  secondary: "bg-bg2 text-text",
  soft: "bg-accent-soft text-text",
  ghost: "bg-transparent text-text",
  outline: "bg-transparent text-text border border-line",
  danger: "bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] text-danger",
};

const SIZES: Record<Size, string> = {
  sm: "h-9 px-3.5 text-[14px] rounded-xl gap-1.5",
  md: "h-11 px-4 text-[15px] rounded-2xl gap-2",
  lg: "h-[52px] px-5 text-[16px] rounded-2xl gap-2",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  block?: boolean;
  icon?: ReactNode;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, block, icon, className = "", children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={`pressable inline-flex items-center justify-center font-semibold whitespace-nowrap disabled:opacity-45 ${VARIANTS[variant]} ${SIZES[size]} ${block ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {loading ? <LoaderCircle className="size-[18px] animate-spin" /> : icon}
      {children}
    </button>
  );
});

export function IconButton({
  className = "",
  children,
  label,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={`pressable inline-flex size-10 items-center justify-center rounded-full ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
