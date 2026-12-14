import "server-only";
import { type Lang, fmtDateTime, fmtMoney, getDict, reasonText } from "@/lib/i18n";
import { srv } from "@/lib/i18n/server";
import { formatCard, formatPhone } from "@/lib/shared";
import { adminChatIds, userLang, usersLangs } from "./auth";
import { getSettings } from "./config";
import { appUrl } from "./env";
import { type AdminMessage, type OrderRow, getOrderRow, setAdminMessages } from "./orders";
import { type InlineKeyboard, escapeHtml, tg, tgSafe, tgUpload } from "./telegram";
import { q1 } from "./db";

const STATUS_EMOJI: Record<string, string> = {
  awaiting_payment: "⏳",
  payment_review: "🧾",
  confirmed: "✅",
  shipping: "🚚",
  ready: "🏬",
  completed: "🎉",
  cancelled: "❌",
};

const money = (n: number, lang: Lang) => fmtMoney(Number(n), lang).replace(/ /g, " ");

function itemsText(order: OrderRow, lang: Lang): string {
  const colors = getDict(lang).colors;
  return order.items
    .map((it, i) => {
      const meta = [it.size, it.colorName ? (colors[it.colorName] ?? it.colorName) : null].filter(Boolean).join(", ");
      return `${i + 1}. ${escapeHtml(it.title)}${meta ? ` (${escapeHtml(meta)})` : ""} × ${it.qty} — ${money(it.price * it.qty, lang)}`;
    })
    .join("\n");
}

function mapsLink(loc: { lat: number; lng: number }) {
  return `https://maps.google.com/?q=${loc.lat},${loc.lng}`;
}

export async function adminOrderText(order: OrderRow, lang: Lang): Promise<string> {
  const a = srv(lang).bot.a;
  const status = getDict(lang).status[order.status];
  const user = await q1<{ username: string | null }>("SELECT username FROM users WHERE id = $1", [order.user_id]);
  const lines: string[] = [];
  lines.push(a.orderTitle(order.number));
  lines.push(`${STATUS_EMOJI[order.status]} <b>${status}</b>`);
  lines.push("");
  lines.push(`👤 <b>${escapeHtml(order.customer_name)}</b>${user?.username ? ` (@${escapeHtml(user.username)})` : ""}`);
  lines.push(`📞 ${escapeHtml(formatPhone(order.phone))}`);
  if (order.delivery_type === "courier") {
    lines.push(a.courier(escapeHtml(order.address || a.noAddress)));
    if (order.location) lines.push(`<a href="${mapsLink(order.location)}">${a.map}</a>`);
  } else {
    lines.push(a.pickup);
  }
  if (order.comment) lines.push(`💬 ${escapeHtml(order.comment)}`);
  lines.push("");
  lines.push(itemsText(order, lang));
  lines.push("");
  lines.push(`${a.items}: ${money(order.subtotal, lang)}`);
  if (Number(order.discount) > 0)
    lines.push(`${a.discount(order.promo_code ? escapeHtml(order.promo_code) : null)}: −${money(order.discount, lang)}`);
  if (order.delivery_type === "courier")
    lines.push(`${a.delivery}: ${Number(order.delivery_fee) > 0 ? money(order.delivery_fee, lang) : a.free}`);
  lines.push(`<b>${a.total}: ${money(order.total, lang)}</b>`);
  if (order.status === "awaiting_payment" && order.payment_note)
    lines.push(`\n${a.rejectedNote(escapeHtml(reasonText(order.payment_note, lang)))}`);
  if (order.status === "cancelled" && order.cancel_reason)
    lines.push(`\n${a.cancelReason(escapeHtml(reasonText(order.cancel_reason, lang)))}`);
  lines.push("");
  lines.push(`🕒 ${fmtDateTime(order.created_at, lang)}`);
  return lines.join("\n");
}

export function adminOrderKeyboard(order: OrderRow, lang: Lang, confirmCancel = false): InlineKeyboard {
  const b = srv(lang).bot.a.btn;
  const id = order.id;
  const details = [{ text: b.details, web_app: { url: `${appUrl()}/admin/orders/${id}` } }];
  if (confirmCancel) {
    return [[{ text: b.cancelYes, callback_data: `o:${id}:cancel!` }], [{ text: b.cancelNo, callback_data: `o:${id}:back` }]];
  }
  const cancel = [{ text: b.cancel, callback_data: `o:${id}:cancel?` }];
  switch (order.status) {
    case "awaiting_payment":
      return [[{ text: b.paid, callback_data: `o:${id}:paid` }], cancel, details];
    case "payment_review":
      return [
        [
          { text: b.confirm, callback_data: `o:${id}:paid` },
          { text: b.reject, callback_data: `o:${id}:reject` },
        ],
        cancel,
        details,
      ];
    case "confirmed":
      return [
        [
          order.delivery_type === "courier"
            ? { text: b.ship, callback_data: `o:${id}:ship` }
            : { text: b.ready, callback_data: `o:${id}:ready` },
        ],
        [{ text: b.done, callback_data: `o:${id}:done` }],
        cancel,
        details,
      ];
    case "shipping":
    case "ready":
      return [[{ text: b.done, callback_data: `o:${id}:done` }], cancel, details];
    default:
      return [details];
  }
}

