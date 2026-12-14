// Ko'p tillilik (i18n): tillar ro'yxati, aniqlash va formatlash funksiyalari.
// Client ham, server ham ishlatadi.
import { en } from "./ui/en";
import { kaa } from "./ui/kaa";
import { ru } from "./ui/ru";
import { uz, type Dict } from "./ui/uz";

export type { Dict };

export type Lang = "uz" | "kaa" | "ru" | "en";

export const LANGS: { code: Lang; name: string; short: string; hint: string }[] = [
  { code: "uz", name: "Oʻzbekcha", short: "UZ", hint: "Oʻzbek tili" },
  { code: "kaa", name: "Qaraqalpaqsha", short: "QQ", hint: "Qaraqalpaq tili" },
  { code: "ru", name: "Русский", short: "RU", hint: "Русский язык" },
  { code: "en", name: "English", short: "EN", hint: "English language" },
];

export const DEFAULT_LANG: Lang = "uz";
/** Mahsulot nomlari va boshqa kontent qaysi tilda kiritiladi (asosiy til) */
export const BASE_CONTENT_LANG: Lang = "uz";
export const TRANSLATABLE_LANGS: Lang[] = ["kaa", "ru", "en"];

export function isLang(x: unknown): x is Lang {
  return x === "uz" || x === "kaa" || x === "ru" || x === "en";
}

/** Telegram language_code yoki brauzer tilidan ilova tilini aniqlash */
export function detectLang(code?: string | null): Lang {
  const c = (code || "").toLowerCase().split(/[-_]/)[0];
  if (c === "uz") return "uz";
  if (c === "kaa") return "kaa";
  if (["ru", "uk", "be", "kk", "ky", "tg", "tk", "az", "hy", "ka"].includes(c)) return "ru";
  if (c === "en") return "en";
  return DEFAULT_LANG;
}

const DICTS: Record<Lang, Dict> = { uz, kaa, ru, en };

export function getDict(lang: Lang): Dict {
  return DICTS[lang] ?? uz;
}

// ---------------- Formatlash ----------------

const NBSP = " ";
const CURRENCY: Record<Lang, string> = { uz: "soʻm", kaa: "swm", ru: "сум", en: "UZS" };

export function fmtNumber(n: number, lang: Lang): string {
  const s = Math.round(Math.abs(n)).toString();
  const out = s.replace(/\B(?=(\d{3})+(?!\d))/g, lang === "en" ? "," : NBSP);
  return n < 0 ? `−${out}` : out;
}

export function currency(lang: Lang): string {
  return CURRENCY[lang];
}

export function fmtMoney(n: number, lang: Lang): string {
  return `${fmtNumber(n, lang)}${NBSP}${CURRENCY[lang]}`;
}

/** Qisqa summa: 1 250 000 -> "1,3 mln" */
export function fmtShortMoney(n: number, lang: Lang): string {
  const units: Record<Lang, [string, string, string]> = {
    uz: ["ming", "mln", "mlrd"],
    kaa: ["mıń", "mln", "mlrd"],
    ru: ["тыс.", "млн", "млрд"],
    en: ["K", "M", "B"],
  };
  const [k, m, b] = units[lang];
  const sep = lang === "en" ? "" : NBSP;
  const dec = (x: number) => {
    const v = x.toFixed(1).replace(/\.0$/, "");
    return lang === "en" ? v : v.replace(".", ",");
  };
  if (n >= 1_000_000_000) return `${dec(n / 1_000_000_000)}${sep}${b}`;
  if (n >= 1_000_000) return `${dec(n / 1_000_000)}${sep}${m}`;
  if (n >= 10_000) return `${Math.round(n / 1000)}${sep}${k}`;
  return fmtNumber(n, lang);
}

const MONTHS: Record<Lang, string[]> = {
  uz: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"],
  kaa: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentyabr", "oktyabr", "noyabr", "dekabr"],
  ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

function tashkentParts(d: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: get("hour").padStart(2, "0").replace("24", "00"),
    minute: get("minute").padStart(2, "0"),
  };
}

function datePart(p: ReturnType<typeof tashkentParts>, lang: Lang, withYear: boolean): string {
  const m = MONTHS[lang][p.month - 1];
  const y = withYear ? ` ${p.year}` : "";
  if (lang === "ru") return `${p.day} ${m}${y}`;
  if (lang === "en") return `${m} ${p.day}${withYear ? `, ${p.year}` : ""}`;
  return `${p.day}-${m}${y}`;
}

export function fmtDate(iso: string | Date, lang: Lang): string {
  const p = tashkentParts(typeof iso === "string" ? new Date(iso) : iso);
  return datePart(p, lang, p.year !== tashkentParts(new Date()).year);
}

export function fmtDateTime(iso: string | Date, lang: Lang): string {
  const p = tashkentParts(typeof iso === "string" ? new Date(iso) : iso);
  return `${datePart(p, lang, p.year !== tashkentParts(new Date()).year)}, ${p.hour}:${p.minute}`;
}

/** "2026-12-14" -> "14.12" */
export function fmtShortDay(day: string): string {
  const [, m, d] = day.split("-").map(Number);
  return `${d}.${String(m).padStart(2, "0")}`;
}

/** Ruscha ko'plik shakli: plural(5, ["товар","товара","товаров"]) */
export function ruPlural(n: number, forms: [string, string, string]): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}

/** "{amount} qoldi" kabi shablondagi {kalit}larni almashtirish (matn uchun) */
export function tpl(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ""));
}

/** Tizim sabablari ("@expired" kabi) — tanlangan tilga tarjima; oddiy matn o'zgarmaydi */
export function reasonText(raw: string | null | undefined, lang: Lang): string {
  if (!raw) return "";
  return getDict(lang).reasons[raw] ?? raw;
}
