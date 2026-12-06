import { getUrl } from '@/types/challenge';

interface Props {
  data: {
    character?: { url: string; publicId: string } | string;
  };
  wrongGuesses: number;
}

const styles = {
  wrapper: 'flex flex-col items-center justify-center h-full gap-2 relative z-10',
  imageBox: 'w-full flex-1 min-h-0 overflow-hidden flex items-center justify-center',
  image: 'w-full h-full object-cover transition-all duration-700',
  noImage: 'text-sm text-white/60',
  hint: 'text-[13px] text-white/70 pb-2 px-3 text-center',
};

export default function CharacterChallengeView({ data, wrongGuesses }: Props) {
  const imageUrl = getUrl(data.character);
  // Start at blur(24px), reduce by 6px per wrong guess, minimum 0px
  const blurPx = Math.max(0, 24 - wrongGuesses * 6);

  return (
    <div className={styles.wrapper}>
      {imageUrl ? (
        <div className={styles.imageBox}>
          <img
            src={imageUrl}
            alt="Mystery character"
            className={styles.image}
            style={{ filter: `blur(${blurPx}px)` }}
          />
        </div>
      ) : (
        <p className={styles.noImage}>Image not available</p>
      )}
      <p className={styles.hint}>
        {blurPx > 0 ? 'Each wrong guess makes the picture sharper.' : 'Picture fully revealed.'}
      </p>
    </div>
  );
}