function receiptKeyboard(order: OrderRow, lang: Lang): InlineKeyboard {
  if (order.status !== "payment_review") return [];
  const b = srv(lang).bot.a.btn;
  return [
    [
      { text: b.confirm, callback_data: `o:${order.id}:paid` },
      { text: b.reject, callback_data: `o:${order.id}:reject` },
    ],
  ];
}

function receiptCaption(order: OrderRow, lang: Lang): string {
  const a = srv(lang).bot.a;
  const status = getDict(lang).status[order.status];
  return `${a.receiptTitle(order.number)}\n${a.sum}: <b>${money(order.total, lang)}</b>\n${escapeHtml(order.customer_name)} · ${escapeHtml(formatPhone(order.phone))}\n${a.statusLabel}: ${STATUS_EMOJI[order.status]} ${status}`;
}

/** Yangi buyurtma haqida barcha adminlarga (har biriga o'z tilida) xabar */
export async function notifyAdminsNewOrder(orderId: number): Promise<void> {
  const order = await getOrderRow(orderId);
  if (!order) return;
  const admins = await adminChatIds();
  if (!admins.length) return;
  const langs = await usersLangs(admins);
  const saved: AdminMessage[] = [];
  for (const chatId of admins) {
    const lang = langs.get(chatId) ?? "uz";
    const m = await tgSafe<{ message_id: number }>("sendMessage", {
      chat_id: chatId,
      text: await adminOrderText(order, lang),
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: adminOrderKeyboard(order, lang) },
      link_preview_options: { is_disabled: true },
    });
    if (m) {
      saved.push({ chatId, messageId: m.message_id, kind: "order" });
      if (order.location) {
        await tgSafe("sendLocation", {
          chat_id: chatId,
          latitude: order.location.lat,
          longitude: order.location.lng,
          reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true },
          disable_notification: true,
        });
      }
    }
  }
  if (saved.length) await setAdminMessages(order.id, saved);
}

/** Admin xabarlarini (matn va tugmalar) buyurtmaning yangi holatiga moslab yangilash */
export async function refreshAdminMessages(
  orderId: number,
  opts: { confirmCancelFor?: { chatId: number; messageId: number } } = {},
): Promise<void> {
  const order = await getOrderRow(orderId);
  if (!order) return;
  const messages = order.admin_messages ?? [];
  const langs = await usersLangs([...new Set(messages.map((m) => m.chatId))]);
  for (const m of messages) {
    const lang = langs.get(m.chatId) ?? "uz";
    const confirm = opts.confirmCancelFor?.chatId === m.chatId && opts.confirmCancelFor?.messageId === m.messageId;
    if (m.kind === "order") {
      await tgSafe("editMessageText", {
        chat_id: m.chatId,
        message_id: m.messageId,
        text: await adminOrderText(order, lang),
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: adminOrderKeyboard(order, lang, confirm) },
        link_preview_options: { is_disabled: true },
      });
    } else {
      await tgSafe("editMessageCaption", {
        chat_id: m.chatId,
        message_id: m.messageId,
        caption: receiptCaption(order, lang),
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: confirm ? adminOrderKeyboard(order, lang, true) : receiptKeyboard(order, lang) },
      });
    }
  }
}

/**
 * Chek rasmini adminlarga yuborish. Rasm Telegram'ga bir marta yuklanadi,
 * qolgan adminlarga file_id orqali yuboriladi. Telegram file_id qaytariladi.
 */
