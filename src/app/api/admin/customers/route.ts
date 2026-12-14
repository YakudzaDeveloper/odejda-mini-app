import { api, ok } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { q } from "@/lib/server/db";

export const GET = api(async (req) => {
  await requireAdmin(req);
  const search = (new URL(req.url).searchParams.get("q") || "").trim().toLowerCase();
  const params: unknown[] = [];
  let where = "";
  if (search) {
    params.push(`%${search}%`);
    where = `WHERE lower(coalesce(u.first_name,'') || ' ' || coalesce(u.last_name,'') || ' ' || coalesce(u.username,'') || ' ' || coalesce(u.phone,'')) LIKE $1`;
  }
  const rows = await q<{
    id: number;
    first_name: string;
    last_name: string | null;
    username: string | null;
    phone: string | null;
    photo_url: string | null;
    is_blocked: boolean;
    created_at: Date;
    orders: number;
    spent: number;
  }>(
    `SELECT u.id, u.first_name, u.last_name, u.username, u.phone, u.photo_url, u.is_blocked, u.created_at,
       count(o.id) FILTER (WHERE o.status <> 'cancelled')::int AS orders,
       COALESCE(sum(o.total) FILTER (WHERE o.status IN ('confirmed','shipping','ready','completed')), 0)::bigint AS spent
     FROM users u LEFT JOIN orders o ON o.user_id = u.id
     ${where}
     GROUP BY u.id ORDER BY spent DESC, u.created_at DESC LIMIT 200`,
    params,
  );
  return ok({
    customers: rows.map((r) => ({
      id: r.id,
      name: [r.first_name, r.last_name].filter(Boolean).join(" ") || `ID ${r.id}`,
      username: r.username,
      phone: r.phone,
      photoUrl: r.photo_url,
      isBlocked: r.is_blocked,
      createdAt: new Date(r.created_at).toISOString(),
      orders: r.orders,
      spent: Number(r.spent),
    })),
  });
});
