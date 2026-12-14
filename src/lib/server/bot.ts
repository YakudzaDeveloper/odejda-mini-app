import "server-only";
import { type Lang, fmtMoney, getDict } from "@/lib/i18n";
import { srv } from "@/lib/i18n/server";
import { adminChatIds, getRole, hasOwner, upsertUser, userLang, usersLangs } from "./auth";
import { type BotConfig, encryptToken, getBotConfig, getBotToken, getSettings, patchBotConfig, saveBotConfig } from "./config";
import { randomCode, webhookSecret } from "./crypto";
import { q, q1 } from "./db";
import { appUrl } from "./env";
import { type OrderAction, getOrderRow, transitionOrder } from "./orders";
import { afterTransition, refreshAdminMessages, sendReceiptToAdmins } from "./notify";
import { type TgCallbackQuery, type TgMessage, type TgUpdate, type TgUser, TelegramError, escapeHtml, tg, tgSafe } from "./telegram";
import { ApiError } from "./errors";
import { errText } from "@/lib/i18n/server";

// Telegram'da buyruqlar/tavsif faqat Telegram qo'llaydigan tillar uchun alohida o'rnatiladi
const TG_LANGS: { code: string | null; lang: Lang }[] = [
  { code: null, lang: "uz" },
  { code: "uz", lang: "uz" },
  { code: "ru", lang: "ru" },
  { code: "en", lang: "en" },
];

function commands(lang: Lang, admin = false) {
  const c = srv(lang).bot.commands;
  const list = [
    { command: "start", description: c.start },
    { command: "orders", description: c.orders },
    { command: "help", description: c.help },
  ];
  if (admin) list.push({ command: "admin", description: c.admin });
  return list;
}

function localTagline(lang: Lang, tagline: string, i18n?: Partial<Record<Lang, { tagline?: string }>>) {
  const own = i18n?.[lang]?.tagline?.trim();
  if (own) return own;
  if (tagline === getDict("uz").defaults.tagline) return getDict(lang).defaults.tagline;
  return tagline;
}

/**
 * Bot sozlamalari versiyasi. Oshirilsa (masalan, yangi til qo'shilganda), ulangan bot keyingi
 * murojaatda o'zini bir marta avtomatik qayta sozlaydi (buyruqlar, tavsiflar, menyu tugmasi).
 */
export const BOT_SETUP_VERSION = 2;

/** Botni ulash: tokenni tekshiradi, webhook, menyu tugmasi, buyruqlar va tavsifni o'rnatadi */
export async function configureBot(
  token: string,
  baseUrl: string,
  opts: { dropPending?: boolean } = {},
): Promise<BotConfig> {
  const me = await tg<{ id: number; username: string; first_name: string; has_main_web_app?: boolean }>("getMe", {}, token);
  const settings = await getSettings(true);
  await tg(
    "setWebhook",
    {
      url: `${baseUrl}/api/telegram/webhook`,
      secret_token: webhookSecret(),
      allowed_updates: ["message", "callback_query", "my_chat_member"],
      drop_pending_updates: opts.dropPending ?? true,
      max_connections: 40,
    },
    token,
  );
  await tg("setChatMenuButton", { menu_button: { type: "web_app", text: srv("uz").bot.menuButton, web_app: { url: baseUrl } } }, token);
  for (const { code, lang } of TG_LANGS) {
    const extra = code ? { language_code: code } : {};
    const b = srv(lang).bot;
    const tagline = localTagline(lang, settings.tagline, settings.i18n);
    await tg("setMyCommands", { commands: commands(lang), ...extra }, token).catch(() => null);
    await tg("setMyShortDescription", { short_description: b.shortDescription(settings.storeName, tagline).slice(0, 120), ...extra }, token).catch(
      () => null,
    );
    await tg("setMyDescription", { description: b.description(settings.storeName, tagline).slice(0, 512), ...extra }, token).catch(() => null);
  }

  const prev = await getBotConfig(true);
  const cfg: BotConfig = {
    tokenEnc: encryptToken(token),
    id: me.id,
    username: me.username,
    name: me.first_name,
    hasMainWebApp: !!me.has_main_web_app,
    webhookUrl: `${baseUrl}/api/telegram/webhook`,
    configuredAt: new Date().toISOString(),
    ownerClaimCode: prev?.id === me.id ? (prev.ownerClaimCode ?? null) : null,
    setupVersion: BOT_SETUP_VERSION,
  };
  if (!(await hasOwner())) cfg.ownerClaimCode = cfg.ownerClaimCode || randomCode(20);
  await saveBotConfig(cfg);

  // Mavjud adminlar uchun admin buyruqlari va shaxsiy menyu tugmasi (o'z tilida)
  const admins = await adminChatIds();
  const langs = await usersLangs(admins);
  for (const id of admins) await applyChatLang(id, langs.get(id) ?? "uz", true);
  return cfg;
}

