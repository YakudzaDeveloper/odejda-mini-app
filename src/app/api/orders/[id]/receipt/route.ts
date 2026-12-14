import { after } from "next/server";
import { api, errors, ok } from "@/lib/server/errors";
import { requireUser } from "@/lib/server/auth";
import { getOrderRow, mapOrder, transitionOrder } from "@/lib/server/orders";
import { afterTransition, sendReceiptToAdmins } from "@/lib/server/notify";
import { storePrivateFile, validateImage } from "@/lib/server/storage";
import { adminChatIds } from "@/lib/server/auth";
import { q } from "@/lib/server/db";

export const POST = api(async (req, ctx: RouteContext<"/api/orders/[id]/receipt">) => {
  const { user } = await requireUser(req);
  const id = Number((await ctx.params).id);
  const order = Number.isFinite(id) ? await getOrderRow(id) : null;
  if (!order || order.user_id !== user.id) throw errors.notFound("Buyurtma");
  if (!["awaiting_payment", "payment_review"].includes(order.status))
    throw errors.conflict("Bu buyurtma uchun chek yuklash shart emas.");

  const form = await req.formData().catch(() => null);
  const file = form?.get("file") as File | null;
  validateImage(file);
  const data = await file.arrayBuffer();

  // Avval adminlarga Telegram orqali yuboramiz (file_id saqlanadi). Admin bo'lmasa — bazaga.
  const admins = await adminChatIds();
  let tgFileId: string | null = null;
  let fileId: string | null = null;
  if (admins.length) {
    await transitionOrder(id, "receipt", {
      actor: user.id,
      ownerUserId: user.id,
      receipt: { via: "app", at: new Date().toISOString() },
    });
    tgFileId = await sendReceiptToAdmins(id, { data, contentType: file.type });
  }
  if (!tgFileId) fileId = await storePrivateFile(data, file.type);
  const receipt = { tgFileId, fileId, via: "app" as const, at: new Date().toISOString() };

  if (admins.length) {
    await q("UPDATE orders SET receipt = $2::jsonb WHERE id = $1", [id, JSON.stringify(receipt)]);
  } else {
    await transitionOrder(id, "receipt", { actor: user.id, ownerUserId: user.id, receipt });
  }
  after(() => afterTransition(id, "receipt").catch((e) => console.error("[receipt]", e)));
  const fresh = await getOrderRow(id);
  return ok({ order: fresh ? mapOrder(fresh) : null });
});
