import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SubmitPanel } from "@/components/tasks/SubmitPanel";
import { TaskDetails } from "@/components/tasks/TaskDetails";
import { isTaskOpen, taskState } from "@/lib/domain/tasks";
import { formatDate, loc } from "@/lib/i18n-helpers";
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
  const [c, t] = await Promise.all([getTranslations("common"), getTranslations("tasks")]);
  const state = taskState(task);
  const closed = isTaskOpen(task) ? undefined : state === "active" ? t("closed.upcoming", { date: formatDate(task.startsAt, locale) }) : t(`closed.${state}`);
  return (
    <div className="container-page py-8">
      <Link href={{ pathname: "/tasks", query: { state } }} className="link py-3">← {c("back")}</Link>
      <div className="mt-4">
        <TaskDetails task={task}>
          <SubmitPanel taskId={task.id} closed={closed} />
        </TaskDetails>
      </div>
    </div>
  );
}
