import { EyeOff } from 'lucide-react';

interface Props {
  /** Animes the post talks about, so the reader knows what it would spoil. */
  animes?: string[];
  onReveal: () => void;
  compact?: boolean;
}

const styles = {
  box: 'flex flex-col items-start gap-2 rounded-card border border-dashed border-border bg-app-bg px-4 py-3.5 font-gabarito',
  boxCompact: 'flex items-center gap-1.5 text-[11px] text-text-muted',
  head: 'flex items-center gap-2 text-[14px] font-medium text-text-main',
  about: 'text-[13px] leading-snug text-text-secondary',
  btn: 'rk-btn mt-0.5',
};

export function spoilerSubject(animes: string[] = []): string {
  if (animes.length === 0) return 'The author marked this post as a spoiler.';
  const shown = animes.slice(0, 2).join(', ');
  const rest = animes.length - 2;
  return `Spoilers for ${shown}${rest > 0 ? ` and ${rest} more` : ''}.`;
}

export default function SpoilerVeil({ animes, onReveal, compact = false }: Props) {
  if (compact) {
    return (
      <p className={styles.boxCompact}>
        <EyeOff size={12} aria-hidden="true" /> Spoiler · open to read
      </p>
    );
  }

  return (
    <div className={styles.box}>
      <p className={styles.head}>
        <EyeOff size={16} aria-hidden="true" /> Spoilers ahead
      </p>
      <p className={styles.about}>{spoilerSubject(animes)}</p>
      <button type="button" className={styles.btn} onClick={onReveal}>
        Show post
      </button>
    </div>
  );
}
