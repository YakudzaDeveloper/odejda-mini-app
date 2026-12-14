"use client";

import useSWR from "swr";
import { Eye, EyeOff, MessageSquareText, Trash2 } from "lucide-react";
import type { Review } from "@/lib/types";
import { formatDate } from "@/lib/shared";
import { api, errorMessage, fetcher } from "@/lib/client/api";
import { toast, useCatalog } from "@/lib/client/store";
import { confirmDialog } from "@/lib/client/tg";
import { AdminHeader } from "@/components/admin/bits";
import { Img } from "@/components/ui/Img";
import { Badge, EmptyState, Skeleton, StarRating } from "@/components/ui/misc";

export default function ReviewsAdminPage() {
  const { data, mutate } = useSWR<{ reviews: Review[] }>("/api/admin/reviews", fetcher);

  const act = async (r: Review, kind: "toggle" | "delete") => {
    try {
      if (kind === "delete") {
        if (!(await confirmDialog("Sharh oʻchirilsinmi?"))) return;
        await api(`/api/admin/reviews/${r.id}`, { method: "DELETE" });
      } else {
        await api(`/api/admin/reviews/${r.id}`, { method: "PATCH", body: { isHidden: !r.isHidden } });
      }
      mutate();
      useCatalog.getState().load({ fresh: true });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <main className="page">
      <AdminHeader title="Sharhlar" subtitle="Faqat mahsulotni sotib olgan mijozlar baho qoldira oladi" />
      {!data ? (
        <div className="space-y-2 px-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : data.reviews.length ? (
        <div className="space-y-2 px-4">
          {data.reviews.map((r) => (
            <div key={r.id} className={`rounded-2xl bg-bg2 p-4 ${r.isHidden ? "opacity-60" : ""}`}>
              <div className="flex items-center gap-3">
                <div className="w-10 shrink-0">
                  <Img image={r.productImage ? { url: r.productImage } : null} aspect="3/4" rounded="rounded-lg" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] text-muted">{r.productTitle}</div>
                  <div className="flex items-center gap-2">
                    <StarRating value={r.rating} size={13} />
                    {r.isHidden && <Badge>Yashirilgan</Badge>}
                  </div>
                </div>
              </div>
              {r.text && <p className="mt-2.5 text-[14px] leading-relaxed">{r.text}</p>}
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[12.5px] text-faint">
                  {r.authorName} · {formatDate(r.createdAt)}
                </span>
                <div className="flex gap-1">
                  <button type="button" onClick={() => act(r, "toggle")} className="flex h-8 items-center gap-1 rounded-lg bg-card px-2.5 text-[12.5px] font-semibold">
                    {r.isHidden ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                    {r.isHidden ? "Koʻrsatish" : "Yashirish"}
                  </button>
                  <button type="button" aria-label="Oʻchirish" onClick={() => act(r, "delete")} className="flex size-8 items-center justify-center rounded-lg bg-card text-danger">
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<MessageSquareText className="size-9" strokeWidth={1.5} />}
          title="Hali sharhlar yoʻq"
          text="Buyurtma «Yakunlandi» qilinganda, bot mijozdan mahsulotni baholashni soʻraydi."
        />
      )}
    </main>
  );
}
