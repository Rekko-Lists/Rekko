import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Anime } from '@/types/anime';
import ExploreAnimeTile from './ExploreAnimeTile';
import { exploreStyles } from './exploreStyles';

interface Props {
  title: string;
  animes: Anime[];
  seeAllLink?: string;
  loading?: boolean;
}

const styles = {
  row: 'flex snap-x gap-3 overflow-x-auto pb-2',
  arrow: 'rk-btn-ghost hidden w-9 px-0 md:inline-flex',
  seeAll: 'rk-link ml-2 whitespace-nowrap',
  skeletonTile: 'w-[124px] shrink-0 sm:w-[148px]',
};

/** Horizontally scrollable row of posters. */
export default function ExploreAnimeSection({ title, animes, seeAllLink, loading = false }: Props) {
  const rowRef = useRef<HTMLDivElement>(null);

  function scrollRow(direction: 1 | -1) {
    const row = rowRef.current;
    if (!row) return;
    row.scrollBy({ left: direction * row.clientWidth * 0.8, behavior: 'smooth' });
  }

  return (
    <section className={exploreStyles.section}>
      <div className={exploreStyles.header}>
        <h2 className="rk-heading">{title}</h2>
        <div className={exploreStyles.headerSide}>
          <button type="button" className={styles.arrow} onClick={() => scrollRow(-1)} aria-label={`Scroll ${title} back`}>
            <ChevronLeft size={17} />
          </button>
          <button type="button" className={styles.arrow} onClick={() => scrollRow(1)} aria-label={`Scroll ${title} forward`}>
            <ChevronRight size={17} />
          </button>
          {seeAllLink ? (
            <Link to={seeAllLink} className={styles.seeAll}>See all</Link>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div className={styles.row} aria-hidden="true">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className={styles.skeletonTile}>
              <div className={`${exploreStyles.skeleton} aspect-[2/3] w-full`} />
              <div className={`${exploreStyles.skeleton} mt-2 h-3.5 w-4/5`} />
            </div>
          ))}
        </div>
      ) : animes.length === 0 ? (
        <p className={exploreStyles.empty}>Nothing to show here yet.</p>
      ) : (
        <div ref={rowRef} className={styles.row}>
          {animes.map((anime) => (
            <ExploreAnimeTile key={anime.malId} anime={anime} />
          ))}
        </div>
      )}
    </section>
  );
}
