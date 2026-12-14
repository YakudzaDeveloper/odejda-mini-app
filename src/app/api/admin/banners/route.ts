import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { BannerSchema } from "@/lib/server/schemas";
import { cleanI18n } from "@/lib/server/admin";
import { q, q1 } from "@/lib/server/db";
import { bumpCatalogVersion } from "@/lib/server/config";
import type { ImageAsset } from "@/lib/types";

export const GET = api(async (req) => {
  await requireAdmin(req);
  const rows = await q<{
    id: number;
    image: ImageAsset;
    title: string;
    subtitle: string;
    link: string | null;
    sort: number;
    is_active: boolean;
    is_demo: boolean;
    i18n: Record<string, Record<string, string>> | null;
  }>("SELECT * FROM banners ORDER BY sort, id");
  return ok({
    banners: rows.map((r) => ({
      id: r.id,
      image: r.image,
      title: r.title,
      subtitle: r.subtitle,
      link: r.link,
      isActive: r.is_active,
      isDemo: r.is_demo,
      i18n: r.i18n ?? {},
    })),
  });
});

export const POST = api(async (req) => {
  await requireAdmin(req);
  const parsed = BannerSchema.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad("bannerImageRequired");
  const b = parsed.data;
  const row = await q1<{ id: number }>(
    `INSERT INTO banners (image, title, subtitle, link, is_active, i18n, sort)
     VALUES ($1::jsonb, $2, $3, $4, $5, $6::jsonb, COALESCE((SELECT max(sort) + 1 FROM banners), 0)) RETURNING id`,
    [JSON.stringify(b.image), b.title, b.subtitle, b.link, b.isActive, JSON.stringify(cleanI18n(b.i18n, ["title", "subtitle"] as const, 200))],
  );
  await bumpCatalogVersion();
  return ok({ id: row?.id }, { status: 201 });
});
