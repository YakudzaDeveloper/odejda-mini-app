import { api, ok } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { getStats } from "@/lib/server/admin";

export const GET = api(async (req) => {
  await requireAdmin(req);
  const days = Number(new URL(req.url).searchParams.get("days") || 30);
  const allowed = [7, 30, 90];
  return ok(await getStats(allowed.includes(days) ? days : 30));
});
