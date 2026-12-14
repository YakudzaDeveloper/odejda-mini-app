import { after } from "next/server";
import { api, errors, ok, readJson } from "@/lib/server/errors";
import { getRole, requireUser, upsertUser } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { CreateOrderSchema, type OrderRow, createOrder, mapOrder } from "@/lib/server/orders";
import { notifyAdminsNewOrder, notifyCustomer } from "@/lib/server/notify";

export const GET = api(async (req) => {
  const { user } = await requireUser(req);
  const rows = await q<OrderRow>("SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100", [user.id]);
  return ok({ orders: rows.map((r) => mapOrder(r)) });
});

export const POST = api(async (req) => {
  const { user } = await requireUser(req);
  const body = await readJson(req);
  const parsed = CreateOrderSchema.safeParse(body);
  if (!parsed.success) throw errors.bad(parsed.error.issues[0]?.message ?? "Maʼlumotlar notoʻgʻri.");
  await upsertUser(user);
  const role = await getRole(user.id);
  const order = await createOrder(user.id, parsed.data, role);
  after(async () => {
    await notifyAdminsNewOrder(order.id).catch((e) => console.error("[orders] admin xabari:", e));
    await notifyCustomer(order.id, "created").catch((e) => console.error("[orders] mijoz xabari:", e));
  });
  return ok({ order: mapOrder(order) }, { status: 201 });
});
