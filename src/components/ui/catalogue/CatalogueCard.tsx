import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Heart, Plus, Star, Users } from 'lucide-react';
import { useAnimeUserActions } from '@/hooks/useAnimeUserActions';
import { formatCompactNumber } from '@/utils/formatNumber';
import type { Anime, WatchState } from '@/types/anime';

interface Props {
  anime: Anime;
  compact?: boolean;
}

const WATCH_STATES: { value: WatchState; label: string }[] = [
  { value: 'PLAN_TO_WATCH', label: 'Plan to watch' },
  { value: 'WATCHING', label: 'Watching' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'ON_HOLD', label: 'On hold' },
  { value: 'DROPPED', label: 'Dropped' },
];

const TYPE_LABEL: Record<string, string> = {
  tv: 'TV',
  movie: 'Movie',
  ova: 'OVA',
  ona: 'ONA',
  special: 'Special',
  tv_special: 'TV Special',
  music: 'Music',
  pv: 'PV',
  cm: 'CM',
};

const STATUS_TAG: Partial<Record<Anime['status'], string>> = {
  currently_airing: 'Airing',
  not_yet_aired: 'Upcoming',
};

const MENU_WIDTH = 168;

const styles = {
  card: 'relative flex min-w-0 flex-col font-gabarito',
  poster:
    'rk-cover relative block aspect-[5/7] w-full overflow-hidden rounded-card border-[1.5px] border-border focus:outline-none focus-visible:border-primary',
  img: 'h-full w-full object-cover',
  statusTag:
    'absolute bottom-0 left-0 rounded-tr-[4px] bg-black/70 px-1.5 py-[3px] text-[11px] leading-none text-white',
  inList:
    'absolute right-0 top-0 flex h-5 w-5 items-center justify-center rounded-bl-[4px] bg-primary text-white',
  title:
    'mt-1.5 line-clamp-2 text-[13px] font-medium leading-snug text-text-main hover:text-primary-dark focus:outline-none focus-visible:underline',
  meta: 'mt-0.5 flex items-center gap-1.5 text-[12px] leading-tight text-text-muted',
  score: 'inline-flex flex-shrink-0 items-center gap-0.5 font-medium text-text-main',
  metaText: 'truncate',
  actions: 'mt-1.5 flex items-center gap-1',
  listBtn:
    'inline-flex h-7 min-w-0 cursor-pointer items-center gap-1 rounded-[6px] border-[1.5px] border-border bg-surface px-1.5 text-[12px] text-text-secondary transition-colors hover:border-text-secondary hover:text-text-main',
  listBtnOn: 'border-primary bg-primary/10 text-text-main',
  iconBtn:
    'inline-flex h-7 cursor-pointer items-center gap-1 rounded-[6px] px-1 text-[12px] text-text-secondary transition-colors hover:text-text-main',
  iconBtnOn: 'text-primary hover:text-primary-dark',
  members: 'ml-auto hidden items-center gap-1 text-[12px] text-text-muted sm:inline-flex',
  menu:
    'absolute top-full z-30 mt-1 rounded-card border-[1.5px] border-border bg-surface p-1 shadow-[0_2px_6px_rgba(0,0,0,0.14)]',
  menuItem:
    'flex h-8 w-full cursor-pointer items-center justify-between gap-2 rounded-[4px] px-2 text-left text-[13px] text-text-main hover:bg-border-light/50',
  menuRemove:
    'mt-1 flex h-8 w-full cursor-pointer items-center rounded-[4px] border-t border-border-light px-2 text-left text-[13px] text-status-red hover:bg-border-light/50',
};

