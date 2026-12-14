import { after } from "next/server";
import { z } from "zod";
import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { q1 } from "@/lib/server/db";
import { getOrderEvents, getOrderRow, mapOrder, transitionOrder } from "@/lib/server/orders";
import { afterTransition } from "@/lib/server/notify";

async function load(id: number) {
  const row = await getOrderRow(id);
  if (!row) throw errors.notFound("Buyurtma");
  const [events, user, count] = await Promise.all([
    getOrderEvents(id),
    q1<{ username: string | null; first_name: string; last_name: string | null; photo_url: string | null }>(
      "SELECT username, first_name, last_name, photo_url FROM users WHERE id = $1",
      [row.user_id],
    ),
    q1<{ n: number }>("SELECT count(*)::int AS n FROM orders WHERE user_id = $1 AND status <> 'cancelled'", [row.user_id]),
  ]);
  const order = mapOrder(row, { admin: true });
  order.events = events;
  order.customer = {
    username: user?.username ?? null,
    firstName: user?.first_name ?? "",
    lastName: user?.last_name ?? null,
    photoUrl: user?.photo_url ?? null,
    ordersCount: count?.n ?? 0,
  };
  return order;
}

export const GET = api(async (req, ctx: RouteContext<"/api/admin/orders/[id]">) => {
  await requireAdmin(req);
  const id = Number((await ctx.params).id);
  return ok({ order: await load(id) });
});

const Body = z.object({
  action: z.enum(["confirm_payment", "reject_payment", "ship", "ready", "complete", "cancel"]),
  note: z.string().trim().max(300).nullish(),
});

export const POST = api(async (req, ctx: RouteContext<"/api/admin/orders/[id]">) => {
  const { user } = await requireAdmin(req);
  const id = Number((await ctx.params).id);
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad("Notoʻgʻri amal.");
  await transitionOrder(id, parsed.data.action, { actor: user.id, note: parsed.data.note });
  after(() => afterTransition(id, parsed.data.action).catch((e) => console.error("[admin/orders]", e)));
  return ok({ order: await load(id) });
});
