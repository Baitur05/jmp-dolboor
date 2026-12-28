import { Waves, type Wave } from "@/components/ui/Waves";

const WAVES: Wave[] = [
  { level: 70, bends: [[34, 1, 0.4], [14, 3, 1.2]], from: ["#fff", 0.4], to: ["#fff", 0.5] },
  { level: 118, bends: [[28, 1, 2.6], [15, 2, 0.3]], from: ["#fff", 0.5], to: ["#fff", 0.75] },
  { level: 172, bends: [[24, 1, 4.4], [11, 3, 2.1]], from: ["#fff", 0.8], to: ["#fff", 1] },
];

/** Переход от неба первого экрана к белой секции. */
export function HeroWaves() {
  return (
    <div className="pointer-events-none absolute inset-x-0 -bottom-px h-[clamp(7rem,17vw,17rem)]">
      <Waves waves={WAVES} />
    </div>
  );
}
