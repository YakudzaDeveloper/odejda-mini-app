import { api, errors, ok } from "@/lib/server/errors";
import { requireOwner } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { randomCode } from "@/lib/server/crypto";
import { getBotConfig } from "@/lib/server/config";

/** Yangi admin (menejer) uchun bir martalik taklif havolasi (24 soat amal qiladi) */
export const POST = api(async (req) => {
  const { user } = await requireOwner(req);
  const bot = await getBotConfig();
  if (!bot?.username) throw errors.botNotConfigured();
  const code = randomCode(16);
  await q("INSERT INTO admin_invites (code, created_by, expires_at) VALUES ($1, $2, now() + interval '24 hours')", [
    code,
    user.id,
  ]);
  return ok({ link: `https://t.me/${bot.username}?start=inv_${code}`, expiresInHours: 24 });
});
