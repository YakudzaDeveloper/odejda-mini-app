import { z } from "zod";
import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireUser } from "@/lib/server/auth";
import { checkPromo } from "@/lib/server/orders";

const Body = z.object({ code: z.string().trim().min(1).max(32), subtotal: z.number().int().min(0) });

export const POST = api(async (req) => {
  const { user } = await requireUser(req);
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad("Promokodni kiriting.");
  const res = await checkPromo(parsed.data.code, user.id, parsed.data.subtotal);
  return ok(res);
});