let setupChecked = false;

/** Bot eski versiyada sozlangan bo'lsa — bir marta qayta sozlash (yangi tillar uchun buyruq va tavsiflar) */
export async function ensureBotSetupCurrent(): Promise<void> {
  if (setupChecked) return;
  setupChecked = true;
  try {
    const cfg = await getBotConfig(true);
    if (!cfg || (cfg.setupVersion ?? 1) >= BOT_SETUP_VERSION) return;
    const token = await getBotToken();
    if (!token) return;
    await configureBot(token, appUrl(), { dropPending: false });
    console.log(`[bot] sozlamalar ${BOT_SETUP_VERSION}-versiyaga yangilandi`);
  } catch (err) {
    setupChecked = false;
    console.error("[bot] qayta sozlash xatosi:", err);
  }
}

/** Bitta chat uchun: buyruqlar va menyu tugmasini foydalanuvchi tiliga moslash */
export async function applyChatLang(chatId: number, lang: Lang, admin?: boolean): Promise<void> {
  const isAdmin = admin ?? !!(await getRole(chatId));
  await tgSafe("setMyCommands", { commands: commands(lang, isAdmin), scope: { type: "chat", chat_id: chatId } });
  await tgSafe("setChatMenuButton", {
    chat_id: chatId,
    menu_button: { type: "web_app", text: srv(lang).bot.menuButton, web_app: { url: appUrl() } },
  });
}

/** getMe orqali Main Mini App yoqilganini qayta tekshirish (o'zgargan bo'lsagina saqlanadi) */
export async function refreshBotInfo(): Promise<BotConfig | null> {
  const cfg = await getBotConfig(true);
  if (!cfg) return null;
  try {
    const me = await tg<{ username: string; first_name: string; has_main_web_app?: boolean }>("getMe");
    const patch = { username: me.username, name: me.first_name, hasMainWebApp: !!me.has_main_web_app };
    if (patch.username === cfg.username && patch.name === cfg.name && patch.hasMainWebApp === cfg.hasMainWebApp) return cfg;
    return await patchBotConfig(patch);
  } catch {
    return cfg;
  }
}

// ---------------- Webhook ----------------

export async function handleUpdate(update: TgUpdate): Promise<void> {
  if (update.message) return handleMessage(update.message);
  if (update.callback_query) return handleCallback(update.callback_query);
  if (update.my_chat_member && update.my_chat_member.chat.type === "private") {
    const status = update.my_chat_member.new_chat_member.status;
    await q("UPDATE users SET is_blocked = $2 WHERE id = $1", [update.my_chat_member.from.id, status === "kicked"]);
  }
}

function webButton(text: string, path = "") {
  return { text, web_app: { url: `${appUrl()}${path}` } };
}

async function send(chatId: number, text: string, keyboard?: unknown[][]) {
  await tgSafe("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}),
  });
}

async function handleMessage(msg: TgMessage): Promise<void> {
  if (msg.chat.type !== "private" || !msg.from || msg.from.is_bot) return;
  const from = msg.from;
  await upsertUser(from, { botStarted: true, allowsWrite: true });
  const lang = await userLang(from.id, from.language_code);
  const b = srv(lang).bot;
  const text = (msg.text ?? "").trim();

  if (text.startsWith("/start")) {
    const payload = text.split(/\s+/)[1] ?? "";
    if (payload.startsWith("owner_")) return claimOwner(from, payload.slice(6), lang);
    if (payload.startsWith("inv_")) return claimInvite(from, payload.slice(4), lang);
    if (payload.startsWith("p_")) return sendProductCard(from, Number(payload.slice(2)), lang);
    return sendWelcome(from, lang);
  }
  if (text === "/orders") return send(from.id, b.ordersText, [[webButton(b.ordersButton, "/orders")]]);
  if (text === "/admin") {
    const role = await getRole(from.id);
    if (!role) return send(from.id, b.adminOnly);
    return send(from.id, b.adminPanelText, [[webButton(b.openAdmin, "/admin")]]);
  }
  if (text === "/help") return sendHelp(from.id, lang);

  // Chek rasmi
  const photoId = msg.photo?.[msg.photo.length - 1]?.file_id;
  const docId = msg.document?.mime_type?.startsWith("image/") ? msg.document.file_id : undefined;
  if (photoId || docId) return handleReceiptPhoto(from, (photoId || docId) as string, lang);

  return send(from.id, b.fallback, [[webButton(b.shopButton)]]);
}

