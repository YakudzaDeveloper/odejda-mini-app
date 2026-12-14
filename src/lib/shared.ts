// Client va server uchun umumiy yordamchi funksiyalar va standart qiymatlar.
import type { OrderStatus, Product, Settings } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  storeName: "Odejda",
  tagline: "Zamonaviy kiyimlar doʻkoni",
  about: "",
  logo: null,
  accent: "mono",
  phone: "",
  supportUsername: "",
  instagram: "",
  address: "",
  workingHours: "10:00 – 21:00",
  mapUrl: "",
  courierEnabled: true,
  deliveryFee: 30000,
  freeDeliveryFrom: 500000,
  deliveryNote: "Shahar boʻylab 1–2 kun ichida yetkazamiz",
  pickupEnabled: true,
  pickupAddress: "",
  pickupNote: "",
  cards: [],
  paymentNote: "",
  paymentTimeoutHours: 24,
  minOrder: 0,
  sizeGuide:
    "XS — 42 (koʻkrak 84–88 sm)\nS — 44 (88–92 sm)\nM — 46 (92–96 sm)\nL — 48 (96–100 sm)\nXL — 50 (100–104 sm)\nXXL — 52 (104–108 sm)",
  lowStockThreshold: 3,
};

export const SIZE_PRESETS: { label: string; sizes: string[] }[] = [
  { label: "Kiyim", sizes: ["XS", "S", "M", "L", "XL", "XXL"] },
  { label: "Shim", sizes: ["28", "29", "30", "31", "32", "33", "34", "36"] },
  { label: "Poyabzal", sizes: ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45"] },
  { label: "Bolalar", sizes: ["92", "98", "104", "110", "116", "122", "128", "134"] },
];

export const COLOR_PRESETS: { name: string; hex: string }[] = [
  { name: "Qora", hex: "#111111" },
  { name: "Oq", hex: "#F5F5F4" },
  { name: "Kulrang", hex: "#9CA3AF" },
  { name: "Bej", hex: "#D8C3A5" },
  { name: "Jigarrang", hex: "#7C4A2D" },
  { name: "Toʻq koʻk", hex: "#1E3A5F" },
  { name: "Koʻk", hex: "#3B82F6" },
  { name: "Yashil", hex: "#3F6B4A" },
  { name: "Zaytun", hex: "#6B6B3A" },
  { name: "Qizil", hex: "#C0392B" },
  { name: "Bordo", hex: "#7B1E2B" },
  { name: "Pushti", hex: "#F2A7B8" },
  { name: "Sariq", hex: "#F2C94C" },
  { name: "Siyohrang", hex: "#7E57C2" },
];

export const ACCENT_PRESETS: { id: string; name: string; color: string }[] = [
  { id: "mono", name: "Qora-oq", color: "#111111" },
  { id: "telegram", name: "Telegram", color: "#2AABEE" },
  { id: "#B8875B", name: "Karamel", color: "#B8875B" },
  { id: "#7B1E2B", name: "Bordo", color: "#7B1E2B" },
  { id: "#2F5D50", name: "Zumrad", color: "#2F5D50" },
  { id: "#1E3A5F", name: "Navy", color: "#1E3A5F" },
  { id: "#D9467A", name: "Malina", color: "#D9467A" },
  { id: "#E86A33", name: "Apelsin", color: "#E86A33" },
];

const NBSP = " ";

/** 1250000 -> "1 250 000" */
export function formatNumber(n: number): string {
  const s = Math.round(Math.abs(n)).toString();
  const out = s.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return n < 0 ? "−" + out : out;
}

/** 1250000 -> "1 250 000 soʻm" */
export function formatMoney(n: number): string {
  return `${formatNumber(n)}${NBSP}soʻm`;
}

export function discountPercent(price: number, oldPrice: number | null): number {
  if (!oldPrice || oldPrice <= price) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}

const MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];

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

