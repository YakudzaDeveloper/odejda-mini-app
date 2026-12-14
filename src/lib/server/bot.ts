import "server-only";
import { formatMoney } from "@/lib/shared";
import { adminChatIds, getRole, hasOwner, upsertUser } from "./auth";
import { type BotConfig, encryptToken, getBotConfig, getSettings, patchBotConfig, saveBotConfig } from "./config";
import { randomCode, webhookSecret } from "./crypto";
import { q, q1 } from "./db";
import { appUrl } from "./env";
import { type OrderAction, getOrderRow, transitionOrder } from "./orders";
import { afterTransition, refreshAdminMessages, sendReceiptToAdmins } from "./notify";
import {
  type TgCallbackQuery,
  type TgMessage,
  type TgUpdate,
  type TgUser,
  TelegramError,
  escapeHtml,
  tg,
  tgSafe,
} from "./telegram";

const COMMANDS = [
  { command: "start", description: "Doʻkonni ochish" },
  { command: "orders", description: "Mening buyurtmalarim" },
  { command: "help", description: "Yordam va aloqa" },
];

const ADMIN_COMMANDS = [...COMMANDS, { command: "admin", description: "Admin panel" }];

/** Botni ulash: tokenni tekshiradi, webhook, menyu tugmasi va buyruqlarni o'rnatadi */
export async function configureBot(token: string, baseUrl: string): Promise<BotConfig> {
  const me = await tg<{ id: number; username: string; first_name: string; has_main_web_app?: boolean }>(
    "getMe",
    {},
    token,
  );
  const settings = await getSettings(true);
  await tg(
    "setWebhook",
    {
      url: `${baseUrl}/api/telegram/webhook`,
      secret_token: webhookSecret(),
      allowed_updates: ["message", "callback_query", "my_chat_member"],
      drop_pending_updates: true,
      max_connections: 40,
    },
    token,
  );
  await tg(
    "setChatMenuButton",
    { menu_button: { type: "web_app", text: "Doʻkon", web_app: { url: baseUrl } } },
    token,
  );
  await tg("setMyCommands", { commands: COMMANDS }, token);
  await tg(
    "setMyShortDescription",
    { short_description: `${settings.storeName} — ${settings.tagline}`.slice(0, 120) },
    token,
  ).catch(() => null);
  await tg(
    "setMyDescription",
    {
      description:
        `🛍 ${settings.storeName} — ${settings.tagline}.\n\n` +
        "Katalogni koʻring, oʻlchamni tanlang va bir necha bosishda buyurtma bering. " +
        "Buyurtma holati haqida shu yerda xabar olasiz.\n\nBoshlash uchun «Start» tugmasini bosing 👇",
    },
    token,
  ).catch(() => null);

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
  };
  if (!(await hasOwner())) cfg.ownerClaimCode = cfg.ownerClaimCode || randomCode(20);
  await saveBotConfig(cfg);

  // Mavjud adminlar uchun admin buyruqlari
  for (const id of await adminChatIds()) {
    await tgSafe("setMyCommands", { commands: ADMIN_COMMANDS, scope: { type: "chat", chat_id: id } });
  }
  return cfg;
}

/** getMe orqali Main Mini App yoqilganini qayta tekshirish */
export async function refreshBotInfo(): Promise<BotConfig | null> {
  const cfg = await getBotConfig(true);
  if (!cfg) return null;
  try {
    const me = await tg<{ username: string; first_name: string; has_main_web_app?: boolean }>("getMe");
    return await patchBotConfig({ username: me.username, name: me.first_name, hasMainWebApp: !!me.has_main_web_app });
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
    await q("UPDATE users SET is_blocked = $2 WHERE id = $1", [
      update.my_chat_member.from.id,
      status === "kicked",
    ]);
  }
}

function shopButton(text = "🛍 Doʻkonni ochish", path = "") {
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
  const text = (msg.text ?? "").trim();

  if (text.startsWith("/start")) {
    const payload = text.split(/\s+/)[1] ?? "";
    if (payload.startsWith("owner_")) return claimOwner(from, payload.slice(6));
    if (payload.startsWith("inv_")) return claimInvite(from, payload.slice(4));
    if (payload.startsWith("p_")) return sendProductCard(from.id, Number(payload.slice(2)));
    return sendWelcome(from);
  }
  if (text === "/orders") {
    return send(from.id, "📦 Buyurtmalaringiz holatini shu yerda koʻrishingiz mumkin:", [
      [shopButton("📦 Mening buyurtmalarim", "/orders")],
    ]);
  }
  if (text === "/admin") {
    const role = await getRole(from.id);
    if (!role) return send(from.id, "Bu buyruq faqat doʻkon adminlari uchun.");
    return send(from.id, "⚙️ Admin panel:", [[shopButton("⚙️ Admin panelni ochish", "/admin")]]);
  }
  if (text === "/help") return sendHelp(from.id);

  // Chek rasmi
  const photoId = msg.photo?.[msg.photo.length - 1]?.file_id;
  const docId = msg.document?.mime_type?.startsWith("image/") ? msg.document.file_id : undefined;
  if (photoId || docId) return handleReceiptPhoto(from, (photoId || docId) as string);

  return send(
    from.id,
    "Assalomu alaykum! 👋 Xarid qilish uchun pastdagi tugma orqali doʻkonni oching. Savollar boʻlsa — /help",
    [[shopButton()]],
  );
}

