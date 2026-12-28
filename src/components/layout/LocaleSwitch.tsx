"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export function LocaleSwitch({ className = "" }: { className?: string }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const search = useSearchParams();
  const query = Object.fromEntries(search.entries());
  return (
    <nav aria-label={t("language")} className={`flex items-center gap-1 ${className}`}>
      {routing.locales.map((l) => (
        <Link
          key={l}
          href={{ pathname, query }}
          locale={l}
          // Ссылка на текущий язык ведёт через перенаправления: заранее её загружать незачем
          prefetch={false}
          aria-current={l === locale ? "true" : undefined}
          className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 text-sm font-bold uppercase ${
            l === locale ? "bg-ink text-white" : "text-ink hover:bg-ink/5"
          }`}
        >
          {l === "ky" ? "КЫР" : "РУС"}
        </Link>
      ))}
    </nav>
  );
}
