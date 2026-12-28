import { Waves, type Wave } from "@/components/ui/Waves";

const WAVES: Wave[] = [
  { level: 52, bends: [[26, 1, 1.1], [13, 2, 0.2]], from: ["#cfe5f6", 1], to: ["#9dbdd6", 1] },
  { level: 100, bends: [[24, 1, 3.6], [12, 3, 1.4]], from: ["#86abc8", 1], to: ["#3f6c91", 1] },
  { level: 150, bends: [[20, 1, 5.2], [12, 2, 2.4]], from: ["#35618a", 1], to: ["#12304c", 1] },
];

const GROUND = { width: 2560, height: 150 };
const groundY = (x: number) => 98 + 12 * Math.sin(x / 260 + 0.6) + 6 * Math.sin(x / 110);
const GROUND_PATH = `M0 ${groundY(0).toFixed(1)}${Array.from({ length: 128 }, (_, i) => (i + 1) * 20)
  .map((x) => `L${x} ${groundY(x).toFixed(1)}`)
  .join("")}V${GROUND.height}H0Z`;

/** Деревья группами: [x, высота]. Середина рисунка видна и на телефоне. */
const TREES = [
  [310, 46], [352, 62], [396, 44], [735, 40], [772, 54],
  [1010, 66], [1056, 50], [1452, 64], [1498, 48],
  [1790, 48], [1832, 64], [2190, 42], [2230, 58], [2272, 46],
];

/** Верх подвала: волны от светлого неба к ночи, на ближнем холме школа и юрта. */
export function FooterValley() {
  return (
    <div aria-hidden="true" className="pointer-events-none relative -mb-px h-[clamp(11rem,19vw,24rem)]">
      <Waves waves={WAVES} slow />
      <svg
        viewBox={`0 0 ${GROUND.width} ${GROUND.height}`}
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 h-[max(4.75rem,5.86vw)] w-full"
      >
        <g fill="#177a5c">
          {TREES.map(([x, h]) => {
            const y = groundY(x) + 5;
            return <path key={x} d={`M${x} ${y - h}l${h * 0.4} ${h * 0.82}h${-h * 0.29}v${h * 0.2}h${-h * 0.22}v${-h * 0.2}h${-h * 0.29}Z`} />;
          })}
        </g>
        <g transform={`translate(1096 ${groundY(1140) - 66})`}>
          <path d="M0 37c6-23 24-35 46-35s40 12 46 35v35H0Z" fill="#e9e7df" />
          <path d="M0 37h92v5H0Z" fill="#d8472b" />
          <path d="M31 72V60a15 15 0 0 1 30 0v12Z" fill="#12304c" />
        </g>
        <g transform={`translate(1240 ${groundY(1320) - 72})`}>
          <path d="M0 38h160v42H0Z" fill="#2a72c4" />
          <path d="M0 38 27 18l27 20ZM54 38 80 2l26 36ZM106 38l27-20 27 20Z" fill="#1f5fa8" />
          <path d="M16 50h13v11H16Zm22 0h13v11H38Zm71 0h13v11h-13Zm22 0h13v11h-13Z" fill="#ffc21a" />
          <path d="M70 80V56h20v24Z" fill="#12304c" />
        </g>
        <path d={GROUND_PATH} fill="var(--jmp-night)" />
      </svg>
    </div>
  );
}
