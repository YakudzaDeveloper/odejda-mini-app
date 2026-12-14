import "server-only";
import { q, q1 } from "./db";
import { env } from "./env";
import { randomCode } from "./crypto";
import { errors } from "./errors";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 4 * 1024 * 1024;

function ext(contentType: string) {
  return contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
}

export function validateImage(file: File | null): asserts file is File {
  if (!file || typeof file === "string") throw errors.bad("Rasm tanlanmagan.");
  if (!ALLOWED.has(file.type)) throw errors.bad("Faqat JPG, PNG yoki WEBP rasm yuklash mumkin.");
  if (file.size > MAX_BYTES) throw errors.bad("Rasm hajmi 4 MB dan oshmasligi kerak.");
}

/** Ommaviy rasm (mahsulot, banner, logo) — Vercel Blob'ga, bo'lmasa bazaga */
export async function storePublicImage(data: ArrayBuffer, contentType: string, folder: string): Promise<string> {
  const name = `${folder}/${Date.now().toString(36)}-${randomCode(10)}.${ext(contentType)}`;
  if (env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(name, Buffer.from(data), {
      access: "public",
      contentType,
      addRandomSuffix: false,
      cacheControlMaxAge: 31536000,
      token: env.BLOB_READ_WRITE_TOKEN,
    });
    return blob.url;
  }
  const id = randomCode(24);
  await q("INSERT INTO files (id, data, content_type, is_private) VALUES ($1, $2, $3, false)", [
    id,
    Buffer.from(data),
    contentType,
  ]);
  return `/api/files/${id}`;
}

/** Yopiq fayl (masalan, chek nusxasi) — faqat bazada, imzolangan havola orqali ochiladi */
export async function storePrivateFile(data: ArrayBuffer, contentType: string): Promise<string> {
  const id = randomCode(24);
  await q("INSERT INTO files (id, data, content_type, is_private) VALUES ($1, $2, $3, true)", [
    id,
    Buffer.from(data),
    contentType,
  ]);
  return id;
}

export async function readFile(id: string): Promise<{ data: Buffer; contentType: string; isPrivate: boolean } | null> {
  const row = await q1<{ data: Buffer; content_type: string; is_private: boolean }>(
    "SELECT data, content_type, is_private FROM files WHERE id = $1",
    [id],
  );
  return row ? { data: row.data, contentType: row.content_type, isPrivate: row.is_private } : null;
}

/** Endi ishlatilmaydigan rasmlarni o'chirish (xato bo'lsa e'tiborsiz) */
export async function deleteImages(urls: string[]): Promise<void> {
  const blobUrls = urls.filter((u) => /\.blob\.vercel-storage\.com\//.test(u));
  const fileIds = urls.map((u) => u.match(/^\/api\/files\/([a-z0-9]+)$/)?.[1]).filter(Boolean) as string[];
  try {
    if (blobUrls.length && env.BLOB_READ_WRITE_TOKEN) {
      const { del } = await import("@vercel/blob");
      await del(blobUrls, { token: env.BLOB_READ_WRITE_TOKEN });
    }
    if (fileIds.length) await q("DELETE FROM files WHERE id = ANY($1)", [fileIds]);
  } catch (err) {
    console.warn("[storage] rasmlarni oʻchirib boʻlmadi:", err instanceof Error ? err.message : err);
  }
}
