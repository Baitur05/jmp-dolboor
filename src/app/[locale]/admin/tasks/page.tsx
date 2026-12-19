import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { Title } from "@/components/admin/ui";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { Link } from "@/i18n/navigation";
import { setTaskStatusAction } from "@/lib/actions/admin-content";
import { db } from "@/lib/db";
import { formatDate, loc } from "@/lib/i18n-helpers";
import { requireAdminPage } from "@/lib/queries/admin";
import { getActiveSeasonRaw } from "@/lib/queries/rating";

const NEXT: Record<string, "PUBLISHED" | "FINISHED" | "ARCHIVED" | null> = { DRAFT: "PUBLISHED", PUBLISHED: "FINISHED", FINISHED: "ARCHIVED", ARCHIVED: null };

export default async function AdminTasksPage() {
  await requireAdminPage();
  const season = await getActiveSeasonRaw();
  const [t, e, locale, tasks] = await Promise.all([
    getTranslations("admin"),
    getTranslations("enums"),
    getLocale(),
    db.task.findMany({
      where: season ? { seasonId: season.id } : {},
      orderBy: [{ status: "asc" }, { startsAt: "desc" }],
      include: { category: true, _count: { select: { submissions: true } } },
    }),
  ]);
  return (
    <div>
      <Title aside={<Link href="/admin/tasks/new" className="btn-accent">+ {t("tasks.new")}</Link>}>{t("nav.tasks")}</Title>
      <ul className="panel divide-y divide-ink/5 overflow-hidden">
        {tasks.map((task) => {
          const next = NEXT[task.status];
          return (
            <li key={task.id} className="grid gap-3 px-4 py-4 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:px-6">
              <span className="hidden h-11 w-11 items-center justify-center rounded-2xl text-white sm:inline-flex" style={{ background: task.category.color }}>
                <CategoryIcon icon={task.category.icon} />
              </span>
              <Link href={`/admin/tasks/${task.id}`} className="group min-w-0">
                <span className="block font-bold group-hover:underline">{loc(task, "title", locale)}</span>
                <span className="block text-sm text-muted">
                  {e(`taskStatus.${task.status}`)} · {e(`taskKind.${task.kind}`)} · {task.points} · {task.endsAt ? formatDate(task.endsAt, locale) : "∞"} · {t("tasks.reports", { count: task._count.submissions })}
                </span>
              </Link>
              {next && (
                <ActionForm action={setTaskStatusAction} submitLabel={t(`tasks.to.${next}`)} variant="ghost" wide={false} className="grid grid-cols-1 gap-1">
                  <input type="hidden" name="id" value={task.id} />
                  <input type="hidden" name="status" value={next} />
                </ActionForm>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
