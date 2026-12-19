/** Временный знак ЖМП: заменить на официальный логотип (public/brand/logo.svg). */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect width="40" height="40" rx="11" fill="var(--jmp-ink)" />
        <path d="M6 30 L15 16 L20 23 L25 13 L34 30 Z" fill="var(--jmp-accent)" />
        <circle cx="29" cy="10" r="3" fill="#fff" />
      </svg>
      <span className="leading-none">
        <span className="block text-lg font-extrabold tracking-tight">ЖМП</span>
        <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-muted">долбоору</span>
      </span>
    </span>
  );
}
