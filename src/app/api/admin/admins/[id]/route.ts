import { api, errors, ok } from "@/lib/server/errors";
import { requireOwner } from "@/lib/server/auth";
import { q, q1 } from "@/lib/server/db";
import { tgSafe } from "@/lib/server/telegram";

export const DELETE = api(async (req, ctx: RouteContext<"/api/admin/admins/[id]">) => {
  const { user } = await requireOwner(req);
  const id = Number((await ctx.params).id);
  if (id === user.id) throw errors.bad("Oʻzingizni adminlikdan olib tashlay olmaysiz.");
  const row = await q1<{ role: string }>("SELECT role FROM admins WHERE user_id = $1", [id]);
  if (!row) throw errors.notFound("Admin");
  if (row.role === "owner") throw errors.bad("Doʻkon egasini olib tashlab boʻlmaydi.");
  await q("DELETE FROM admins WHERE user_id = $1", [id]);
  await tgSafe("deleteMyCommands", { scope: { type: "chat", chat_id: id } });
  return ok({ ok: true });
});