/** "14-dekabr, 18:30" (Toshkent vaqti bilan) */
export function formatDateTime(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const p = tashkentParts(d);
  const now = tashkentParts(new Date());
  const year = p.year !== now.year ? ` ${p.year}` : "";
  return `${p.day}-${MONTHS[p.month - 1]}${year}, ${p.hour}:${p.minute}`;
}

/** "14-dekabr" */
export function formatDate(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const p = tashkentParts(d);
  const now = tashkentParts(new Date());
  const year = p.year !== now.year ? ` ${p.year}` : "";
  return `${p.day}-${MONTHS[p.month - 1]}${year}`;
}

export function formatShortDay(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d}.${String(m).padStart(2, "0")}`;
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: "Toʻlov kutilmoqda",
  payment_review: "Chek tekshirilmoqda",
  confirmed: "Tasdiqlandi",
  shipping: "Yoʻlda",
  ready: "Olib ketishga tayyor",
  completed: "Yakunlandi",
  cancelled: "Bekor qilindi",
};

export const STATUS_EMOJI: Record<OrderStatus, string> = {
  awaiting_payment: "⏳",
  payment_review: "🧾",
  confirmed: "✅",
  shipping: "🚚",
  ready: "🏬",
  completed: "🎉",
  cancelled: "❌",
};

export const STATUS_TONE: Record<OrderStatus, "warning" | "info" | "success" | "danger" | "neutral"> = {
  awaiting_payment: "warning",
  payment_review: "info",
  confirmed: "success",
  shipping: "info",
  ready: "info",
  completed: "neutral",
  cancelled: "danger",
};

export const ACTIVE_STATUSES: OrderStatus[] = [
  "awaiting_payment",
  "payment_review",
  "confirmed",
  "shipping",
  "ready",
];

export const PAID_STATUSES: OrderStatus[] = ["confirmed", "shipping", "ready", "completed"];

/** Qidiruv uchun matnni normallashtirish: kichik harf, apostroflarni birxillashtirish */
export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ʻʼ’‘`´']/g, "'")
    .replace(/ё/g, "е")
    .replace(/\s+/g, " ")
    .trim();
}

export function totalStock(p: Pick<Product, "variants">): number {
  return p.variants.reduce((s, v) => s + Math.max(0, v.stock), 0);
}

export function isSoldOut(p: Pick<Product, "variants">): boolean {
  return totalStock(p) <= 0;
}

/** +998901234567 -> "+998 90 123 45 67" */
export function formatPhone(raw: string): string {
  const d = raw.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("998")) {
    return `+998 ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10, 12)}`;
  }
  return raw;
}

/** Telefonni +998XXXXXXXXX ko'rinishiga keltiradi; noto'g'ri bo'lsa null */
export function normalizePhone(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (d.length === 9) d = "998" + d;
  if (d.length === 12 && d.startsWith("998")) return "+" + d;
  if (d.length >= 10 && d.length <= 15) return "+" + d;
  return null;
}

/** Karta raqamini "8600 1234 5678 9012" ko'rinishida */
export function formatCard(num: string): string {
  return num
    .replace(/\D/g, "")
    .replace(/(\d{4})(?=\d)/g, "$1 ")
    .trim();
}

export function pluralItems(n: number): string {
  return `${n} ta`;
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function computeDelivery(
  settings: Pick<Settings, "deliveryFee" | "freeDeliveryFrom">,
  type: "courier" | "pickup",
  amountAfterDiscount: number,
): number {
  if (type !== "courier") return 0;
  if (settings.freeDeliveryFrom > 0 && amountAfterDiscount >= settings.freeDeliveryFrom) return 0;
  return Math.max(0, settings.deliveryFee);
}

export function calcPromoDiscount(kind: "percent" | "fixed", value: number, subtotal: number): number {
  if (subtotal <= 0) return 0;
  const raw = kind === "percent" ? Math.floor((subtotal * Math.min(100, value)) / 100) : value;
  return Math.max(0, Math.min(subtotal, raw));
}