export async function sendReceiptToAdmins(
  orderId: number,
  photo: { data?: ArrayBuffer; contentType?: string; tgFileId?: string },
): Promise<string | null> {
  const order = await getOrderRow(orderId);
  if (!order) return null;
  const admins = await adminChatIds();
  if (!admins.length) return photo.tgFileId ?? null;
  const langs = await usersLangs(admins);
  let fileId = photo.tgFileId ?? null;
  const saved: AdminMessage[] = [];
  const orderMsgFor = (chatId: number) =>
    order.admin_messages?.find((m) => m.chatId === chatId && m.kind === "order")?.messageId;

  for (const chatId of admins) {
    const lang = langs.get(chatId) ?? "uz";
    const replyTo = orderMsgFor(chatId);
    const common = {
      chat_id: chatId,
      caption: receiptCaption(order, lang),
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: receiptKeyboard(order, lang) },
      ...(replyTo ? { reply_parameters: { message_id: replyTo, allow_sending_without_reply: true } } : {}),
    };
    try {
      let m: { message_id: number; photo?: { file_id: string }[] };
      if (!fileId && photo.data) {
        const form = new FormData();
        for (const [k, v] of Object.entries(common)) form.append(k, typeof v === "string" ? v : JSON.stringify(v));
        form.append(
          "photo",
          new Blob([photo.data], { type: photo.contentType || "image/jpeg" }),
          `chek-${order.number}.${photo.contentType === "image/png" ? "png" : "jpg"}`,
        );
        m = await tgUpload("sendPhoto", form);
        fileId = m.photo?.[m.photo.length - 1]?.file_id ?? null;
      } else if (fileId) {
        m = await tg("sendPhoto", { ...common, photo: fileId });
      } else {
        continue;
      }
      saved.push({ chatId, messageId: m.message_id, kind: "receipt" });
    } catch (err) {
      console.warn("[notify] chekni yuborib boʻlmadi:", err instanceof Error ? err.message : err);
    }
  }
  if (saved.length) await setAdminMessages(order.id, saved);
  return fileId;
}

export type CustomerEvent =
  | "created"
  | "receipt"
  | "confirmed"
  | "rejected"
  | "shipping"
  | "ready"
  | "completed"
  | "cancelled";

/** Mijozga buyurtma holati haqida xabar (mijoz tilida) */
export async function notifyCustomer(orderId: number, event: CustomerEvent): Promise<void> {
  const order = await getOrderRow(orderId);
  if (!order) return;
  const lang = await userLang(order.user_id);
  const c = srv(lang).bot.c;
  const s = await getSettings();
  const tr = s.i18n?.[lang];
  const url = `${appUrl()}/orders/${order.id}`;
  const n = `#${order.number}`;
  let text = "";
  let button: { text: string; web_app: { url: string } } | null = { text: c.details, web_app: { url } };

  switch (event) {
    case "created": {
      const cards = s.cards
        .filter((card) => card.number)
        .map((card) => `<code>${formatCard(card.number)}</code>\n${escapeHtml([card.holder, card.bank].filter(Boolean).join(" · "))}`)
        .join("\n\n");
      text =
        `${c.createdTitle(n)}\n\n${c.amount(money(order.total, lang))}\n\n` +
        (cards ? `${c.cardsTitle}\n${cards}\n\n${c.afterCards}` : c.noCards);
      const note = tr?.paymentNote?.trim() || s.paymentNote;
      if (cards && note) text += `\n\n${escapeHtml(note)}`;
      button = { text: c.paymentPage, web_app: { url } };
      break;
    }
    case "receipt":
      text = c.receipt(n);
      break;
    case "confirmed":
      text = c.confirmed(n);
      break;
    case "rejected":
      text = c.rejected(n, order.payment_note ? escapeHtml(reasonText(order.payment_note, lang)) : null);
      button = { text: c.reupload, web_app: { url } };
      break;
    case "shipping":
      text = c.shipping(n);
      break;
    case "ready": {
      // Manzil va ish vaqti — mijoz tilidagi tarjima bo'lsa, o'shani yuboramiz
      const addr = s.pickupAddress || tr?.address?.trim() || s.address;
      const hours = tr?.workingHours?.trim() || s.workingHours;
      text = c.ready(n) + (addr ? `\n📍 ${escapeHtml(addr)}` : "") + (hours ? `\n🕒 ${escapeHtml(hours)}` : "");
      break;
    }
    case "completed":
      text = c.completed(n);
      button = { text: c.rate, web_app: { url } };
      break;
    case "cancelled":
      text = c.cancelled(n) + (order.cancel_reason ? `\n${c.reason(escapeHtml(reasonText(order.cancel_reason, lang)))}` : "");
      button = { text: c.toShop, web_app: { url: appUrl() } };
      break;
  }
  await tgSafe("sendMessage", {
    chat_id: order.user_id,
    text,
    parse_mode: "HTML",
    reply_markup: button ? { inline_keyboard: [[button]] } : undefined,
    link_preview_options: { is_disabled: true },
  });
}

/** Holat o'zgarganda: admin xabarlarini yangilash + mijozni ogohlantirish */
export async function afterTransition(orderId: number, action: string): Promise<void> {
  await refreshAdminMessages(orderId);
  const map: Record<string, CustomerEvent | undefined> = {
    receipt: "receipt",
    confirm_payment: "confirmed",
    reject_payment: "rejected",
    ship: "shipping",
    ready: "ready",
    complete: "completed",
    cancel: "cancelled",
    expire: "cancelled",
  };
  const ev = map[action];
  if (ev) await notifyCustomer(orderId, ev);
}
