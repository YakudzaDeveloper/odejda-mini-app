import { connection } from "next/server";
import { z } from "zod";
import { api, errors, ok, readJson } from "@/lib/server/errors";
import { appUrl, env } from "@/lib/server/env";
import { safeEqual } from "@/lib/server/crypto";
import { hasOwner } from "@/lib/server/auth";
import { getBotConfig } from "@/lib/server/config";
import { configureBot } from "@/lib/server/bot";
import { TelegramError } from "@/lib/server/telegram";

function codeValid(code: string | null | undefined): boolean {
  if (!env.SETUP_CODE || !code) return false;
  return safeEqual(code.trim().toLowerCase(), env.SETUP_CODE.toLowerCase());
}

export const GET = api(async (req) => {
  await connection();
  const code = new URL(req.url).searchParams.get("code");
  if (!codeValid(code)) return ok({ valid: false });
  const [cfg, owner] = await Promise.all([getBotConfig(true), hasOwner()]);
  return ok({
    valid: true,
    configured: !!cfg,
    hasOwner: owner,
    bot: cfg ? { username: cfg.username, name: cfg.name, hasMainWebApp: cfg.hasMainWebApp } : null,
    claimLink: cfg && !owner && cfg.ownerClaimCode ? `https://t.me/${cfg.username}?start=owner_${cfg.ownerClaimCode}` : null,
    appUrl: appUrl(req),
  });
});

const Body = z.object({ code: z.string().min(1), token: z.string().trim().min(20).max(100) });

export const POST = api(async (req) => {
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad("Bot tokenini toʻliq nusxalab qoʻying.");
  if (!codeValid(parsed.data.code)) throw errors.forbidden();
  if (await hasOwner()) {
    throw errors.bad("Doʻkon egasi allaqachon belgilangan. Botni qayta ulash uchun admin panel → Sozlamalar → Bot boʻlimidan foydalaning.");
  }
  const token = parsed.data.token.replace(/\s+/g, "");
  if (!/^\d{5,20}:[A-Za-z0-9_-]{30,60}$/.test(token)) {
    throw errors.bad("Token formati notoʻgʻri. U «123456789:AAH...» koʻrinishida boʻladi — BotFather yuborgan xabardan toʻliq nusxalang.");
  }
  const base = appUrl(req);
  try {
    const cfg = await configureBot(token, base);
    return ok({
      ok: true,
      bot: { username: cfg.username, name: cfg.name, hasMainWebApp: cfg.hasMainWebApp },
      claimLink: cfg.ownerClaimCode ? `https://t.me/${cfg.username}?start=owner_${cfg.ownerClaimCode}` : null,
      appUrl: base,
    });
  } catch (err) {
    if (err instanceof TelegramError) {
      if (err.code === 401 || err.code === 404) throw errors.bad("Token notoʻgʻri yoki bekor qilingan. BotFather'dan yangi token oling.");
      throw errors.bad(`Telegram xatosi: ${err.message}`);
    }
    throw err;
  }
});
