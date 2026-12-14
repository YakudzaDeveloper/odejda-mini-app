import "server-only";
import { q, q1 } from "./db";
import { appUrl } from "./env";
import { TelegramError, escapeHtml, tg } from "./telegram";
import type { ImageAsset } from "@/lib/types";
import { type Lang, DEFAULT_LANG, detectLang, isLang } from "@/lib/i18n";
import { srv } from "@/lib/i18n/server";

export type BroadcastRow = {
  id: number;
  text: string;
  image: ImageAsset | null;
  with_button: boolean;
  status: "sending" | "done" | "stopped";
  total: number;
  sent: number;
  failed: number;
  last_user_id: number;
  created_at: Date;
  finished_at: Date | null;
};

export const RECIPIENTS_WHERE = "(bot_started OR allows_write) AND NOT is_blocked";

export function mapBroadcast(r: BroadcastRow) {
  return {
    id: r.id,
    text: r.text,
    image: r.image,
    withButton: r.with_button,
    status: r.status,
    total: r.total,
    sent: r.sent,
    failed: r.failed,
    createdAt: new Date(r.created_at).toISOString(),
    finishedAt: r.finished_at ? new Date(r.finished_at).toISOString() : null,
  };
}

function absolute(url: string): string {
  return /^https?:\/\//.test(url) ? url : `${appUrl()}${url}`;
}

/** Bitta foydalanuvchiga reklama xabarini yuborish */
export async function sendBroadcastMessage(
  chatId: number,
  msg: { text: string; image: ImageAsset | null; withButton: boolean },
  lang: Lang = DEFAULT_LANG,
): Promise<"ok" | "blocked" | "failed"> {
  // Tugma matni — qabul qiluvchining tilida
  const reply_markup = msg.withButton
    ? { inline_keyboard: [[{ text: srv(lang).bot.c.toShop, web_app: { url: appUrl() } }]] }
    : undefined;
  const text = escapeHtml(msg.text);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      if (msg.image?.url) {
        await tg("sendPhoto", {
          chat_id: chatId,
          photo: absolute(msg.image.url),
          caption: text.slice(0, 1024),
          parse_mode: "HTML",
          reply_markup,
        });
      } else {
        await tg("sendMessage", {
          chat_id: chatId,
          text: text.slice(0, 4096),
          parse_mode: "HTML",
          reply_markup,
          link_preview_options: { is_disabled: false },
        });
      }
      return "ok";
    } catch (err) {
      if (err instanceof TelegramError) {
        if (err.code === 429 && err.retryAfter && attempt === 0) {
          await new Promise((r) => setTimeout(r, Math.min(err.retryAfter!, 10) * 1000));
          continue;
        }
        if (err.code === 403 || /chat not found|user is deactivated|bot was blocked/i.test(err.message)) {
          return "blocked";
        }
      }
      return "failed";
    }
  }
  return "failed";
}

/** Navbatdagi guruhga yuborish (admin ilovasi ochiq turganda takror chaqiriladi) */
export async function broadcastStep(id: number, batch = 25): Promise<BroadcastRow | null> {
  const b = await q1<BroadcastRow>("SELECT * FROM broadcasts WHERE id = $1", [id]);
  if (!b || b.status !== "sending") return b;
  const users = await q<{ id: number; lang: string | null; language_code: string | null }>(
    `SELECT id, lang, language_code FROM users WHERE ${RECIPIENTS_WHERE} AND id > $1 ORDER BY id LIMIT $2`,
    [b.last_user_id, batch],
  );
  if (!users.length) {
    return q1<BroadcastRow>(
      "UPDATE broadcasts SET status = 'done', finished_at = now() WHERE id = $1 RETURNING *",
      [id],
    );
  }
  let sent = 0;
  let failed = 0;
  const blocked: number[] = [];
  for (const u of users) {
    const lang = isLang(u.lang) ? u.lang : detectLang(u.language_code);
    const res = await sendBroadcastMessage(u.id, { text: b.text, image: b.image, withButton: b.with_button }, lang);
    if (res === "ok") sent++;
    else {
      failed++;
      if (res === "blocked") blocked.push(u.id);
    }
    await new Promise((r) => setTimeout(r, 45));
  }
  if (blocked.length) await q("UPDATE users SET is_blocked = true WHERE id = ANY($1::bigint[])", [blocked]);
  return q1<BroadcastRow>(
    `UPDATE broadcasts SET sent = sent + $2, failed = failed + $3, last_user_id = $4 WHERE id = $1 RETURNING *`,
    [id, sent, failed, users[users.length - 1].id],
  );
}
