import { connection } from "next/server";
import { api, errors } from "@/lib/server/errors";
import { readFile } from "@/lib/server/storage";
import { verifyFileSig } from "@/lib/server/crypto";

export const GET = api(async (req, ctx: RouteContext<"/api/files/[id]">) => {
  await connection();
  const { id } = await ctx.params;
  if (!/^[a-z0-9]{10,40}$/.test(id)) throw errors.notFound("file");
  const file = await readFile(id);
  if (!file) throw errors.notFound("file");
  if (file.isPrivate) {
    const u = new URL(req.url);
    if (!verifyFileSig(`/api/files/${id}`, u.searchParams.get("exp"), u.searchParams.get("sig"))) throw errors.forbidden();
  }
  return new Response(new Uint8Array(file.data), {
    headers: {
      "content-type": file.contentType,
      "cache-control": file.isPrivate ? "private, max-age=3600" : "public, max-age=31536000, immutable",
    },
  });
});
