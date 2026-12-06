import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Clock, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Anime } from '@/types/anime';
import {
  buildWeekCalendar,
  getTodayName,
  getViewerTimezone,
  WEEK_DAYS,
  type CalendarEntry,
  type WeekDay,
  type WeeklyAiringSlot,
} from './ExploreSchedule.ts';
import { exploreStyles, formatScore, MEDIA_TYPE_LABELS } from './exploreStyles';

interface Props {
  animes: Anime[];
  schedule?: Record<string, WeeklyAiringSlot>;
  loading?: boolean;
}

// The day opens with its biggest shows as posters, then a list of the rest.
const FEATURED_COUNT = 8;
// Rows shown under the posters before "Show all".
const COLLAPSED_ROWS = 9;
// Mini covers on each weekday tab.
const TAB_COVERS = 3;

type SortMode = 'popular' | 'time';

const styles = {
  timezone: 'hidden text-[12px] text-text-muted sm:block',
  // Week strip: one cell per day with a peek at what airs.
  tabs: '-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-7 lg:gap-2 lg:overflow-visible',
  tab: 'relative flex min-w-[104px] shrink-0 flex-col gap-2 rounded-card border-[1.5px] border-border-light bg-app-bg px-2.5 pb-2.5 pt-2 text-left transition-colors hover:border-text-secondary lg:min-w-0',
  tabOn: '!border-border bg-surface after:absolute after:inset-x-[-1.5px] after:top-[-1.5px] after:h-[3px] after:rounded-t-card after:bg-primary',
  tabTop: 'flex items-baseline justify-between gap-1',
  tabName: 'whitespace-nowrap text-[14px] font-medium leading-none text-text-main',
  tabDate: 'text-[12px] leading-none text-text-muted',
  tabToday: 'text-primary',
  tabCovers: 'flex items-center',
  tabCover: 'rk-cover -ml-2 h-[42px] w-[30px] rounded-[3px] border-[1.5px] border-surface first:ml-0',
  tabMore: 'ml-1.5 text-[11px] text-text-muted',
  dayBar: 'mb-3 mt-5 flex flex-wrap items-center justify-between gap-2',
  dayTitle: 'text-[17px] font-medium leading-tight text-text-main',
  dayCount: 'ml-2 text-[13px] font-normal text-text-muted',
  sort: 'flex items-center gap-1.5',
  featured: 'grid grid-cols-4 gap-2.5 sm:gap-4 lg:grid-cols-8',
  poster: 'group block min-w-0',
  posterFrame: 'relative block aspect-[2/3] overflow-hidden rounded-card border border-border-light',
  posterImg: 'rk-cover h-full w-full',
  posterTime: 'absolute left-0 top-0 rounded-br-card bg-[#212834] px-1.5 py-1 text-[12px] font-medium leading-none text-white',
  posterTitle: 'mt-1.5 line-clamp-2 text-[12px] sm:text-[13px] font-medium leading-snug text-text-main group-hover:text-primary',
  posterMeta: 'mt-0.5 flex items-center gap-1 text-[12px] text-text-secondary',
  list: 'mt-4 grid grid-cols-1 gap-x-6 border-t border-border-light md:grid-cols-2 xl:grid-cols-3',
  row: 'group flex items-center gap-3 border-b border-border-light py-2.5',
  cover: 'rk-cover h-[62px] w-[44px] shrink-0 rounded-[3px]',
  body: 'min-w-0 flex-1',
  title: 'line-clamp-1 text-[14px] font-medium leading-snug text-text-main group-hover:text-primary',
  meta: 'mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-text-secondary',
  metaItem: 'inline-flex items-center gap-1 whitespace-nowrap',
  time: 'font-medium text-text-main',
  timeTba: 'text-text-muted',
  footer: 'mt-3 flex items-center gap-3',
  shown: 'text-[12px] text-text-muted',
};

/** Dates of the current week (Monday first), keyed by weekday name. */
function getWeekDates(): Map<WeekDay, Date> {
  const now = new Date();
  const mondayOffset = (now.getDay() + 6) % 7;
  return new Map(
    WEEK_DAYS.map((day, index) => {
      const date = new Date(now);
      date.setDate(now.getDate() - mondayOffset + index);
      return [day, date];
    }),
  );
}

