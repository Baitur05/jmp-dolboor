import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { Field, Section, Title } from "@/components/admin/ui";
import { importTeamsAction } from "@/lib/actions/admin-teams";
import { requireAdminPage } from "@/lib/queries/admin";

const EXPORTS = ["rating-xlsx", "rating-pdf", "submissions-xlsx", "teams-xlsx"] as const;

export default async function AdminDataPage() {
  await requireAdminPage();
  const t = await getTranslations("admin");
  return (
    <div className="grid grid-cols-1 gap-6">
      <Title>{t("nav.data")}</Title>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Section title={t("data.import")}>
          <p className="mb-3 text-muted">{t("data.importHint")}</p>
          <pre className="mb-4 overflow-x-auto rounded-2xl bg-night p-4 text-sm text-white">{t("data.sample")}</pre>
          <ActionForm action={importTeamsAction} submitLabel={t("data.importSubmit")} variant="accent" successLabel={t("data.imported")}>
            <Field label={t("data.file")} hint={t("data.fileHint")}>
              <input name="file" type="file" required accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="field file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:font-semibold file:text-white" />
            </Field>
          </ActionForm>
        </Section>
        <Section title={t("data.export")}>
          <ul className="grid grid-cols-1 gap-2">
            {EXPORTS.map((x) => (
              <li key={x}>
                {/* Обычная ссылка: файл отдаёт /api/admin/export с проверкой роли */}
                <a href={`/api/admin/export?type=${x}`} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-paper px-5 font-semibold transition-colors hover:bg-ink hover:text-white" download>
                  {t(`data.exports.${x}`)}
                  <span aria-hidden="true">↓</span>
                </a>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  );
}
