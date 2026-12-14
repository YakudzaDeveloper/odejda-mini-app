"use client";

import { getInitData } from "./tg";
import { currentLang, getT } from "./lang";

export class ApiClientError extends Error {
  status: number;
  code: string;
  /** Server xato kaliti (masalan "promoExpired") — tildan qat'i nazar aniqlash uchun */
  key: string | null;
  constructor(status: number, code: string, message: string, key: string | null = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.key = key;
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  form?: FormData;
  signal?: AbortSignal;
};

export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = { "x-lang": currentLang() };
  const initData = getInitData();
  if (initData) headers.authorization = `tma ${initData}`;
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? (body ? "POST" : "GET"),
      headers,
      body,
      signal: opts.signal,
      cache: "no-store",
    });
  } catch {
    throw new ApiClientError(0, "NETWORK", getT().t.common.network);
  }
  const data = (await res.json().catch(() => null)) as
    | (T & { error?: { code: string; key?: string; message: string } })
    | null;
  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      data?.error?.code ?? "ERROR",
      data?.error?.message ?? getT().t.common.error,
      data?.error?.key ?? null,
    );
  }
  return data as T;
}

export const fetcher = <T>(path: string) => api<T>(path);

export function errorMessage(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return getT().t.common.error;
}
