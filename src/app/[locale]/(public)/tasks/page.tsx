import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TaskFilters } from "@/components/tasks/TaskFilters";
import { TaskRow } from "@/components/tasks/TaskRow";
import { getCategoriesWithCounts, getLevels, getPublicTasks } from "@/lib/queries/public";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("tasks");
  return { title: t("title") };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function TasksPage({ params, searchParams }: PageProps<"/[locale]/tasks">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const kind = one(sp.kind) === "OPEN" ? "OPEN" : "DEADLINE";
  const category = one(sp.category);
  const level = one(sp.level);

  const [t, tasks, categories, levels] = await Promise.all([
    getTranslations("tasks"),
    getPublicTasks(),
    getCategoriesWithCounts(),
    getLevels(),
  ]);
  const now = new Date();
  const matches = (x: (typeof tasks)[number]) =>
    (!category || x.category.id === category) && (!level || x.level.id === level);
  const counts = {
    DEADLINE: tasks.filter((x) => x.kind === "DEADLINE" && matches(x)).length,
    OPEN: tasks.filter((x) => x.kind === "OPEN" && matches(x)).length,
  };
  // Активные — сверху, завершённые — в конце списка
  const list = tasks
    .filter((x) => x.kind === kind && matches(x))
    .sort((a, b) => Number(a.status === "FINISHED") - Number(b.status === "FINISHED"));

  return (
    <div className="container-page py-8">
      <h1 className="display text-5xl sm:text-7xl">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-muted">{t("lead")}</p>
      <TaskFilters basePath="/tasks" kind={kind} category={category} level={level} categories={categories} levels={levels} counts={counts} />
      {list.length === 0 ? (
        <p className="panel mt-4 p-10 text-center text-muted">{t("none")}</p>
      ) : (
        <ul className="panel mt-4 divide-y divide-ink/5 overflow-hidden">
          {list.map((task) => (
            <TaskRow key={task.id} task={task} now={now} />
          ))}
        </ul>
      )}
    </div>
  );
}
