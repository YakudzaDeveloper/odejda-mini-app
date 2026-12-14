import "server-only";
import { z } from "zod";
import {
  ACTIVE_STATUSES,
  PAID_STATUSES,
  STATUS_LABELS,
  calcPromoDiscount,
  computeDelivery,
  formatMoney,
  normalizePhone,
} from "@/lib/shared";
import type { DeliveryType, Order, OrderItem, OrderStatus, PromoCheck } from "@/lib/types";
import { q, q1, tx, type Tx } from "./db";
import { bumpCatalogVersion, getSettings } from "./config";
import { errors } from "./errors";
import { signFileUrl } from "./crypto";
import type { Role } from "./auth";

export type ReceiptInfo = {
  tgFileId?: string | null;
  fileId?: string | null;
  via: "app" | "chat" | "admin";
  at: string;
};

export type AdminMessage = { chatId: number; messageId: number; kind: "order" | "receipt" };

export type OrderRow = {
  id: number;
  number: number;
  user_id: number;
  status: OrderStatus;
  customer_name: string;
  phone: string;
  delivery_type: DeliveryType;
  address: string | null;
  location: { lat: number; lng: number } | null;
  comment: string | null;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  delivery_fee: number;
  total: number;
  promo_code: string | null;
  payment_method: string;
  receipt: ReceiptInfo | null;
  payment_note: string | null;
  cancel_reason: string | null;
  paid_at: Date | null;
  completed_at: Date | null;
  admin_messages: AdminMessage[];
  stock_released: boolean;
  created_at: Date;
  updated_at: Date;
};

const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null);

export function receiptUrl(r: ReceiptInfo | null): string | null {
  if (!r) return null;
  if (r.fileId) return signFileUrl(`/api/files/${r.fileId}`, 6 * 3600);
  if (r.tgFileId) return signFileUrl(`/api/files/tg/${encodeURIComponent(r.tgFileId)}`, 6 * 3600);
  return null;
}

export function mapOrder(r: OrderRow, opts: { admin?: boolean } = {}): Order {
  return {
    id: r.id,
    number: r.number,
    userId: r.user_id,
    status: r.status,
    customerName: r.customer_name,
    phone: r.phone,
    deliveryType: r.delivery_type,
    address: r.address,
    location: r.location,
    comment: r.comment,
    items: r.items,
    subtotal: Number(r.subtotal),
    discount: Number(r.discount),
    deliveryFee: Number(r.delivery_fee),
    total: Number(r.total),
    promoCode: r.promo_code,
    paymentNote: r.payment_note,
    cancelReason: r.cancel_reason,
    hasReceipt: !!r.receipt,
    receiptUrl: opts.admin ? receiptUrl(r.receipt) : undefined,
    paidAt: iso(r.paid_at),
    completedAt: iso(r.completed_at),
    createdAt: iso(r.created_at) as string,
    updatedAt: iso(r.updated_at) as string,
  };
}

// ---------------- Promokod ----------------

type PromoRow = {
  id: number;
  code: string;
  kind: "percent" | "fixed";
  value: number;
  min_total: number;
  max_uses: number | null;
  used_count: number;
  per_user_limit: number;
  expires_at: Date | null;
  is_active: boolean;
};

async function evaluatePromo(
  t: Pick<Tx, "q1"> | null,
  rawCode: string,
  userId: number,
  subtotal: number,
  lock: boolean,
): Promise<{ promo: PromoRow; discount: number }> {
  const code = rawCode.trim().toUpperCase();
  const query = t ? t.q1.bind(t) : q1;
  const promo = await query<PromoRow>(
    `SELECT * FROM promo_codes WHERE code = $1 ${lock ? "FOR UPDATE" : ""}`,
    [code],
  );
  if (!promo || !promo.is_active) throw errors.bad("Promokod topilmadi yoki faol emas.");
  if (promo.expires_at && new Date(promo.expires_at).getTime() < Date.now())
    throw errors.bad("Bu promokodning muddati tugagan.");
  if (promo.max_uses != null && promo.used_count >= promo.max_uses)
    throw errors.bad("Bu promokoddan foydalanish limiti tugagan.");
  if (subtotal < Number(promo.min_total))
    throw errors.bad(`Bu promokod ${formatMoney(Number(promo.min_total))} va undan ortiq xarid uchun amal qiladi.`);
  if (promo.per_user_limit > 0) {
    const used = await query<{ n: number }>(
      "SELECT count(*)::int AS n FROM orders WHERE user_id = $1 AND promo_code = $2 AND status <> 'cancelled'",
      [userId, code],
    );
    if ((used?.n ?? 0) >= promo.per_user_limit) throw errors.bad("Siz bu promokoddan allaqachon foydalangansiz.");
  }
  const discount = calcPromoDiscount(promo.kind, Number(promo.value), subtotal);
  return { promo, discount };
}

