import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { TaskDetails } from "@/components/tasks/TaskDetails";
import { loc } from "@/lib/i18n-helpers";
import { getPublicTask } from "@/lib/queries/public";

// ISR по запросу: страница строится при первом обращении и кешируется.
export async function generateStaticParams() {
  return [];
}

export const revalidate = 600;

export async function generateMetadata({ params }: PageProps<"/[locale]/tasks/[id]">): Promise<Metadata> {
  const { id, locale } = await params;
  const task = await getPublicTask(id);
  return { title: task ? loc(task, "title", locale) : undefined };
}

export default async function TaskPage({ params }: PageProps<"/[locale]/tasks/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const task = await getPublicTask(id);
  if (!task) notFound();
  const t = await getTranslations("tasks");
  const c = await getTranslations("common");
  return (
    <div className="container-page py-8">
      <Link href={{ pathname: "/tasks", query: { kind: task.kind } }} className="link">← {c("back")}</Link>
      <div className="mt-4">
        <TaskDetails task={task}>
          <div className="mt-8 rounded-3xl bg-accent p-6 text-accent-ink">
            <p>{t("loginToSubmit")}</p>
            <Link href={`/cabinet/tasks/${task.id}`} className="btn-primary mt-4">{t("submit")} →</Link>
          </div>
        </TaskDetails>
      </div>
    </div>
  );
}
