import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { TaskForm } from "@/components/admin/TaskForm";
import { Section, Title } from "@/components/admin/ui";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { loc } from "@/lib/i18n-helpers";
import { requireAdminPage } from "@/lib/queries/admin";

/** /admin/tasks/new — новое задание, /admin/tasks/<id> — редактирование. */
export default async function AdminTaskPage({ params, searchParams }: PageProps<"/[locale]/admin/tasks/[id]">) {
  await requireAdminPage();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [t, locale] = await Promise.all([getTranslations("admin"), getLocale()]);
  const task = id === "new" ? null : await db.task.findUnique({ where: { id } });
  if (id !== "new" && !task) notFound();
  return (
    <div>
      <Link href="/admin/tasks" className="link py-3">← {t("nav.tasks")}</Link>
      <div className="mt-4">
        <Title>{task ? t("tasks.edit") : t("tasks.new")}</Title>
      </div>
      <Section title={task ? loc(task, "title", locale) : t("fields.task")}>
        <TaskForm task={task} categoryId={typeof sp.category === "string" ? sp.category : undefined} />
      </Section>
    </div>
  );
}
