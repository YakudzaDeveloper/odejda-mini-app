import "server-only";
import { STATUS_EMOJI, STATUS_LABELS, formatCard, formatDateTime, formatMoney, formatPhone } from "@/lib/shared";
import { adminChatIds } from "./auth";
import { getSettings } from "./config";
import { appUrl } from "./env";
import { type AdminMessage, type OrderRow, getOrderRow, setAdminMessages } from "./orders";
import { type InlineKeyboard, escapeHtml, tg, tgSafe, tgUpload } from "./telegram";
import { q1 } from "./db";

const money = (n: number) => formatMoney(Number(n)).replace(/ /g, " ");

function itemsText(order: OrderRow): string {
  return order.items
    .map((it, i) => {
      const meta = [it.size, it.colorName].filter(Boolean).join(", ");
      return `${i + 1}. ${escapeHtml(it.title)}${meta ? ` (${escapeHtml(meta)})` : ""} × ${it.qty} — ${money(it.price * it.qty)}`;
    })
    .join("\n");
}

function mapsLink(loc: { lat: number; lng: number }) {
  return `https://maps.google.com/?q=${loc.lat},${loc.lng}`;
}

export async function adminOrderText(order: OrderRow): Promise<string> {
  const user = await q1<{ username: string | null }>("SELECT username FROM users WHERE id = $1", [order.user_id]);
  const lines: string[] = [];
  lines.push(`🛍 <b>Buyurtma #${order.number}</b>`);
  lines.push(`${STATUS_EMOJI[order.status]} <b>${STATUS_LABELS[order.status]}</b>`);
  lines.push("");
  lines.push(
    `👤 <b>${escapeHtml(order.customer_name)}</b>${user?.username ? ` (@${escapeHtml(user.username)})` : ""}`,
  );
  lines.push(`📞 ${escapeHtml(formatPhone(order.phone))}`);
  if (order.delivery_type === "courier") {
    lines.push(`🚚 Kuryer: ${escapeHtml(order.address || "manzil koʻrsatilmagan")}`);
    if (order.location) lines.push(`📍 <a href="${mapsLink(order.location)}">Xaritada koʻrish</a>`);
  } else {
    lines.push("🏬 Doʻkondan olib ketadi");
  }
  if (order.comment) lines.push(`💬 ${escapeHtml(order.comment)}`);
  lines.push("");
  lines.push(itemsText(order));
  lines.push("");
  lines.push(`Mahsulotlar: ${money(order.subtotal)}`);
  if (Number(order.discount) > 0)
    lines.push(`Chegirma${order.promo_code ? ` (${escapeHtml(order.promo_code)})` : ""}: −${money(order.discount)}`);
  if (order.delivery_type === "courier")
    lines.push(`Yetkazish: ${Number(order.delivery_fee) > 0 ? money(order.delivery_fee) : "bepul"}`);
  lines.push(`<b>Jami: ${money(order.total)}</b>`);
  if (order.status === "awaiting_payment" && order.payment_note)
    lines.push(`\n↩️ Chek rad etilgan: ${escapeHtml(order.payment_note)}`);
  if (order.status === "cancelled" && order.cancel_reason)
    lines.push(`\n❌ Sabab: ${escapeHtml(order.cancel_reason)}`);
  lines.push("");
  lines.push(`🕒 ${formatDateTime(order.created_at)}`);
  return lines.join("\n");
}

export function adminOrderKeyboard(order: OrderRow, confirmCancel = false): InlineKeyboard {
  const id = order.id;
  const details = [{ text: "📋 Batafsil", web_app: { url: `${appUrl()}/admin/orders/${id}` } }];
  if (confirmCancel) {
    return [
      [{ text: "❗ Ha, bekor qilinsin", callback_data: `o:${id}:cancel!` }],
      [{ text: "↩️ Yoʻq, qaytish", callback_data: `o:${id}:back` }],
    ];
  }
  const cancel = [{ text: "❌ Bekor qilish", callback_data: `o:${id}:cancel?` }];
  switch (order.status) {
    case "awaiting_payment":
      return [[{ text: "✅ Toʻlov qabul qilindi", callback_data: `o:${id}:paid` }], cancel, details];
    case "payment_review":
      return [
        [
          { text: "✅ Tasdiqlash", callback_data: `o:${id}:paid` },
          { text: "↩️ Rad etish", callback_data: `o:${id}:reject` },
        ],
        cancel,
        details,
      ];
    case "confirmed":
      return [
        [
          order.delivery_type === "courier"
            ? { text: "🚚 Yoʻlga chiqdi", callback_data: `o:${id}:ship` }
            : { text: "🏬 Olib ketishga tayyor", callback_data: `o:${id}:ready` },
        ],
        [{ text: "🎉 Yakunlandi", callback_data: `o:${id}:done` }],
        cancel,
        details,
      ];
    case "shipping":
    case "ready":
      return [[{ text: "🎉 Yakunlandi", callback_data: `o:${id}:done` }], cancel, details];
    default:
      return [details];
  }
}

function receiptKeyboard(order: OrderRow): InlineKeyboard {
  if (order.status !== "payment_review") return [];
  return [
    [
      { text: "✅ Tasdiqlash", callback_data: `o:${order.id}:paid` },
      { text: "↩️ Rad etish", callback_data: `o:${order.id}:reject` },
    ],
  ];
}

