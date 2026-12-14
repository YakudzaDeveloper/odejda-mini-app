import "server-only";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import type { ZodError } from "zod";
import { type Lang, DEFAULT_LANG, isLang } from "@/lib/i18n";
import { type ErrKey, type NotFoundWhat, errText, isErrKey } from "@/lib/i18n/server";

export class ApiError extends Error {
  status: number;
  code: string;
  key: ErrKey;
  params: unknown[];
  constructor(status: number, code: string, key: ErrKey, params: unknown[] = []) {
    super(String(key));
    this.status = status;
    this.code = code;
    this.key = key;
    this.params = params;
  }
}

export const errors = {
  unauthorized: () => new ApiError(401, "UNAUTHORIZED", "unauthorized"),
  forbidden: () => new ApiError(403, "FORBIDDEN", "forbidden"),
  notFound: (what: NotFoundWhat = "data") => new ApiError(404, "NOT_FOUND", "notFound", [what]),
  bad: (key: ErrKey, ...params: unknown[]) => new ApiError(400, "BAD_REQUEST", key, params),
  conflict: (key: ErrKey, ...params: unknown[]) => new ApiError(409, "CONFLICT", key, params),
  botNotConfigured: () => new ApiError(503, "BOT_NOT_CONFIGURED", "botNotConfigured"),
  dbNotConfigured: () => new ApiError(503, "DB_NOT_CONFIGURED", "dbNotConfigured"),
  /** Zod xatosidan: birinchi xabar kalit bo'lsa — o'sha, bo'lmasa umumiy xato */
  fromZod: (error: ZodError) => {
    const msg = error.issues[0]?.message;
    return new ApiError(400, "BAD_REQUEST", isErrKey(msg) ? msg : "badRequest");
  },
};

/** So'rov tili: mijoz yuborgan x-lang sarlavhasi */
export function getLang(req: Request): Lang {
  const h = req.headers.get("x-lang");
  return isLang(h) ? h : DEFAULT_LANG;
}

export function jsonError(err: unknown, lang: Lang = DEFAULT_LANG): Response {
  if (err instanceof ApiError) {
    return Response.json(
      { error: { code: err.code, key: err.key, message: errText(lang, err.key, err.params) } },
      { status: err.status, headers: { "cache-control": "no-store" } },
    );
  }
  console.error("[api] kutilmagan xato:", err);
  return Response.json(
    { error: { code: "INTERNAL", message: errText(lang, "internal") } },
    { status: 500, headers: { "cache-control": "no-store" } },
  );
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Route handler'ni xatolarni (tanlangan tilda) JSON'ga aylantiruvchi o'ram bilan o'raydi */
export function api<C = unknown>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    // Barcha API so'rovlari dinamik: build paytida oldindan render qilinmaydi
    await connection();
    try {
      return await fn(req, ctx);
    } catch (err) {
      unstable_rethrow(err);
      return jsonError(err, getLang(req));
    }
  };
}

export function ok(data: unknown, init?: ResponseInit): Response {
  const headers = new Headers(init?.headers);
  if (!headers.has("cache-control")) headers.set("cache-control", "no-store");
  return Response.json(data, { ...init, headers });
}

export async function readJson<T = unknown>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw errors.bad("invalidJson");
  }
}
