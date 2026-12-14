import "server-only";
import { z } from "zod";
import { PAID_STATUSES } from "@/lib/shared";
import type { I18nMap, ImageAsset } from "@/lib/types";
import { TRANSLATABLE_LANGS } from "@/lib/i18n";
import { q, q1, tx } from "./db";
import { bumpCatalogVersion } from "./config";
import { errors } from "./errors";
import { PRODUCT_SELECT, type ProductRow, mapProduct } from "./catalog";
import { deleteImages } from "./storage";

export const ImageSchema = z.object({
  url: z.string().min(1).max(1000),
  thumb: z.string().min(1).max(1000).optional(),
  w: z.number().int().positive().max(20000).optional(),
  h: z.number().int().positive().max(20000).optional(),
  lqip: z.string().max(4000).optional(),
});

const money = z.number().int().min(0).max(1_000_000_000);

/** Tarjimalar: { ru: { title: "..." } } — faqat ruxsat etilgan tillar/kalitlar, bo'sh qiymatlarsiz */
export const I18nRaw = z.record(z.string(), z.record(z.string(), z.string().max(5000))).optional();

export function cleanI18n<K extends string>(raw: unknown, keys: readonly K[], max = 4000): I18nMap<K> {
  const out: I18nMap<K> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const lang of TRANSLATABLE_LANGS) {
    const src = (raw as Record<string, Record<string, unknown>>)[lang];
    if (!src || typeof src !== "object") continue;
    const entry: Partial<Record<K, string>> = {};
    for (const k of keys) {
      const v = typeof src[k] === "string" ? (src[k] as string).trim().slice(0, max) : "";
      if (v) entry[k] = v;
    }
    if (Object.keys(entry).length) out[lang] = entry;
  }
  return out;
}

export const ProductInputSchema = z.object({
  title: z.string().trim().min(2, "productTitleRequired").max(140),
  description: z.string().trim().max(4000).default(""),
  categoryId: z.number().int().positive().nullable().default(null),
  price: money,
  oldPrice: money.nullable().default(null),
  colorName: z.string().trim().max(40).nullable().default(null),
  colorHex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .default(null),
  images: z.array(ImageSchema).max(12).default([]),
  tags: z.array(z.enum(["new", "hit"])).max(4).default([]),
  isActive: z.boolean().default(true),
  i18n: I18nRaw,
  variants: z
    .array(
      z.object({
        id: z.number().int().positive().optional(),
        size: z.string().trim().max(24),
        stock: z.number().int().min(0).max(100000),
      }),
    )
    .max(40)
    .default([]),
});

export type ProductInput = z.infer<typeof ProductInputSchema>;

const urlsOf = (imgs: ImageAsset[] | null | undefined) =>
  (imgs ?? []).flatMap((i) => [i.url, i.thumb].filter((u): u is string => !!u));

function cleanVariants(variants: ProductInput["variants"]) {
  const seen = new Set<string>();
  const out: { size: string; stock: number }[] = [];
  for (const v of variants) {
    const key = v.size.trim().toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ size: v.size.trim(), stock: v.stock });
  }
  if (!out.length) out.push({ size: "", stock: 0 });
  return out;
}

export async function getAdminProduct(id: number) {
  const row = await q1<ProductRow & { is_active: boolean }>(`${PRODUCT_SELECT} WHERE p.id = $1`, [id]);
  if (!row) throw errors.notFound("product");
  return { ...mapProduct(row), isActive: row.is_active };
}

export async function listAdminProducts() {
  const rows = await q<ProductRow>(`${PRODUCT_SELECT} ORDER BY p.is_demo, p.sort DESC, p.created_at DESC`);
  return rows.map((r) => ({ ...mapProduct(r), isActive: r.is_active }));
}

async function syncVariants(t: { q: typeof q }, productId: number, variants: { size: string; stock: number }[]) {
  const sizes = variants.map((v) => v.size);
  await t.q("DELETE FROM product_variants WHERE product_id = $1 AND NOT (size = ANY($2::text[]))", [productId, sizes]);
  for (let i = 0; i < variants.length; i++) {
    const v = variants[i];
    await t.q(
      `INSERT INTO product_variants (product_id, size, stock, sort) VALUES ($1, $2, $3, $4)
       ON CONFLICT (product_id, size) DO UPDATE SET stock = EXCLUDED.stock, sort = EXCLUDED.sort`,
      [productId, v.size, v.stock, i],
    );
  }
}

