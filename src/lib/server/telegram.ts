import "server-only";
import { env } from "./env";
import { getBotToken } from "./config";
import { errors } from "./errors";

export class TelegramError extends Error {
  code: number;
  retryAfter?: number;
  constructor(code: number, description: string, retryAfter?: number) {
    super(description);
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

type TgResponse<T> = {
  ok: boolean;
  result?: T;
  error_code?: number;
  description?: string;
  parameters?: { retry_after?: number };
};

async function resolveToken(token?: string): Promise<string> {
  const t = token ?? (await getBotToken());
  if (!t) throw errors.botNotConfigured();
  return t;
}

/** Telegram Bot API chaqiruvi (JSON) */
export async function tg<T = unknown>(method: string, params: Record<string, unknown> = {}, token?: string): Promise<T> {
  const t = await resolveToken(token);
  const res = await fetch(`${env.TELEGRAM_API_URL}/bot${t}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({ ok: false, description: `HTTP ${res.status}` }))) as TgResponse<T>;
  if (!json.ok) {
    throw new TelegramError(json.error_code ?? res.status, json.description ?? "Telegram xatosi", json.parameters?.retry_after);
  }
  return json.result as T;
}

/** Fayl yuklash bilan Telegram chaqiruvi (multipart) */
export async function tgUpload<T = unknown>(method: string, form: FormData, token?: string): Promise<T> {
  const t = await resolveToken(token);
  const res = await fetch(`${env.TELEGRAM_API_URL}/bot${t}/${method}`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(30_000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({ ok: false, description: `HTTP ${res.status}` }))) as TgResponse<T>;
  if (!json.ok) throw new TelegramError(json.error_code ?? res.status, json.description ?? "Telegram xatosi");
  return json.result as T;
}

/** Xatoni yutib yuboradigan versiya (xabar yuborilmasa ham asosiy jarayon to'xtamasin) */
export async function tgSafe<T = unknown>(method: string, params: Record<string, unknown> = {}): Promise<T | null> {
  try {
    return await tg<T>(method, params);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!/message is not modified/i.test(msg)) console.warn(`[telegram] ${method}: ${msg}`);
    return null;
  }
}

export async function downloadTelegramFile(fileId: string): Promise<{ body: ArrayBuffer; contentType: string } | null> {
  try {
    const token = await resolveToken();
    const file = await tg<{ file_path?: string }>("getFile", { file_id: fileId }, token);
    if (!file.file_path) return null;
    const res = await fetch(`${env.TELEGRAM_API_URL}/file/bot${token}/${file.file_path}`, {
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const ext = file.file_path.split(".").pop()?.toLowerCase();
    const contentType =
      res.headers.get("content-type")?.startsWith("image/")
        ? (res.headers.get("content-type") as string)
        : ext === "png"
          ? "image/png"
          : ext === "webp"
            ? "image/webp"
            : "image/jpeg";
    return { body: await res.arrayBuffer(), contentType };
  } catch (err) {
    console.warn("[telegram] faylni yuklab boʻlmadi:", err instanceof Error ? err.message : err);
    return null;
  }
}

export function escapeHtml(s: string | null | undefined): string {
  return (s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export type InlineButton =
  | { text: string; callback_data: string }
  | { text: string; url: string }
  | { text: string; web_app: { url: string } };

export type InlineKeyboard = InlineButton[][];

export type TgUser = {
  id: number;
  is_bot?: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
  allows_write_to_pm?: boolean;
};

export type TgMessage = {
  message_id: number;
  from?: TgUser;
  chat: { id: number; type: string };
  date: number;
  text?: string;
  caption?: string;
  photo?: { file_id: string; file_unique_id: string; width: number; height: number; file_size?: number }[];
  document?: { file_id: string; mime_type?: string; file_name?: string };
  contact?: { phone_number: string; user_id?: number };
};

export type TgCallbackQuery = {
  id: string;
  from: TgUser;
  message?: TgMessage;
  data?: string;
};

export type TgUpdate = {
  update_id: number;
  message?: TgMessage;
  callback_query?: TgCallbackQuery;
  my_chat_member?: {
    chat: { id: number; type: string };
    from: TgUser;
    new_chat_member: { status: string; user: TgUser };
  };
};
