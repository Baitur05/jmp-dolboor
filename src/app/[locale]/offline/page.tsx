import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Logo } from "@/components/brand/Logo";
import { MountainContour } from "@/components/brand/Motifs";
import { RetryButton } from "@/components/pwa/RetryButton";

// Страница сохраняется service worker'ом при установке и показывается без сети.
export const dynamic = "force-static";

export async function generateMetadata({ params }: PageProps<"/[locale]/offline">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "offline" });
  return { title: t("title"), robots: { index: false } };
}

export default async function OfflinePage({ params }: PageProps<"/[locale]/offline">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("offline");
  return (
    <main className="relative flex flex-1 flex-col overflow-hidden bg-night text-white">
      <MountainContour className="pointer-events-none absolute inset-x-0 bottom-0 h-40 w-full text-white/10" />
      <div className="container-page relative flex flex-1 flex-col justify-center py-16">
        <span className="text-white [&_.text-muted]:text-white/60">
          <Logo onDark />
        </span>
        <h1 className="display mt-10 max-w-2xl text-5xl sm:text-7xl">{t("title")}</h1>
        <p className="mt-5 max-w-xl text-lg text-white/80">{t("text")}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <RetryButton label={t("retry")} />
        </div>
      </div>
    </main>
  );
}