async function sendWelcome(from: TgUser, lang: Lang) {
  const s = await getSettings();
  const b = srv(lang).bot;
  const role = await getRole(from.id);
  const caption = b.welcome(escapeHtml(from.first_name || ""), escapeHtml(s.storeName), escapeHtml(localTagline(lang, s.tagline, s.i18n)));
  const keyboard: unknown[][] = [[webButton(b.shopButton)], [webButton(b.ordersButton, "/orders")]];
  if (role) keyboard.push([webButton(b.adminButton, "/admin")]);
  if (s.logo?.url && /^https:\/\//.test(s.logo.url)) {
    const sent = await tgSafe("sendPhoto", {
      chat_id: from.id,
      photo: s.logo.url,
      caption,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: keyboard },
    });
    if (sent) return;
  }
  await send(from.id, caption, keyboard);
}

async function sendHelp(chatId: number, lang: Lang) {
  const s = await getSettings();
  const b = srv(lang).bot;
  const lines = [`ℹ️ <b>${escapeHtml(s.storeName)}</b>`];
  if (s.phone) lines.push(`📞 ${escapeHtml(s.phone)}`);
  if (s.supportUsername) lines.push(`💬 @${escapeHtml(s.supportUsername.replace(/^@/, ""))}`);
  if (s.instagram) lines.push(`📸 Instagram: ${escapeHtml(s.instagram)}`);
  if (s.address) lines.push(`📍 ${escapeHtml(s.address)}`);
  if (s.workingHours) lines.push(`🕒 ${escapeHtml(s.workingHours)}`);
  lines.push("", b.helpCta);
  await send(chatId, lines.join("\n"), [[webButton(b.shopButton)]]);
}

async function sendProductCard(from: TgUser, productId: number, lang: Lang) {
  const p = await q1<{
    id: number;
    title: string;
    price: number;
    images: { url: string }[];
    is_active: boolean;
    i18n: Partial<Record<Lang, { title?: string }>> | null;
  }>("SELECT id, title, price, images, is_active, i18n FROM products WHERE id = $1", [productId]);
  if (!p || !p.is_active) return sendWelcome(from, lang);
  const title = (lang !== "uz" && p.i18n?.[lang]?.title?.trim()) || p.title;
  const caption = `<b>${escapeHtml(title)}</b>\n${fmtMoney(Number(p.price), lang).replace(/ /g, " ")}`;
  const keyboard = [[webButton(srv(lang).bot.productView, `/product/${p.id}`)]];
  const img = p.images?.[0]?.url;
  if (img && /^https:\/\//.test(img)) {
    const sent = await tgSafe("sendPhoto", { chat_id: from.id, photo: img, caption, parse_mode: "HTML", reply_markup: { inline_keyboard: keyboard } });
    if (sent) return;
  }
  await send(from.id, caption, keyboard);
}

async function claimOwner(from: TgUser, code: string, lang: Lang) {
  const b = srv(lang).bot;
  const cfg = await getBotConfig(true);
  if (await hasOwner()) {
    const role = await getRole(from.id);
    if (role) return send(from.id, b.alreadyAdmin, [[webButton(b.adminButton, "/admin")]]);
    return send(from.id, b.linkUsed);
  }
  if (!cfg?.ownerClaimCode || cfg.ownerClaimCode !== code) return send(from.id, b.linkInvalid);
  await q(
    `INSERT INTO admins (user_id, role) VALUES ($1, 'owner')
     ON CONFLICT (user_id) DO UPDATE SET role = 'owner'`,
    [from.id],
  );
  await patchBotConfig({ ownerClaimCode: null });
  await applyChatLang(from.id, lang, true);
  await send(from.id, b.ownerWelcome, [[webButton(b.openAdmin, "/admin")], [webButton(b.viewShop)]]);
}

