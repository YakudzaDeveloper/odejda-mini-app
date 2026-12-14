import { z } from "zod";
import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireUser } from "@/lib/server/auth";
import { q, q1 } from "@/lib/server/db";
import { recomputeProductRating } from "@/lib/server/admin";

const Body = z.object({
  productId: z.number().int().positive(),
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().max(1000).default(""),
});

export const POST = api(async (req) => {
  const { user } = await requireUser(req);
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad("Bahoni tanlang (1–5 yulduz).");
  const { productId, rating, text } = parsed.data;
  const order = await q1<{ id: number }>(
    `SELECT id FROM orders WHERE user_id = $1 AND status = 'completed'
       AND items @> $2::jsonb ORDER BY created_at DESC LIMIT 1`,
    [user.id, JSON.stringify([{ productId }])],
  );
  if (!order) throw errors.bad("Faqat sotib olingan (yetkazilgan) mahsulotni baholash mumkin.");
  const author = [user.first_name, user.last_name ? `${user.last_name[0]}.` : ""].filter(Boolean).join(" ").trim() || "Mijoz";
  await q(
    `INSERT INTO reviews (product_id, user_id, order_id, rating, text, author_name)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (product_id, user_id) DO UPDATE SET rating = EXCLUDED.rating, text = EXCLUDED.text,
       author_name = EXCLUDED.author_name, created_at = now()`,
    [productId, user.id, order.id, rating, text, author],
  );
  await recomputeProductRating(productId);
  return ok({ ok: true });
});
