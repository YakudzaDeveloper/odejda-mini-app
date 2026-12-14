import { after } from "next/server";
import { type Lang, isLang } from "@/lib/i18n";
import { api, ok } from "@/lib/server/errors";
import { getRole, requireUser, setUserLang, upsertUser } from "@/lib/server/auth";
import { applyChatLang, ensureBotSetupCurrent } from "@/lib/server/bot";
import { q1 } from "@/lib/server/db";
import type { SessionInfo } from "@/lib/types";

/** Ilova ochilganda (va til o'zgarganda) chaqiriladi: foydalanuvchini va tilini saqlaydi */
export const POST = api(async (req) => {
  const { user } = await requireUser(req);
  const body = (await req.json().catch(() => ({}))) as { lang?: unknown };
  await upsertUser(user);
  after(() => ensureBotSetupCurrent());
  let chosenLang: Lang | null = null;
  if (isLang(body.lang)) {
    const lang = body.lang;
    chosenLang = lang;
    const changed = await setUserLang(user.id, lang);
    // Bot menyu tugmasi va buyruqlarini shu tilga moslaymiz
    if (changed) after(() => applyChatLang(user.id, lang).catch(() => {}));
  }
  const [role, saved, active] = await Promise.all([
    getRole(user.id),
    q1<{ saved_name: string | null; phone: string | null; saved_address: string | null; lang: string | null }>(
      "SELECT saved_name, phone, saved_address, lang FROM users WHERE id = $1",
      [user.id],
    ),
    q1<{ n: number }>(
      "SELECT count(*)::int AS n FROM orders WHERE user_id = $1 AND status IN ('awaiting_payment','payment_review','confirmed','shipping','ready')",
      [user.id],
    ),
  ]);
  const info: SessionInfo = {
    user: {
      id: user.id,
      firstName: user.first_name,
      lastName: user.last_name ?? null,
      username: user.username ?? null,
      photoUrl: user.photo_url ?? null,
    },
    role,
    saved: { name: saved?.saved_name ?? null, phone: saved?.phone ?? null, address: saved?.saved_address ?? null },
    activeOrders: active?.n ?? 0,
    lang: chosenLang ?? (saved?.lang && isLang(saved.lang) ? saved.lang : null),
  };
  return ok(info);
});
