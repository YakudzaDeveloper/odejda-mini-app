"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight, LoaderCircle, Minus, Plus } from "lucide-react";
import { useT } from "@/lib/client/lang";
import { haptic } from "@/lib/client/tg";

export function Spinner({ className = "" }: { className?: string }) {
  return <LoaderCircle className={`size-6 animate-spin text-faint ${className}`} />;
}

export function PageSpinner() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Spinner />
    </div>
  );
}

const TONES = {
  neutral: "bg-bg2 text-muted",
  accent: "bg-accent text-accent-fg",
  success: "bg-[color-mix(in_srgb,var(--success)_14%,transparent)] text-success",
  warning: "bg-[color-mix(in_srgb,var(--warning)_16%,transparent)] text-warning",
  danger: "bg-[color-mix(in_srgb,var(--danger)_14%,transparent)] text-danger",
  info: "bg-[color-mix(in_srgb,var(--info)_14%,transparent)] text-info",
  sale: "bg-sale text-white",
};

export type Tone = keyof typeof TONES;

export function Badge({ tone = "neutral", children, className = "" }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] leading-none font-semibold whitespace-nowrap ${TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton rounded-2xl ${className}`} />;
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: ReactNode;
  title: string;
  text?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-8 py-16 text-center animate-slide-up">
      <div className="mb-5 flex size-20 items-center justify-center rounded-full bg-bg2 text-muted">{icon}</div>
      <h3 className="text-[19px] font-bold">{title}</h3>
      {text && <p className="mt-2 max-w-[300px] text-[15px] text-muted">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Switch({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={(e) => {
        e.preventDefault();
        haptic.select();
        onChange(!checked);
      }}
      className={`relative inline-flex h-[30px] w-[50px] shrink-0 items-center rounded-full transition-colors duration-200 disabled:opacity-50 ${checked ? "bg-success" : "bg-line"}`}
    >
      <span
        className={`absolute size-[26px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.2)] transition-transform duration-200 ${checked ? "translate-x-[22px]" : "translate-x-[2px]"}`}
      />
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className = "",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; badge?: number }[];
  className?: string;
}) {
  return (
    <div className={`flex gap-1 rounded-2xl bg-bg2 p-1 ${className}`}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => {
              if (!active) haptic.select();
              onChange(o.value);
            }}
            className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-[14px] font-semibold whitespace-nowrap transition-colors ${active ? "bg-card text-text shadow-[0_1px_4px_rgba(0,0,0,0.08)]" : "text-muted"}`}
          >
            {o.label}
            {!!o.badge && (
              <span className="min-w-5 rounded-full bg-danger px-1.5 text-[11px] leading-5 font-bold text-white">{o.badge}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  size = "md",
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  size?: "sm" | "md";
}) {
  const s = size === "sm" ? "size-8" : "size-9";
  const { t } = useT();
  return (
    <div className="inline-flex items-center rounded-full bg-bg2 p-0.5">
      <button
        type="button"
        aria-label={t.common.decrease}
        className={`pressable flex ${s} items-center justify-center rounded-full disabled:opacity-35`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus className="size-4" />
      </button>
      <span className="min-w-7 text-center text-[15px] font-semibold tabular">{value}</span>
      <button
        type="button"
        aria-label={t.common.increase}
        className={`pressable flex ${s} items-center justify-center rounded-full disabled:opacity-35`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

export function SectionTitle({ title, action }: { title: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 px-4">
      <h2 className="text-[19px] leading-tight font-bold tracking-[-0.01em]">{title}</h2>
      {action}
    </div>
  );
}

export function SeeAll({ href, label }: { href: string; label?: string }) {
  const { t } = useT();
  return (
    <Link href={href} className="flex items-center gap-0.5 text-[14px] font-medium text-muted pressable">
      {label ?? t.common.all}
      <ChevronRight className="size-4" />
    </Link>
  );
}

/** iOS uslubidagi guruhlangan ro'yxat */
export function List({ title, footer, children, className = "" }: { title?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      {title && <h3 className="mb-2 px-5 text-[13px] font-semibold tracking-wide text-muted uppercase">{title}</h3>}
      <div className="mx-4 overflow-hidden rounded-2xl bg-bg2">{children}</div>
      {footer && <p className="mt-2 px-5 text-[13px] text-faint">{footer}</p>}
    </section>
  );
}

export function ListItem({
  icon,
  title,
  subtitle,
  value,
  href,
  onClick,
  chevron = true,
  danger,
  right,
}: {
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  value?: ReactNode;
  href?: string;
  onClick?: () => void;
  chevron?: boolean;
  danger?: boolean;
  right?: ReactNode;
}) {
  const inner = (
    <div className="flex min-h-[52px] items-center gap-3 px-4 py-2.5">
      {icon && (
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-[10px] ${danger ? "text-danger" : "text-text"} bg-card`}>
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className={`truncate text-[15px] font-medium ${danger ? "text-danger" : ""}`}>{title}</div>
        {subtitle && <div className="mt-0.5 truncate text-[13px] text-muted">{subtitle}</div>}
      </div>
      {value != null && <div className="shrink-0 text-[15px] text-muted">{value}</div>}
      {right}
      {chevron && (href || onClick) && <ChevronRight className="size-[18px] shrink-0 text-faint" />}
    </div>
  );
  const cls = "block w-full text-left border-b border-line last:border-b-0 active:bg-[var(--accent-soft)] transition-colors";
  if (href)
    return (
      <Link href={href} className={cls}>
        {inner}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cls}>
        {inner}
      </button>
    );
  return <div className={cls}>{inner}</div>;
}

export function Chip({
  active,
  children,
  onClick,
  disabled,
  className = "",
}: {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        haptic.select();
        onClick?.();
      }}
      className={`pressable inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-[14px] font-medium whitespace-nowrap transition-colors disabled:opacity-40 ${active ? "bg-accent text-accent-fg" : "bg-bg2 text-text"} ${className}`}
    >
      {children}
    </button>
  );
}

export function Price({
  value,
  old,
  size = "md",
  className = "",
}: {
  value: number;
  old?: number | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const main = size === "lg" ? "text-[24px]" : size === "sm" ? "text-[15px]" : "text-[16px]";
  const oldCls = size === "lg" ? "text-[15px]" : "text-[13px]";
  const onSale = !!old && old > value;
  const { money } = useT();
  return (
    <div className={`flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${className}`}>
      <span className={`${main} font-bold tracking-[-0.01em] tabular ${onSale ? "text-sale" : ""}`}>{money(value)}</span>
      {onSale && <span className={`${oldCls} text-faint line-through tabular`}>{money(old!)}</span>}
    </div>
  );
}

export function Avatar({ src, name, size = 44 }: { src?: string | null; name: string; size?: number }) {
  const initials = name
    .split(" ")
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-bg2 font-semibold text-muted"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        initials || "?"
      )}
    </span>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-bg2 p-4 ${className}`}>{children}</div>;
}

export function Row({ label, value, strong }: { label: ReactNode; value: ReactNode; strong?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-4 py-1 ${strong ? "text-[17px] font-bold" : "text-[15px]"}`}>
      <span className={strong ? "" : "text-muted"}>{label}</span>
      <span className="text-right tabular">{value}</span>
    </div>
  );
}

export function StarRating({ value, size = 14 }: { value: number; size?: number }) {
  const { t } = useT();
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={t.common.stars(value)}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i + 1));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <svg viewBox="0 0 24 24" width={size} height={size} className="absolute inset-0 text-line">
              <path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" />
            </svg>
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <svg viewBox="0 0 24 24" width={size} height={size} className="text-[#f5a524]">
                <path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" />
              </svg>
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function InstagramIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" />
    </svg>
  );
}

export function TelegramIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M21.9 4.6 18.7 19.7c-.2 1-.9 1.3-1.7.8l-4.9-3.6-2.3 2.3c-.3.3-.5.5-1 .5l.3-5 9.2-8.3c.4-.4-.1-.6-.6-.2L6.3 13.4l-4.9-1.5c-1-.3-1.1-1 .2-1.6L20.6 3c.9-.3 1.6.2 1.3 1.6z" />
    </svg>
  );
}
