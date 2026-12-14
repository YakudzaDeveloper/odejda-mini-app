import { api, ok } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { type OrderRow, mapOrder } from "@/lib/server/orders";

const GROUPS: Record<string, string[]> = {
  new: ["payment_review", "awaiting_payment"],
  active: ["confirmed", "shipping", "ready"],
  done: ["completed"],
  cancelled: ["cancelled"],
};

export const GET = api(async (req) => {
  await requireAdmin(req);
  const u = new URL(req.url);
  const group = u.searchParams.get("group") || "all";
  const search = (u.searchParams.get("q") || "").trim();
  const params: unknown[] = [];
  const where: string[] = [];
  if (GROUPS[group]) {
    params.push(GROUPS[group]);
    where.push(`status = ANY($${params.length}::text[])`);
  }
  if (search) {
    const digits = search.replace(/\D/g, "");
    params.push(`%${search.toLowerCase()}%`);
    const p = params.length;
    const conds = [`lower(customer_name) LIKE $${p}`];
    if (digits) {
      params.push(`%${digits}%`);
      conds.push(`regexp_replace(phone, '\\D', '', 'g') LIKE $${params.length}`);
      params.push(Number(digits.slice(0, 9)));
      conds.push(`number = $${params.length}`);
    }
    where.push(`(${conds.join(" OR ")})`);
  }
  const rows = await q<OrderRow>(
    `SELECT * FROM orders ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY CASE status WHEN 'payment_review' THEN 0 ELSE 1 END, created_at DESC LIMIT 200`,
    params,
  );
  const counts = await q<{ status: string; n: number }>("SELECT status, count(*)::int AS n FROM orders GROUP BY status");
  const byStatus = Object.fromEntries(counts.map((c) => [c.status, c.n]));
  const groupCounts = Object.fromEntries(
    Object.entries(GROUPS).map(([k, sts]) => [k, sts.reduce((s, st) => s + (byStatus[st] ?? 0), 0)]),
  );
  return ok({ orders: rows.map((r) => mapOrder(r)), counts: groupCounts });
});
