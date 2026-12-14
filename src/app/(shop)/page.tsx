"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { PackagePlus, Search, Shirt, Sparkles, Trash2 } from "lucide-react";
import { discountPercent, isSoldOut } from "@/lib/shared";
import type { Category } from "@/lib/types";
import { useCatalog, useCatalogView, useIsAdmin } from "@/lib/client/store";
import { BannerCarousel, CategoryStrip } from "@/components/shop/Banners";
import { ProductGrid, ProductGridSkeleton, ProductRail } from "@/components/shop/ProductCard";
import { Button } from "@/components/ui/Button";
import { EmptyState, SectionTitle, SeeAll, Skeleton } from "@/components/ui/misc";
import { Img } from "@/components/ui/Img";

export default function HomePage() {
  const router = useRouter();
  const status = useCatalog((s) => s.status);
  const { catalog, products, categories } = useCatalogView();
  const admin = useIsAdmin();
  const settings = catalog?.settings;

  const sections = useMemo(() => {
    const available = products.filter((p) => !isSoldOut(p));
    const newest = [...available].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10);
    const sale = available
      .filter((p) => discountPercent(p.price, p.oldPrice) > 0)
      .sort((a, b) => discountPercent(b.price, b.oldPrice) - discountPercent(a.price, a.oldPrice))
      .slice(0, 10);
    const popular = [...available]
      .sort((a, b) => b.soldCount - a.soldCount || b.ratingAvg - a.ratingAvg)
      .filter((p) => p.soldCount > 0 || p.ratingCount > 0)
      .slice(0, 10);
    return { newest, sale, popular };
  }, [products]);

  const coverFor = (c: Category) => c.image ?? products.find((p) => p.categoryId === c.id)?.images[0] ?? null;
  const banners = (catalog?.banners ?? []).filter((b) => admin || !b.isDemo);
  const demoCount = admin ? products.filter((p) => p.isDemo).length : 0;
  const loading = !catalog && status !== "error";

  return (
    <main className="page">
      <header className="flex items-center gap-3 px-4 pt-4 pb-3">
        {settings?.logo ? (
          <Img image={settings.logo} aspect="1/1" rounded="rounded-[14px]" className="size-11 shrink-0" />
        ) : (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-accent text-accent-fg">
            <Shirt className="size-[22px]" strokeWidth={2} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          {loading ? (
            <>
              <Skeleton className="h-5 w-28 rounded-lg" />
              <Skeleton className="mt-1.5 h-3.5 w-40 rounded-lg" />
            </>
          ) : (
            <>
              <h1 className="truncate text-[21px] leading-tight font-extrabold tracking-[-0.02em]">{settings?.storeName}</h1>
              {settings?.tagline && <p className="truncate text-[13px] text-muted">{settings.tagline}</p>}
            </>
          )}
        </div>
      </header>

      <div className="px-4 pb-4">
        <Link
          href="/catalog?focus=1"
          className="pressable flex h-11 items-center gap-2.5 rounded-2xl bg-bg2 px-4 text-[15px] text-faint"
        >
          <Search className="size-[18px]" />
          Mahsulot qidirish
        </Link>
      </div>

      {demoCount > 0 && (
        <div className="mx-4 mb-4 rounded-2xl border border-dashed border-[#f5a524] bg-[color-mix(in_srgb,#f5a524_10%,transparent)] p-4 animate-slide-up">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-[#d48806]" />
            <div className="text-[14px] leading-snug">
              <b>Namuna rejimi.</b> Siz {demoCount} ta namuna mahsulotni koʻryapsiz — ular <b>faqat adminlarga</b> koʻrinadi.
              Oʻz mahsulotlaringizni qoʻshing va namunalarni oʻchiring.
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <Button size="sm" icon={<PackagePlus className="size-4" />} onClick={() => router.push("/admin/products/new")}>
              Mahsulot qoʻshish
            </Button>
            <Button size="sm" variant="secondary" icon={<Trash2 className="size-4" />} onClick={() => router.push("/admin")}>
              Namunalarni oʻchirish
            </Button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="px-4">
            <Skeleton className="aspect-[2/1] w-full rounded-[22px]" />
          </div>
          <div className="flex gap-3 px-4">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="size-[68px] shrink-0 rounded-[22px]" />
            ))}
          </div>
          <ProductGridSkeleton count={4} />
        </div>
      ) : !products.length ? (
        <EmptyState
          icon={<Shirt className="size-9" strokeWidth={1.5} />}
          title="Tez orada yangi kolleksiya!"
          text="Doʻkonimiz hozir tayyorlanmoqda. Birozdan soʻng qaytib keling."
          action={
            admin ? (
              <Button icon={<PackagePlus className="size-[18px]" />} onClick={() => router.push("/admin/products/new")}>
                Birinchi mahsulotni qoʻshish
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-7">
          {banners.length > 0 && <BannerCarousel banners={banners} />}

          {categories.length > 0 && (
            <section>
              <SectionTitle title="Kategoriyalar" action={<SeeAll href="/catalog" />} />
              <CategoryStrip
                categories={categories}
                coverFor={coverFor}
                onSelect={(id) => router.push(`/catalog?cat=${id}`)}
              />
            </section>
          )}

          {sections.newest.length > 2 && (
            <section>
              <SectionTitle title="Yangi kelganlar" action={<SeeAll href="/catalog?sort=new" />} />
              <ProductRail products={sections.newest} />
            </section>
          )}

          {sections.sale.length > 0 && (
            <section>
              <SectionTitle
                title={<span className="text-sale">Chegirmalar 🔥</span>}
                action={<SeeAll href="/catalog?sale=1" />}
              />
              <ProductRail products={sections.sale} />
            </section>
          )}

          {sections.popular.length > 2 && (
            <section>
              <SectionTitle title="Ommabop" action={<SeeAll href="/catalog?sort=popular" />} />
              <ProductRail products={sections.popular} />
            </section>
          )}

          <section>
            <SectionTitle title="Barcha mahsulotlar" />
            <ProductGrid products={products} />
          </section>
        </div>
      )}
    </main>
  );
}
