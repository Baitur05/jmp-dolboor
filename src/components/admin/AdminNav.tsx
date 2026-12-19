"use client";

import { useEffect, useRef } from "react";
import { Link, usePathname } from "@/i18n/navigation";

export type AdminNavItem = { href: string; label: string; badge?: number };

/** Вкладки админки — как в кабинете: на телефоне листаются вбок. */
export function AdminNav({ items, label }: { items: AdminNavItem[]; label: string }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);
  return (
    <nav ref={navRef} aria-label={label} className="container-page relative overflow-x-auto pb-5 [scrollbar-width:none]">
      <ul className="flex min-w-max gap-2">
        {items.map((it) => {
          const active = it.href === "/admin" ? pathname === "/admin" : pathname.startsWith(it.href);
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold transition-colors ${
                  active ? "bg-accent text-accent-ink" : "bg-white/[0.06] text-white/85 hover:bg-white/15"
                }`}
              >
                {it.label}
                {it.badge ? (
                  <span className="tnum inline-flex min-w-6 justify-center rounded-full bg-danger px-1.5 text-xs font-bold text-white">{it.badge}</span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
