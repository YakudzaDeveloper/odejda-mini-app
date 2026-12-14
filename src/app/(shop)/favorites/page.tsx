"use client";

import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { useCatalogView, useFavorites } from "@/lib/client/store";
import { ProductGrid } from "@/components/shop/ProductCard";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/misc";
import { useT } from "@/lib/client/lang";

export default function FavoritesPage() {
  const router = useRouter();
  const ids = useFavorites((s) => s.ids);
  const { productById } = useCatalogView();
  const { t } = useT();
  const list = ids.map((id) => productById.get(id)).filter((p): p is NonNullable<typeof p> => !!p);

  return (
    <main className="page">
      <div className="px-4 pt-4 pb-4">
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">{t.favorites.title}</h1>
        {list.length > 0 && <p className="text-[14px] text-muted">{t.common.items(list.length)}</p>}
      </div>
      {list.length ? (
        <ProductGrid products={list} />
      ) : (
        <EmptyState
          icon={<Heart className="size-9" strokeWidth={1.5} />}
          title={t.favorites.emptyTitle}
          text={t.favorites.emptyText}
          action={<Button onClick={() => router.push("/")}>{t.favorites.browse}</Button>}
        />
      )}
    </main>
  );
}
