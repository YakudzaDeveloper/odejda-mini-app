import { after } from "next/server";
import { api, ok } from "@/lib/server/errors";
import { requireUser } from "@/lib/server/auth";
import { mapOrder, transitionOrder } from "@/lib/server/orders";
import { refreshAdminMessages } from "@/lib/server/notify";

export const POST = api(async (req, ctx: RouteContext<"/api/orders/[id]/cancel">) => {
  const { user } = await requireUser(req);
  const id = Number((await ctx.params).id);
  const { order } = await transitionOrder(id, "cancel_by_customer", { actor: user.id, ownerUserId: user.id });
  after(() => refreshAdminMessages(id).catch(() => {}));
  return ok({ order: mapOrder(order) });
});
