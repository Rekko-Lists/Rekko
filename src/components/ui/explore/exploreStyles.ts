// Shared class strings for the Explore sections.
export const exploreStyles = {
  section: 'rk-card p-4 sm:p-5',
  header: 'mb-4 flex items-end justify-between gap-3',
  headerSide: 'flex shrink-0 items-center gap-1',
  empty: 'py-6 text-[13px] text-text-muted',
  // Placeholder block; the sweep reuses the `animate-shimmer` keyframes.
  skeleton:
    'rounded-[3px] bg-border-light/70 bg-[linear-gradient(110deg,transparent_30%,rgb(var(--surface)/0.7)_50%,transparent_70%)] bg-[length:200%_100%] bg-no-repeat animate-shimmer rk-motion',
};

export const MEDIA_TYPE_LABELS: Record<string, string> = {
  tv: 'TV',
  ona: 'ONA',
  ova: 'OVA',
  movie: 'Movie',
  special: 'Special',
  tv_special: 'TV Special',
  music: 'Music',
  pv: 'PV',
  cm: 'CM',
};

export function formatScore(score?: number | null): string | null {
  return typeof score === 'number' && score > 0 ? score.toFixed(2) : null;
}
