import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { Check, Field, Section, Title } from "@/components/admin/ui";
import type { Season } from "@/generated/prisma/client";
import { activateSeasonAction, finishSeasonAction, freezeRatingAction, saveSeasonAction } from "@/lib/actions/admin-content";
import { toBishkekInput } from "@/lib/admin/form";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/i18n-helpers";
import { requireAdminPage } from "@/lib/queries/admin";

async function SeasonFields({ season }: { season?: Season }) {
  const t = await getTranslations("admin");
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
      {season && <input type="hidden" name="id" value={season.id} />}
      <Field label={t("fields.name")}>
        <input name="name" defaultValue={season?.name} required minLength={3} maxLength={60} className="field" />
      </Field>
      <Field label={t("fields.startsAt")}>
        <input name="startsAt" type="date" required defaultValue={toBishkekInput(season?.startsAt, false)} className="field" />
      </Field>
      <Field label={t("fields.endsAt")}>
        <input name="endsAt" type="date" required defaultValue={toBishkekInput(season?.endsAt, false)} className="field" />
      </Field>
      <Check name="speedBonus" label={t("seasons.speedBonus")} defaultChecked={season?.speedBonus ?? true} />
    </div>
  );
}

export default async function AdminSeasonsPage() {
  await requireAdminPage();
  const [t, e, locale, seasons] = await Promise.all([
    getTranslations("admin"),
    getTranslations("enums"),
    getLocale(),
    db.season.findMany({ orderBy: { startsAt: "desc" }, include: { _count: { select: { tasks: true } } } }),
  ]);
  return (
    <div className="grid grid-cols-1 gap-6">
      <Title>{t("nav.seasons")}</Title>
      {seasons.map((s) => (
        <Section
          key={s.id}
          title={s.name}
          aside={<span className={`rounded-full px-3 py-1 text-sm font-bold ${s.status === "ACTIVE" ? "bg-success text-white" : "bg-ink/5"}`}>{e(`seasonStatus.${s.status}`)}</span>}
        >
          <ActionForm action={saveSeasonAction} submitLabel={t("save")}>
            <SeasonFields season={s} />
          </ActionForm>
          <div className="mt-6 grid gap-4 border-t border-ink/10 pt-6 lg:grid-cols-2">
            <div className="rounded-2xl bg-paper p-4">
              <h3 className="font-bold">{t("seasons.freeze")}</h3>
              <p className="mb-3 text-sm text-muted">
                {s.ratingFrozenFrom
                  ? t("seasons.frozenAt", { date: formatDate(s.ratingFrozenFrom, locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) })
                  : t("seasons.freezeHint")}
              </p>
              <ActionForm action={freezeRatingAction} submitLabel={t("seasons.applyFreeze")} variant="ghost">
                <input type="hidden" name="id" value={s.id} />
                <Field label={t("seasons.frozenFrom")} hint={t("seasons.clearHint")}>
                  <input name="frozenFrom" type="datetime-local" defaultValue={toBishkekInput(s.ratingFrozenFrom)} className="field" />
                </Field>
              </ActionForm>
            </div>
            <div className="flex flex-wrap content-start gap-2">
              {s.status !== "ACTIVE" && (
                <ActionForm action={activateSeasonAction} submitLabel={t("seasons.activate")} variant="primary" confirm={t("seasons.activateConfirm")}>
                  <input type="hidden" name="id" value={s.id} />
                </ActionForm>
              )}
              {s.status === "ACTIVE" && (
                <ActionForm action={finishSeasonAction} submitLabel={t("seasons.finish")} variant="danger" confirm={t("seasons.finishConfirm")}>
                  <input type="hidden" name="id" value={s.id} />
                </ActionForm>
              )}
              <p className="w-full text-sm text-muted">{t("tasks.count", { count: s._count.tasks })}</p>
            </div>
          </div>
        </Section>
      ))}
      <Section title={t("seasons.create")}>
        <ActionForm action={saveSeasonAction} submitLabel={t("create")} resetOnSuccess>
          <SeasonFields />
        </ActionForm>
      </Section>
    </div>
  );
}