export async function createProduct(input: ProductInput, extra: { groupId?: number | null } = {}) {
  const variants = cleanVariants(input.variants);
  const id = await tx(async (t) => {
    const row = await t.q1<{ id: number }>(
      `INSERT INTO products (category_id, group_id, title, description, price, old_price, color_name, color_hex, images, tags, is_active, i18n, sort)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::text[], $11, $12::jsonb,
               COALESCE((SELECT max(sort) + 1 FROM products), 0))
       RETURNING id`,
      [
        input.categoryId,
        extra.groupId ?? null,
        input.title,
        input.description,
        input.price,
        input.oldPrice && input.oldPrice > input.price ? input.oldPrice : null,
        input.colorName || null,
        input.colorHex || null,
        JSON.stringify(input.images),
        input.tags,
        input.isActive,
        JSON.stringify(cleanI18n(input.i18n, ["title", "description"] as const)),
      ],
    );
    if (!row) throw new Error("Mahsulot yaratilmadi");
    await syncVariants({ q: t.q as typeof q }, row.id, variants);
    // Haqiqiy mahsulot namuna kategoriyaga qo'shilsa — kategoriya ham haqiqiyga aylanadi
    if (input.categoryId) await t.q("UPDATE categories SET is_demo = false WHERE id = $1 AND is_demo", [input.categoryId]);
    return row.id;
  });
  await bumpCatalogVersion();
  return getAdminProduct(id);
}

export async function updateProduct(id: number, input: ProductInput) {
  const variants = cleanVariants(input.variants);
  const prev = await q1<{ images: ImageAsset[] }>("SELECT images FROM products WHERE id = $1", [id]);
  if (!prev) throw errors.notFound("product");
  await tx(async (t) => {
    await t.q(
      `UPDATE products SET category_id = $2, title = $3, description = $4, price = $5, old_price = $6,
         color_name = $7, color_hex = $8, images = $9::jsonb, tags = $10::text[], is_active = $11, is_demo = false,
         i18n = $12::jsonb, updated_at = now()
       WHERE id = $1`,
      [
        id,
        input.categoryId,
        input.title,
        input.description,
        input.price,
        input.oldPrice && input.oldPrice > input.price ? input.oldPrice : null,
        input.colorName || null,
        input.colorHex || null,
        JSON.stringify(input.images),
        input.tags,
        input.isActive,
        JSON.stringify(cleanI18n(input.i18n, ["title", "description"] as const)),
      ],
    );
    await syncVariants({ q: t.q as typeof q }, id, variants);
    if (input.categoryId) await t.q("UPDATE categories SET is_demo = false WHERE id = $1 AND is_demo", [input.categoryId]);
  });
  const kept = new Set(urlsOf(input.images));
  const removed = urlsOf(prev.images).filter((u) => !kept.has(u));
  if (removed.length) await deleteImages(removed);
  await bumpCatalogVersion();
  return getAdminProduct(id);
}

export async function deleteProduct(id: number) {
  const prev = await q1<{ images: ImageAsset[]; group_id: number | null }>(
    "SELECT images, group_id FROM products WHERE id = $1",
    [id],
  );
  if (!prev) throw errors.notFound("product");
  await q("DELETE FROM products WHERE id = $1", [id]);
  await deleteImages(urlsOf(prev.images));
  await bumpCatalogVersion();
}

/** Mahsulotning boshqa rangdagi nusxasini yaratish (bir guruhga bog'lanadi) */
export async function duplicateAsColor(id: number) {
  const src = await getAdminProduct(id);
  const groupId = src.groupId ?? src.id;
  if (!src.groupId) await q("UPDATE products SET group_id = $1 WHERE id = $1", [src.id]);
  return createProduct(
    {
      title: src.title,
      description: src.description,
      categoryId: src.categoryId,
      price: src.price,
      oldPrice: src.oldPrice,
      colorName: null,
      colorHex: null,
      images: [],
      tags: src.tags.filter((t): t is "new" | "hit" => t === "new" || t === "hit"),
      isActive: false,
      i18n: src.i18n as Record<string, Record<string, string>> | undefined,
      variants: src.variants.map((v) => ({ size: v.size, stock: 0 })),
    },
    { groupId },
  );
}

export async function moveProductToTop(id: number) {
  await q("UPDATE products SET sort = COALESCE((SELECT max(sort) + 1 FROM products), 0) WHERE id = $1", [id]);
  await bumpCatalogVersion();
}

export async function deleteDemoData() {
  const images = await q<{ images: ImageAsset[] }>("SELECT images FROM products WHERE is_demo");
  await tx(async (t) => {
    await t.q("DELETE FROM products WHERE is_demo");
    await t.q("DELETE FROM categories WHERE is_demo AND NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id = categories.id)");
    await t.q("DELETE FROM banners WHERE is_demo");
  });
  await deleteImages(images.flatMap((r) => urlsOf(r.images)).filter((u) => !u.startsWith("/demo/")));
  await bumpCatalogVersion();
}

// ---------------- Kategoriyalar ----------------

export const CategoryInputSchema = z.object({
  name: z.string().trim().min(1, "categoryNameRequired").max(60),
  image: ImageSchema.nullable().default(null),
  isActive: z.boolean().default(true),
  i18n: I18nRaw,
});

export async function listAdminCategories() {
  return q<{
    id: number;
    name: string;
    image: ImageAsset | null;
    sort: number;
    is_active: boolean;
    is_demo: boolean;
    products: number;
    i18n: I18nMap<"name"> | null;
  }>(
    `SELECT c.*, (SELECT count(*)::int FROM products p WHERE p.category_id = c.id) AS products
     FROM categories c ORDER BY c.sort, c.id`,
  );
}

