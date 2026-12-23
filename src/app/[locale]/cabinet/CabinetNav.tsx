"use client";

import { useEffect, useRef } from "react";
import { Link, usePathname } from "@/i18n/navigation";

const ITEMS = [
  ["overview", "/cabinet"],
  ["tasks", "/cabinet/tasks"],
  ["reports", "/cabinet/reports"],
  ["completed", "/cabinet/completed"],
  ["points", "/cabinet/points"],
  ["team", "/cabinet/team"],
  ["notifications", "/cabinet/notifications"],
  ["account", "/cabinet/account"],
] as const;

/** Навигация кабинета — горизонтальные «пилюли», на телефоне прокручиваются. */
export function CabinetNav({ labels, unread }: { labels: Record<(typeof ITEMS)[number][0], string>; unread: number }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  // На телефоне лента прокручивается — держим активную вкладку в поле зрения
  useEffect(() => {
    navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);
  return (
    <nav ref={navRef} className="container-page relative mt-6 overflow-x-auto pb-6 [scrollbar-width:none]" aria-label={labels.overview}>
      <ul className="flex min-w-max gap-2">
        {ITEMS.map(([key, href]) => {
          const active = href === "/cabinet" ? pathname === href : pathname.startsWith(href);
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold transition-colors ${
                  active ? "bg-accent text-accent-ink" : "bg-white/[0.06] text-white/85 hover:bg-white/15"
                }`}
              >
                {labels[key]}
                {key === "notifications" && unread > 0 && (
                  <span className="tnum inline-flex min-w-6 justify-center rounded-full bg-danger px-1.5 text-xs font-bold text-white">{unread}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
