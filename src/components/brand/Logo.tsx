const BLADE = "M0 0C22-71 47-145 77-202c9-17 26-16 35 1l69 122c9 16 0 31-18 32C102-41 49-18 0 0Z";

/**
 * Знак ЖМП, исходник — public/icons/logo-icon.svg (автор — Мэиз). Цвета знака фиксированные.
 * onDark — светлая плашка под знаком: на тёмном фоне его центр и зелёная форма теряются.
 */
export function Logo({ className = "", onDark = false }: { className?: string; onDark?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox={onDark ? "-39 -23 540 540" : "16 32 430 430"} className="h-10 w-10 shrink-0" aria-hidden="true">
        {onDark && <rect x="-39" y="-23" width="540" height="540" rx="120" fill="#f3f1ea" />}
        <g transform="translate(256 256)">
          <path d={BLADE} fill="#11614a" />
          <path d={BLADE} fill="#ffc21a" transform="rotate(120)" />
          <path d={BLADE} fill="#1f5fa8" transform="rotate(240)" />
          <circle r="28" fill="#0d1b2a" />
        </g>
      </svg>
      <span className="leading-none">
        <span className="block text-lg font-extrabold tracking-tight">ЖМП</span>
        <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-muted">долбоору</span>
      </span>
    </span>
  );
}
