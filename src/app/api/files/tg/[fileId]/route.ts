import { connection } from "next/server";
import { api, errors } from "@/lib/server/errors";
import { verifyFileSig } from "@/lib/server/crypto";
import { downloadTelegramFile } from "@/lib/server/telegram";

/** Telegram'da saqlangan chek rasmini (imzolangan havola orqali) ko'rsatish */
export const GET = api(async (req, ctx: RouteContext<"/api/files/tg/[fileId]">) => {
  await connection();
  const { fileId } = await ctx.params;
  const decoded = decodeURIComponent(fileId);
  const u = new URL(req.url);
  if (!verifyFileSig(`/api/files/tg/${encodeURIComponent(decoded)}`, u.searchParams.get("exp"), u.searchParams.get("sig")))
    throw errors.forbidden();
  const file = await downloadTelegramFile(decoded);
  if (!file) throw errors.notFound("file");
  return new Response(file.body, {
    headers: { "content-type": file.contentType, "cache-control": "private, max-age=3600" },
  });
});
