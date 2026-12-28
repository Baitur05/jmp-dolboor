import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { HornOrnament } from "@/components/brand/Motifs";
import { FooterValley } from "@/components/layout/FooterValley";
import { InstallButton } from "@/components/pwa/InstallButton";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const nav = await getTranslations("nav");
  const c = await getTranslations("contacts");
  return (
    <footer className="relative mt-12 text-white sm:mt-16">
      <FooterValley />
      <div className="overflow-hidden bg-night">
        <div className="container-page relative grid gap-10 pt-8 pb-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <HornOrnament className="h-7 w-16 text-accent" />
            <p className="mt-5 max-w-sm text-lg text-white/80">{t("about")}</p>
            <div className="mt-6">
              <InstallButton />
            </div>
          </div>
          <nav aria-label={nav("menu")} className="grid content-start justify-items-start gap-1 text-lg">
            <Link href="/#rating" className="inline-flex min-h-11 items-center hover:text-accent">{nav("rating")}</Link>
            <Link href="/tasks" className="inline-flex min-h-11 items-center hover:text-accent">{nav("tasks")}</Link>
            <Link href="/news" className="inline-flex min-h-11 items-center hover:text-accent">{nav("news")}</Link>
            <Link href="/about" className="inline-flex min-h-11 items-center hover:text-accent">{nav("about")}</Link>
            <Link href="/contacts" className="inline-flex min-h-11 items-center hover:text-accent">{nav("contacts")}</Link>
          </nav>
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-white/60">{t("contacts")}</h2>
            <address className="mt-3 grid gap-2 text-lg not-italic">
              <span className="text-white/80">{c("address")}</span>
              <a href="tel:+996000000000" className="inline-flex min-h-11 items-center hover:text-accent">+996 (000) 00-00-00</a>
              <a href="mailto:info@jmp.kg" className="inline-flex min-h-11 items-center hover:text-accent">info@jmp.kg</a>
            </address>
          </div>
        </div>
        <div className="container-page relative">
          <p aria-hidden="true" className="display select-none text-[22vw] leading-[0.8] text-white/[0.06] sm:text-[18vw]">ЖМП</p>
        </div>
        <div className="border-t border-white/10">
          <p className="container-page py-5 text-sm text-white/60">{t("rights", { year: new Date().getFullYear() })}</p>
        </div>
      </div>
    </footer>
  );
}
