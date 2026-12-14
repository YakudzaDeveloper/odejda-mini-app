import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { q, q1 } from "@/lib/server/db";
import { PromoSchema } from "@/lib/server/schemas";

type Ctx = RouteContext<"/api/admin/promos/[id]">;

export const PUT = api(async (req, ctx: Ctx) => {
  await requireAdmin(req);
  const id = Number((await ctx.params).id);
  const parsed = PromoSchema.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad(parsed.error.issues[0]?.message ?? "Maʼlumotlar notoʻgʻri.");
  const p = parsed.data;
  if (p.kind === "percent" && p.value > 100) throw errors.bad("Foiz 100 dan oshmasligi kerak.");
  const dup = await q1("SELECT 1 FROM promo_codes WHERE code = $1 AND id <> $2", [p.code.toUpperCase(), id]);
  if (dup) throw errors.bad("Bunday promokod allaqachon mavjud.");
  await q(
    `UPDATE promo_codes SET code = $2, kind = $3, value = $4, min_total = $5, max_uses = $6, per_user_limit = $7,
       expires_at = $8, is_active = $9 WHERE id = $1`,
    [id, p.code.toUpperCase(), p.kind, p.value, p.minTotal, p.maxUses, p.perUserLimit, p.expiresAt, p.isActive],
  );
  return ok({ ok: true });
});

export const DELETE = api(async (req, ctx: Ctx) => {
  await requireAdmin(req);
  await q("DELETE FROM promo_codes WHERE id = $1", [Number((await ctx.params).id)]);
  return ok({ ok: true });
});
