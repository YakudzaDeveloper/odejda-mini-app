import { z } from "zod";
import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { q, q1 } from "@/lib/server/db";
import { ImageSchema } from "@/lib/server/admin";
import { type BroadcastRow, RECIPIENTS_WHERE, mapBroadcast } from "@/lib/server/broadcast";

export const GET = api(async (req) => {
  await requireAdmin(req);
  const [rows, recipients] = await Promise.all([
    q<BroadcastRow>("SELECT * FROM broadcasts ORDER BY created_at DESC LIMIT 20"),
    q1<{ n: number }>(`SELECT count(*)::int AS n FROM users WHERE ${RECIPIENTS_WHERE}`),
  ]);
  return ok({ broadcasts: rows.map(mapBroadcast), recipients: recipients?.n ?? 0 });
});

const Body = z.object({
  text: z.string().trim().min(1, "Xabar matnini yozing.").max(4000),
  image: ImageSchema.nullable().default(null),
  withButton: z.boolean().default(true),
});

export const POST = api(async (req) => {
  const { user } = await requireAdmin(req);
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad(parsed.error.issues[0]?.message ?? "Maʼlumotlar notoʻgʻri.");
  if (parsed.data.image && parsed.data.text.length > 1024)
    throw errors.bad("Rasmli xabar matni 1024 belgidan oshmasligi kerak.");
  const running = await q1("SELECT 1 FROM broadcasts WHERE status = 'sending'");
  if (running) throw errors.conflict("Oldingi xabar hali yuborilmoqda. U tugashini kuting.");
  const total = await q1<{ n: number }>(`SELECT count(*)::int AS n FROM users WHERE ${RECIPIENTS_WHERE}`);
  const row = await q1<BroadcastRow>(
    `INSERT INTO broadcasts (text, image, with_button, total, created_by) VALUES ($1, $2::jsonb, $3, $4, $5) RETURNING *`,
    [
      parsed.data.text,
      parsed.data.image ? JSON.stringify(parsed.data.image) : null,
      parsed.data.withButton,
      total?.n ?? 0,
      user.id,
    ],
  );
  return ok({ broadcast: row ? mapBroadcast(row) : null }, { status: 201 });
});
