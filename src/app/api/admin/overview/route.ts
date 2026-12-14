import { api, ok } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { getStats } from "@/lib/server/admin";
import { getBotConfig, getSettings } from "@/lib/server/config";
import { refreshBotInfo } from "@/lib/server/bot";
import { q, q1 } from "@/lib/server/db";
import { type OrderRow, mapOrder } from "@/lib/server/orders";

export const GET = api(async (req) => {
  const { role } = await requireAdmin(req);
  const settings = await getSettings(true);
  const [stats, savedBot, counts, recent] = await Promise.all([
    getStats(7),
    getBotConfig(true),
    q1<{ real: number; demo: number; categories: number; low: number }>(
      `SELECT count(*) FILTER (WHERE NOT is_demo)::int AS real,
              count(*) FILTER (WHERE is_demo)::int AS demo,
              (SELECT count(*)::int FROM categories WHERE NOT is_demo) AS categories,
              (SELECT count(DISTINCT p.id)::int FROM products p JOIN product_variants v ON v.product_id = p.id
                 WHERE NOT p.is_demo AND p.is_active AND v.stock <= $1 AND v.stock > 0) AS low
       FROM products`,
      [settings.lowStockThreshold],
    ),
    q<OrderRow>(
      `SELECT * FROM orders WHERE status IN ('payment_review','awaiting_payment','confirmed','shipping','ready')
       ORDER BY CASE status WHEN 'payment_review' THEN 0 WHEN 'confirmed' THEN 1 ELSE 2 END, created_at DESC LIMIT 6`,
    ),
  ]);
  // Mini App hali yoqilmagan bo'lsa — Telegram'dan qayta tekshiramiz (BotFather'da yoqilgan bo'lishi mumkin)
  const bot = savedBot && !savedBot.hasMainWebApp ? await refreshBotInfo() : savedBot;
  const checklist = [
    { key: "bot", done: !!bot, label: "Bot ulandi", href: "/admin/settings#bot" },
    {
      key: "card",
      done: settings.cards.some((c) => c.number.replace(/\D/g, "").length >= 16),
      label: "Toʻlov uchun karta raqamini kiriting",
      href: "/admin/settings#payment",
    },
    {
      key: "contacts",
      done: !!(settings.phone && (settings.address || settings.pickupAddress)),
      label: "Telefon va manzilni kiriting",
      href: "/admin/settings#contacts",
    },
    { key: "category", done: (counts?.categories ?? 0) > 0, label: "Kategoriyalarni yarating", href: "/admin/categories" },
    { key: "product", done: (counts?.real ?? 0) > 0, label: "Birinchi mahsulotni qoʻshing", href: "/admin/products/new" },
    {
      key: "miniapp",
      done: !!bot?.hasMainWebApp,
      label: "BotFather'da Mini App'ni yoqing",
      href: "/admin/settings#bot",
    },
  ];
  return ok({
    role,
    stats,
    checklist,
    demoProducts: counts?.demo ?? 0,
    lowStock: counts?.low ?? 0,
    recentOrders: recent.map((r) => mapOrder(r)),
    bot: bot ? { username: bot.username, name: bot.name, hasMainWebApp: bot.hasMainWebApp } : null,
  });
});
