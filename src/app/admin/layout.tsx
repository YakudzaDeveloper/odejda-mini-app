"use client";

import { usePathname } from "next/navigation";
import { ShieldAlert, Smartphone } from "lucide-react";
import { useSession } from "@/lib/client/store";
import { inTelegram } from "@/lib/client/tg";
import { ADMIN_ROOTS, AdminTabBar } from "@/components/admin/bits";
import { EmptyState, PageSpinner } from "@/components/ui/misc";
import { useT } from "@/lib/client/lang";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  const pathname = usePathname();
  const status = useSession((s) => s.status);
  const role = useSession((s) => s.session?.role);
  const { t } = useT();

  if (!inTelegram()) {
    return (
      <EmptyState
        icon={<Smartphone className="size-9" strokeWidth={1.5} />}
        title={t.common.openInTelegram}
        text={t.admin.adminOnlyTelegram}
      />
    );
  }
  if (status === "idle" || status === "loading") return <PageSpinner />;
  if (!role) {
    return (
      <EmptyState
        icon={<ShieldAlert className="size-9" strokeWidth={1.5} />}
        title={t.admin.noAccessTitle}
        text={t.admin.noAccessText}
      />
    );
  }
  const showTabs = ADMIN_ROOTS.has(pathname);
  return (
    <>
      <div
        className="mx-auto max-w-[640px]"
        style={{ paddingBottom: showTabs ? "calc(var(--tabbar-h) + var(--safe-bottom) + 16px)" : 24 }}
      >
        {children}
      </div>
      {showTabs && <AdminTabBar />}
    </>
  );
}