export async function checkPromo(code: string, userId: number, subtotal: number): Promise<PromoCheck> {
  const { promo, discount } = await evaluatePromo(null, code, userId, subtotal, false);
  return { code: promo.code, kind: promo.kind, value: Number(promo.value), discount };
}

// ---------------- Buyurtma yaratish ----------------

export const CreateOrderSchema = z.object({
  items: z
    .array(z.object({ variantId: z.number().int().positive(), qty: z.number().int().min(1).max(99) }))
    .min(1, "Savat boʻsh.")
    .max(60),
  name: z.string().trim().min(2, "Ismingizni kiriting.").max(80),
  phone: z.string().trim().min(7, "Telefon raqamni kiriting.").max(24),
  deliveryType: z.enum(["courier", "pickup"]),
  address: z.string().trim().max(400).nullish(),
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).nullish(),
  comment: z.string().trim().max(500).nullish(),
  promoCode: z.string().trim().max(32).nullish(),
});

export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;

type LockedVariant = {
  variant_id: number;
  size: string;
  stock: number;
  product_id: number;
  title: string;
  price: number;
  color_name: string | null;
  images: { url: string }[];
  is_active: boolean;
  is_demo: boolean;
};

export async function createOrder(userId: number, input: CreateOrderInput, role: Role | null): Promise<OrderRow> {
  const settings = await getSettings();
  const phone = normalizePhone(input.phone);
  if (!phone) throw errors.bad("Telefon raqam notoʻgʻri. Masalan: +998 90 123 45 67");
  if (input.deliveryType === "courier" && !settings.courierEnabled)
    throw errors.bad("Kuryer orqali yetkazib berish hozircha mavjud emas.");
  if (input.deliveryType === "pickup" && !settings.pickupEnabled)
    throw errors.bad("Doʻkondan olib ketish hozircha mavjud emas.");
  if (input.deliveryType === "courier" && !input.address && !input.location)
    throw errors.bad("Yetkazib berish manzilini kiriting yoki lokatsiya yuboring.");

  const recent = await q1<{ n: number }>(
    "SELECT count(*)::int AS n FROM orders WHERE user_id = $1 AND created_at > now() - interval '1 hour'",
    [userId],
  );
  if ((recent?.n ?? 0) >= 10) throw errors.bad("Juda koʻp buyurtma berildi. Birozdan soʻng urinib koʻring.");

  // Bir xil variantlarni birlashtiramiz
  const qtyByVariant = new Map<number, number>();
  for (const it of input.items) qtyByVariant.set(it.variantId, (qtyByVariant.get(it.variantId) ?? 0) + it.qty);
  const variantIds = [...qtyByVariant.keys()];

  const order = await tx(async (t) => {
    const rows = await t.q<LockedVariant>(
      `SELECT v.id AS variant_id, v.size, v.stock, p.id AS product_id, p.title, p.price, p.color_name, p.images, p.is_active, p.is_demo
       FROM product_variants v JOIN products p ON p.id = v.product_id
       WHERE v.id = ANY($1::int[])
       ORDER BY v.id
       FOR UPDATE OF v`,
      [variantIds],
    );
    const byId = new Map(rows.map((r) => [r.variant_id, r]));
    const problems: { variantId: number; available: number; title: string }[] = [];
    const items: OrderItem[] = [];
    for (const [variantId, qty] of qtyByVariant) {
      const r = byId.get(variantId);
      if (!r || !r.is_active || (r.is_demo && !role)) {
        problems.push({ variantId, available: 0, title: r?.title ?? "Mahsulot" });
        continue;
      }
      if (r.stock < qty) {
        problems.push({ variantId, available: r.stock, title: r.title });
        continue;
      }
      items.push({
        productId: r.product_id,
        variantId,
        title: r.title,
        size: r.size,
        colorName: r.color_name,
        price: Number(r.price),
        qty,
        image: r.images?.[0]?.url ?? null,
      });
    }
    if (problems.length) {
      const first = problems[0];
      throw errors.conflict(
        first.available > 0
          ? `«${first.title}» dan faqat ${first.available} ta qoldi. Savatni yangilang.`
          : `«${first.title}» tugab qoldi. Savatdan olib tashlang.`,
      );
    }

    const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
    if (settings.minOrder > 0 && subtotal < settings.minOrder)
      throw errors.bad(`Minimal buyurtma summasi — ${formatMoney(settings.minOrder)}.`);

    let discount = 0;
    let promoCode: string | null = null;
    if (input.promoCode) {
      const res = await evaluatePromo(t, input.promoCode, userId, subtotal, true);
      discount = res.discount;
      promoCode = res.promo.code;
      await t.q("UPDATE promo_codes SET used_count = used_count + 1 WHERE id = $1", [res.promo.id]);
    }
    const deliveryFee = computeDelivery(settings, input.deliveryType, subtotal - discount);
    const total = subtotal - discount + deliveryFee;

    for (const it of items) {
      await t.q("UPDATE product_variants SET stock = stock - $2 WHERE id = $1", [it.variantId, it.qty]);
    }

    const created = await t.q1<OrderRow>(
      `INSERT INTO orders (user_id, status, customer_name, phone, delivery_type, address, location, comment, items,
         subtotal, discount, delivery_fee, total, promo_code)
       VALUES ($1, 'awaiting_payment', $2, $3, $4, $5, $6::jsonb, $7, $8::jsonb, $9, $10, $11, $12, $13)
       RETURNING *`,
      [
        userId,
        input.name,
        phone,
        input.deliveryType,
        input.deliveryType === "courier" ? input.address || null : null,
        input.deliveryType === "courier" && input.location ? JSON.stringify(input.location) : null,
        input.comment || null,
        JSON.stringify(items),
        subtotal,
        discount,
        deliveryFee,
        total,
        promoCode,
      ],
    );
    if (!created) throw new Error("Buyurtma yaratilmadi");
    await t.q("INSERT INTO order_events (order_id, status, actor) VALUES ($1, 'awaiting_payment', $2)", [
      created.id,
      userId,
    ]);
    await t.q(
      `UPDATE users SET phone = $2, saved_name = $3,
         saved_address = COALESCE($4, saved_address) WHERE id = $1`,
      [userId, phone, input.name, input.deliveryType === "courier" ? input.address || null : null],
    );
    return created;
  });

  await bumpCatalogVersion();
  return order;
}

