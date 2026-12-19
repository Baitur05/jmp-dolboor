import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Podium } from "@/components/rating/Podium";
import { RatingTable } from "@/components/rating/RatingTable";
import { formatDate, loc } from "@/lib/i18n-helpers";
import { getCategoriesWithCounts, getDistricts } from "@/lib/queries/public";
import { getPublicRating } from "@/lib/queries/rating";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("rating");
  return { title: t("title") };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function RatingPage({ params, searchParams }: PageProps<"/[locale]/rating">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const district = one(sp.district);
  const category = one(sp.category);
  const type = one(sp.type);
  const q = one(sp.q).trim().slice(0, 60);

  const [t, c, e, districts, categories] = await Promise.all([
    getTranslations("rating"),
    getTranslations("common"),
    getTranslations("enums"),
    getDistricts(),
    getCategoriesWithCounts(),
  ]);
  const validCategory = categories.some((x) => x.id === category) ? category : null;
  const { rows, frozenFrom } = await getPublicRating(validCategory);

  const needle = q.toLocaleLowerCase();
  const filtered = rows.filter(
    (r) =>
      (!district || r.team.districtId === district) &&
      (!type || r.team.schoolType === type) &&
      (!needle || r.team.name.toLocaleLowerCase().includes(needle) || r.team.school.toLocaleLowerCase().includes(needle)),
  );
  const isFiltered = !!(district || validCategory || type || q);

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display text-5xl sm:text-7xl">{t("title")}</h1>
        <Link href="/live" className="btn-ghost">{t("projector")} →</Link>
      </div>
      <p className="mt-2 max-w-2xl text-muted">{t("lead")}</p>
      {frozenFrom && (
        <p className="mt-4 rounded-md border border-warning/40 bg-warning/5 p-3 text-warning">
          {(await getTranslations("home"))("ratingFrozen", {
            date: formatDate(frozenFrom, locale, { day: "numeric", month: "long", year: "numeric" }),
          })}
        </p>
      )}

      <form method="get" className="mt-8 grid gap-3 rounded-3xl border border-ink/10 bg-surface p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[1fr_1fr_1fr_1.4fr_auto]" role="search">
        <div>
          <label htmlFor="f-district" className="label">{c("district")}</label>
          <select id="f-district" name="district" defaultValue={district} className="field">
            <option value="">{t("allDistricts")}</option>
            {districts.map((d) => (
              <option key={d.id} value={d.id}>{loc(d, "name", locale)}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-category" className="label">{c("category")}</label>
          <select id="f-category" name="category" defaultValue={validCategory ?? ""} className="field">
            <option value="">{t("allCategories")}</option>
            {categories.map((x) => (
              <option key={x.id} value={x.id}>{loc(x, "name", locale)}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-type" className="label">{c("filter")}</label>
          <select id="f-type" name="type" defaultValue={type} className="field">
            <option value="">{t("allTypes")}</option>
            <option value="SCHOOL">{e("schoolType.SCHOOL")}</option>
            <option value="PARLIAMENT">{e("schoolType.PARLIAMENT")}</option>
          </select>
        </div>
        <div>
          <label htmlFor="f-q" className="label">{c("search")}</label>
          <input id="f-q" name="q" defaultValue={q} className="field" placeholder={t("searchPlaceholder")} maxLength={60} />
        </div>
        <div className="flex items-end gap-2">
          <button type="submit" className="btn-primary flex-1">{c("filter")}</button>
          {isFiltered && (
            <Link href="/rating" className="btn-ghost">{c("reset")}</Link>
          )}
        </div>
      </form>
      {validCategory && <p className="mt-3 text-sm text-muted">{t("categoryNote")}</p>}

      <div className="mt-8">
        {filtered.length === 0 ? (
          <p className="py-10 text-center text-muted">{t("noResults")}</p>
        ) : isFiltered ? (
          <RatingTable rows={filtered} />
        ) : (
          <>
            <Podium rows={filtered} />
            <div className="mt-10">
              <RatingTable rows={filtered.slice(3)} leaderPoints={filtered[0]?.points} />
            </div>
          </>
        )}
      </div>
      <p className="mt-6 text-sm text-muted">{t("tieNote")}</p>
    </div>
  );
}
