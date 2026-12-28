"use client";

import { Suspense, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { AccountButton } from "./AccountButton";
import { LocaleSwitch } from "./LocaleSwitch";

export function MobileMenu({
  links,
  menuLabel,
  closeLabel,
}: {
  links: { href: string; label: string }[];
  menuLabel: string;
  closeLabel: string;
}) {
  const pathname = usePathname();
  // Меню привязано к пути, на котором его открыли: после перехода оно закрывается само,
  // а ссылка на раздел той же страницы закрывает его нажатием.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;

  return (
    <div className="lg:hidden">
      <button
        type="button"
        className="btn-ghost px-3"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpenAt(open ? null : pathname)}
      >
        {open ? closeLabel : menuLabel}
      </button>
      {open && (
        <div id="mobile-menu" className="absolute inset-x-0 top-full z-40 border-b border-line bg-surface shadow-lg">
          <nav className="container-page flex flex-col py-2" aria-label={menuLabel}>
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpenAt(null)} className="flex min-h-14 items-center border-b border-line/60 text-2xl font-bold tracking-tight">
                {l.label}
              </Link>
            ))}
            <div className="flex items-center justify-between gap-3 py-3">
              <Suspense>
                <LocaleSwitch />
              </Suspense>
              <div className="flex-1 sm:hidden">
                <AccountButton compact />
              </div>
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
