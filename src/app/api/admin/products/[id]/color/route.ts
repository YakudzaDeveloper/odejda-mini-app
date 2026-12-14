import { api, ok } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { duplicateAsColor } from "@/lib/server/admin";

/** Boshqa rang varianti yaratish */
export const POST = api(async (req, ctx: RouteContext<"/api/admin/products/[id]/color">) => {
  await requireAdmin(req);
  return ok({ product: await duplicateAsColor(Number((await ctx.params).id)) }, { status: 201 });
});
