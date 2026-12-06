import { Music } from 'lucide-react';
import { getUrl } from '@/types/challenge';

interface Props {
  data: {
    mediaType?: 'opening' | 'ending';
    opening?: { url: string; publicId: string } | string;
  };
}

const styles = {
  wrapper: 'flex flex-col items-center justify-center h-full gap-3 px-4 text-center relative z-10 sm:gap-5',
  labelRow: 'flex items-center gap-2 text-primary',
  labelText: 'text-lg font-medium',
  hint: 'text-sm text-white/70',
  audio: 'block h-11 w-full max-w-[480px]',
  noAudio: 'text-sm text-white/60',
};

export default function OpeningChallengeView({ data }: Props) {
  const audioUrl = getUrl(data.opening);
  const label = data.mediaType === 'ending' ? 'Ending' : 'Opening';

  return (
    <div className={styles.wrapper}>
      <div className={styles.labelRow}>
        <Music size={22} />
        <span className={styles.labelText}>{label}</span>
      </div>
      <p className={styles.hint}>
        Listen to the {label.toLowerCase()} and guess the anime.
      </p>
      {audioUrl ? (
        <audio controls preload="metadata" src={audioUrl} className={styles.audio} />
      ) : (
        <p className={styles.noAudio}>Audio not available</p>
      )}
    </div>
  );
}
