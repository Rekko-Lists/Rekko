import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import {
  SCORE_OPTIONS,
  SEASON_OPTIONS,
  STATUS_OPTIONS,
  TYPE_OPTIONS,
  YEAR_OPTIONS,
  type CataloguePatch,
  type CatalogueState,
} from '@/components/ui/catalogue/catalogueState';
import { useDebouncedField } from '@/components/ui/catalogue/useDebouncedField';

interface Props {
  state: CatalogueState;
  genres: string[];
  onChange: (patch: CataloguePatch, opts?: { replace?: boolean }) => void;
}

type GroupKey = 'status' | 'type' | 'season' | 'genres' | 'score' | 'episodes';

const styles = {
  group: 'border-t border-border-light first:border-t-0',
  groupHead:
    'flex w-full cursor-pointer items-center justify-between gap-2 py-3 text-left font-gabarito text-[15px] font-medium text-text-main',
  groupCount: 'ml-1.5 text-[13px] font-medium text-primary-dark',
  chevron: 'flex-shrink-0 text-text-muted transition-transform',
  groupBody: 'pb-3.5',
  chips: 'flex flex-wrap gap-1.5',
  searchWrap: 'relative mb-2',
  searchIcon: 'pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted',
  genreList: 'max-h-[232px] overflow-y-auto pr-1',
  genreRow:
    'flex cursor-pointer items-center gap-2 rounded-[4px] px-1 py-[5px] font-gabarito text-[13px] text-text-secondary hover:bg-border-light/40 hover:text-text-main',
  genreRowOn: 'text-text-main',
  checkbox: 'h-[15px] w-[15px] flex-shrink-0 cursor-pointer accent-[#FF9E00]',
  empty: 'px-1 py-2 text-[13px] text-text-muted',
  range: 'flex items-center gap-2',
  rangeSep: 'text-[13px] text-text-muted',
};

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function Group({
  title,
  count,
  open,
  onToggle,
  children,
}: {
  title: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section className={styles.group}>
      <button type="button" className={styles.groupHead} onClick={onToggle} aria-expanded={open}>
        <span>
          {title}
          {count > 0 && <span className={styles.groupCount}>{count}</span>}
        </span>
        <ChevronDown size={16} className={`${styles.chevron} ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className={styles.groupBody}>{children}</div>}
    </section>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`rk-chip ${active ? 'rk-chip-on' : ''}`}
      aria-pressed={active}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function onlyDigits(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 4);
}

/**
 * The one filter panel of the catalogue. Rendered in the desktop side column
 * and inside the mobile drawer; every change is applied straight away.
 */
export default function CatalogueFilters({ state, genres, onChange }: Props) {
  const [open, setOpen] = useState<Record<GroupKey, boolean>>({
    status: true,
    type: true,
    season: true,
    genres: true,
    score: true,
    episodes: state.epMin !== null || state.epMax !== null,
  });
  const [genreQuery, setGenreQuery] = useState('');

  const flip = (key: GroupKey) => setOpen((prev) => ({ ...prev, [key]: !prev[key] }));

  const visibleGenres = useMemo(() => {
    const needle = genreQuery.trim().toLowerCase();
    // Selected genres that the API list does not contain (old links) stay visible
    const all = [...genres, ...state.genres.filter((g) => !genres.includes(g))];
    return needle ? all.filter((g) => g.toLowerCase().includes(needle)) : all;
  }, [genres, genreQuery, state.genres]);

  const [epMin, setEpMin] = useDebouncedField(
    state.epMin !== null ? String(state.epMin) : '',
    (next) => onChange({ epMin: next && Number(next) > 0 ? Number(next) : null }, { replace: true }),
    onlyDigits,
  );
  const [epMax, setEpMax] = useDebouncedField(
    state.epMax !== null ? String(state.epMax) : '',
    (next) => onChange({ epMax: next && Number(next) > 0 ? Number(next) : null }, { replace: true }),
    onlyDigits,
  );

  return (
    <div>
      <Group
        title="Status"
        count={state.status.length}
        open={open.status}
        onToggle={() => flip('status')}
      >
        <div className={styles.chips}>
          {STATUS_OPTIONS.map((o) => (
            <Chip
              key={o.value}
              active={state.status.includes(o.value)}
              onClick={() => onChange({ status: toggle(state.status, o.value) })}
            >
              {o.label}
            </Chip>
          ))}
        </div>
      </Group>

      <Group title="Type" count={state.type.length} open={open.type} onToggle={() => flip('type')}>
        <div className={styles.chips}>
          {TYPE_OPTIONS.map((o) => (
            <Chip
              key={o.value}
              active={state.type.includes(o.value)}
              onClick={() => onChange({ type: toggle(state.type, o.value) })}
            >
              {o.label}
            </Chip>
          ))}
        </div>
      </Group>

      <Group
        title="Season"
        count={(state.season ? 1 : 0) + (state.year !== null ? 1 : 0)}
        open={open.season}
        onToggle={() => flip('season')}
      >
        <div className={styles.chips}>
          {SEASON_OPTIONS.map((o) => (
            <Chip
              key={o.value}
              active={state.season === o.value}
              onClick={() => onChange({ season: state.season === o.value ? '' : o.value })}
            >
              {o.label}
            </Chip>
          ))}
        </div>
        <label className="rk-label mt-3" htmlFor="catalogue-year">
          Year
        </label>
        <select
          id="catalogue-year"
          className="rk-input cursor-pointer"
          value={state.year ?? ''}
          onChange={(e) => onChange({ year: e.target.value ? Number(e.target.value) : null })}
        >
          <option value="">Any year</option>
          {YEAR_OPTIONS.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </Group>

      <Group
        title="Genres"
        count={state.genres.length}
        open={open.genres}
        onToggle={() => flip('genres')}
      >
        <div className={styles.searchWrap}>
          <Search size={15} className={styles.searchIcon} />
          <input
            type="search"
            className="rk-input pl-8"
            placeholder="Find a genre"
            aria-label="Find a genre"
            value={genreQuery}
            onChange={(e) => setGenreQuery(e.target.value)}
          />
        </div>
        <div className={styles.genreList}>
          {visibleGenres.map((g) => {
            const checked = state.genres.includes(g);
            return (
              <label key={g} className={`${styles.genreRow} ${checked ? styles.genreRowOn : ''}`}>
                <input
                  type="checkbox"
                  className={styles.checkbox}
                  checked={checked}
                  onChange={() => onChange({ genres: toggle(state.genres, g) })}
                />
                {g}
              </label>
            );
          })}
          {visibleGenres.length === 0 && <p className={styles.empty}>No genre found</p>}
        </div>
      </Group>

      <Group
        title="Minimum score"
        count={state.minScore !== null ? 1 : 0}
        open={open.score}
        onToggle={() => flip('score')}
      >
        <div className={styles.chips}>
          <Chip active={state.minScore === null} onClick={() => onChange({ minScore: null })}>
            Any
          </Chip>
          {SCORE_OPTIONS.map((s) => (
            <Chip
              key={s}
              active={state.minScore === s}
              onClick={() => onChange({ minScore: state.minScore === s ? null : s })}
            >
              {s}+
            </Chip>
          ))}
        </div>
      </Group>

      <Group
        title="Episodes"
        count={state.epMin !== null || state.epMax !== null ? 1 : 0}
        open={open.episodes}
        onToggle={() => flip('episodes')}
      >
        <div className={styles.range}>
          <input
            className="rk-input"
            inputMode="numeric"
            placeholder="Min"
            aria-label="Minimum episodes"
            value={epMin}
            onChange={(e) => setEpMin(onlyDigits(e.target.value))}
          />
          <span className={styles.rangeSep}>to</span>
          <input
            className="rk-input"
            inputMode="numeric"
            placeholder="Max"
            aria-label="Maximum episodes"
            value={epMax}
            onChange={(e) => setEpMax(onlyDigits(e.target.value))}
          />
        </div>
      </Group>
    </div>
  );
}
