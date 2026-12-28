import { getLocale } from "next-intl/server";
import { loc } from "@/lib/i18n-helpers";

type Category = { id: string; nameKy: string; nameRu: string; color: string };

/** Задания одной категории: заголовок с цветной меткой и список строк. */
export async function CategoryGroup({ category, count, aside, children }: { category: Category; count: number; aside?: React.ReactNode; children: React.ReactNode }) {
  const locale = await getLocale();
  const headingId = `cat-${category.id}`;
  return (
    <section aria-labelledby={headingId} className="mt-10">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id={headingId} className="flex min-w-0 items-center gap-3 text-2xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: category.color }} />
          <span className="min-w-0 [overflow-wrap:anywhere]">{loc(category, "name", locale)}</span>
          <span className="tnum rounded-full bg-ink/5 px-2.5 text-base text-muted">{count}</span>
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
