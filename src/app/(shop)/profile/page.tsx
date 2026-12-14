"use client";

import { useState } from "react";
import { ChevronRight, Clock, Heart, Info, MapPin, Package, Phone, Ruler, Settings2, Truck } from "lucide-react";
import { useCatalog, useFavorites, useSession } from "@/lib/client/store";
import { inTelegram, openExternal, openTelegramChat, tg } from "@/lib/client/tg";
import Link from "next/link";
import { Sheet } from "@/components/ui/Sheet";
import { Avatar, InstagramIcon, List, ListItem, TelegramIcon } from "@/components/ui/misc";

export default function ProfilePage() {
  const session = useSession((s) => s.session);
  const settings = useCatalog((s) => s.catalog?.settings);
  const favCount = useFavorites((s) => s.ids.length);
  const [guide, setGuide] = useState(false);
  const u = tg()?.initDataUnsafe.user;
  const name = session
    ? [session.user.firstName, session.user.lastName].filter(Boolean).join(" ")
    : [u?.first_name, u?.last_name].filter(Boolean).join(" ") || "Mehmon";
  const username = session?.user.username ?? u?.username;
  const photo = session?.user.photoUrl ?? u?.photo_url;

  return (
    <main className="page pb-4">
      <div className="flex items-center gap-4 px-4 pt-6 pb-6">
        <Avatar src={photo} name={name} size={64} />
        <div className="min-w-0">
          <h1 className="truncate text-[22px] font-extrabold tracking-[-0.02em]">{name}</h1>
          {username ? (
            <p className="text-[14px] text-muted">@{username}</p>
          ) : !inTelegram() ? (
            <p className="text-[14px] text-muted">Telegram orqali oching</p>
          ) : null}
        </div>
      </div>

      {session?.role && (
        <Link
          href="/admin"
          className="pressable mx-4 mb-6 flex items-center gap-3 rounded-2xl bg-accent p-4 text-accent-fg"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-accent-fg/15">
            <Settings2 className="size-5" />
          </span>
          <div className="flex-1">
            <div className="text-[16px] font-bold">Admin panel</div>
            <div className="text-[13px] opacity-75">Buyurtmalar, mahsulotlar va sozlamalar</div>
          </div>
          <ChevronRight className="size-5 opacity-70" />
        </Link>
      )}

      <div className="space-y-6">
        <List>
          <ListItem
            icon={<Package className="size-[18px]" />}
            title="Buyurtmalarim"
            href="/orders"
            value={session?.activeOrders ? <span className="rounded-full bg-sale px-2 py-0.5 text-[12px] font-bold text-white">{session.activeOrders}</span> : undefined}
          />
          <ListItem icon={<Heart className="size-[18px]" />} title="Sevimlilar" href="/favorites" value={favCount || undefined} />
        </List>

        <List title="Maʼlumot">
          <ListItem icon={<Truck className="size-[18px]" />} title="Yetkazib berish va toʻlov" href="/info#delivery" />
          {settings?.sizeGuide && (
            <ListItem icon={<Ruler className="size-[18px]" />} title="Oʻlchamlar jadvali" onClick={() => setGuide(true)} />
          )}
          <ListItem icon={<Info className="size-[18px]" />} title="Doʻkon haqida" href="/info" />
        </List>

        {settings && (settings.phone || settings.supportUsername || settings.instagram || settings.address) && (
          <List title="Aloqa">
            {settings.supportUsername && (
              <ListItem
                icon={<TelegramIcon className="size-[18px]" />}
                title="Telegram orqali yozish"
                subtitle={`@${settings.supportUsername}`}
                onClick={() => openTelegramChat(settings.supportUsername)}
              />
            )}
            {settings.phone && (
              <ListItem
                icon={<Phone className="size-[18px]" />}
                title="Qoʻngʻiroq qilish"
                subtitle={settings.phone}
                onClick={() => openExternal(`tel:${settings.phone.replace(/[^\d+]/g, "")}`)}
              />
            )}
            {settings.instagram && (
              <ListItem
                icon={<InstagramIcon className="size-[18px]" />}
                title="Instagram"
                subtitle={settings.instagram.replace(/^https?:\/\/(www\.)?instagram\.com\//, "@").replace(/\/$/, "")}
                onClick={() =>
                  openExternal(
                    settings.instagram.startsWith("http")
                      ? settings.instagram
                      : `https://instagram.com/${settings.instagram.replace(/^@/, "")}`,
                  )
                }
              />
            )}
            {settings.address && (
              <ListItem
                icon={<MapPin className="size-[18px]" />}
                title="Manzil"
                subtitle={settings.address}
                onClick={settings.mapUrl ? () => openExternal(settings.mapUrl) : undefined}
              />
            )}
            {settings.workingHours && (
              <ListItem icon={<Clock className="size-[18px]" />} title="Ish vaqti" subtitle={settings.workingHours} chevron={false} />
            )}
          </List>
        )}
      </div>

      <p className="mt-8 text-center text-[12px] text-faint">
        {settings?.storeName ?? "Odejda"} · Telegram Mini App
      </p>

      <Sheet open={guide} onClose={() => setGuide(false)} title="Oʻlchamlar jadvali">
        <pre className="font-sans text-[15px] leading-relaxed whitespace-pre-wrap">{settings?.sizeGuide}</pre>
      </Sheet>
    </main>
  );
}
