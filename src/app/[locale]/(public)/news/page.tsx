import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatDate, loc } from "@/lib/i18n-helpers";
import { getNewsList } from "@/lib/queries/public";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("news");
  return { title: t("title") };
}

export default async function NewsPage({ params }: PageProps<"/[locale]/news">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, news] = await Promise.all([getTranslations("news"), getNewsList(50)]);
  return (
    <div className="container-page max-w-3xl py-8">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{t("title")}</h1>
      {news.length === 0 ? (
        <p className="mt-6 text-muted">{t("none")}</p>
      ) : (
        <ul className="mt-6">
          {news.map((n) => (
            <li key={n.id} className="border-b border-line py-5">
              <time dateTime={n.publishedAt} className="text-sm font-semibold uppercase tracking-wide text-muted">
                {formatDate(n.publishedAt, locale, { day: "numeric", month: "long", year: "numeric" })}
              </time>
              <h2 className="mt-1 text-xl font-bold">
                <Link href={`/news/${n.id}`} className="hover:underline">{loc(n, "title", locale)}</Link>
              </h2>
              <p className="mt-1 line-clamp-3 text-muted">{loc(n, "body", locale)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
