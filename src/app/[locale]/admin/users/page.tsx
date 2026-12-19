import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { Editor, Field, Section, Title } from "@/components/admin/ui";
import { createStaffAction, resetPasswordAction, setUserActiveAction, updateJuryAction } from "@/lib/actions/admin-teams";
import { db } from "@/lib/db";
import { formatDate, loc } from "@/lib/i18n-helpers";
import { requireAdminPage } from "@/lib/queries/admin";

export default async function AdminUsersPage() {
  const actor = await requireAdminPage();
  const [t, e, locale, staff, schools, categories, districts] = await Promise.all([
    getTranslations("admin"),
    getTranslations("enums"),
    getLocale(),
    db.user.findMany({
      where: { role: { in: ["JURY", "ADMIN"] } },
      orderBy: [{ role: "asc" }, { name: "asc" }],
      include: { juryCategories: { select: { id: true } }, juryDistricts: { select: { id: true } }, school: { select: { name: true } } },
    }),
    db.school.findMany({ orderBy: { name: "asc" } }),
    db.category.findMany({ orderBy: { order: "asc" } }),
    db.district.findMany({ orderBy: { order: "asc" } }),
  ]);
  return (
    <div className="grid grid-cols-1 gap-6">
      <Title>{t("nav.users")}</Title>
      <Section title={t("users.create")}>
        <ActionForm action={createStaffAction} submitLabel={t("create")} resetOnSuccess className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-start">
          <Field label={t("fields.fullName")}>
            <input name="name" required minLength={2} maxLength={80} className="field" />
          </Field>
          <Field label={t("fields.role")}>
            <select name="role" className="field">
              <option value="JURY">{e("role.JURY")}</option>
              <option value="ADMIN">{e("role.ADMIN")}</option>
            </select>
          </Field>
          <Field label={t("fields.school")} hint={t("users.schoolHint")}>
            <select name="schoolId" className="field">
              <option value="">—</option>
              {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
        </ActionForm>
      </Section>

      <ul className="grid grid-cols-1 gap-3">
        {staff.map((u) => (
          <li key={u.id} className="panel p-4 sm:p-5">
            <Editor
              summary={
                <span className={`min-w-0 ${u.isActive ? "" : "text-muted line-through"}`}>
                  <span className="block text-lg font-bold">{u.name}</span>
                  <span className="block text-sm text-muted">
                    {e(`role.${u.role}`)} · <span className="font-mono">{u.login}</span>
                    {u.lastLoginAt ? ` · ${formatDate(u.lastLoginAt, locale, { day: "numeric", month: "short" })}` : ""}
                  </span>
                </span>
              }
            >
              <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
                {u.role === "JURY" ? (
                  <ActionForm action={updateJuryAction} submitLabel={t("save")}>
                    <input type="hidden" name="userId" value={u.id} />
                    <Field label={t("fields.school")} hint={t("users.schoolHint")}>
                      <select name="schoolId" defaultValue={u.schoolId ?? ""} className="field">
                        <option value="">—</option>
                        {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </Field>
                    <fieldset>
                      <legend className="label mb-2">{t("users.categories")}</legend>
                      <div className="flex flex-wrap gap-2">
                        {categories.map((cat) => (
                          <label key={cat.id} className="flex min-h-11 items-center gap-2 rounded-full bg-paper px-4">
                            <input type="checkbox" name="categoryIds" value={cat.id} defaultChecked={u.juryCategories.some((x) => x.id === cat.id)} className="h-5 w-5 accent-forest" />
                            {loc(cat, "name", locale)}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <fieldset>
                      <legend className="label mb-2">{t("users.districts")}</legend>
                      <div className="flex flex-wrap gap-2">
                        {districts.map((d) => (
                          <label key={d.id} className="flex min-h-11 items-center gap-2 rounded-full bg-paper px-4">
                            <input type="checkbox" name="districtIds" value={d.id} defaultChecked={u.juryDistricts.some((x) => x.id === d.id)} className="h-5 w-5 accent-forest" />
                            {loc(d, "name", locale)}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <p className="text-sm text-muted">{t("users.emptyMeansAll")}</p>
                  </ActionForm>
                ) : (
                  <p className="text-muted">{t("users.adminAll")}</p>
                )}
                {u.id !== actor.id && (
                  <div className="flex flex-wrap content-start gap-2">
                    <ActionForm action={resetPasswordAction} submitLabel={t("users.resetPassword")} variant="ghost" confirm={t("users.resetConfirm")}>
                      <input type="hidden" name="userId" value={u.id} />
                    </ActionForm>
                    <ActionForm action={setUserActiveAction} submitLabel={u.isActive ? t("users.deactivate") : t("users.activate")} variant={u.isActive ? "danger" : "ghost"}>
                      <input type="hidden" name="userId" value={u.id} />
                      <input type="hidden" name="active" value={u.isActive ? "0" : "1"} />
                    </ActionForm>
                  </div>
                )}
              </div>
            </Editor>
          </li>
        ))}
      </ul>
    </div>
  );
}
