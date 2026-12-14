import { connection } from "next/server";
import { api, ok } from "@/lib/server/errors";
import { q } from "@/lib/server/db";

export const GET = api(async (_req, ctx: RouteContext<"/api/products/[id]/reviews">) => {
  await connection();
  const id = Number((await ctx.params).id);
  const rows = await q<{ id: number; rating: number; text: string; author_name: string; created_at: Date }>(
    `SELECT id, rating, text, author_name, created_at FROM reviews
     WHERE product_id = $1 AND NOT is_hidden ORDER BY (text <> '') DESC, created_at DESC LIMIT 50`,
    [Number.isFinite(id) ? id : 0],
  );
  return ok(
    {
      reviews: rows.map((r) => ({
        id: r.id,
        productId: id,
        rating: r.rating,
        text: r.text,
        authorName: r.author_name,
        createdAt: new Date(r.created_at).toISOString(),
      })),
    },
    { headers: { "cache-control": "public, max-age=0", "cdn-cache-control": "public, s-maxage=30, stale-while-revalidate=600" } },
  );
});
