const RIDGE =
  "M0 78 L90 50 L140 62 L230 18 L300 46 L360 34 L430 60 L520 22 L560 30 L610 8 L680 44 L760 36 L820 58 L900 26 L960 40 L1030 14 L1100 48 L1150 40 L1200 56";

/** Силуэт гор Нарына — заливка у края блока. */
export function MountainLine({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 80" preserveAspectRatio="none" aria-hidden="true" className={className} fill="none">
      <path d={`${RIDGE} L1200 80 L0 80 Z`} fill="currentColor" />
    </svg>
  );
}

/** Контур хребта тонкой линией — деталь на тёмном фоне. */
export function MountainContour({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 80" preserveAspectRatio="none" aria-hidden="true" className={className} fill="none">
      <path d={RIDGE} stroke="currentColor" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      <path
        d="M0 70 L120 58 L210 40 L320 60 L420 44 L540 52 L640 30 L760 50 L880 42 L980 56 L1080 34 L1200 48"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="2 6"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Мотив «кочкор мүйүз» (бараний рог) — для разделителей и шапки. */
export function HornOrnament({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 24" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M32 22 V12 C32 6 26 3 21 5 C16 7 16 14 21 15 C24 16 26 13 24 11" />
      <path d="M32 12 C32 6 38 3 43 5 C48 7 48 14 43 15 C40 16 38 13 40 11" />
      <path d="M4 22 H60" />
    </svg>
  );
}

export function OrnamentRule({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 text-line ${className}`} aria-hidden="true">
      <span className="h-px flex-1 bg-current" />
      <HornOrnament className="h-5 w-12 text-forest" />
      <span className="h-px flex-1 bg-current" />
    </div>
  );
}
