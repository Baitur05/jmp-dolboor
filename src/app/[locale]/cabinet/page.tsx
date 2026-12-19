import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BadgeIcon } from "@/components/ui/BadgeIcon";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { daysLeft } from "@/lib/domain/tasks";
import { formatDate, formatNumber, loc } from "@/lib/i18n-helpers";
import { getCabinetOverview, requireCabinet } from "@/lib/queries/cabinet";

export default async function CabinetOverview() {
  const ctx = await requireCabinet();
  const [t, c, locale, o] = await Promise.all([
    getTranslations("cabinet"),
    getTranslations("common"),
    getLocale(),
    getCabinetOverview(ctx),
  ]);
  return (
    <div className="grid gap-10">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
        {/* Баллы — главная цифра кабинета */}
        <div className="rise relative overflow-hidden rounded-3xl bg-forest p-6 text-white sm:col-span-2 lg:col-span-1 lg:row-span-2">
          <p className="text-sm font-semibold uppercase tracking-wider text-white/75">{t("overview.points")}</p>
          <p className="tnum display mt-4 text-8xl text-accent">{formatNumber(o.points, locale)}</p>
          <p className="mt-6 text-sm text-white/75">{t("overview.liveNote")}</p>
        </div>
        <PlaceTile label={t("overview.place")} place={o.place} of={t("overview.of", { total: o.total })} delay={60} />
        <PlaceTile label={t("overview.placeDistrict")} place={o.districtPlace} of={t("overview.of", { total: o.districtTotal })} delay={120} />
        <div className="rise panel flex flex-col p-6" style={{ animationDelay: "180ms" }}>
          <p className="text-sm font-semibold uppercase tracking-wider text-muted">{t("overview.nearestDeadline")}</p>
          {o.nearest ? (
            <>
              <p className="tnum display mt-4 text-6xl text-danger">
                {daysLeft(o.nearest.endsAt!)}
                <span className="ml-2 text-base font-semibold tracking-normal text-muted">{c("daysWord", { count: daysLeft(o.nearest.endsAt!) })}</span>
              </p>
              <Link href={`/cabinet/tasks/${o.nearest.id}`} className="mt-auto pt-4 font-bold leading-snug hover:underline">
                {loc(o.nearest, "title", locale)} →
              </Link>
            </>
          ) : (
            <p className="mt-4 text-muted">{t("overview.noDeadline")}</p>
          )}
        </div>
        <Link
          href={{ pathname: "/cabinet/reports", query: { status: "PENDING" } }}
          className="rise panel group flex items-center justify-between p-6 hover:border-ink"
          style={{ animationDelay: "240ms" }}
        >
          <span className="font-semibold">{t("overview.pending")}</span>
          <span className="tnum display text-5xl text-blue">{o.pending}</span>
        </Link>
        <Link
          href={{ pathname: "/cabinet/reports", query: { status: "NEEDS_REVISION" } }}
          className={`rise group flex items-center justify-between rounded-3xl p-6 sm:col-span-2 lg:col-span-2 ${
            o.needsRevision ? "bg-accent text-accent-ink" : "panel hover:border-ink"
          }`}
          style={{ animationDelay: "300ms" }}
        >
          <span className="font-semibold">{t("overview.needsRevision")}</span>
          <span className="tnum display text-5xl">{o.needsRevision}</span>
        </Link>
      </section>

      {o.badges.length > 0 && (
        <section aria-labelledby="badges-title">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h2 id="badges-title" className="display text-3xl">{t("badges.title")}</h2>
            <p className="text-muted">{t("badges.count", { earned: o.badges.filter((b) => b.awardedAt).length, total: o.badges.length })}</p>
          </div>
          <ul className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
            {o.badges.map((b) => {
              const p = b.progress;
              return (
                <li key={b.id} className="flex items-start gap-4">
                  <BadgeIcon icon={b.icon} earned={!!b.awardedAt} />
                  <span className="min-w-0 flex-1">
                    <span className={`block font-bold ${b.awardedAt ? "" : "text-muted"}`}>{loc(b, "name", locale)}</span>
                    <span className="block text-sm text-muted">{loc(b, "description", locale)}</span>
                    {b.awardedAt ? (
                      <span className="mt-1 block text-sm font-semibold text-success">{t("badges.earned", { date: formatDate(b.awardedAt, locale) })}</span>
                    ) : p && p.target > 0 ? (
                      <span className="mt-2 flex items-center gap-3">
                        <span
                          className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10"
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={p.target}
                          aria-valuenow={p.current}
                          aria-label={loc(b, "name", locale)}
                        >
                          <span className="block h-full rounded-full bg-forest" style={{ width: `${(p.current / p.target) * 100}%` }} />
                        </span>
                        <span className="tnum text-sm font-semibold">{p.current}/{p.target}</span>
                      </span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 className="display text-3xl">{t("overview.recent")}</h2>
          <Link href="/cabinet/reports" className="link font-semibold">{c("showAll")}</Link>
        </div>
        {o.recent.length === 0 ? (
          <div className="panel p-8 text-center">
            <p className="text-muted">{t("overview.noReports")}</p>
            <Link href="/cabinet/tasks" className="btn-primary mt-4">{t("nav.tasks")} →</Link>
          </div>
        ) : (
          <ul className="panel divide-y divide-ink/5 overflow-hidden">
            {o.recent.map((s) => (
              <li key={s.id}>
                <Link href={`/cabinet/reports/${s.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-paper/70 sm:px-6">
                  <span className="min-w-0">
                    <span className="block font-bold">{loc(s.task, "title", locale)}</span>
                    <span className="block text-sm text-muted">{formatDate(s.submittedAt, locale)}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    {s.awardedPoints ? <span className="tnum text-xl font-extrabold">+{s.awardedPoints}</span> : null}
                    <StatusBadge status={s.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function PlaceTile({ label, place, of, delay }: { label: string; place: number | null; of: string; delay: number }) {
  return (
    <div className="rise panel relative overflow-hidden p-6" style={{ animationDelay: `${delay}ms` }}>
      <p className="text-sm font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-4 flex items-baseline gap-2">
        <span className="tnum display text-6xl">{place ?? "—"}</span>
        <span className="font-semibold text-muted">{of}</span>
      </p>
      {place && (
        <span aria-hidden="true" className="numeral-outline display pointer-events-none absolute -right-3 -bottom-8 text-[8rem] text-ink/[0.07]">
          {place}
        </span>
      )}
    </div>
  );
}
