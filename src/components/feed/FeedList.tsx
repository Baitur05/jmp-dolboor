"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { FeedItem } from "@/lib/queries/public";
import { FeedCard } from "./FeedCard";

/** Лента с подгрузкой: первые карточки приходят с сервера, остальные — по кнопке. */
export function FeedList({ initial, next }: { initial: FeedItem[]; next: string | null }) {
  const t = useTranslations("common");
  const locale = useLocale();
  const [items, setItems] = useState(initial);
  const [cursor, setCursor] = useState(next);
  const [loading, setLoading] = useState(false);

  async function more() {
    if (!cursor) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/feed?cursor=${encodeURIComponent(cursor)}`);
      const data = (await r.json()) as { items: FeedItem[]; next: string | null };
      setItems((prev) => [...prev, ...data.items]);
      setCursor(data.next);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="gap-4 sm:columns-2 lg:columns-3">
        {items.map((item) => (
          <div key={item.id} className="mb-4 break-inside-avoid">
            <FeedCard item={item} locale={locale} />
          </div>
        ))}
      </div>
      {cursor && (
        <div className="mt-6 text-center">
          <button type="button" className="btn-ghost" onClick={more} disabled={loading}>
            {loading ? t("loading") : t("more")}
          </button>
        </div>
      )}
    </>
  );
}
