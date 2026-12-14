import { connection } from "next/server";
import { env } from "@/lib/server/env";
import { safeEqual } from "@/lib/server/crypto";
import { expireUnpaidOrders } from "@/lib/server/orders";
import { afterTransition } from "@/lib/server/notify";
import { q } from "@/lib/server/db";
import { ensureBotSetupCurrent } from "@/lib/server/bot";

export const maxDuration = 60;

/** Kunlik vazifa: to'lov muddati o'tgan buyurtmalarni bekor qilish, eski yopiq fayllarni tozalash */
export async function GET(req: Request) {
  await connection();
  const auth = req.headers.get("authorization") || "";
  if (!env.CRON_SECRET || !safeEqual(auth, `Bearer ${env.CRON_SECRET}`)) {
    return new Response("unauthorized", { status: 401 });
  }
  const expired = await expireUnpaidOrders();
  for (const id of expired) await afterTransition(id, "expire").catch(() => {});
  await q("DELETE FROM files WHERE is_private AND created_at < now() - interval '120 days'");
  await q("DELETE FROM admin_invites WHERE expires_at < now() - interval '7 days'");
  await ensureBotSetupCurrent();
  return Response.json({ ok: true, expired: expired.length });
}
