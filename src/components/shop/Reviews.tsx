"use client";

import useSWR from "swr";
import { useState } from "react";
import { MessageSquareText } from "lucide-react";
import type { Review } from "@/lib/types";
import { fetcher } from "@/lib/client/api";
import { Sheet } from "@/components/ui/Sheet";
import { StarRating } from "@/components/ui/misc";
import { useT } from "@/lib/client/lang";

function ReviewItem({ r }: { r: Review }) {
  const { date } = useT();
  return (
    <div className="border-b border-line py-3.5 last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[14px] font-semibold">{r.authorName}</span>
        <span className="text-[12px] text-faint">{date(r.createdAt)}</span>
      </div>
      <div className="mt-1">
        <StarRating value={r.rating} size={13} />
      </div>
      {r.text && <p className="mt-1.5 text-[14px] leading-relaxed whitespace-pre-line">{r.text}</p>}
    </div>
  );
}

export function ReviewsBlock({ productId, avg, count }: { productId: number; avg: number; count: number }) {
  const [open, setOpen] = useState(false);
  const { t } = useT();
  const { data } = useSWR<{ reviews: Review[] }>(count > 0 ? `/api/products/${productId}/reviews` : null, fetcher, {
    revalidateOnFocus: false,
  });
  const reviews = data?.reviews ?? [];
  const dist = [5, 4, 3, 2, 1].map((s) => reviews.filter((r) => r.rating === s).length);

  return (
    <section id="reviews" className="px-4">
      <h2 className="mb-3 text-[19px] font-bold">{t.reviews.title}</h2>
      {count === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl bg-bg2 p-4 text-[14px] text-muted">
          <MessageSquareText className="size-5 shrink-0" />
          {t.reviews.none}
        </div>
      ) : (
        <div className="rounded-2xl bg-bg2 p-4">
          <div className="flex items-center gap-5">
            <div className="text-center">
              <div className="text-[34px] leading-none font-extrabold tabular">{avg.toFixed(1)}</div>
              <div className="mt-1.5">
                <StarRating value={avg} size={13} />
              </div>
              <div className="mt-1 text-[12px] text-muted">{t.reviews.ratings(count)}</div>
            </div>
            <div className="flex-1 space-y-1">
              {dist.map((n, i) => (
                <div key={i} className="flex items-center gap-2 text-[11px] text-muted">
                  <span className="w-2 tabular">{5 - i}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-[#f5a524]"
                      style={{ width: reviews.length ? `${(n / reviews.length) * 100}%` : 0 }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          {reviews.length > 0 && (
            <div className="mt-2">
              {reviews.slice(0, 3).map((r) => (
                <ReviewItem key={r.id} r={r} />
              ))}
            </div>
          )}
          {reviews.length > 3 && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="pressable mt-2 h-11 w-full rounded-xl bg-card text-[14px] font-semibold"
            >
              {t.reviews.all(reviews.length)}
            </button>
          )}
        </div>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={t.reviews.sheet(reviews.length)} full>
        {reviews.map((r) => (
          <ReviewItem key={r.id} r={r} />
        ))}
      </Sheet>
    </section>
  );
}
