import { z } from "zod";
import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { ImageSchema } from "@/lib/server/admin";
import { sendBroadcastMessage } from "@/lib/server/broadcast";

const Body = z.object({
  text: z.string().trim().min(1, "Xabar matnini yozing.").max(4000),
  image: ImageSchema.nullable().default(null),
  withButton: z.boolean().default(true),
});

/** Avval o'ziga sinov uchun yuborish */
export const POST = api(async (req) => {
  const { user } = await requireAdmin(req);
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad(parsed.error.issues[0]?.message ?? "Maʼlumotlar notoʻgʻri.");
  const res = await sendBroadcastMessage(user.id, parsed.data);
  if (res !== "ok") throw errors.bad("Xabarni yuborib boʻlmadi. Botga /start yozganingizni tekshiring.");
  return ok({ ok: true });
});
