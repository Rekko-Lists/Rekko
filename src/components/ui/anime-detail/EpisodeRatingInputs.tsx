import { ChevronDown, Star } from 'lucide-react';
import { useEffect, useState } from 'react';

interface Props {
  totalEpisodes: number;
  episodeProgress: number;
  rating: number;
  onEpisodesChange: (n: number) => Promise<void>;
  onRatingChange: (n: number) => Promise<void>;
  disabled?: boolean;
}

const styles = {
  wrap:        'w-full mx-auto flex flex-nowrap items-center gap-1 font-gabarito',
  pill:        'flex shrink-0 items-center gap-1 h-[28px] whitespace-nowrap bg-white border border-border rounded-[5px] px-1 text-[12px] text-text-main',
  pillLabel:   'text-text-muted text-[11px]',
  pillInput:   'w-[24px] text-primary text-[12px] font-semibold bg-transparent text-center focus:outline-none disabled:cursor-not-allowed',
  pillTotal:   'whitespace-nowrap text-text-main text-[12px]',
  saveBtn:     'shrink-0 h-[28px] px-2 rounded-[5px] bg-primary text-white text-[11px] font-semibold hover:bg-primary-dark transition-colors disabled:cursor-not-allowed disabled:opacity-40',
  ratingPill:  'flex flex-1 min-w-0 items-center gap-1 h-[28px] bg-white border border-border rounded-[5px] px-1 text-[12px] text-text-main relative',
  ratingSel:   'w-full min-w-0 appearance-none bg-transparent text-[12px] text-text-main pr-2 focus:outline-none cursor-pointer disabled:cursor-not-allowed',
};

export default function EpisodeRatingInputs({
  totalEpisodes,
  episodeProgress,
  rating,
  onEpisodesChange,
  onRatingChange,
  disabled,
}: Props) {
  const [localEpisodes, setLocalEpisodes] = useState<string>(String(episodeProgress || 0));
  const [localRating, setLocalRating] = useState(rating);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLocalEpisodes(String(episodeProgress || 0));
  }, [episodeProgress]);

  useEffect(() => {
    setLocalRating(rating);
  }, [rating]);

  const parsedEpisodes = parseInt(localEpisodes, 10);
  const clampedEpisodes = Number.isFinite(parsedEpisodes) && parsedEpisodes >= 0
    ? totalEpisodes > 0
      ? Math.min(parsedEpisodes, totalEpisodes)
      : parsedEpisodes
    : episodeProgress;
  const validEpisodes = Number.isInteger(parsedEpisodes) && parsedEpisodes >= 0;
  const hasChanges = clampedEpisodes !== episodeProgress || localRating !== rating;

  const commitChanges = async () => {
    if (disabled || saving || !validEpisodes || !hasChanges) return;
    setSaving(true);
    setError('');
    try {
      if (clampedEpisodes !== episodeProgress) await onEpisodesChange(clampedEpisodes);
      if (localRating !== rating) await onRatingChange(localRating);
      setLocalEpisodes(String(clampedEpisodes));
    } catch {
      setError('Could not save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
    <div className={styles.wrap}>
      <label className={styles.pill}>
        <span className={styles.pillLabel}>Ep.</span>
        <input
          type="number"
          min={0}
          max={totalEpisodes > 0 ? totalEpisodes : undefined}
          value={localEpisodes}
          onChange={(e) => setLocalEpisodes(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void commitChanges();
          }}
          className={styles.pillInput}
          disabled={disabled || saving}
        />
        <span className={styles.pillTotal}>/ {totalEpisodes > 0 ? totalEpisodes : '?'}</span>
      </label>
      <label className={styles.ratingPill}>
        <Star size={12} fill="#FF9E00" className="text-primary" />
        <select
          value={localRating || ''}
          onChange={(e) => {
            const n = Number(e.target.value);
            setLocalRating(n);
          }}
          className={styles.ratingSel}
          disabled={disabled || saving}
        >
          <option value="" disabled>–</option>
          <option value="0">✕ Remove</option>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
        <ChevronDown size={12} className="text-text-muted -ml-2 pointer-events-none" />
      </label>
      <button type="button" className={styles.saveBtn} onClick={commitChanges}
        disabled={disabled || saving || !validEpisodes || !hasChanges}>
        {saving ? 'Saving' : 'Save'}
      </button>
    </div>
    {error && <p role="alert" className="text-status-red text-xs mt-1">{error}</p>}
    </div>
  );
}
