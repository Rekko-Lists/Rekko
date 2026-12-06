import { useChristmasActive } from '@/lib/seasonal';

// One sagging stretch of wire with three bulbs. Repeated across the header.
const SEGMENT_WIDTH = 96;
const SEGMENT_COUNT = 28; // covers ~2700px; the strip clips whatever is left over
const BULBS = [
  { x: 16, y: 5.3 },
  { x: 48, y: 8 },
  { x: 80, y: 5.3 },
];
const BULB_COLOURS = ['#FF5340', '#FFC02E', '#35D07F', '#4AA8FF'];
const STRIP_HEIGHT = 26;

const FLAKE_COUNT = 20;

// Small deterministic generator so the flakes land in the same spots on every
// render (no jump when the component re-renders) without hand-writing 20 rows.
function seeded(index: number, salt: number): number {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const FLAKES = Array.from({ length: FLAKE_COUNT }, (_, i) => {
  const duration = 16 + seeded(i, 3) * 14;
  return {
    left: `${(seeded(i, 1) * 100).toFixed(2)}%`,
    size: `${(3 + seeded(i, 2) * 3).toFixed(1)}px`,
    duration: `${duration.toFixed(1)}s`,
    // Negative delay: the snowfall is already under way on first paint.
    delay: `-${(seeded(i, 4) * duration).toFixed(1)}s`,
    drift: `${(seeded(i, 5) * 60 - 30).toFixed(0)}px`,
    opacity: (0.35 + seeded(i, 6) * 0.3).toFixed(2),
  };
});

const CSS = `
.rk-xmas-lights {
  position: fixed;
  top: var(--header-height, 0px);
  left: 0;
  right: 0;
  height: 26px;
  z-index: 40;
  display: flex;
  overflow: hidden;
  pointer-events: none;
  color: rgb(var(--text-secondary) / 0.45);
}
.rk-xmas-lights svg { flex: none; display: block; }
.rk-xmas-bulb {
  fill: currentColor;
  animation: rk-xmas-twinkle 4.8s ease-in-out infinite;
}
.rk-xmas-snow {
  position: fixed;
  inset: 0;
  z-index: 40;
  overflow: hidden;
  pointer-events: none;
}
.rk-xmas-flake {
  position: absolute;
  top: -12px;
  border-radius: 50%;
  background: #9AA7B8;
  animation: rk-xmas-fall linear infinite;
  will-change: transform;
}
.dark .rk-xmas-flake { background: #FFFFFF; }
@keyframes rk-xmas-twinkle {
  /* One colour at a time: each bulb is lit for about a quarter of the loop
     and fades in and out, so the light travels along the wire. */
  0%, 38%, 100% { opacity: 0.32; filter: drop-shadow(0 0 0 transparent); }
  12%, 26% { opacity: 1; filter: drop-shadow(0 0 2px currentColor); }
}
@keyframes rk-xmas-fall {
  from { transform: translate3d(0, 0, 0); }
  to { transform: translate3d(var(--rk-drift, 0px), calc(100vh + 24px), 0); }
}
@media (prefers-reduced-motion: reduce) {
  .rk-xmas-bulb { animation: none; filter: drop-shadow(0 0 2px currentColor); }
  .rk-xmas-snow { display: none; }
}
`;

/**
 * Fairy lights under the sticky header plus a sparse snowfall. Purely
 * decorative: fixed, click-through, below the header and modals (z-50), and
 * hidden from assistive tech. Mounted once in MainLayout.
 */
export default function ChristmasDecor() {
  const visible = useChristmasActive();

  if (!visible) return null;

  return (
    <div aria-hidden="true">
      <style>{CSS}</style>

      <div className="rk-xmas-lights">
        {Array.from({ length: SEGMENT_COUNT }, (_, segment) => (
          <svg key={segment} width={SEGMENT_WIDTH} height={STRIP_HEIGHT} viewBox={`0 0 ${SEGMENT_WIDTH} ${STRIP_HEIGHT}`}>
            <path
              d={`M0 2 Q${SEGMENT_WIDTH / 2} 14 ${SEGMENT_WIDTH} 2`}
              fill="none"
              stroke="currentColor"
              strokeWidth={1}
            />
            {BULBS.map((bulb, i) => {
              const index = segment * BULBS.length + i;
              return (
                <g key={i}>
                  <rect x={bulb.x - 1.25} y={bulb.y - 0.5} width={2.5} height={2} fill="currentColor" />
                  <ellipse
                    className="rk-xmas-bulb"
                    cx={bulb.x}
                    cy={bulb.y + 4.2}
                    rx={2.6}
                    ry={3.4}
                    style={{
                      color: BULB_COLOURS[index % BULB_COLOURS.length],
                      // Same colour, same moment: red, then amber, green, blue.
                      animationDelay: `-${(4 - (index % BULB_COLOURS.length)) * 1.2}s`,
                    }}
                  />
                </g>
              );
            })}
          </svg>
        ))}
      </div>

      <div className="rk-xmas-snow">
        {FLAKES.map((flake, i) => (
          <span
            key={i}
            className="rk-xmas-flake"
            style={{
              left: flake.left,
              width: flake.size,
              height: flake.size,
              opacity: flake.opacity,
              animationDuration: flake.duration,
              animationDelay: flake.delay,
              ['--rk-drift' as string]: flake.drift,
            }}
          />
        ))}
      </div>
    </div>
  );
}
