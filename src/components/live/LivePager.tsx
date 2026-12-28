"use client";

import { Children, useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

/**
 * Если команд больше, чем помещается на экран, листает страницы каждые 10 с.
 * Строки приходят готовыми с сервера; здесь только выбор видимых.
 */
export function LivePager({ children, perPage }: { children: ReactNode; perPage: number }) {
  const t = useTranslations("live");
  const items = Children.toArray(children);
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (pages < 2) return;
    const id = window.setInterval(() => setPage((p) => (p + 1) % pages), 10_000);
    return () => window.clearInterval(id);
  }, [pages]);

  const current = page % pages;
  return (
    <div>
      <ol key={current} className="live-fade">
        {items.slice(current * perPage, current * perPage + perPage)}
      </ol>
      {pages > 1 && (
        <p className="flex items-center gap-2 border-t border-line py-2 text-muted" aria-live="polite">
          {Array.from({ length: pages }, (_, i) => (
            <span key={i} aria-hidden="true" className={`h-1.5 rounded-full transition-all ${i === current ? "w-8 bg-accent" : "w-3 bg-ink/20"}`} />
          ))}
          <span className="ml-2">{t("page", { page: current + 1, total: pages })}</span>
        </p>
      )}
    </div>
  );
}
