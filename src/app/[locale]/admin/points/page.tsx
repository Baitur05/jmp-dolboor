import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { Field, Section, Title } from "@/components/admin/ui";
import { adjustPointsAction, reverseEntryAction } from "@/lib/actions/review";
import { db } from "@/lib/db";
import { REASON } from "@/lib/domain/points";
import { formatDate, formatNumber, loc } from "@/lib/i18n-helpers";
import { requireAdminPage } from "@/lib/queries/admin";
import { getActiveSeasonRaw, getLiveRating } from "@/lib/queries/rating";

export default async function AdminPointsPage({ searchParams }: PageProps<"/[locale]/admin/points">) {
  await requireAdminPage();
  const sp = await searchParams;
  const teamFilter = typeof sp.team === "string" && sp.team ? sp.team : undefined;
  const season = await getActiveSeasonRaw();
  const [t, c, locale, rating, teams, entries] = await Promise.all([
    getTranslations("admin"),
    getTranslations("common"),
    getLocale(),
    getLiveRating(),
    db.team.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.pointsEntry.findMany({
      where: { ...(season ? { seasonId: season.id } : {}), ...(teamFilter ? { teamId: teamFilter } : {}) },
      orderBy: { createdAt: "desc" },
      take: 60,
      include: {
        team: { select: { name: true } },
        createdBy: { select: { name: true } },
        reversedBy: { select: { id: true } },
        submission: { select: { task: { select: { titleKy: true, titleRu: true } } } },
      },
    }),
  ]);
  const describe = (e: (typeof entries)[number]) => {
    const task = e.submission ? loc(e.submission.task, "title", locale) : "";
    if (e.reversesId) return `${t("points.reversal")}: ${e.reason}`;
    if (e.reason === REASON.accepted) return `${t("review.entryMain")} — ${task}`;
    if (e.reason === REASON.speedBonus) return `${t("review.entryBonus")} — ${task}`;
    return e.reason;
  };
  return (
    <div className="grid grid-cols-1 gap-6">
      <Title>{t("nav.points")}</Title>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Section title={t("overview.live")}>
          <ol className="divide-y divide-ink/5">
            {rating.map((r) => (
              <li key={r.team.id} className="flex items-center gap-3 py-2">
                <span className="tnum w-7 font-extrabold text-muted">{r.rank}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{r.team.name}</span>
                <span className="tnum text-xl font-extrabold">{formatNumber(r.points, locale)}</span>
              </li>
            ))}
          </ol>
        </Section>
        <Section title={t("points.adjust")} className="h-fit">
          <p className="mb-4 text-sm text-muted">{t("points.adjustHint")}</p>
          <ActionForm action={adjustPointsAction} submitLabel={t("points.apply")} resetOnSuccess>
            <Field label={t("fields.team")}>
              <select name="teamId" required className="field">
                {teams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </Field>
            <Field label={t("points.amount")} hint={t("points.amountHint")}>
              <input name="amount" type="number" inputMode="numeric" required min={-10000} max={10000} className="field tnum" />
            </Field>
            <Field label={t("fields.reason")}>
              <textarea name="reason" required minLength={5} maxLength={500} rows={2} className="field" />
            </Field>
          </ActionForm>
        </Section>
      </div>

      <Section
        title={t("points.journal")}
        aside={
          <form method="get" className="flex w-full min-w-0 gap-2 sm:w-auto">
            <select name="team" defaultValue={teamFilter ?? ""} aria-label={t("fields.team")} className="field min-w-0 flex-1 sm:min-w-44">
              <option value="">{c("all")}</option>
              {teams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            <button className="btn-ghost shrink-0">{t("filter")}</button>
          </form>
        }
      >
        <ul className="divide-y divide-ink/5">
          {entries.map((e) => {
            const struck = !!e.reversedBy;
            return (
              <li key={e.id} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className={struck ? "text-muted line-through" : ""}>
                  <p className="font-semibold">
                    {e.team.name} <span className={`tnum ml-1 font-extrabold ${e.amount < 0 ? "text-danger" : "text-forest"}`}>{e.amount > 0 ? `+${e.amount}` : e.amount}</span>
                  </p>
                  <p className="text-sm">{describe(e)}</p>
                  <p className="text-sm text-muted">
                    {e.createdBy.name} · {formatDate(e.createdAt, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                {!e.reversedBy && !e.reversesId && (
                  <details className="sm:justify-self-end">
                    <summary className="btn-ghost cursor-pointer list-none text-sm">{t("points.reverse")}</summary>
                    <div className="mt-2 w-full sm:w-72">
                      <ActionForm action={reverseEntryAction} submitLabel={t("points.reverse")} variant="danger" confirm={t("points.reverseConfirm")}>
                        <input type="hidden" name="entryId" value={e.id} />
                        <Field label={t("fields.reason")}>
                          <input name="reason" required minLength={5} maxLength={500} className="field" />
                        </Field>
                      </ActionForm>
                    </div>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      </Section>
    </div>
  );
}
