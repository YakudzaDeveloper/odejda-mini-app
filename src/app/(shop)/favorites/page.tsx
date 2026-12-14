"use client";

import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { useCatalogView, useFavorites } from "@/lib/client/store";
import { ProductGrid } from "@/components/shop/ProductCard";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/misc";

export default function FavoritesPage() {
  const router = useRouter();
  const ids = useFavorites((s) => s.ids);
  const { productById } = useCatalogView();
  const list = ids.map((id) => productById.get(id)).filter((p): p is NonNullable<typeof p> => !!p);

  return (
    <main className="page">
      <div className="px-4 pt-4 pb-4">
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">Sevimlilar</h1>
        {list.length > 0 && <p className="text-[14px] text-muted">{list.length} ta mahsulot</p>}
      </div>
      {list.length ? (
        <ProductGrid products={list} />
      ) : (
        <EmptyState
          icon={<Heart className="size-9" strokeWidth={1.5} />}
          title="Sevimlilar hozircha boʻsh"
          text="Yoqqan mahsulotlardagi ♡ belgisini bosing — ular shu yerda saqlanadi."
          action={<Button onClick={() => router.push("/")}>Mahsulotlarni koʻrish</Button>}
        />
      )}
    </main>
  );
}
