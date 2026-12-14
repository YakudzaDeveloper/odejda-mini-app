import { api, errors, ok } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { q1 } from "@/lib/server/db";
import { type BroadcastRow, broadcastStep, mapBroadcast } from "@/lib/server/broadcast";

export const maxDuration = 60;

export const POST = api(async (req, ctx: RouteContext<"/api/admin/broadcasts/[id]/step">) => {
  await requireAdmin(req);
  const id = Number((await ctx.params).id);
  const stop = new URL(req.url).searchParams.get("stop") === "1";
  if (stop) {
    const row = await q1<BroadcastRow>(
      "UPDATE broadcasts SET status = 'stopped', finished_at = now() WHERE id = $1 AND status = 'sending' RETURNING *",
      [id],
    );
    return ok({ broadcast: row ? mapBroadcast(row) : null });
  }
  const row = await broadcastStep(id);
  if (!row) throw errors.notFound("message");
  return ok({ broadcast: mapBroadcast(row) });
});

