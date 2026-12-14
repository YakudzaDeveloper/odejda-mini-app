import { connection } from "next/server";
import { api } from "@/lib/server/errors";
import { getCatalogJson } from "@/lib/server/catalog";

export const GET = api(async () => {
  await connection();
  const { json, version } = await getCatalogJson();
  try {
    if (process.env.VERCEL) {
      const { addCacheTag } = await import("@vercel/functions");
      await addCacheTag("catalog");
    }
  } catch {
    // e'tiborsiz
  }
  return new Response(json, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
      "cdn-cache-control": "public, s-maxage=15, stale-while-revalidate=86400",
      "x-catalog-version": version,
    },
  });
});
