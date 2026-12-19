/** Заголовок страницы кабинета: крупный, с необязательным действием справа. */
export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <h1 className="display text-4xl sm:text-5xl">{title}</h1>
      {children}
    </div>
  );
}
