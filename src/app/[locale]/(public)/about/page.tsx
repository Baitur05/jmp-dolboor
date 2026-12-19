import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { OrnamentRule } from "@/components/brand/Motifs";
import { loc } from "@/lib/i18n-helpers";
import { getPage } from "@/lib/queries/public";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("about");
  return { title: t("title") };
}

export default async function AboutPage({ params }: PageProps<"/[locale]/about">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, page] = await Promise.all([getTranslations("about"), getPage("about")]);
  return (
    <article className="container-page max-w-3xl py-8">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{t("title")}</h1>
      <OrnamentRule className="my-6" />
      <div className="whitespace-pre-line text-lg">{page ? loc(page, "body", locale) : ""}</div>
    </article>
  );
}