function sortEntries(entries: CalendarEntry[], mode: SortMode): CalendarEntry[] {
  if (mode === 'popular') return entries;
  // Earliest first; entries without a time keep their popularity order at the end.
  return [...entries].sort((a, b) => {
    if (a.time && b.time) return a.time.localeCompare(b.time);
    if (a.time) return -1;
    if (b.time) return 1;
    return 0;
  });
}

function CalendarPoster({ entry }: { entry: CalendarEntry }) {
  const { anime } = entry;
  const cover = anime.imgLarge || anime.imgMedium;
  const score = formatScore(anime.malMean);

  return (
    <Link to={`/animes/${anime.malId}`} className={styles.poster}>
      <span className={styles.posterFrame}>
        {cover ? (
          <img src={cover} alt="" loading="lazy" className={styles.posterImg} />
        ) : (
          <span className={`${styles.posterImg} block`} />
        )}
        {entry.time ? <span className={styles.posterTime}>{entry.time}</span> : null}
      </span>
      <span className={`${styles.posterTitle} block`}>{anime.name}</span>
      {score ? (
        <span className={styles.posterMeta}>
          <Star size={12} className="text-primary" fill="currentColor" />
          {score}
        </span>
      ) : null}
    </Link>
  );
}

function CalendarRow({ entry }: { entry: CalendarEntry }) {
  const { anime } = entry;
  const cover = anime.imgMedium || anime.imgLarge;
  const score = formatScore(anime.malMean);
  const mediaType = entry.mediaType ? MEDIA_TYPE_LABELS[entry.mediaType] ?? entry.mediaType.toUpperCase() : null;

  return (
    <Link to={`/animes/${anime.malId}`} className={styles.row}>
      {cover ? (
        <img src={cover} alt="" loading="lazy" className={styles.cover} />
      ) : (
        <div className={styles.cover} />
      )}
      <span className={styles.body}>
        <span className={styles.title}>{anime.name}</span>
        <span className={styles.meta}>
          <span
            className={`${styles.metaItem} ${entry.time ? styles.time : styles.timeTba}`}
            title={entry.approximate ? 'No broadcast slot published. Day taken from the premiere date.' : undefined}
          >
            <Clock size={13} />
            {entry.time ?? 'Time TBA'}
          </span>
          {mediaType ? <span className={styles.metaItem}>{mediaType}</span> : null}
          {score ? (
            <span className={styles.metaItem}>
              <Star size={13} className="text-primary" fill="currentColor" />
              {score}
            </span>
          ) : null}
        </span>
      </span>
    </Link>
  );
}

