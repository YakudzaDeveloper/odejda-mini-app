import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { CategoryInputSchema, cleanI18n, listAdminCategories } from "@/lib/server/admin";
import { q1 } from "@/lib/server/db";
import { bumpCatalogVersion } from "@/lib/server/config";

export const GET = api(async (req) => {
  await requireAdmin(req);
  const rows = await listAdminCategories();
  return ok({
    categories: rows.map((r) => ({
      id: r.id,
      name: r.name,
      image: r.image,
      sort: r.sort,
      isActive: r.is_active,
      isDemo: r.is_demo,
      products: r.products,
      i18n: r.i18n ?? {},
    })),
  });
});

export const POST = api(async (req) => {
  await requireAdmin(req);
  const parsed = CategoryInputSchema.safeParse(await readJson(req));
  if (!parsed.success) throw errors.fromZod(parsed.error);
  const { name, image, isActive, i18n } = parsed.data;
  const row = await q1<{ id: number }>(
    `INSERT INTO categories (name, image, is_active, i18n, sort)
     VALUES ($1, $2::jsonb, $3, $4::jsonb, COALESCE((SELECT max(sort) + 1 FROM categories), 0)) RETURNING id`,
    [name, image ? JSON.stringify(image) : null, isActive, JSON.stringify(cleanI18n(i18n, ["name"] as const, 60))],
  );
  await bumpCatalogVersion();
  return ok({ id: row?.id }, { status: 201 });
});
