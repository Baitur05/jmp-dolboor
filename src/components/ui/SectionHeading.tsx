import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

/** Заголовок секции: порядковый номер, крупный заголовок, подзаголовок и ссылка или свой элемент справа. */
export function SectionHeading({
  title,
  href,
  linkLabel,
  id,
  index,
  lead,
  aside,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
  id?: string;
  index?: string;
  lead?: string;
  aside?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:mb-8">
      <div>
        {index && <p className="tnum mb-2 text-sm font-bold tracking-[0.2em] text-muted">{index}</p>}
        <h2 id={id} className="display scroll-mt-28 text-4xl sm:text-5xl">{title}</h2>
        {lead && <p className="mt-3 max-w-xl text-muted">{lead}</p>}
      </div>
      {href && linkLabel && (
        <Link
          href={href}
          className="group inline-flex min-h-11 items-center gap-2 rounded-full border border-ink/15 bg-surface px-5 font-semibold hover:border-ink"
        >
          {linkLabel}
          <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
        </Link>
      )}
      {aside}
    </div>
  );
}
