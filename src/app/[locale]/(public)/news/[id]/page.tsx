import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatDate, loc } from "@/lib/i18n-helpers";
import { getNewsList } from "@/lib/queries/public";

// ISR по запросу: страница строится при первом обращении и кешируется.
export async function generateStaticParams() {
  return [];
}

export const revalidate = 3600;

async function find(id: string) {
  const list = await getNewsList(200);
  return list.find((n) => n.id === id) ?? null;
}

export async function generateMetadata({ params }: PageProps<"/[locale]/news/[id]">): Promise<Metadata> {
  const { id, locale } = await params;
  const n = await find(id);
  return { title: n ? loc(n, "title", locale) : undefined };
}

export default async function NewsItemPage({ params }: PageProps<"/[locale]/news/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const n = await find(id);
  if (!n) notFound();
  const c = await getTranslations("common");
  return (
    <article className="container-page max-w-3xl py-8">
      <Link href="/news" className="link py-3">← {c("back")}</Link>
      <time dateTime={n.publishedAt} className="mt-6 block text-sm font-semibold uppercase tracking-wide text-muted">
        {formatDate(n.publishedAt, locale, { day: "numeric", month: "long", year: "numeric" })}
      </time>
      <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">{loc(n, "title", locale)}</h1>
      {n.imageUrl && (
        <div className="relative mt-6 aspect-[16/9]">
          <Image src={n.imageUrl} alt="" fill sizes="(min-width: 768px) 48rem, 100vw" className="object-cover" />
        </div>
      )}
      <div className="mt-6 whitespace-pre-line text-lg">{loc(n, "body", locale)}</div>
    </article>
  );
}
