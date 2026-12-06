import { CalendarDays, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Anime } from '@/types/anime';
import { exploreStyles, formatScore } from './exploreStyles';

interface Props {
  title: string;
  animes: Anime[];
  /** What the second line shows: MAL score or the premiere date. */
  meta: 'score' | 'premiere';
  seeAllLink?: string;
  loading?: boolean;
}

const styles = {
  list: 'grid grid-cols-1 gap-x-6 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2',
  row: 'group flex items-center gap-3 border-b border-border-light py-2.5',
  rank: 'w-5 shrink-0 text-center text-[15px] font-medium text-text-muted',
  rankTop: 'text-primary',
  cover: 'rk-cover h-[58px] w-[41px] shrink-0 rounded-[3px]',
  body: 'min-w-0 flex-1',
  title: 'line-clamp-2 text-[14px] font-medium leading-snug text-text-main group-hover:text-primary',
  meta: 'mt-1 flex items-center gap-1 text-[12px] text-text-secondary',
};

function formatPremiere(anime: Anime): string {
  if (anime.startDate) {
    const date = new Date(anime.startDate);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
    }
  }
  if (anime.premieredSeason && anime.premieredYear) {
    const season = anime.premieredSeason.charAt(0).toUpperCase() + anime.premieredSeason.slice(1);
    return `${season} ${anime.premieredYear}`;
  }
  return 'Date TBA';
}

export default function ExploreRankedList({ title, animes, meta, seeAllLink, loading = false }: Props) {
  return (
    <section className={exploreStyles.section}>
      <div className={exploreStyles.header}>
        <h2 className="rk-heading">{title}</h2>
        {seeAllLink ? (
          <Link to={seeAllLink} className="rk-link whitespace-nowrap">See all</Link>
        ) : null}
      </div>

      {loading ? (
        <div className={styles.list} aria-hidden="true">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className={styles.row}>
              <div className={`${exploreStyles.skeleton} h-[58px] w-[41px] shrink-0`} />
              <div className="flex-1">
                <div className={`${exploreStyles.skeleton} h-3.5 w-4/5`} />
                <div className={`${exploreStyles.skeleton} mt-2 h-3 w-1/3`} />
              </div>
            </div>
          ))}
        </div>
      ) : animes.length === 0 ? (
        <p className={exploreStyles.empty}>Nothing to show here yet.</p>
      ) : (
        <ol className={styles.list}>
          {animes.map((anime, index) => {
            const cover = anime.imgMedium || anime.imgLarge;
            const score = formatScore(anime.malMean);

            return (
              <li key={anime.malId}>
                <Link to={`/animes/${anime.malId}`} className={styles.row}>
                  <span className={`${styles.rank} ${index < 3 ? styles.rankTop : ''}`}>{index + 1}</span>
                  {cover ? (
                    <img src={cover} alt="" loading="lazy" className={styles.cover} />
                  ) : (
                    <div className={styles.cover} />
                  )}
                  <span className={styles.body}>
                    <span className={styles.title}>{anime.name}</span>
                    <span className={styles.meta}>
                      {meta === 'score' ? (
                        <>
                          <Star size={13} className="text-primary" fill="currentColor" />
                          {score ?? 'No score yet'}
                        </>
                      ) : (
                        <>
                          <CalendarDays size={13} />
                          {formatPremiere(anime)}
                        </>
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