export default function CatalogueCard({ anime, compact = false }: Props) {
  const navigate = useNavigate();
  const actions = useAnimeUserActions(anime);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuAlign, setMenuAlign] = useState<'left' | 'right'>('left');
  const menuWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (!menuWrapRef.current?.contains(e.target as Node)) setMenuOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const href = `/animes/${anime.malId}`;
  const score = anime.malMean > 0 ? anime.malMean.toFixed(2) : null;
  const mediaType = (anime as Anime & { mediaType?: string | null }).mediaType;
  const year =
    anime.premieredYear ??
    (anime.startDate ? new Date(anime.startDate).getFullYear() : null);
  const metaText = [
    mediaType ? (TYPE_LABEL[mediaType] ?? mediaType.toUpperCase()) : null,
    year && !Number.isNaN(year) ? String(year) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const statusTag = STATUS_TAG[anime.status];
  const stateLabel = WATCH_STATES.find((s) => s.value === actions.watchState)?.label;

  function requireAuth(): boolean {
    if (actions.isAuthenticated) return true;
    navigate('/login');
    return false;
  }

  function toggleMenu() {
    if (!requireAuth()) return;
    const rect = menuWrapRef.current?.getBoundingClientRect();
    if (rect) {
      setMenuAlign(rect.left + MENU_WIDTH > window.innerWidth - 8 ? 'right' : 'left');
    }
    setMenuOpen((open) => !open);
  }

  function pickState(next: WatchState | null) {
    setMenuOpen(false);
    void actions.setWatchState(next);
  }

  function handleLike() {
    if (!requireAuth()) return;
    void actions.toggleLike();
  }

  return (
    <article className={styles.card}>
      <Link to={href} className={styles.poster} aria-label={anime.name}>
        {anime.imgMedium && (
          <img
            src={anime.imgMedium}
            alt=""
            loading="lazy"
            decoding="async"
            className={styles.img}
          />
        )}
        {statusTag && <span className={styles.statusTag}>{statusTag}</span>}
        {actions.watchState && (
          <span className={styles.inList} title={`In your list: ${stateLabel}`}>
            <Check size={13} strokeWidth={3} />
          </span>
        )}
      </Link>

      <Link to={href} className={styles.title} title={anime.name}>
        {anime.name}
      </Link>

      <div className={styles.meta}>
        {score && (
          <span className={styles.score}>
            <Star size={12} fill="#FF9E00" className="text-primary" />
            {score}
          </span>
        )}
        {metaText && <span className={styles.metaText}>{metaText}</span>}
      </div>

      <div className={styles.actions}>
        <div ref={menuWrapRef} className="relative min-w-0">
          <button
            type="button"
            className={`${styles.listBtn} ${actions.watchState ? styles.listBtnOn : ''}`}
            onClick={toggleMenu}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label={
              actions.watchState
                ? `In your list: ${stateLabel}. Change`
                : `Add ${anime.name} to your list`
            }
          >
            {actions.watchState ? (
              <Check size={13} className="flex-shrink-0 text-primary-dark" />
            ) : (
              <Plus size={13} className="flex-shrink-0" />
            )}
            {!compact && (
              <span className="truncate">{actions.watchState ? stateLabel : 'Add'}</span>
            )}
          </button>

          {menuOpen && (
            <div
              role="menu"
              className={`${styles.menu} ${menuAlign === 'right' ? 'right-0' : 'left-0'}`}
              style={{ width: MENU_WIDTH }}
            >
              {WATCH_STATES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={actions.watchState === s.value}
                  className={styles.menuItem}
                  onClick={() => pickState(s.value)}
                >
                  {s.label}
                  {actions.watchState === s.value && (
                    <Check size={14} className="text-primary-dark" />
                  )}
                </button>
              ))}
              {actions.watchState && (
                <button
                  type="button"
                  role="menuitem"
                  className={styles.menuRemove}
                  onClick={() => pickState(null)}
                >
                  Remove from list
                </button>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          className={`${styles.iconBtn} ${actions.liked ? styles.iconBtnOn : ''}`}
          onClick={handleLike}
          aria-pressed={actions.liked}
          aria-label={actions.liked ? 'Unlike' : 'Like'}
        >
          <Heart size={14} fill={actions.liked ? 'currentColor' : 'none'} />
          {actions.likes > 0 && <span>{formatCompactNumber(actions.likes)}</span>}
        </button>

        {!compact && actions.members > 0 && (
          <span className={styles.members} title="Rekko members with this in their list">
            <Users size={13} />
            {formatCompactNumber(actions.members)}
          </span>
        )}
      </div>
    </article>
  );
}

const SHIMMER =
  'animate-shimmer bg-border-light bg-[linear-gradient(100deg,transparent_30%,rgb(var(--surface)/0.55)_50%,transparent_70%)] bg-[length:200%_100%] bg-no-repeat';

export function CatalogueCardSkeleton() {
  return (
    <div className="flex min-w-0 flex-col" aria-hidden="true">
      <div className={`aspect-[5/7] w-full rounded-card ${SHIMMER}`} />
      <div className={`mt-2 h-3 w-4/5 rounded-[3px] ${SHIMMER}`} />
      <div className={`mt-1.5 h-3 w-1/2 rounded-[3px] ${SHIMMER}`} />
      <div className={`mt-2 h-7 w-14 rounded-[6px] ${SHIMMER}`} />
    </div>
  );
}
