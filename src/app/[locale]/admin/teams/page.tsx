import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { Check, Editor, Field, Section, Title } from "@/components/admin/ui";
import { TeamMark } from "@/components/ui/TeamMark";
import { createTeamAction, resetPasswordAction, setUserActiveAction, updateTeamAction } from "@/lib/actions/admin-teams";
import { db } from "@/lib/db";
import { loc } from "@/lib/i18n-helpers";
import { requireAdminPage } from "@/lib/queries/admin";

export default async function AdminTeamsPage({ searchParams }: PageProps<"/[locale]/admin/teams">) {
  await requireAdminPage();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const [t, e, locale, schools, teams] = await Promise.all([
    getTranslations("admin"),
    getTranslations("enums"),
    getLocale(),
    db.school.findMany({ orderBy: { name: "asc" }, include: { district: true } }),
    db.team.findMany({
      where: q ? { name: { contains: q, mode: "insensitive" } } : {},
      orderBy: { name: "asc" },
      include: {
        school: { include: { district: true } },
        members: { orderBy: [{ role: "asc" }, { name: "asc" }], select: { id: true, name: true, login: true, role: true, isActive: true, grade: true } },
      },
    }),
  ]);
  const schoolOptions = schools.map((s) => (
    <option key={s.id} value={s.id}>
      {s.name} — {loc(s.district, "name", locale)}
    </option>
  ));
  return (
    <div className="grid grid-cols-1 gap-6">
      <Title>{t("nav.teams")}</Title>
      <Section title={t("teams.create")}>
        <ActionForm action={createTeamAction} submitLabel={t("create")} resetOnSuccess className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-start">
          <Field label={t("fields.teamName")}>
            <input name="team" required minLength={2} maxLength={80} className="field" />
          </Field>
          <Field label={t("fields.school")}>
            <select name="schoolId" required className="field">{schoolOptions}</select>
          </Field>
          <Field label={t("fields.captain")} hint={t("teams.captainHint")}>
            <input name="captain" required minLength={2} maxLength={80} className="field" />
          </Field>
        </ActionForm>
      </Section>

      <form method="get" className="flex gap-2">
        <input name="q" defaultValue={q} placeholder={t("teams.search")} className="field flex-1" />
        <button className="btn-primary">{t("filter")}</button>
      </form>

      <ul className="grid grid-cols-1 gap-3">
        {teams.map((team) => (
          <li key={team.id} className="panel p-4 sm:p-5">
            <Editor
              summary={
                <span className="flex min-w-0 items-center gap-3">
                  <TeamMark name={team.name} logoUrl={team.logoUrl} size={44} />
                  <span className="min-w-0">
                    <span className="block truncate text-lg font-bold">{team.name}</span>
                    <span className="block truncate text-sm text-muted">
                      {team.school.name} · {loc(team.school.district, "name", locale)}
                    </span>
                  </span>
                  {team.status === "BLOCKED" && <span className="rounded-full bg-danger px-2 py-0.5 text-sm font-bold text-white">{e("teamStatus.BLOCKED")}</span>}
                </span>
              }
            >
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <ActionForm action={updateTeamAction} submitLabel={t("save")}>
                  <input type="hidden" name="id" value={team.id} />
                  <Field label={t("fields.teamName")}>
                    <input name="name" defaultValue={team.name} required minLength={2} maxLength={80} className="field" />
                  </Field>
                  <Field label={t("fields.school")}>
                    <select name="schoolId" defaultValue={team.schoolId} className="field">{schoolOptions}</select>
                  </Field>
                  <Field label={t("fields.status")}>
                    <select name="status" defaultValue={team.status} className="field">
                      <option value="ACTIVE">{e("teamStatus.ACTIVE")}</option>
                      <option value="BLOCKED">{e("teamStatus.BLOCKED")}</option>
                    </select>
                  </Field>
                  <Check name="membersCanSubmit" label={t("teams.membersCanSubmit")} defaultChecked={team.membersCanSubmit} />
                </ActionForm>
                <div>
                  <h3 className="label mb-2">{t("teams.members")}</h3>
                  <ul className="divide-y divide-ink/5 rounded-2xl bg-paper px-4">
                    {team.members.map((m) => (
                      <li key={m.id} className="grid grid-cols-1 gap-2 py-3">
                        <span className={m.isActive ? "" : "text-muted line-through"}>
                          <span className="font-semibold">{m.name}</span>
                          <span className="ml-2 text-sm text-muted">
                            {e(`role.${m.role}`)} · <span className="font-mono">{m.login}</span>
                          </span>
                        </span>
                        <span className="flex flex-wrap gap-2">
                          <ActionForm action={resetPasswordAction} submitLabel={t("users.resetPassword")} variant="ghost" wide={false} confirm={t("users.resetConfirm")} className="grid grid-cols-1 gap-2">
                            <input type="hidden" name="userId" value={m.id} />
                          </ActionForm>
                          <ActionForm action={setUserActiveAction} submitLabel={m.isActive ? t("users.deactivate") : t("users.activate")} variant="ghost" wide={false} className="grid grid-cols-1 gap-2">
                            <input type="hidden" name="userId" value={m.id} />
                            <input type="hidden" name="active" value={m.isActive ? "0" : "1"} />
                          </ActionForm>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Editor>
          </li>
        ))}
      </ul>
    </div>
  );
}
