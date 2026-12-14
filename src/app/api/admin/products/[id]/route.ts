import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { ProductInputSchema, deleteProduct, getAdminProduct, updateProduct } from "@/lib/server/admin";

type Ctx = RouteContext<"/api/admin/products/[id]">;

export const GET = api(async (req, ctx: Ctx) => {
  await requireAdmin(req);
  return ok({ product: await getAdminProduct(Number((await ctx.params).id)) });
});

export const PUT = api(async (req, ctx: Ctx) => {
  await requireAdmin(req);
  const parsed = ProductInputSchema.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad(parsed.error.issues[0]?.message ?? "Maʼlumotlar notoʻgʻri.");
  return ok({ product: await updateProduct(Number((await ctx.params).id), parsed.data) });
});

export const DELETE = api(async (req, ctx: Ctx) => {
  await requireAdmin(req);
  await deleteProduct(Number((await ctx.params).id));
  return ok({ ok: true });
});
