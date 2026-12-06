import lightLogo from '@/assets/rekko_logo.png';
import darkLogo from '@/assets/rekko_logo_dark.png';
import { useChristmasActive } from '@/lib/seasonal';

// Where the hat sits on the 612x408 logo art: hooked on the top-left corner of the "R".
const HAT = { left: '19.5%', top: '21%', width: '17%' };

function SantaHat() {
  return (
    <svg
      viewBox="0 0 64 54"
      aria-hidden="true"
      className="absolute -rotate-[14deg]"
      style={HAT}
    >
      <path
        d="M9 40C9 20 24 5 40 7c10 1 17 10 19 22-6-6-12-8-15-4 2 5 3 10 3 15z"
        fill="#D8362B"
      />
      <path d="M44 25c-5-7-13-10-22-7 8-1 15 2 19 8z" fill="#A82219" />
      <rect x="3" y="37" width="48" height="13" rx="6.5" fill="#fff" stroke="#D5DAE1" strokeWidth="1.2" />
      <circle cx="58" cy="31" r="5.5" fill="#fff" stroke="#D5DAE1" strokeWidth="1.2" />
    </svg>
  );
}

export default function BrandLogo({ className }: { className?: string }) {
  const christmas = useChristmasActive();

  return (
    <span className="relative inline-flex justify-center align-middle">
      <img src={lightLogo} alt="Rekko" className={`${className ?? ''} dark:hidden`} />
      <img src={darkLogo} alt="Rekko" className={`${className ?? ''} hidden dark:block`} />
      {christmas && (
        // A box with the logo art's own proportions, centred on it: the hat stays on
        // the "R" even when the image element is wider than the drawing.
        <span className="pointer-events-none absolute inset-y-0 left-1/2 aspect-[612/408] -translate-x-1/2">
          <SantaHat />
        </span>
      )}
    </span>
  );
}
