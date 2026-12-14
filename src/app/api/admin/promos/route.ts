import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { PromoSchema } from "@/lib/server/schemas";
import { q, q1 } from "@/lib/server/db";

type Row = {
  id: number;
  code: string;
  kind: "percent" | "fixed";
  value: number;
  min_total: number;
  max_uses: number | null;
  used_count: number;
  per_user_limit: number;
  expires_at: Date | null;
  is_active: boolean;
  created_at: Date;
};

export const GET = api(async (req) => {
  await requireAdmin(req);
  const rows = await q<Row>("SELECT * FROM promo_codes ORDER BY is_active DESC, created_at DESC");
  return ok({
    promos: rows.map((r) => ({
      id: r.id,
      code: r.code,
      kind: r.kind,
      value: Number(r.value),
      minTotal: Number(r.min_total),
      maxUses: r.max_uses,
      usedCount: r.used_count,
      perUserLimit: r.per_user_limit,
      expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
      isActive: r.is_active,
    })),
  });
});

export const POST = api(async (req) => {
  await requireAdmin(req);
  const parsed = PromoSchema.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad(parsed.error.issues[0]?.message ?? "Maʼlumotlar notoʻgʻri.");
  const p = parsed.data;
  if (p.kind === "percent" && p.value > 100) throw errors.bad("Foiz 100 dan oshmasligi kerak.");
  const exists = await q1("SELECT 1 FROM promo_codes WHERE code = $1", [p.code.toUpperCase()]);
  if (exists) throw errors.bad("Bunday promokod allaqachon mavjud.");
  await q(
    `INSERT INTO promo_codes (code, kind, value, min_total, max_uses, per_user_limit, expires_at, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [p.code.toUpperCase(), p.kind, p.value, p.minTotal, p.maxUses, p.perUserLimit, p.expiresAt, p.isActive],
  );
  return ok({ ok: true }, { status: 201 });
});