// ---------------- Holat o'zgarishlari ----------------

export type OrderAction =
  | "receipt"
  | "confirm_payment"
  | "reject_payment"
  | "ship"
  | "ready"
  | "complete"
  | "cancel"
  | "cancel_by_customer"
  | "expire";

const RULES: Record<OrderAction, { from: OrderStatus[]; to: OrderStatus }> = {
  receipt: { from: ["awaiting_payment", "payment_review"], to: "payment_review" },
  confirm_payment: { from: ["awaiting_payment", "payment_review"], to: "confirmed" },
  reject_payment: { from: ["payment_review"], to: "awaiting_payment" },
  ship: { from: ["confirmed"], to: "shipping" },
  ready: { from: ["confirmed"], to: "ready" },
  complete: { from: ["confirmed", "shipping", "ready"], to: "completed" },
  cancel: { from: ACTIVE_STATUSES, to: "cancelled" },
  cancel_by_customer: { from: ["awaiting_payment"], to: "cancelled" },
  expire: { from: ["awaiting_payment"], to: "cancelled" },
};

export async function transitionOrder(
  orderId: number,
  action: OrderAction,
  opts: { actor?: number | null; note?: string | null; receipt?: ReceiptInfo; ownerUserId?: number } = {},
): Promise<{ order: OrderRow; prev: OrderStatus }> {
  const result = await tx(async (t) => {
    const cur = await t.q1<OrderRow>("SELECT * FROM orders WHERE id = $1 FOR UPDATE", [orderId]);
    if (!cur || (opts.ownerUserId && cur.user_id !== opts.ownerUserId)) throw errors.notFound("Buyurtma");
    const rule = RULES[action];
    if (!rule.from.includes(cur.status)) {
      throw errors.conflict(`Buyurtma holati: «${STATUS_LABELS[cur.status]}». Bu amalni bajarib boʻlmaydi.`);
    }
    if (action === "ship" && cur.delivery_type !== "courier") throw errors.bad("Bu buyurtma olib ketish uchun.");
    if (action === "ready" && cur.delivery_type !== "pickup") throw errors.bad("Bu buyurtma kuryer orqali yetkaziladi.");

    const to = rule.to;
    const note = opts.note?.trim() || null;
    let updated: OrderRow | null = null;
    switch (action) {
      case "receipt":
        updated = await t.q1<OrderRow>(
          `UPDATE orders SET status = $2, receipt = $3::jsonb, payment_note = NULL, updated_at = now()
           WHERE id = $1 RETURNING *`,
          [orderId, to, JSON.stringify(opts.receipt ?? null)],
        );
        break;
      case "confirm_payment":
        updated = await t.q1<OrderRow>(
          `UPDATE orders SET status = $2, paid_at = now(), payment_note = NULL, updated_at = now()
           WHERE id = $1 RETURNING *`,
          [orderId, to],
        );
        await t.q(
          `UPDATE products p SET sold_count = p.sold_count + x.qty
           FROM (SELECT (i->>'productId')::int AS pid, sum((i->>'qty')::int) AS qty
                 FROM jsonb_array_elements($1::jsonb) i GROUP BY 1) x
           WHERE p.id = x.pid`,
          [JSON.stringify(cur.items)],
        );
        break;
      case "reject_payment":
        updated = await t.q1<OrderRow>(
          `UPDATE orders SET status = $2, payment_note = $3, updated_at = now() WHERE id = $1 RETURNING *`,
          [orderId, to, note ?? "Chek tasdiqlanmadi"],
        );
        break;
      case "complete":
        updated = await t.q1<OrderRow>(
          `UPDATE orders SET status = $2, completed_at = now(), updated_at = now() WHERE id = $1 RETURNING *`,
          [orderId, to],
        );
        break;
      case "cancel":
      case "cancel_by_customer":
      case "expire": {
        const reason =
          note ??
          (action === "expire"
            ? "Toʻlov muddati oʻtib ketdi"
            : action === "cancel_by_customer"
              ? "Mijoz bekor qildi"
              : null);
        updated = await t.q1<OrderRow>(
          `UPDATE orders SET status = $2, cancel_reason = $3, stock_released = true, updated_at = now()
           WHERE id = $1 RETURNING *`,
          [orderId, to, reason],
        );
        if (!cur.stock_released) {
          await t.q(
            `UPDATE product_variants v SET stock = v.stock + x.qty
             FROM (SELECT (i->>'variantId')::int AS vid, sum((i->>'qty')::int) AS qty
                   FROM jsonb_array_elements($1::jsonb) i GROUP BY 1) x
             WHERE v.id = x.vid`,
            [JSON.stringify(cur.items)],
          );
        }
        if (cur.promo_code) {
          await t.q("UPDATE promo_codes SET used_count = GREATEST(0, used_count - 1) WHERE code = $1", [cur.promo_code]);
        }
        if (PAID_STATUSES.includes(cur.status)) {
          await t.q(
            `UPDATE products p SET sold_count = GREATEST(0, p.sold_count - x.qty)
             FROM (SELECT (i->>'productId')::int AS pid, sum((i->>'qty')::int) AS qty
                   FROM jsonb_array_elements($1::jsonb) i GROUP BY 1) x
             WHERE p.id = x.pid`,
            [JSON.stringify(cur.items)],
          );
        }
        break;
      }
      default:
        updated = await t.q1<OrderRow>(
          `UPDATE orders SET status = $2, updated_at = now() WHERE id = $1 RETURNING *`,
          [orderId, to],
        );
    }
    if (!updated) throw new Error("Buyurtma yangilanmadi");
    await t.q("INSERT INTO order_events (order_id, status, note, actor) VALUES ($1, $2, $3, $4)", [
      orderId,
      to,
      action === "reject_payment" ? updated.payment_note : action.startsWith("cancel") || action === "expire" ? updated.cancel_reason : null,
      opts.actor ?? null,
    ]);
    return { order: updated, prev: cur.status };
  });

  if (["confirm_payment", "cancel", "cancel_by_customer", "expire"].includes(action)) {
    await bumpCatalogVersion();
  }
  return result;
}

