"use client";

import { Link, usePathname } from "@/i18n/navigation";

export function NavLinks({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <>
      {links.map((l) => {
        const active = pathname === l.href || pathname.startsWith(l.href + "/");
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full px-4 text-base font-semibold transition-colors ${
              active ? "bg-ink text-white" : "text-ink hover:bg-ink/5"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </>
  );
}
