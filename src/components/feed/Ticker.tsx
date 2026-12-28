import type { FeedItem } from "@/lib/queries/public";

/** Бегущая строка последних принятых работ. Для экранных чтецов — обычный список. */
export function Ticker({ items, locale, label }: { items: FeedItem[]; locale: string; label: string }) {
  if (items.length === 0) return null;
  const row = items.map((i) => ({
    id: i.id,
    team: i.team.name,
    task: locale === "ru" ? i.task.titleRu : i.task.titleKy,
    color: i.task.categoryColor,
  }));
  return (
    <section aria-label={label} className="relative overflow-hidden border-y border-ink/10 bg-accent text-accent-ink">
      <ul className="marquee flex w-max items-center py-3" aria-hidden="false">
        {[...row, ...row].map((r, n) => (
          <li key={`${r.id}-${n}`} aria-hidden={n >= row.length} className="flex items-center gap-3 px-6 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: r.color }} aria-hidden="true" />
            <span className="font-extrabold">{r.team}</span>
            <span className="opacity-80">{r.task}</span>
            <span aria-hidden="true" className="pl-3 opacity-40">/</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
