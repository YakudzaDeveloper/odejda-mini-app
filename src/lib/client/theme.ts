"use client";

import { tg } from "./tg";

type Palette = Record<
  "bg" | "bg2" | "card" | "text" | "muted" | "faint" | "line" | "accent" | "accent-fg" | "accent-soft" | "overlay",
  string
>;

const LIGHT: Palette = {
  bg: "#ffffff",
  bg2: "#f4f4f5",
  card: "#ffffff",
  text: "#0a0a0a",
  muted: "#6b6b70",
  faint: "#a1a1aa",
  line: "#e7e7ea",
  accent: "#0a0a0a",
  "accent-fg": "#ffffff",
  "accent-soft": "rgba(10,10,10,0.06)",
  overlay: "rgba(0,0,0,0.45)",
};

const DARK: Palette = {
  bg: "#0b0b0c",
  bg2: "#19191c",
  card: "#141416",
  text: "#f4f4f5",
  muted: "#a1a1aa",
  faint: "#6e6e76",
  line: "#2a2a2f",
  accent: "#f4f4f5",
  "accent-fg": "#0b0b0c",
  "accent-soft": "rgba(244,244,245,0.08)",
  overlay: "rgba(0,0,0,0.6)",
};

function hexToRgb(hex: string): [number, number, number] | null {
  const m = hex.replace("#", "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return null;
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

function luminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0.5;
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function readableOn(hex: string): string {
  return luminance(hex) > 0.45 ? "#0a0a0a" : "#ffffff";
}

function alpha(hex: string, a: number): string {
  const rgb = hexToRgb(hex);
  return rgb ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})` : hex;
}

export function currentScheme(): "light" | "dark" {
  const w = tg();
  if (w && w.platform !== "unknown") return w.colorScheme === "dark" ? "dark" : "light";
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
  return "light";
}

export function buildPalette(accentSetting: string, scheme: "light" | "dark"): Palette {
  const base = { ...(scheme === "dark" ? DARK : LIGHT) };
  const w = tg();
  if (accentSetting === "telegram") {
    const t = w?.themeParams ?? {};
    const accent = t.button_color || "#2aabee";
    return {
      ...base,
      bg: t.bg_color || base.bg,
      bg2: t.secondary_bg_color || base.bg2,
      card: t.section_bg_color || t.bg_color || base.card,
      text: t.text_color || base.text,
      muted: t.hint_color || base.muted,
      faint: t.subtitle_text_color || base.faint,
      line: t.section_separator_color || base.line,
      accent,
      "accent-fg": t.button_text_color || readableOn(accent),
      "accent-soft": alpha(accent, 0.12),
    };
  }
  if (/^#[0-9a-f]{6}$/i.test(accentSetting)) {
    let accent = accentSetting;
    // Juda to'q rang qorong'i rejimda ko'rinmay qolmasligi uchun biroz ochamiz
    if (scheme === "dark" && luminance(accent) < 0.04) accent = "#e8e8ea";
    return { ...base, accent, "accent-fg": readableOn(accent), "accent-soft": alpha(accent, scheme === "dark" ? 0.18 : 0.1) };
  }
  return base;
}

export function applyTheme(accentSetting: string) {
  if (typeof document === "undefined") return;
  const scheme = currentScheme();
  const p = buildPalette(accentSetting, scheme);
  const root = document.documentElement;
  for (const [k, v] of Object.entries(p)) root.style.setProperty(`--${k}`, v);
  root.dataset.scheme = scheme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", p.bg);
  const w = tg();
  if (w && w.platform !== "unknown") {
    try {
      if (w.isVersionAtLeast("6.1")) {
        w.setHeaderColor(p.bg);
        w.setBackgroundColor(p.bg);
      }
      if (w.isVersionAtLeast("7.10")) w.setBottomBarColor?.(p.bg);
    } catch {
      // eski versiyalar
    }
  }
  try {
    localStorage.setItem("odejda:accent", accentSetting);
  } catch {
    // e'tiborsiz
  }
  window.dispatchEvent(new Event("odejda:theme"));
  return p;
}

export function savedAccent(): string {
  try {
    return localStorage.getItem("odejda:accent") || "mono";
  } catch {
    return "mono";
  }
}

export function cssVar(name: string): string {
  if (typeof document === "undefined") return "";
  return getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
}
