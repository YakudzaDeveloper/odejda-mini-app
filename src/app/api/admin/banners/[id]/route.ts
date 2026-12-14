import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { q, q1 } from "@/lib/server/db";
import { bumpCatalogVersion } from "@/lib/server/config";
import { deleteImages } from "@/lib/server/storage";
import { BannerSchema } from "@/lib/server/schemas";
import { cleanI18n } from "@/lib/server/admin";
import type { ImageAsset } from "@/lib/types";

type Ctx = RouteContext<"/api/admin/banners/[id]">;

export const PUT = api(async (req, ctx: Ctx) => {
  await requireAdmin(req);
  const parsed = BannerSchema.safeParse(await readJson(req));
  if (!parsed.success) throw errors.fromZod(parsed.error);
  const b = parsed.data;
  await q(
    "UPDATE banners SET image = $2::jsonb, title = $3, subtitle = $4, link = $5, is_active = $6, i18n = $7::jsonb, is_demo = false WHERE id = $1",
    [
      Number((await ctx.params).id),
      JSON.stringify(b.image),
      b.title,
      b.subtitle,
      b.link,
      b.isActive,
      JSON.stringify(cleanI18n(b.i18n, ["title", "subtitle"] as const, 200)),
    ],
  );
  await bumpCatalogVersion();
  return ok({ ok: true });
});

export const DELETE = api(async (req, ctx: Ctx) => {
  await requireAdmin(req);
  const id = Number((await ctx.params).id);
  const row = await q1<{ image: ImageAsset }>("DELETE FROM banners WHERE id = $1 RETURNING image", [id]);
  if (row?.image?.url) await deleteImages([row.image.url]);
  await bumpCatalogVersion();
  return ok({ ok: true });
});
