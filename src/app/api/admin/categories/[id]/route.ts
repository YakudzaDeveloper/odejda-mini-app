import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { CategoryInputSchema } from "@/lib/server/admin";
import { q } from "@/lib/server/db";
import { bumpCatalogVersion } from "@/lib/server/config";

type Ctx = RouteContext<"/api/admin/categories/[id]">;

export const PUT = api(async (req, ctx: Ctx) => {
  await requireAdmin(req);
  const parsed = CategoryInputSchema.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad(parsed.error.issues[0]?.message ?? "Maʼlumotlar notoʻgʻri.");
  const { name, image, isActive } = parsed.data;
  await q("UPDATE categories SET name = $2, image = $3::jsonb, is_active = $4, is_demo = false WHERE id = $1", [
    Number((await ctx.params).id),
    name,
    image ? JSON.stringify(image) : null,
    isActive,
  ]);
  await bumpCatalogVersion();
  return ok({ ok: true });
});

export const DELETE = api(async (req, ctx: Ctx) => {
  await requireAdmin(req);
  await q("DELETE FROM categories WHERE id = $1", [Number((await ctx.params).id)]);
  await bumpCatalogVersion();
  return ok({ ok: true });
});
