import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BadgeIcon } from "@/components/ui/BadgeIcon";
import { TeamMark } from "@/components/ui/TeamMark";
import { formatDate, formatNumber, loc } from "@/lib/i18n-helpers";
import { getTeamProfile } from "@/lib/queries/public";

// ISR по запросу: страница строится при первом обращении и кешируется.
export async function generateStaticParams() {
  return [];
}

export const revalidate = 3600;

export async function generateMetadata({ params }: PageProps<"/[locale]/teams/[id]">): Promise<Metadata> {
  const { id } = await params;
  const team = await getTeamProfile(id);
  return { title: team?.name };
}

export default async function TeamPage({ params }: PageProps<"/[locale]/teams/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const team = await getTeamProfile(id);
  if (!team) notFound();
  const [t, e, c] = await Promise.all([getTranslations("team"), getTranslations("enums"), getTranslations("common")]);

  return (
    <div className="container-page py-8">
      <header className="flex flex-col gap-5 border-b-2 border-ink pb-6 sm:flex-row sm:items-center">
        <TeamMark name={team.name} logoUrl={team.logoUrl} size={88} />
        <div className="flex-1">
          <h1 className="text-3xl font-extrabold sm:text-4xl">{team.name}</h1>
          {team.motto && <p className="mt-1 text-lg italic text-muted">«{team.motto}»</p>}
          <p className="mt-2">
            {team.school.name} · {e(`schoolType.${team.school.type}`)} · {loc(team.school.district, "name", locale)}
          </p>
        </div>
        <dl className="flex gap-8">
          <div>
            <dt className="text-sm uppercase tracking-wide text-muted">{t("place")}</dt>
            <dd className="tnum text-4xl font-extrabold">{team.rank ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-sm uppercase tracking-wide text-muted">{t("points")}</dt>
            <dd className="tnum text-4xl font-extrabold">{formatNumber(team.points, locale)}</dd>
          </div>
        </dl>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_2fr]">
        <section>
          <h2 className="text-xl font-bold">{t("members")}</h2>
          <ul className="mt-3 grid gap-2">
            {team.members.map((m) => (
              <li key={m.id} className="border-b border-line pb-2">
                {m.name}
                {m.isCaptain && <span className="ml-2 text-sm font-semibold text-forest">{t("captain")}</span>}
              </li>
            ))}
          </ul>
          {team.badges.length > 0 && (
            <>
              <h2 className="mt-8 text-xl font-bold">{t("badges")}</h2>
              <ul className="mt-4 grid grid-cols-1 gap-4">
                {team.badges.map((b) => (
                  <li key={b.badge.id} className="flex items-center gap-3">
                    <BadgeIcon icon={b.badge.icon} size={44} />
                    <span className="min-w-0">
                      <span className="block font-bold">{loc(b.badge, "name", locale)}</span>
                      <span className="block text-sm text-muted">{loc(b.badge, "description", locale)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        <section>
          <h2 className="text-xl font-bold">{t("completed")}</h2>
          {team.completed.length === 0 ? (
            <p className="mt-3 text-muted">{t("noCompleted")}</p>
          ) : (
            <ul className="mt-3">
              {team.completed.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-4 border-b border-line py-3">
                  <span className="flex items-center gap-3">
                    <span className="h-8 w-1.5 shrink-0" style={{ background: s.task.category.color }} aria-hidden="true" />
                    <span>
                      <Link href={`/tasks/${s.task.id}`} className="font-semibold hover:underline">{loc(s.task, "title", locale)}</Link>
                      <span className="block text-sm text-muted">
                        {loc(s.task.category, "name", locale)}
                        {s.reviewedAt ? ` · ${formatDate(s.reviewedAt, locale)}` : ""}
                      </span>
                    </span>
                  </span>
                  <span className="tnum text-xl font-extrabold">+{s.awardedPoints}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-sm text-muted">
            {c("place")}: {team.rank ?? "—"} / {team.total}
          </p>
        </section>
      </div>
    </div>
  );
}