async function sendWelcome(from: TgUser) {
  const s = await getSettings();
  const role = await getRole(from.id);
  const name = escapeHtml(from.first_name || "");
  const lines = [
    `Assalomu alaykum${name ? `, ${name}` : ""}! 👋`,
    "",
    `<b>${escapeHtml(s.storeName)}</b> — ${escapeHtml(s.tagline)}.`,
    "",
    "🛍 Katalogni koʻring, oʻlchamni tanlang va bir necha bosishda buyurtma bering.",
    "📦 Buyurtma holati haqida shu chatda xabar beramiz.",
  ];
  const keyboard: unknown[][] = [[shopButton()], [shopButton("📦 Buyurtmalarim", "/orders")]];
  if (role) keyboard.push([shopButton("⚙️ Admin panel", "/admin")]);
  if (s.logo?.url && /^https:\/\//.test(s.logo.url)) {
    const sent = await tgSafe("sendPhoto", {
      chat_id: from.id,
      photo: s.logo.url,
      caption: lines.join("\n"),
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: keyboard },
    });
    if (sent) return;
  }
  await send(from.id, lines.join("\n"), keyboard);
}

async function sendHelp(chatId: number) {
  const s = await getSettings();
  const lines = [`ℹ️ <b>${escapeHtml(s.storeName)}</b>`];
  if (s.phone) lines.push(`📞 ${escapeHtml(s.phone)}`);
  if (s.supportUsername) lines.push(`💬 @${escapeHtml(s.supportUsername.replace(/^@/, ""))}`);
  if (s.instagram) lines.push(`📸 Instagram: ${escapeHtml(s.instagram)}`);
  if (s.address) lines.push(`📍 ${escapeHtml(s.address)}`);
  if (s.workingHours) lines.push(`🕒 ${escapeHtml(s.workingHours)}`);
  lines.push("", "Buyurtma berish uchun doʻkonni oching 👇");
  await send(chatId, lines.join("\n"), [[shopButton()]]);
}

async function sendProductCard(chatId: number, productId: number) {
  const p = await q1<{ id: number; title: string; price: number; images: { url: string }[]; is_active: boolean }>(
    "SELECT id, title, price, images, is_active FROM products WHERE id = $1",
    [productId],
  );
  if (!p || !p.is_active) return sendWelcome({ id: chatId, first_name: "" });
  const caption = `<b>${escapeHtml(p.title)}</b>\n${formatMoney(Number(p.price)).replace(/ /g, " ")}`;
  const keyboard = [[shopButton("👀 Koʻrish va buyurtma berish", `/product/${p.id}`)]];
  const img = p.images?.[0]?.url;
  if (img && /^https:\/\//.test(img)) {
    const sent = await tgSafe("sendPhoto", {
      chat_id: chatId,
      photo: img,
      caption,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: keyboard },
    });
    if (sent) return;
  }
  await send(chatId, caption, keyboard);
}

async function claimOwner(from: TgUser, code: string) {
  const cfg = await getBotConfig(true);
  if (await hasOwner()) {
    const role = await getRole(from.id);
    if (role) return send(from.id, "✅ Siz allaqachon adminsiz.", [[shopButton("⚙️ Admin panel", "/admin")]]);
    return send(from.id, "Bu havola allaqachon ishlatilgan.");
  }
  if (!cfg?.ownerClaimCode || cfg.ownerClaimCode !== code) {
    return send(from.id, "Havola notoʻgʻri yoki eskirgan. Sozlash sahifasidagi yangi havoladan foydalaning.");
  }
  await q(
    `INSERT INTO admins (user_id, role) VALUES ($1, 'owner')
     ON CONFLICT (user_id) DO UPDATE SET role = 'owner'`,
    [from.id],
  );
  await patchBotConfig({ ownerClaimCode: null });
  await tgSafe("setMyCommands", { commands: ADMIN_COMMANDS, scope: { type: "chat", chat_id: from.id } });
  await send(
    from.id,
    "🎉 <b>Tabriklaymiz! Siz doʻkon egasi (admin) boʻldingiz.</b>\n\n" +
      "Endi yangi buyurtmalar va cheklar shu chatga keladi — ularni shu yerning oʻzida tasdiqlaysiz.\n\n" +
      "Boshlash uchun admin panelni oching: karta raqamingizni kiriting va mahsulotlaringizni qoʻshing.",
    [[shopButton("⚙️ Admin panelni ochish", "/admin")], [shopButton("🛍 Doʻkonni koʻrish")]],
  );
}

