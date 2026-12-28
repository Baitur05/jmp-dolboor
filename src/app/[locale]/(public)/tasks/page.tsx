import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CategoryGroup } from "@/components/tasks/CategoryGroup";
import { TaskFilters } from "@/components/tasks/TaskFilters";
import { TaskRow } from "@/components/tasks/TaskRow";
import { countStates, groupByCategory, isTaskOpen, parseKind, pickTaskState, taskState } from "@/lib/domain/tasks";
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
  const kind = parseKind(one(sp.kind));
  const matching = tasks.filter((x) => (!category || x.category.id === category) && (!level || x.level.id === level) && (!kind || x.kind === kind));
  const counts = countStates(matching, now);
  const state = pickTaskState(one(sp.state), counts);
  // Ещё не начавшиеся — после тех, что уже можно выполнять
  const list = matching.filter((x) => taskState(x, now) === state).sort((a, b) => Number(isTaskOpen(b, now)) - Number(isTaskOpen(a, now)));

  return (
    <div className="container-page py-8">
      {/* «Тапшырмалар» не помещается в 48px на экране 320px */}
      <h1 className="display text-[min(3rem,13.2vw)] sm:text-7xl">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-muted">{t("lead")}</p>
      <TaskFilters basePath="/tasks" state={state} kind={kind} category={category} level={level} categories={categories} levels={levels} counts={counts} />
      {list.length === 0 && <p className="panel mt-4 p-10 text-center text-muted">{t(`none.${state}`)}</p>}
      {groupByCategory(categories, list).map((g) => (
        <CategoryGroup key={g.category.id} category={g.category} count={g.tasks.length}>
          <ul className="panel divide-y divide-ink/5 overflow-hidden">
            {g.tasks.map((task) => (
              <TaskRow key={task.id} task={task} now={now} />
            ))}
          </ul>
        </CategoryGroup>
      ))}
    </div>
  );
}