function CalendarSkeleton() {
  return (
    <div className={styles.list} aria-hidden="true">
      {Array.from({ length: 9 }, (_, index) => (
        <div key={index} className={styles.row}>
          <div className={`${exploreStyles.skeleton} h-[62px] w-[44px] shrink-0`} />
          <div className="flex-1">
            <div className={`${exploreStyles.skeleton} h-3.5 w-3/4`} />
            <div className={`${exploreStyles.skeleton} mt-2 h-3 w-1/2`} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ExploreWeeklyCalendar({ animes, schedule, loading = false }: Props) {
  const week = useMemo(() => buildWeekCalendar(animes, schedule), [animes, schedule]);
  const today = useMemo(() => getTodayName(), []);
  const dates = useMemo(() => getWeekDates(), []);
  const [selected, setSelected] = useState<WeekDay>(today);
  const [expanded, setExpanded] = useState(false);
  const [sort, setSort] = useState<SortMode>('popular');

  const tabsRef = useRef<HTMLDivElement>(null);

  // On narrow screens the tab row scrolls; keep the selected day in view.
  useEffect(() => {
    const row = tabsRef.current;
    const tab = row?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!row || !tab) return;
    const left = tab.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft || left + tab.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = Math.max(0, left - 16);
    }
  }, [selected]);

  const dayEntries = week.get(selected) ?? [];
  const entries = useMemo(() => sortEntries(dayEntries, sort), [dayEntries, sort]);
  const featured = entries.slice(0, FEATURED_COUNT);
  const rest = entries.slice(FEATURED_COUNT);
  const visibleRest = expanded ? rest : rest.slice(0, COLLAPSED_ROWS);
  const hasMore = rest.length > COLLAPSED_ROWS;
  const selectedDate = dates.get(selected);

  function selectDay(day: WeekDay) {
    setSelected(day);
    setExpanded(false);
  }

  return (
    <section className={exploreStyles.section} aria-labelledby="explore-calendar-title">
      <div className={exploreStyles.header}>
        <h2 id="explore-calendar-title" className="rk-heading">This week on Rekko</h2>
        <span className={styles.timezone}>Times in {getViewerTimezone().replace(/_/g, ' ')}</span>
      </div>

      <div ref={tabsRef} className={styles.tabs} role="tablist" aria-label="Weekday">
        {WEEK_DAYS.map((day) => {
          const dayList = week.get(day) ?? [];
          const isSelected = day === selected;
          const isToday = day === today;
          const extra = dayList.length - TAB_COVERS;

          return (
            <button
              key={day}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-label={`${day}, ${dayList.length} anime`}
              className={`${styles.tab} ${isSelected ? styles.tabOn : ''}`}
              onClick={() => selectDay(day)}
            >
              <span className={styles.tabTop}>
                <span className={`${styles.tabName} ${isToday ? styles.tabToday : ''}`}>
                  {isToday ? 'Today' : day.slice(0, 3)}
                </span>
                <span className={styles.tabDate}>{dates.get(day)?.getDate()}</span>
              </span>
              <span className={styles.tabCovers}>
                {loading
                  ? Array.from({ length: TAB_COVERS }, (_, index) => (
                      <span key={index} className={`${styles.tabCover} block opacity-40`} />
                    ))
                  : dayList.slice(0, TAB_COVERS).map(({ anime }) =>
                      anime.imgMedium ? (
                        <img key={anime.malId} src={anime.imgMedium} alt="" loading="lazy" className={styles.tabCover} />
                      ) : (
                        <span key={anime.malId} className={`${styles.tabCover} block`} />
                      ),
                    )}
                {!loading && extra > 0 ? <span className={styles.tabMore}>+{extra}</span> : null}
              </span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-label={selected}>
        {loading ? (
          <div className="mt-5">
            <CalendarSkeleton />
          </div>
        ) : entries.length === 0 ? (
          <p className={exploreStyles.empty}>Nothing scheduled for {selected}.</p>
        ) : (
          <>
            <div className={styles.dayBar}>
              <h3 className={styles.dayTitle}>
                {selected}
                {selectedDate
                  ? `, ${selectedDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`
                  : ''}
                <span className={styles.dayCount}>{entries.length} airing</span>
              </h3>
              <div className={styles.sort} role="group" aria-label="Order">
                <button
                  type="button"
                  className={`rk-chip ${sort === 'popular' ? 'rk-chip-on' : ''}`}
                  aria-pressed={sort === 'popular'}
                  onClick={() => setSort('popular')}
                >
                  Most popular
                </button>
                <button
                  type="button"
                  className={`rk-chip ${sort === 'time' ? 'rk-chip-on' : ''}`}
                  aria-pressed={sort === 'time'}
                  onClick={() => setSort('time')}
                >
                  By time
                </button>
              </div>
            </div>

            <div className={styles.featured}>
              {featured.map((entry) => (
                <CalendarPoster key={entry.anime.malId} entry={entry} />
              ))}
            </div>

            {visibleRest.length > 0 ? (
              <div className={styles.list}>
                {visibleRest.map((entry) => (
                  <CalendarRow key={entry.anime.malId} entry={entry} />
                ))}
              </div>
            ) : null}

            {hasMore ? (
              <div className={styles.footer}>
                <button
                  type="button"
                  className="rk-btn"
                  aria-expanded={expanded}
                  onClick={() => setExpanded((value) => !value)}
                >
                  {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  {expanded ? 'Show less' : `Show all ${entries.length}`}
                </button>
                {!expanded ? (
                  <span className={styles.shown}>
                    {rest.length - COLLAPSED_ROWS} more {sort === 'popular' ? 'less popular' : 'later'} shows
                  </span>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
