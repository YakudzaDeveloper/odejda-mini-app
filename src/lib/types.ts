// Ilova bo'ylab umumiy (client + server) turlar.
import type { Lang } from "@/lib/i18n";

/** Kontent tarjimalari: { ru: { title: "..." }, en: {...}, kaa: {...} } */
export type I18nMap<K extends string> = Partial<Record<Lang, Partial<Record<K, string>>>>;

export type ImageAsset = {
  url: string;
  /** Kichikroq nusxa (ro'yxatlar uchun) */
  thumb?: string;
  w?: number;
  h?: number;
  /** Juda kichik xira rasm (data URL) — asosiy rasm yuklanguncha ko'rsatiladi */
  lqip?: string;
};

export type Variant = {
  id: number;
  size: string;
  stock: number;
};

export type Product = {
  id: number;
  categoryId: number | null;
  groupId: number | null;
  title: string;
  description: string;
  price: number;
  oldPrice: number | null;
  colorName: string | null;
  colorHex: string | null;
  images: ImageAsset[];
  tags: string[];
  variants: Variant[];
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  isDemo: boolean;
  sort: number;
  createdAt: string;
  i18n?: I18nMap<"title" | "description">;
};

export type Category = {
  id: number;
  name: string;
  image: ImageAsset | null;
  sort: number;
  isDemo: boolean;
  i18n?: I18nMap<"name">;
};

export type Banner = {
  id: number;
  image: ImageAsset;
  title: string;
  subtitle: string;
  /** "category:3" | "product:12" | "https://..." | null */
  link: string | null;
  isDemo: boolean;
  i18n?: I18nMap<"title" | "subtitle">;
};

export type PaymentCard = {
  number: string;
  holder: string;
  bank: string;
};

export type Settings = {
  storeName: string;
  tagline: string;
  about: string;
  logo: ImageAsset | null;
  /** 'mono' | 'telegram' | '#RRGGBB' */
  accent: string;
  phone: string;
  supportUsername: string;
  instagram: string;
  address: string;
  workingHours: string;
  mapUrl: string;
  courierEnabled: boolean;
  deliveryFee: number;
  freeDeliveryFrom: number;
  deliveryNote: string;
  pickupEnabled: boolean;
  pickupAddress: string;
  pickupNote: string;
  cards: PaymentCard[];
  paymentNote: string;
  paymentTimeoutHours: number;
  minOrder: number;
  sizeGuide: string;
  lowStockThreshold: number;
  i18n?: I18nMap<SettingsTextKey>;
};

export type SettingsTextKey =
  | "tagline"
  | "about"
  | "deliveryNote"
  | "pickupNote"
  | "paymentNote"
  | "sizeGuide"
  | "address"
  | "workingHours";

export type BotPublicInfo = {
  username: string | null;
  name: string | null;
  hasMainWebApp: boolean;
};

export type Catalog = {
  settings: Settings;
  categories: Category[];
  banners: Banner[];
  products: Product[];
  bot: BotPublicInfo;
  v: string;
};

export type OrderStatus =
  | "awaiting_payment"
  | "payment_review"
  | "confirmed"
  | "shipping"
  | "ready"
  | "completed"
  | "cancelled";

export type DeliveryType = "courier" | "pickup";

export type OrderItem = {
  productId: number;
  variantId: number;
  title: string;
  size: string;
  colorName: string | null;
  price: number;
  qty: number;
  image: string | null;
};

export type OrderEvent = {
  status: OrderStatus;
  note: string | null;
  createdAt: string;
};

export type Order = {
  id: number;
  number: number;
  userId: number;
  status: OrderStatus;
  customerName: string;
  phone: string;
  deliveryType: DeliveryType;
  address: string | null;
  location: { lat: number; lng: number } | null;
  comment: string | null;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  promoCode: string | null;
  paymentNote: string | null;
  cancelReason: string | null;
  hasReceipt: boolean;
  receiptUrl?: string | null;
  paidAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  events?: OrderEvent[];
  /** Mijoz bu buyurtmadagi mahsulotlarga qo'ygan baholar */
  myReviews?: Record<number, { rating: number; text: string }>;
  customer?: {
    username: string | null;
    firstName: string;
    lastName: string | null;
    photoUrl: string | null;
    ordersCount: number;
  };
};

export type Review = {
  id: number;
  productId: number;
  rating: number;
  text: string;
  authorName: string;
  createdAt: string;
  isHidden?: boolean;
  productTitle?: string;
  productImage?: string | null;
};

export type SessionInfo = {
  user: {
    id: number;
    firstName: string;
    lastName: string | null;
    username: string | null;
    photoUrl: string | null;
  };
  role: "owner" | "admin" | null;
  saved: {
    name: string | null;
    phone: string | null;
    address: string | null;
  };
  activeOrders: number;
  /** Foydalanuvchi tanlagan til (serverda saqlangan) */
  lang: Lang | null;
};

export type PromoCheck = {
  code: string;
  kind: "percent" | "fixed";
  value: number;
  discount: number;
};
