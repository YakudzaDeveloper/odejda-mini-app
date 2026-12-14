import { api, ok } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { env } from "@/lib/server/env";

export const GET = api(async (req) => {
  const { user, role } = await requireAdmin(req);
  const rows = await q<{
    user_id: number;
    role: "owner" | "admin";
    created_at: Date;
    first_name: string | null;
    last_name: string | null;
    username: string | null;
    photo_url: string | null;
  }>(
    `SELECT a.user_id, a.role, a.created_at, u.first_name, u.last_name, u.username, u.photo_url
     FROM admins a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.role DESC, a.created_at`,
  );
  const list = rows.map((r) => ({
    id: r.user_id,
    role: r.role,
    name: [r.first_name, r.last_name].filter(Boolean).join(" ") || `ID ${r.user_id}`,
    username: r.username,
    photoUrl: r.photo_url,
    isMe: r.user_id === user.id,
    fromEnv: false,
  }));
  for (const id of env.OWNER_IDS) {
    if (!list.some((a) => a.id === id)) {
      list.unshift({ id, role: "owner", name: `ID ${id}`, username: null, photoUrl: null, isMe: id === user.id, fromEnv: true });
    }
  }
  return ok({ admins: list, myRole: role });
});
