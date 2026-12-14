"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, House, LayoutGrid, ShoppingBag, UserRound } from "lucide-react";
import { useCartCount } from "@/lib/client/cart";
import { useFavorites } from "@/lib/client/store";
import { haptic } from "@/lib/client/tg";
import { useT } from "@/lib/client/lang";

const TABS = [
  { href: "/", key: "home", icon: House },
  { href: "/catalog", key: "catalog", icon: LayoutGrid },
  { href: "/cart", key: "cart", icon: ShoppingBag },
  { href: "/favorites", key: "favorites", icon: Heart },
  { href: "/profile", key: "profile", icon: UserRound },
] as const;

export function TabBar() {
  const pathname = usePathname();
  const cartCount = useCartCount();
  const favCount = useFavorites((s) => s.ids.length);
  const { t: tr } = useT();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/92 backdrop-blur-xl"
      style={{ paddingBottom: "var(--safe-bottom)" }}
    >
      <div className="mx-auto flex h-[var(--tabbar-h)] max-w-[640px] items-stretch">
        {TABS.map((t) => {
          const active = t.href === "/" ? pathname === "/" : pathname.startsWith(t.href);
          const Icon = t.icon;
          const badge = t.href === "/cart" ? cartCount : t.href === "/favorites" ? 0 : 0;
          return (
            <Link
              key={t.href}
              href={t.href}
              onClick={() => {
                if (!active) haptic.select();
                else window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`relative flex flex-1 flex-col items-center justify-center gap-[3px] transition-colors ${active ? "text-text" : "text-faint"}`}
            >
              <span className="relative">
                <Icon
                  className="size-[23px]"
                  strokeWidth={active ? 2.3 : 1.8}
                  fill={active && t.href === "/favorites" && favCount ? "currentColor" : "none"}
                />
                {badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-sale px-1 text-[11px] font-bold text-white animate-pop">
                    {badge > 99 ? "99+" : badge}
                  </span>
                )}
              </span>
              <span className={`text-[10.5px] leading-none ${active ? "font-semibold" : "font-medium"}`}>{tr.nav[t.key]}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
