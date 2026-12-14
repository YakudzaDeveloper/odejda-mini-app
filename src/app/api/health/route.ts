import { after, connection } from "next/server";
import { env } from "@/lib/server/env";

/** Tizim holati (maxfiy ma'lumotlarsiz) */
export async function GET() {
  await connection();
  const result: Record<string, unknown> = {
    ok: true,
    time: new Date().toISOString(),
    db: env.DATABASE_URL ? "configured" : "missing",
    blob: env.BLOB_READ_WRITE_TOKEN ? "configured" : "missing",
    setupCode: env.SETUP_CODE ? "configured" : "missing",
  };
  if (env.DATABASE_URL) {
    try {
      const { q1 } = await import("@/lib/server/db");
      const { getBotConfig } = await import("@/lib/server/config");
      const products = await q1<{ n: number; demo: number }>(
        "SELECT count(*) FILTER (WHERE NOT is_demo)::int AS n, count(*) FILTER (WHERE is_demo)::int AS demo FROM products",
      );
      const admins = await q1<{ n: number }>("SELECT count(*)::int AS n FROM admins");
      let cfg = await getBotConfig(true);
      if (cfg && !cfg.hasMainWebApp) {
        // BotFather'da Mini App yoqilganini jonli tekshirish
        const { refreshBotInfo } = await import("@/lib/server/bot");
        cfg = await refreshBotInfo();
      }
      result.db = "ok";
      result.products = products?.n ?? 0;
      result.demoProducts = products?.demo ?? 0;
      result.admins = admins?.n ?? 0;
      result.bot = cfg ? { username: cfg.username, hasMainWebApp: cfg.hasMainWebApp, setupVersion: cfg.setupVersion ?? 1 } : null;
      if (cfg) {
        const { ensureBotSetupCurrent } = await import("@/lib/server/bot");
        after(() => ensureBotSetupCurrent());
      }
      if (cfg) {
        const { tg } = await import("@/lib/server/telegram");
        try {
          const info = await tg<{ url: string; pending_update_count: number; last_error_message?: string; last_error_date?: number }>(
            "getWebhookInfo",
          );
          result.webhook = {
            set: !!info.url,
            pending: info.pending_update_count,
            lastError: info.last_error_message ?? null,
            lastErrorAt: info.last_error_date ? new Date(info.last_error_date * 1000).toISOString() : null,
          };
        } catch (err) {
          result.webhook = { error: err instanceof Error ? err.message : String(err) };
        }
      }
    } catch (err) {
      result.ok = false;
      result.db = `error: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
  return Response.json(result, { headers: { "cache-control": "no-store" } });
}
