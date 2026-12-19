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
            className={`rounded-full px-4 py-2 text-[0.95rem] font-semibold transition-colors ${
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
