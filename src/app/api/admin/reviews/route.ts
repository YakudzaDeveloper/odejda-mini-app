import { api, ok } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import type { ImageAsset } from "@/lib/types";

export const GET = api(async (req) => {
  await requireAdmin(req);
  const rows = await q<{
    id: number;
    product_id: number;
    rating: number;
    text: string;
    author_name: string;
    is_hidden: boolean;
    created_at: Date;
    title: string;
    images: ImageAsset[];
  }>(
    `SELECT r.*, p.title, p.images FROM reviews r JOIN products p ON p.id = r.product_id
     ORDER BY r.created_at DESC LIMIT 300`,
  );
  return ok({
    reviews: rows.map((r) => ({
      id: r.id,
      productId: r.product_id,
      rating: r.rating,
      text: r.text,
      authorName: r.author_name,
      isHidden: r.is_hidden,
      createdAt: new Date(r.created_at).toISOString(),
      productTitle: r.title,
      productImage: r.images?.[0]?.url ?? null,
    })),
  });
});
