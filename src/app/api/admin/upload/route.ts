import { api, ok } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { storePublicImage, validateImage } from "@/lib/server/storage";

export const POST = api(async (req) => {
  await requireAdmin(req);
  const form = await req.formData().catch(() => null);
  const file = form?.get("file") as File | null;
  validateImage(file);
  const folder = String(form?.get("folder") || "products").replace(/[^a-z]/g, "") || "products";
  const url = await storePublicImage(await file.arrayBuffer(), file.type, folder);
  return ok({ url });
});
