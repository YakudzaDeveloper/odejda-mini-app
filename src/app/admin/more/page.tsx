"use client";

import { useState } from "react";
import {
  ChartColumn,
  FolderOpen,
  Image as ImageIcon,
  Languages,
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
import { LanguageSheet } from "@/components/shop/LanguageSheet";
import { LANGS } from "@/lib/i18n";
import { useT } from "@/lib/client/lang";

export default function AdminMorePage() {
  const { data } = useOverview();
  const [langOpen, setLangOpen] = useState(false);
  const { t, lang } = useT();
  const m = t.admin.more;
  return (
    <main className="page space-y-6">
      <AdminHeader title={m.title} subtitle={data?.bot ? `@${data.bot.username}` : undefined} />
      <List title={m.catalog}>
        <ListItem icon={<FolderOpen className="size-[18px]" />} title={m.categories} href="/admin/categories" />
        <ListItem icon={<ImageIcon className="size-[18px]" />} title={m.banners} subtitle={m.bannersSub} href="/admin/banners" />
        <ListItem icon={<MessageSquareText className="size-[18px]" />} title={m.reviews} href="/admin/reviews" />
      </List>
      <List title={m.marketing}>
        <ListItem icon={<TicketPercent className="size-[18px]" />} title={m.promos} href="/admin/promos" />
        <ListItem icon={<Megaphone className="size-[18px]" />} title={m.broadcast} href="/admin/broadcast" />
        <ListItem icon={<ChartColumn className="size-[18px]" />} title={m.stats} href="/admin/stats" />
        <ListItem icon={<Users className="size-[18px]" />} title={m.customers} href="/admin/customers" />
      </List>
      <List title={m.store}>
        <ListItem icon={<Settings className="size-[18px]" />} title={m.settings} subtitle={m.settingsSub} href="/admin/settings" />
        <ListItem icon={<UserPlus className="size-[18px]" />} title={m.admins} subtitle={m.adminsSub} href="/admin/admins" />
        <ListItem
          icon={<Languages className="size-[18px]" />}
          title={m.language}
          value={LANGS.find((l) => l.code === lang)?.name}
          onClick={() => setLangOpen(true)}
        />
        <ListItem icon={<Store className="size-[18px]" />} title={m.viewAsCustomer} href="/" />
      </List>
      <LanguageSheet open={langOpen} onClose={() => setLangOpen(false)} />
    </main>
  );
}
