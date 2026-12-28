"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

export const REFRESH_SECONDS = 30;

/**
 * Часы, обратный отсчёт до обновления, кнопка «Во весь экран».
 * Каждые 30 с запрашивает свежие данные у сервера (router.refresh) — без перезагрузки страницы.
 * Без сети отсчёт ждёт и показывает предупреждение; данные на экране остаются последними.
 */
export function LiveControls({ locale, updatedAt }: { locale: string; updatedAt: string }) {
  const t = useTranslations("live");
  const router = useRouter();
  const [left, setLeft] = useState(REFRESH_SECONDS);
  const [now, setNow] = useState<Date | null>(null);
  const [offline, setOffline] = useState(false);
  const [full, setFull] = useState(false);
  const [, startTransition] = useTransition();
  // Отсчёт хранится в ref: обновление запускается из таймера, а не из функции setState
  // (её React может вызвать во время рендера и дважды — было бы два запроса подряд).
  const leftRef = useRef(REFRESH_SECONDS);

  useEffect(() => {
    const tick = () => {
      setNow(new Date());
      const online = navigator.onLine;
      setOffline(!online);
      if (leftRef.current > 1) leftRef.current -= 1;
      else if (online) {
        leftRef.current = REFRESH_SECONDS;
        startTransition(() => router.refresh());
      } // без сети ждём на 1 с
      setLeft(leftRef.current);
    };
    leftRef.current = REFRESH_SECONDS + 1;
    tick();
    const id = window.setInterval(tick, 1000);
    const onFull = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFull);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("fullscreenchange", onFull);
    };
  }, [router]);

  const time = (d: Date, seconds = false) =>
    new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "ky-KG", {
      hour: "2-digit",
      minute: "2-digit",
      ...(seconds ? { second: "2-digit" } : {}),
      timeZone: "Asia/Bishkek",
    }).format(d);

  return (
    <div className="flex shrink-0 items-center gap-4 xl:gap-6">
      <p className="tnum display hidden text-[clamp(1.75rem,3vw,3.5rem)] sm:block" suppressHydrationWarning>
        {now ? time(now) : "\u00a0"}
      </p>
      <div className="text-right text-sm leading-tight text-white/70 sm:text-base">
        {offline ? (
          <p className="font-semibold text-accent" role="status">{t("offline")}</p>
        ) : (
          <p>{t("next", { s: left })}</p>
        )}
        <p suppressHydrationWarning>{t("updated", { time: time(new Date(updatedAt), true) })}</p>
      </div>
      <span aria-hidden="true" className="relative hidden h-10 w-10 shrink-0 sm:max-lg:block xl:block">
        <svg viewBox="0 0 36 36" className="h-10 w-10 -rotate-90">
          <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="4" />
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="none"
            stroke="var(--jmp-accent)"
            strokeWidth="4"
            strokeDasharray={`${(left / REFRESH_SECONDS) * 94.25} 94.25`}
            style={{ transition: "stroke-dasharray 1s linear" }}
          />
        </svg>
      </span>
      <button
        type="button"
        className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border border-white/40 bg-night/50 px-4 font-semibold hover:bg-white/10"
        onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
      >
        {full ? t("exitFullscreen") : t("fullscreen")}
      </button>
    </div>
  );
}