async function claimInvite(from: TgUser, code: string, lang: Lang) {
  const b = srv(lang).bot;
  const inv = await q1<{ code: string; used_by: number | null; expires_at: Date; created_by: number | null }>(
    "SELECT code, used_by, expires_at, created_by FROM admin_invites WHERE code = $1",
    [code],
  );
  if (!inv || inv.used_by || new Date(inv.expires_at).getTime() < Date.now()) return send(from.id, b.inviteInvalid);
  if (!(await getRole(from.id))) {
    await q("INSERT INTO admins (user_id, role, added_by) VALUES ($1, 'admin', $2)", [from.id, inv.created_by]);
  }
  await q("UPDATE admin_invites SET used_by = $2, used_at = now() WHERE code = $1", [code, from.id]);
  await applyChatLang(from.id, lang, true);
  await send(from.id, b.inviteOk, [[webButton(b.openAdmin, "/admin")]]);
  if (inv.created_by) {
    const ownerLang = await userLang(inv.created_by);
    const who = `${escapeHtml(from.first_name)}${from.username ? ` (@${escapeHtml(from.username)})` : ""}`;
    await send(inv.created_by, srv(ownerLang).bot.adminAdded(who));
  }
}

async function handleReceiptPhoto(from: TgUser, fileId: string, lang: Lang) {
  const b = srv(lang).bot;
  const order = await q1<{ id: number; number: number }>(
    `SELECT id, number FROM orders WHERE user_id = $1 AND status IN ('awaiting_payment', 'payment_review')
     ORDER BY created_at DESC LIMIT 1`,
    [from.id],
  );
  if (!order) return send(from.id, b.receiptNoOrder, [[webButton(b.shopButton)]]);
  try {
    await transitionOrder(order.id, "receipt", {
      actor: from.id,
      receipt: { tgFileId: fileId, via: "chat", at: new Date().toISOString() },
    });
  } catch (err) {
    return send(from.id, err instanceof ApiError ? errText(lang, err.key, err.params) : b.receiptError);
  }
  await sendReceiptToAdmins(order.id, { tgFileId: fileId });
  await afterTransition(order.id, "receipt");
}

const ACTIONS: Record<string, OrderAction> = {
  paid: "confirm_payment",
  reject: "reject_payment",
  ship: "ship",
  ready: "ready",
  done: "complete",
  "cancel!": "cancel",
};

async function handleCallback(cb: TgCallbackQuery): Promise<void> {
  const lang = await userLang(cb.from.id, cb.from.language_code);
  const b = srv(lang).bot;
  const data = cb.data ?? "";
  const m = data.match(/^o:(\d+):(.+)$/);
  if (!m) {
    await tgSafe("answerCallbackQuery", { callback_query_id: cb.id });
    return;
  }
  const role = await getRole(cb.from.id);
  if (!role) {
    await tgSafe("answerCallbackQuery", { callback_query_id: cb.id, text: b.noPermission, show_alert: true });
    return;
  }
  const orderId = Number(m[1]);
  const cmd = m[2];
  const chatId = cb.message?.chat.id;
  const messageId = cb.message?.message_id;

  if (cmd === "cancel?" || cmd === "back") {
    await tgSafe("answerCallbackQuery", { callback_query_id: cb.id });
    if (chatId && messageId) await refreshAdminMessages(orderId, cmd === "cancel?" ? { confirmCancelFor: { chatId, messageId } } : {});
    return;
  }
  const action = ACTIONS[cmd];
  if (!action) {
    await tgSafe("answerCallbackQuery", { callback_query_id: cb.id });
    return;
  }
  try {
    await transitionOrder(orderId, action, { actor: cb.from.id });
    const done = b.actionDone[action as keyof typeof b.actionDone];
    await tgSafe("answerCallbackQuery", { callback_query_id: cb.id, text: done });
    await afterTransition(orderId, action);
  } catch (err) {
    const text =
      err instanceof TelegramError
        ? b.tgError
        : err instanceof ApiError
          ? errText(lang, err.key, err.params)
          : b.genericError;
    await tgSafe("answerCallbackQuery", { callback_query_id: cb.id, text: text.slice(0, 190), show_alert: true });
    const order = await getOrderRow(orderId);
    if (order) await refreshAdminMessages(orderId);
  }
}
