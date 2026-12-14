import { api, ok } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { deleteDemoData } from "@/lib/server/admin";

/** Namuna mahsulotlarni o'chirish */
export const DELETE = api(async (req) => {
  await requireAdmin(req);
  await deleteDemoData();
  return ok({ ok: true });
});