// ---------------- Statistika ----------------

export async function getStats(days: number) {
  const paid = PAID_STATUSES;
  const [daily, totals, today, statusCounts, top, customers, pending] = await Promise.all([
    q<{ day: string; revenue: number; orders: number }>(
      `WITH d AS (
         SELECT generate_series(
           (now() AT TIME ZONE 'Asia/Tashkent')::date - ($1::int - 1),
           (now() AT TIME ZONE 'Asia/Tashkent')::date, interval '1 day')::date AS day
       )
       SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
         COALESCE(sum(o.total) FILTER (WHERE o.status = ANY($2::text[])), 0)::bigint AS revenue,
         count(o.id) FILTER (WHERE o.status <> 'cancelled')::int AS orders
       FROM d LEFT JOIN orders o ON (o.created_at AT TIME ZONE 'Asia/Tashkent')::date = d.day
       GROUP BY d.day ORDER BY d.day`,
      [days, paid],
    ),
    q1<{ revenue: number; orders: number; paid_orders: number; customers: number }>(
      `SELECT COALESCE(sum(total) FILTER (WHERE status = ANY($2::text[])), 0)::bigint AS revenue,
         count(*) FILTER (WHERE status <> 'cancelled')::int AS orders,
         count(*) FILTER (WHERE status = ANY($2::text[]))::int AS paid_orders,
         count(DISTINCT user_id) FILTER (WHERE status <> 'cancelled')::int AS customers
       FROM orders WHERE created_at >= now() - ($1::int || ' days')::interval`,
      [days, paid],
    ),
    q1<{ revenue: number; orders: number }>(
      `SELECT COALESCE(sum(total) FILTER (WHERE status = ANY($1::text[])), 0)::bigint AS revenue,
         count(*) FILTER (WHERE status <> 'cancelled')::int AS orders
       FROM orders WHERE (created_at AT TIME ZONE 'Asia/Tashkent')::date = (now() AT TIME ZONE 'Asia/Tashkent')::date`,
      [paid],
    ),
    q<{ status: string; n: number }>("SELECT status, count(*)::int AS n FROM orders GROUP BY status"),
    q<{ product_id: number; title: string; image: string | null; qty: number; revenue: number }>(
      `SELECT (i->>'productId')::int AS product_id, max(i->>'title') AS title, max(i->>'image') AS image,
         sum((i->>'qty')::int)::int AS qty, sum((i->>'qty')::int * (i->>'price')::bigint)::bigint AS revenue
       FROM orders o, jsonb_array_elements(o.items) i
       WHERE o.status = ANY($2::text[]) AND o.created_at >= now() - ($1::int || ' days')::interval
       GROUP BY 1 ORDER BY qty DESC, revenue DESC LIMIT 5`,
      [days, paid],
    ),
    q1<{ total: number; new_users: number; subscribers: number }>(
      `SELECT count(*)::int AS total,
         count(*) FILTER (WHERE created_at >= now() - ($1::int || ' days')::interval)::int AS new_users,
         count(*) FILTER (WHERE (bot_started OR allows_write) AND NOT is_blocked)::int AS subscribers
       FROM users`,
      [days],
    ),
    q1<{ awaiting: number; review: number; to_ship: number }>(
      `SELECT count(*) FILTER (WHERE status = 'awaiting_payment')::int AS awaiting,
         count(*) FILTER (WHERE status = 'payment_review')::int AS review,
         count(*) FILTER (WHERE status IN ('confirmed', 'shipping', 'ready'))::int AS to_ship
       FROM orders`,
    ),
  ]);
  const revenue = Number(totals?.revenue ?? 0);
  const paidOrders = totals?.paid_orders ?? 0;
  return {
    days,
    daily: daily.map((d) => ({ day: d.day, revenue: Number(d.revenue), orders: d.orders })),
    revenue,
    orders: totals?.orders ?? 0,
    avgOrder: paidOrders ? Math.round(revenue / paidOrders) : 0,
    buyers: totals?.customers ?? 0,
    today: { revenue: Number(today?.revenue ?? 0), orders: today?.orders ?? 0 },
    statusCounts: Object.fromEntries(statusCounts.map((s) => [s.status, s.n])),
    topProducts: top.map((t) => ({ ...t, revenue: Number(t.revenue) })),
    users: { total: customers?.total ?? 0, newUsers: customers?.new_users ?? 0, subscribers: customers?.subscribers ?? 0 },
    pending: { awaiting: pending?.awaiting ?? 0, review: pending?.review ?? 0, toShip: pending?.to_ship ?? 0 },
  };
}

export async function recomputeProductRating(productId: number) {
  await q(
    `UPDATE products SET
       rating_avg = COALESCE((SELECT round(avg(rating)::numeric, 2) FROM reviews WHERE product_id = $1 AND NOT is_hidden), 0),
       rating_count = (SELECT count(*)::int FROM reviews WHERE product_id = $1 AND NOT is_hidden)
     WHERE id = $1`,
    [productId],
  );
  await bumpCatalogVersion();
}
