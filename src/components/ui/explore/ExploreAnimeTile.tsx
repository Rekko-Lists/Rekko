import { Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Anime } from '@/types/anime';
import { formatScore } from './exploreStyles';

interface Props {
  anime: Anime;
}

const styles = {
  card: 'group block w-[124px] shrink-0 snap-start sm:w-[148px]',
  cover: 'rk-cover block aspect-[2/3] w-full rounded-card border border-border-light',
  fallback: 'flex items-end p-2 text-[12px] leading-tight text-white',
  title: 'mt-2 line-clamp-2 text-[13px] font-medium leading-snug text-text-main group-hover:text-primary',
  meta: 'mt-1 flex items-center gap-1 text-[12px] text-text-secondary',
};

export default function ExploreAnimeTile({ anime }: Props) {
  const cover = anime.imgLarge || anime.imgMedium;
  const score = formatScore(anime.malMean) ?? formatScore(anime.mean);

  return (
    <Link to={`/animes/${anime.malId}`} className={styles.card} title={anime.name}>
      {cover ? (
        <img src={cover} alt={anime.name} loading="lazy" className={styles.cover} />
      ) : (
        <div className={`${styles.cover} ${styles.fallback}`}>{anime.name}</div>
      )}
      <p className={styles.title}>{anime.name}</p>
      <p className={styles.meta}>
        <Star size={13} className="text-primary" fill="currentColor" />
        {score ?? 'No score yet'}
      </p>
    </Link>
  );
}
