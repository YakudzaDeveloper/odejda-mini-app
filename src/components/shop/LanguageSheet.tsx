"use client";

import { Check } from "lucide-react";
import { LANGS, type Lang, getDict } from "@/lib/i18n";
import { useT } from "@/lib/client/lang";
import { changeLanguage } from "@/lib/client/store";
import { Sheet } from "@/components/ui/Sheet";

/**
 * Til tanlash oynasi. `first` — birinchi ochilishda: sarlavha barcha tillarda ko'rsatiladi,
 * yopilsa joriy (avtomatik aniqlangan) til tanlangan hisoblanadi.
 */
export function LanguageSheet({ open, onClose, first }: { open: boolean; onClose: () => void; first?: boolean }) {
  const { t, lang } = useT();
  const pick = (code: Lang) => {
    void changeLanguage(code);
    onClose();
  };
  const others = LANGS.filter((l) => l.code !== lang).map((l) => getDict(l.code).langPicker.title);
  return (
    <Sheet open={open} onClose={() => (first ? pick(lang) : onClose())} title={t.langPicker.title}>
      {first && <p className="-mt-1 mb-3 text-[13.5px] text-faint">{others.join(" · ")}</p>}
      <div className="overflow-hidden rounded-2xl bg-bg2">
        {LANGS.map((l) => {
          const active = l.code === lang;
          return (
            <button
              key={l.code}
              type="button"
              onClick={() => pick(l.code)}
              className="flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left transition-colors last:border-b-0 active:bg-[var(--accent-soft)]"
            >
              <span
                className={`flex size-10 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${active ? "bg-accent text-accent-fg" : "bg-card text-muted"}`}
              >
                {l.short}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold">{l.name}</span>
                <span className="block text-[13px] text-muted">{t.langPicker.names[l.code]}</span>
              </span>
              {active && <Check className="size-5 shrink-0 text-accent" strokeWidth={2.5} />}
            </button>
          );
        })}
      </div>
      <p className="mt-3 px-1 text-[13px] text-faint">{t.langPicker.subtitle}</p>
    </Sheet>
  );
}
