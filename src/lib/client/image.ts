"use client";

import type { ImageAsset } from "@/lib/types";
import { api } from "./api";

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      // pastdagi usulga o'tamiz
    }
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  await img.decode().catch(
    () =>
      new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      }),
  );
  return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
}

async function encode(
  source: CanvasImageSource,
  w: number,
  h: number,
  maxSide: number,
  quality: number,
  preferWebp = true,
): Promise<{ blob: Blob; width: number; height: number }> {
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const width = Math.max(1, Math.round(w * scale));
  const height = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Rasmni qayta ishlab boʻlmadi");
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);
  let blob: Blob | null = null;
  if (preferWebp) {
    blob = await canvasToBlob(canvas, "image/webp", quality);
    if (blob && blob.type !== "image/webp") blob = null;
  }
  if (!blob) blob = await canvasToBlob(canvas, "image/jpeg", quality);
  if (!blob) throw new Error("Rasmni qayta ishlab boʻlmadi");
  return { blob, width, height };
}

async function lqip(source: CanvasImageSource, w: number, h: number): Promise<string> {
  const width = 16;
  const height = Math.max(1, Math.round((h / w) * width));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(source, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", 0.6);
}

async function upload(blob: Blob, folder: string): Promise<string> {
  const form = new FormData();
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  form.append("file", new File([blob], `image.${ext}`, { type: blob.type }));
  form.append("folder", folder);
  const res = await api<{ url: string }>("/api/admin/upload", { form, method: "POST" });
  return res.url;
}

/** Mahsulot/banner rasmini siqib, katta va kichik nusxasini yuklaydi */
export async function uploadImageAsset(
  file: File,
  opts: { folder?: string; maxSide?: number; thumbSide?: number } = {},
): Promise<ImageAsset> {
  if (!file.type.startsWith("image/")) throw new Error("Faqat rasm fayllarini yuklash mumkin.");
  const { source, width, height, close } = await decode(file);
  try {
    const full = await encode(source, width, height, opts.maxSide ?? 1440, 0.84);
    const thumbSide = opts.thumbSide ?? 600;
    const needThumb = Math.max(width, height) > thumbSide * 1.3;
    const thumb = needThumb ? await encode(source, width, height, thumbSide, 0.8) : null;
    const placeholder = await lqip(source, width, height);
    const folder = opts.folder ?? "products";
    const [url, thumbUrl] = await Promise.all([upload(full.blob, folder), thumb ? upload(thumb.blob, folder) : null]);
    return { url, thumb: thumbUrl ?? undefined, w: full.width, h: full.height, lqip: placeholder };
  } finally {
    close();
  }
}

/** Chek rasmini siqish (matn o'qiladigan sifatda) */
export async function compressReceipt(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Chek rasmini tanlang (JPG yoki PNG).");
  const { source, width, height, close } = await decode(file);
  try {
    const out = await encode(source, width, height, 2000, 0.86, false);
    return out.blob;
  } finally {
    close();
  }
}
