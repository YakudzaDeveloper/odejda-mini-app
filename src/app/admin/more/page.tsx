"use client";

import {
  ChartColumn,
  FolderOpen,
  Image as ImageIcon,
  Megaphone,
  MessageSquareText,
  Settings,
  Store,
  TicketPercent,
  UserPlus,
  Users,
} from "lucide-react";
import { AdminHeader, useOverview } from "@/components/admin/bits";
import { List, ListItem } from "@/components/ui/misc";

export default function AdminMorePage() {
  const { data } = useOverview();
  return (
    <main className="page space-y-6">
      <AdminHeader title="Boshqa" subtitle={data?.bot ? `@${data.bot.username}` : undefined} />
      <List title="Katalog">
        <ListItem icon={<FolderOpen className="size-[18px]" />} title="Kategoriyalar" href="/admin/categories" />
        <ListItem icon={<ImageIcon className="size-[18px]" />} title="Bannerlar" subtitle="Bosh sahifadagi reklama slaydlari" href="/admin/banners" />
        <ListItem icon={<MessageSquareText className="size-[18px]" />} title="Sharhlar" href="/admin/reviews" />
      </List>
      <List title="Marketing">
        <ListItem icon={<TicketPercent className="size-[18px]" />} title="Promokodlar" href="/admin/promos" />
        <ListItem icon={<Megaphone className="size-[18px]" />} title="Mijozlarga xabar yuborish" href="/admin/broadcast" />
        <ListItem icon={<ChartColumn className="size-[18px]" />} title="Statistika" href="/admin/stats" />
        <ListItem icon={<Users className="size-[18px]" />} title="Mijozlar" href="/admin/customers" />
      </List>
      <List title="Doʻkon">
        <ListItem icon={<Settings className="size-[18px]" />} title="Sozlamalar" subtitle="Nom, karta, yetkazish, dizayn, bot" href="/admin/settings" />
        <ListItem icon={<UserPlus className="size-[18px]" />} title="Adminlar" subtitle="Menejer qoʻshish" href="/admin/admins" />
        <ListItem icon={<Store className="size-[18px]" />} title="Doʻkonni mijoz sifatida koʻrish" href="/" />
      </List>
    </main>
  );
}
