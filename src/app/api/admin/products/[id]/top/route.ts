import { api, ok } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { moveProductToTop } from "@/lib/server/admin";

export const POST = api(async (req, ctx: RouteContext<"/api/admin/products/[id]/top">) => {
  await requireAdmin(req);
  await moveProductToTop(Number((await ctx.params).id));
  return ok({ ok: true });
});
