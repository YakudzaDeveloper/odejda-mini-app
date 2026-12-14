import { z } from "zod";
import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { tx } from "@/lib/server/db";
import { bumpCatalogVersion } from "@/lib/server/config";

const Body = z.object({
  table: z.enum(["categories", "banners"]),
  ids: z.array(z.number().int().positive()).max(500),
});

/** Kategoriya/bannerlar tartibini saqlash */
export const POST = api(async (req) => {
  await requireAdmin(req);
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad("Notoʻgʻri soʻrov.");
  const { table, ids } = parsed.data;
  await tx(async (t) => {
    for (let i = 0; i < ids.length; i++) {
      await t.q(`UPDATE ${table} SET sort = $2 WHERE id = $1`, [ids[i], i]);
    }
  });
  await bumpCatalogVersion();
  return ok({ ok: true });
});
