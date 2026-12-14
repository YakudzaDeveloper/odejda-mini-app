import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { ProductInputSchema, createProduct, listAdminProducts } from "@/lib/server/admin";

export const GET = api(async (req) => {
  await requireAdmin(req);
  return ok({ products: await listAdminProducts() });
});

export const POST = api(async (req) => {
  await requireAdmin(req);
  const parsed = ProductInputSchema.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad(parsed.error.issues[0]?.message ?? "Maʼlumotlar notoʻgʻri.");
  return ok({ product: await createProduct(parsed.data) }, { status: 201 });
});
