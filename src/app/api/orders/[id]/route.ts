import { api, errors, ok } from "@/lib/server/errors";
import { requireUser } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { getOrderEvents, getOrderRow, mapOrder } from "@/lib/server/orders";

export const GET = api(async (req, ctx: RouteContext<"/api/orders/[id]">) => {
  const { user } = await requireUser(req);
  const id = Number((await ctx.params).id);
  const row = Number.isFinite(id) ? await getOrderRow(id) : null;
  if (!row || row.user_id !== user.id) throw errors.notFound("Buyurtma");
  const [events, reviews] = await Promise.all([
    getOrderEvents(id),
    q<{ product_id: number; rating: number; text: string }>(
      "SELECT product_id, rating, text FROM reviews WHERE user_id = $1 AND product_id = ANY($2::int[])",
      [user.id, row.items.map((i) => i.productId)],
    ),
  ]);
  const order = mapOrder(row);
  order.events = events;
  order.myReviews = Object.fromEntries(reviews.map((r) => [r.product_id, { rating: r.rating, text: r.text }]));
  return ok({ order });
});
