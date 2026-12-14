import { z } from "zod";
import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin, requireOwner } from "@/lib/server/auth";
import { getBotConfig, getBotToken } from "@/lib/server/config";
import { configureBot, refreshBotInfo } from "@/lib/server/bot";
import { appUrl } from "@/lib/server/env";
import { TelegramError, tg } from "@/lib/server/telegram";

export const GET = api(async (req) => {
  await requireAdmin(req);
  const cfg = await refreshBotInfo();
  let webhook: { url: string; pending_update_count: number; last_error_message?: string } | null = null;
  try {
    webhook = await tg("getWebhookInfo");
  } catch {
    webhook = null;
  }
  return ok({
    bot: cfg ? { username: cfg.username, name: cfg.name, hasMainWebApp: cfg.hasMainWebApp, configuredAt: cfg.configuredAt } : null,
    webhook: webhook
      ? { ok: !!webhook.url, pending: webhook.pending_update_count, lastError: webhook.last_error_message ?? null }
      : null,
    appUrl: appUrl(req),
  });
});

const Body = z.object({ token: z.string().trim().max(100).optional() });

/** Botni qayta sozlash (webhook, menyu) yoki yangi token bilan ulash — faqat do'kon egasi */
export const POST = api(async (req) => {
  await requireOwner(req);
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) throw errors.bad("Notoʻgʻri soʻrov.");
  const token = parsed.data.token?.replace(/\s+/g, "") || (await getBotToken());
  if (!token) throw errors.botNotConfigured();
  if (parsed.data.token && !/^\d{5,20}:[A-Za-z0-9_-]{30,60}$/.test(token)) throw errors.bad("Token formati notoʻgʻri.");
  try {
    const prev = await getBotConfig(true);
    const cfg = await configureBot(token, appUrl(req));
    return ok({
      bot: { username: cfg.username, name: cfg.name, hasMainWebApp: cfg.hasMainWebApp },
      changed: prev?.id !== cfg.id,
    });
  } catch (err) {
    if (err instanceof TelegramError) throw errors.bad(`Telegram: ${err.message}`);
    throw err;
  }
});
