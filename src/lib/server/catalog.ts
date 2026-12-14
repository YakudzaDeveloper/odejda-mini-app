import "server-only";
import type { Banner, Catalog, Category, I18nMap, ImageAsset, Product, Variant } from "@/lib/types";
import { q } from "./db";
import { getBotConfig, getCatalogVersion, getSettings } from "./config";

export type ProductRow = {
  id: number;
  category_id: number | null;
  group_id: number | null;
  title: string;
  description: string;
  price: number;
  old_price: number | null;
  color_name: string | null;
  color_hex: string | null;
  images: ImageAsset[];
  tags: string[];
  is_active: boolean;
  is_demo: boolean;
  sort: number;
  rating_avg: number;
  rating_count: number;
  sold_count: number;
  created_at: Date;
  updated_at: Date;
  variants: Variant[] | null;
  i18n: I18nMap<"title" | "description"> | null;
};

export const PRODUCT_SELECT = `
  SELECT p.*,
    COALESCE((
      SELECT json_agg(json_build_object('id', v.id, 'size', v.size, 'stock', v.stock) ORDER BY v.sort, v.id)
      FROM product_variants v WHERE v.product_id = p.id
    ), '[]'::json) AS variants
  FROM products p`;

export function mapProduct(r: ProductRow): Product {
  return {
    id: r.id,
    categoryId: r.category_id,
    groupId: r.group_id,
    title: r.title,
    description: r.description,
    price: Number(r.price),
    oldPrice: r.old_price != null ? Number(r.old_price) : null,
    colorName: r.color_name,
    colorHex: r.color_hex,
    images: Array.isArray(r.images) ? r.images : [],
    tags: r.tags ?? [],
    variants: (r.variants ?? []).map((v) => ({ id: v.id, size: v.size, stock: Number(v.stock) })),
    ratingAvg: Number(r.rating_avg) || 0,
    ratingCount: r.rating_count || 0,
    soldCount: r.sold_count || 0,
    isDemo: !!r.is_demo,
    sort: r.sort ?? 0,
    createdAt: new Date(r.created_at).toISOString(),
    i18n: r.i18n ?? {},
  };
}

type CategoryRow = {
  id: number;
  name: string;
  image: ImageAsset | null;
  sort: number;
  is_active: boolean;
  is_demo: boolean;
  i18n: I18nMap<"name"> | null;
};
type BannerRow = {
  id: number;
  image: ImageAsset;
  title: string;
  subtitle: string;
  link: string | null;
  is_demo: boolean;
  i18n: I18nMap<"title" | "subtitle"> | null;
};

export function mapCategory(r: CategoryRow): Category {
  return { id: r.id, name: r.name, image: r.image, sort: r.sort, isDemo: !!r.is_demo, i18n: r.i18n ?? {} };
}

export function mapBanner(r: BannerRow): Banner {
  return {
    id: r.id,
    image: r.image,
    title: r.title,
    subtitle: r.subtitle,
    link: r.link,
    isDemo: !!r.is_demo,
    i18n: r.i18n ?? {},
  };
}

let memo: { version: string; json: string; at: number } | null = null;

/** Do'kon katalogi (JSON matn ko'rinishida) — versiya o'zgarmaguncha xotirada saqlanadi */
export async function getCatalogJson(): Promise<{ json: string; version: string }> {
  const version = await getCatalogVersion();
  if (memo && memo.version === version && Date.now() - memo.at < 5 * 60_000) {
    return { json: memo.json, version };
  }
  const [settings, bot, categories, banners, products] = await Promise.all([
    getSettings(true),
    getBotConfig(true),
    q<CategoryRow>("SELECT * FROM categories WHERE is_active ORDER BY sort, id"),
    q<BannerRow>("SELECT * FROM banners WHERE is_active ORDER BY sort, id"),
    q<ProductRow>(`${PRODUCT_SELECT} WHERE p.is_active ORDER BY p.sort DESC, p.created_at DESC`),
  ]);
  const catalog: Catalog = {
    settings,
    categories: categories.map(mapCategory),
    banners: banners.map(mapBanner),
    products: products.map(mapProduct),
    bot: {
      username: bot?.username ?? null,
      name: bot?.name ?? null,
      hasMainWebApp: !!bot?.hasMainWebApp,
    },
    v: version,
  };
  const json = JSON.stringify(catalog);
  memo = { version, json, at: Date.now() };
  return { json, version };
}