async function claimInvite(from: TgUser, code: string) {
  const inv = await q1<{ code: string; used_by: number | null; expires_at: Date }>(
    "SELECT code, used_by, expires_at FROM admin_invites WHERE code = $1",
    [code],
  );
  if (!inv || inv.used_by || new Date(inv.expires_at).getTime() < Date.now()) {
    return send(from.id, "Taklif havolasi notoʻgʻri yoki muddati tugagan. Doʻkon egasidan yangi havola soʻrang.");
  }
  const existing = await getRole(from.id);
  if (!existing) {
    await q("INSERT INTO admins (user_id, role, added_by) VALUES ($1, 'admin', (SELECT created_by FROM admin_invites WHERE code = $2))", [
      from.id,
      code,
    ]);
  }
  await q("UPDATE admin_invites SET used_by = $2, used_at = now() WHERE code = $1", [code, from.id]);
  await tgSafe("setMyCommands", { commands: ADMIN_COMMANDS, scope: { type: "chat", chat_id: from.id } });
  await send(from.id, "✅ Siz doʻkon admini boʻldingiz! Yangi buyurtmalar endi sizga ham keladi.", [
    [shopButton("⚙️ Admin panelni ochish", "/admin")],
  ]);
  const inviter = await q1<{ created_by: number }>("SELECT created_by FROM admin_invites WHERE code = $1", [code]);
  if (inviter?.created_by) {
    await send(
      inviter.created_by,
      `👤 ${escapeHtml(from.first_name)}${from.username ? ` (@${escapeHtml(from.username)})` : ""} admin sifatida qoʻshildi.`,
    );
  }
}

async function handleReceiptPhoto(from: TgUser, fileId: string) {
  const order = await q1<{ id: number; number: number }>(
    `SELECT id, number FROM orders WHERE user_id = $1 AND status IN ('awaiting_payment', 'payment_review')
     ORDER BY created_at DESC LIMIT 1`,
    [from.id],
  );
  if (!order) {
    return send(
      from.id,
      "Rasm uchun rahmat! Ammo sizda toʻlov kutilayotgan buyurtma topilmadi. Buyurtma berish uchun doʻkonni oching.",
      [[shopButton()]],
    );
  }
  try {
    await transitionOrder(order.id, "receipt", {
      actor: from.id,
      receipt: { tgFileId: fileId, via: "chat", at: new Date().toISOString() },
    });
  } catch (err) {
    return send(from.id, err instanceof Error ? err.message : "Chekni qabul qilib boʻlmadi.");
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

const ACTION_DONE_TEXT: Record<OrderAction, string> = {
  confirm_payment: "✅ Toʻlov tasdiqlandi",
  reject_payment: "↩️ Chek rad etildi",
  ship: "🚚 Yoʻlga chiqdi",
  ready: "🏬 Olib ketishga tayyor",
  complete: "🎉 Yakunlandi",
  cancel: "❌ Bekor qilindi",
  receipt: "",
  cancel_by_customer: "",
  expire: "",
};

async function handleCallback(cb: TgCallbackQuery): Promise<void> {
  const data = cb.data ?? "";
  const m = data.match(/^o:(\d+):(.+)$/);
  if (!m) {
    await tgSafe("answerCallbackQuery", { callback_query_id: cb.id });
    return;
  }
  const role = await getRole(cb.from.id);
  if (!role) {
    await tgSafe("answerCallbackQuery", { callback_query_id: cb.id, text: "Ruxsat yoʻq", show_alert: true });
    return;
  }
  const orderId = Number(m[1]);
  const cmd = m[2];
  const chatId = cb.message?.chat.id;
  const messageId = cb.message?.message_id;

  if (cmd === "cancel?" || cmd === "back") {
    await tgSafe("answerCallbackQuery", { callback_query_id: cb.id });
    if (chatId && messageId) {
      await refreshAdminMessages(orderId, cmd === "cancel?" ? { confirmCancelFor: { chatId, messageId } } : {});
    }
    return;
  }
  const action = ACTIONS[cmd];
  if (!action) {
    await tgSafe("answerCallbackQuery", { callback_query_id: cb.id });
    return;
  }
  try {
    await transitionOrder(orderId, action, { actor: cb.from.id });
    await tgSafe("answerCallbackQuery", { callback_query_id: cb.id, text: ACTION_DONE_TEXT[action] });
    await afterTransition(orderId, action);
  } catch (err) {
    const text =
      err instanceof TelegramError ? "Telegram xatosi" : err instanceof Error ? err.message : "Xatolik yuz berdi";
    await tgSafe("answerCallbackQuery", { callback_query_id: cb.id, text: text.slice(0, 190), show_alert: true });
    const order = await getOrderRow(orderId);
    if (order) await refreshAdminMessages(orderId);
  }
}
