import { z } from "zod";
import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { q1 } from "@/lib/server/db";
import { recomputeProductRating } from "@/lib/server/admin";

type Ctx = RouteContext<"/api/admin/reviews/[id]">;

export const PATCH = api(async (req, ctx: Ctx) => {
  await requireAdmin(req);
  const parsed = z.object({ isHidden: z.boolean() }).safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad("Notoʻgʻri soʻrov.");
  const row = await q1<{ product_id: number }>(
    "UPDATE reviews SET is_hidden = $2 WHERE id = $1 RETURNING product_id",
    [Number((await ctx.params).id), parsed.data.isHidden],
  );
  if (row) await recomputeProductRating(row.product_id);
  return ok({ ok: true });
});

export const DELETE = api(async (req, ctx: Ctx) => {
  await requireAdmin(req);
  const row = await q1<{ product_id: number }>("DELETE FROM reviews WHERE id = $1 RETURNING product_id", [
    Number((await ctx.params).id),
  ]);
  if (row) await recomputeProductRating(row.product_id);
  return ok({ ok: true });
});
