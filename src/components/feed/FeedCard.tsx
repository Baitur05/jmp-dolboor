import Image from "next/image";
import { Link } from "@/i18n/navigation";
import type { FeedItem } from "@/lib/queries/public";

/** Карточка ленты: с фото — фото во всю карточку и подпись на затемнении; без фото — цветная плашка. */
export function FeedCard({ item, locale }: { item: FeedItem; locale: string }) {
  const title = locale === "ru" ? item.task.titleRu : item.task.titleKy;
  if (item.photo) {
    return (
      <article className="group relative aspect-[4/5] overflow-hidden rounded-3xl bg-night text-white">
        <Image
          src={item.photo.url}
          alt=""
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-700 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-night via-night/40 to-transparent" aria-hidden="true" />
        <div className="absolute inset-x-0 bottom-0 grid gap-2 p-5">
          <Link href={`/teams/${item.team.id}`} className="w-fit rounded-full bg-accent px-3 py-1 text-sm font-bold text-accent-ink">
            {item.team.name}
          </Link>
          <Link href={`/tasks/${item.task.id}`} className="text-xl font-extrabold leading-tight tracking-tight hover:underline">
            {title}
          </Link>
          <p className="line-clamp-2 text-white/80">{item.text}</p>
        </div>
      </article>
    );
  }
  return (
    <article className="flex flex-col gap-4 rounded-3xl border border-ink/10 bg-surface p-6">
      <span className="h-1.5 w-12 rounded-full" style={{ background: item.task.categoryColor }} aria-hidden="true" />
      <Link href={`/tasks/${item.task.id}`} className="text-xl font-extrabold leading-tight tracking-tight hover:underline">
        {title}
      </Link>
      <p className="text-muted">“{item.text}”</p>
      <Link href={`/teams/${item.team.id}`} className="mt-auto w-fit rounded-full bg-ink px-3 py-1 text-sm font-bold text-white">
        {item.team.name}
      </Link>
    </article>
  );
}
