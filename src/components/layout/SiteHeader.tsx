import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/Logo";
import { AccountButton } from "./AccountButton";
import { LocaleSwitch } from "./LocaleSwitch";
import { MobileMenu } from "./MobileMenu";
import { NavLinks } from "./NavLinks";

export async function SiteHeader() {
  const t = await getTranslations("nav");
  const links = [
    { href: "/#rating", label: t("rating") },
    { href: "/tasks", label: t("tasks") },
    { href: "/news", label: t("news") },
    { href: "/about", label: t("about") },
    { href: "/contacts", label: t("contacts") },
  ] as const;

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper/85 backdrop-blur-md supports-[backdrop-filter]:bg-paper/70">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-accent focus:p-2">
        {t("skip")}
      </a>
      <div className="container-page flex min-h-16 items-center justify-between gap-3">
        <Link href="/" className="text-ink" aria-label={t("home")}>
          <Logo />
        </Link>
        <nav aria-label={t("menu")} className="hidden items-center gap-0.5 rounded-full border border-ink/10 bg-surface/70 p-1 lg:flex">
          <NavLinks links={links.map((l) => ({ ...l }))} />
        </nav>
        <div className="flex items-center gap-2">
          <Suspense>
            <LocaleSwitch className="hidden sm:flex" />
          </Suspense>
          <div className="hidden sm:block">
            <AccountButton />
          </div>
          <MobileMenu links={links.map((l) => ({ ...l }))} menuLabel={t("menu")} closeLabel={t("close")} />
        </div>
      </div>
    </header>
  );
}
