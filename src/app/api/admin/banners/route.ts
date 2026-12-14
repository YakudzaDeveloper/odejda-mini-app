import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { BannerSchema } from "@/lib/server/schemas";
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
    })),
  });
});

export const POST = api(async (req) => {
  await requireAdmin(req);
  const parsed = BannerSchema.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad("Banner rasmini yuklang.");
  const b = parsed.data;
  const row = await q1<{ id: number }>(
    `INSERT INTO banners (image, title, subtitle, link, is_active, sort)
     VALUES ($1::jsonb, $2, $3, $4, $5, COALESCE((SELECT max(sort) + 1 FROM banners), 0)) RETURNING id`,
    [JSON.stringify(b.image), b.title, b.subtitle, b.link, b.isActive],
  );
  await bumpCatalogVersion();
  return ok({ id: row?.id }, { status: 201 });
});