/** Yangi buyurtma haqida barcha adminlarga xabar */
export async function notifyAdminsNewOrder(orderId: number): Promise<void> {
  const order = await getOrderRow(orderId);
  if (!order) return;
  const admins = await adminChatIds();
  if (!admins.length) return;
  const text = await adminOrderText(order);
  const keyboard = adminOrderKeyboard(order);
  const saved: AdminMessage[] = [];
  for (const chatId of admins) {
    const m = await tgSafe<{ message_id: number }>("sendMessage", {
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: keyboard },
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
export async function refreshAdminMessages(orderId: number, opts: { confirmCancelFor?: { chatId: number; messageId: number } } = {}): Promise<void> {
  const order = await getOrderRow(orderId);
  if (!order) return;
  const text = await adminOrderText(order);
  for (const m of order.admin_messages ?? []) {
    const confirm = opts.confirmCancelFor?.chatId === m.chatId && opts.confirmCancelFor?.messageId === m.messageId;
    if (m.kind === "order") {
      await tgSafe("editMessageText", {
        chat_id: m.chatId,
        message_id: m.messageId,
        text,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: adminOrderKeyboard(order, confirm) },
        link_preview_options: { is_disabled: true },
      });
    } else {
      await tgSafe("editMessageCaption", {
        chat_id: m.chatId,
        message_id: m.messageId,
        caption: receiptCaption(order),
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: confirm ? adminOrderKeyboard(order, true) : receiptKeyboard(order) },
      });
    }
  }
}

function receiptCaption(order: OrderRow): string {
  return `🧾 <b>Chek · #${order.number}</b>\nSumma: <b>${money(order.total)}</b>\n${escapeHtml(order.customer_name)} · ${escapeHtml(formatPhone(order.phone))}\nHolat: ${STATUS_EMOJI[order.status]} ${STATUS_LABELS[order.status]}`;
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
  const caption = receiptCaption(order);
  const keyboard = receiptKeyboard(order);
  let fileId = photo.tgFileId ?? null;
  const saved: AdminMessage[] = [];
  const orderMsgFor = (chatId: number) =>
    order.admin_messages?.find((m) => m.chatId === chatId && m.kind === "order")?.messageId;

  for (const chatId of admins) {
    const replyTo = orderMsgFor(chatId);
    const common = {
      chat_id: chatId,
      caption,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: keyboard },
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

/** Mijozga buyurtma holati haqida xabar */
export async function notifyCustomer(orderId: number, event: CustomerEvent): Promise<void> {
  const order = await getOrderRow(orderId);
  if (!order) return;
  const s = await getSettings();
  const url = `${appUrl()}/orders/${order.id}`;
  const n = `#${order.number}`;
  let text = "";
  let button: { text: string; web_app: { url: string } } | null = { text: "📦 Buyurtmani koʻrish", web_app: { url } };

  switch (event) {
    case "created": {
      const cards = s.cards
        .filter((c) => c.number)
        .map((c) => `<code>${formatCard(c.number)}</code>\n${escapeHtml([c.holder, c.bank].filter(Boolean).join(" · "))}`)
        .join("\n\n");
      text =
        `✅ <b>Buyurtmangiz qabul qilindi!</b> ${n}\n\n` +
        `Toʻlov summasi: <b>${money(order.total)}</b>\n\n` +
        (cards
          ? `💳 Toʻlov uchun karta:\n${cards}\n\nPulni oʻtkazgach, chek rasmini ilovada yuklang yoki shu chatga rasm qilib yuboring.`
          : `Tez orada siz bilan bogʻlanib, toʻlov tafsilotlarini aytamiz.`);
      button = { text: "💳 Toʻlov sahifasi", web_app: { url } };
      break;
    }
    case "receipt":
      text = `🧾 ${n}: chekingiz qabul qilindi. Tez orada tekshirib, xabar beramiz.`;
      break;
    case "confirmed":
      text = `✅ ${n}: toʻlovingiz tasdiqlandi! Buyurtmangizni tayyorlayapmiz.`;
      break;
    case "rejected":
      text =
        `↩️ ${n}: chek tasdiqlanmadi.\n` +
        (order.payment_note ? `Sabab: ${escapeHtml(order.payment_note)}\n` : "") +
        `Iltimos, toʻgʻri chekni qayta yuboring yoki biz bilan bogʻlaning.`;
      button = { text: "🧾 Chekni qayta yuklash", web_app: { url } };
      break;
    case "shipping":
      text = `🚚 ${n}: buyurtmangiz yoʻlda! Kuryer tez orada siz bilan bogʻlanadi.`;
      break;
    case "ready":
      text =
        `🏬 ${n}: buyurtmangiz tayyor, olib ketishingiz mumkin!` +
        (s.pickupAddress || s.address ? `\n📍 ${escapeHtml(s.pickupAddress || s.address)}` : "") +
        (s.workingHours ? `\n🕒 ${escapeHtml(s.workingHours)}` : "");
      break;
    case "completed":
      text = `🎉 ${n}: buyurtma yakunlandi. Xaridingiz uchun rahmat!\nMahsulotlarni baholab, fikringizni qoldiring ⭐`;
      button = { text: "⭐ Baholash", web_app: { url } };
      break;
    case "cancelled":
      text = `❌ ${n}: buyurtma bekor qilindi.` + (order.cancel_reason ? `\nSabab: ${escapeHtml(order.cancel_reason)}` : "");
      button = { text: "🛍 Doʻkonga oʻtish", web_app: { url: appUrl() } };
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
