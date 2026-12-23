import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TaskFilters } from "@/components/tasks/TaskFilters";
import { TaskRow } from "@/components/tasks/TaskRow";
import { isTaskOpen, pickTaskKind } from "@/lib/domain/tasks";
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

  const [t, tasks, categories, levels] = await Promise.all([
    getTranslations("tasks"),
    getPublicTasks(),
    getCategoriesWithCounts(),
    getLevels(),
  ]);
  const now = new Date();
  // Устаревшие значения фильтров в адресе не действуют — иначе список выглядел бы пустым
  const category = categories.some((x) => x.id === one(sp.category)) ? one(sp.category) : "";
  const level = levels.some((x) => x.id === one(sp.level)) ? one(sp.level) : "";
  const matching = tasks.filter((x) => (!category || x.category.id === category) && (!level || x.level.id === level));
  const kind = pickTaskKind(one(sp.kind), matching, now);
  const counts = {
    DEADLINE: matching.filter((x) => x.kind === "DEADLINE").length,
    OPEN: matching.filter((x) => x.kind === "OPEN").length,
  };
  // Активные — сверху, завершённые — в конце списка
  const list = matching.filter((x) => x.kind === kind).sort((a, b) => Number(isTaskOpen(b, now)) - Number(isTaskOpen(a, now)));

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
