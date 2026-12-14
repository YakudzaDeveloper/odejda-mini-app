import "server-only";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const errors = {
  unauthorized: () =>
    new ApiError(401, "UNAUTHORIZED", "Sessiya eskirgan. Ilovani yopib, qaytadan oching."),
  forbidden: () => new ApiError(403, "FORBIDDEN", "Bu amal uchun ruxsat yoʻq."),
  notFound: (what = "Maʼlumot") => new ApiError(404, "NOT_FOUND", `${what} topilmadi.`),
  bad: (message: string, details?: unknown) => new ApiError(400, "BAD_REQUEST", message, details),
  conflict: (message: string) => new ApiError(409, "CONFLICT", message),
  botNotConfigured: () =>
    new ApiError(503, "BOT_NOT_CONFIGURED", "Bot hali ulanmagan. Doʻkon egasi sozlashni yakunlashi kerak."),
  dbNotConfigured: () =>
    new ApiError(503, "DB_NOT_CONFIGURED", "Maʼlumotlar bazasi ulanmagan."),
};

export function jsonError(err: unknown): Response {
  if (err instanceof ApiError) {
    return Response.json(
      { error: { code: err.code, message: err.message, details: err.details ?? null } },
      { status: err.status, headers: { "cache-control": "no-store" } },
    );
  }
  console.error("[api] kutilmagan xato:", err);
  return Response.json(
    { error: { code: "INTERNAL", message: "Serverda xatolik yuz berdi. Birozdan soʻng qayta urinib koʻring." } },
    { status: 500, headers: { "cache-control": "no-store" } },
  );
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Route handler'ni xatolarni JSON'ga aylantiruvchi o'ram bilan o'raydi */
export function api<C = unknown>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    // Barcha API so'rovlari dinamik: build paytida oldindan render qilinmaydi
    await connection();
    try {
      return await fn(req, ctx);
    } catch (err) {
      unstable_rethrow(err);
      return jsonError(err);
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
    throw errors.bad("Notoʻgʻri soʻrov maʼlumoti.");
  }
}
