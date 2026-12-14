import { api, ok } from "@/lib/server/errors";
import { getRole, requireUser, upsertUser } from "@/lib/server/auth";
import { q1 } from "@/lib/server/db";
import type { SessionInfo } from "@/lib/types";

export const POST = api(async (req) => {
  const { user } = await requireUser(req);
  await upsertUser(user);
  const [role, saved, active] = await Promise.all([
    getRole(user.id),
    q1<{ saved_name: string | null; phone: string | null; saved_address: string | null }>(
      "SELECT saved_name, phone, saved_address FROM users WHERE id = $1",
      [user.id],
    ),
    q1<{ n: number }>(
      "SELECT count(*)::int AS n FROM orders WHERE user_id = $1 AND status IN ('awaiting_payment','payment_review','confirmed','shipping','ready')",
      [user.id],
    ),
  ]);
  const info: SessionInfo = {
    user: {
      id: user.id,
      firstName: user.first_name,
      lastName: user.last_name ?? null,
      username: user.username ?? null,
      photoUrl: user.photo_url ?? null,
    },
    role,
    saved: { name: saved?.saved_name ?? null, phone: saved?.phone ?? null, address: saved?.saved_address ?? null },
    activeOrders: active?.n ?? 0,
  };
  return ok(info);
});