export async function getOrderRow(id: number): Promise<OrderRow | null> {
  return q1<OrderRow>("SELECT * FROM orders WHERE id = $1", [id]);
}

export async function getOrderEvents(id: number) {
  const rows = await q<{ status: OrderStatus; note: string | null; created_at: Date }>(
    "SELECT status, note, created_at FROM order_events WHERE order_id = $1 ORDER BY created_at, id",
    [id],
  );
  return rows.map((r) => ({ status: r.status, note: r.note, createdAt: new Date(r.created_at).toISOString() }));
}

export async function setAdminMessages(orderId: number, messages: AdminMessage[]): Promise<void> {
  await q("UPDATE orders SET admin_messages = admin_messages || $2::jsonb WHERE id = $1", [
    orderId,
    JSON.stringify(messages),
  ]);
}

/** To'lov muddati o'tgan buyurtmalarni bekor qilish (kunlik cron) */
export async function expireUnpaidOrders(): Promise<number[]> {
  const settings = await getSettings();
  if (!settings.paymentTimeoutHours || settings.paymentTimeoutHours <= 0) return [];
  const rows = await q<{ id: number }>(
    `SELECT id FROM orders WHERE status = 'awaiting_payment'
     AND created_at < now() - ($1 || ' hours')::interval ORDER BY id LIMIT 200`,
    [String(settings.paymentTimeoutHours)],
  );
  const done: number[] = [];
  for (const r of rows) {
    try {
      await transitionOrder(r.id, "expire");
      done.push(r.id);
    } catch {
      // holat allaqachon o'zgargan bo'lishi mumkin
    }
  }
  return done;
}
