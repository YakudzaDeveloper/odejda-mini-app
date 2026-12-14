import { webhookSecret, safeEqual } from "@/lib/server/crypto";
import { after } from "next/server";
import { ensureBotSetupCurrent, handleUpdate } from "@/lib/server/bot";
import type { TgUpdate } from "@/lib/server/telegram";

export const maxDuration = 60;

export async function POST(req: Request) {
  const secret = req.headers.get("x-telegram-bot-api-secret-token") || "";
  if (!safeEqual(secret, webhookSecret())) {
    return new Response("unauthorized", { status: 401 });
  }
  let update: TgUpdate;
  try {
    update = (await req.json()) as TgUpdate;
  } catch {
    return Response.json({ ok: true });
  }
  try {
    await handleUpdate(update);
  } catch (err) {
    // Telegram qayta-qayta yubormasligi uchun baribir 200 qaytaramiz
    console.error("[webhook] xato:", err);
  }
  after(() => ensureBotSetupCurrent());
  return Response.json({ ok: true });
}
