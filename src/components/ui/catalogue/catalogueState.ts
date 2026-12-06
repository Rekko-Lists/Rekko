import type { GetAnimesParams, SortEntry } from '@/lib/animeService';

// ─── Catalogue state ──────────────────────────────────────────────────────
// The URL query string is the single source of truth for the catalogue.
// parseCatalogueState() reads it (accepting the legacy params other pages
// still link to) and serializeCatalogueState() writes the canonical form.

export type SortKey = 'popularity' | 'score' | 'newest' | 'oldest' | 'title' | 'likes';
export type SeasonKey = 'winter' | 'spring' | 'summer' | 'fall';
export type Density = 'comfortable' | 'compact';

export interface CatalogueState {
  q: string;
  sort: SortKey;
  status: string[];
  type: string[];
  season: SeasonKey | '';
  year: number | null;
  genres: string[];
  minScore: number | null;
  epMin: number | null;
  epMax: number | null;
  page: number;
}

export type CataloguePatch = Partial<CatalogueState>;

export interface Option<T extends string = string> {
  value: T;
  label: string;
}

export const DEFAULT_SORT: SortKey = 'popularity';

export const EMPTY_STATE: CatalogueState = {
  q: '',
  sort: DEFAULT_SORT,
  status: [],
  type: [],
  season: '',
  year: null,
  genres: [],
  minScore: null,
  epMin: null,
  epMax: null,
  page: 1,
};

export const SORT_OPTIONS: Option<SortKey>[] = [
  { value: 'popularity', label: 'Popularity' },
  { value: 'score', label: 'Score' },
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'likes', label: 'Most liked on Rekko' },
];

// Secondary sort keeps the order stable when the first field ties
// (e.g. unscored upcoming titles, or likes = 0).
const SORT_TO_API: Record<SortKey, SortEntry[]> = {
  popularity: [{ field: 'malMembers', order: 'desc' }],
  score: [
    { field: 'malMean', order: 'desc' },
    { field: 'malMembers', order: 'desc' },
  ],
  newest: [
    { field: 'startDate', order: 'desc' },
    { field: 'malMembers', order: 'desc' },
  ],
  oldest: [
    { field: 'startDate', order: 'asc' },
    { field: 'malMembers', order: 'desc' },
  ],
  title: [{ field: 'name', order: 'asc' }],
  likes: [
    { field: 'likes', order: 'desc' },
    { field: 'malMembers', order: 'desc' },
  ],
};

export const STATUS_OPTIONS: Option[] = [
  { value: 'currently_airing', label: 'Airing' },
  { value: 'finished_airing', label: 'Finished' },
  { value: 'not_yet_aired', label: 'Upcoming' },
];

export const TYPE_OPTIONS: Option[] = [
  { value: 'tv', label: 'TV' },
  { value: 'movie', label: 'Movie' },
  { value: 'ova', label: 'OVA' },
  { value: 'ona', label: 'ONA' },
  { value: 'special', label: 'Special' },
  { value: 'music', label: 'Music' },
];

// One UI option can cover several mediaType values stored by the API.
const TYPE_TO_API: Record<string, string[]> = {
  special: ['special', 'tv_special'],
  music: ['music', 'pv', 'cm'],
};

export const SEASON_OPTIONS: Option<SeasonKey>[] = [
  { value: 'winter', label: 'Winter' },
  { value: 'spring', label: 'Spring' },
  { value: 'summer', label: 'Summer' },
  { value: 'fall', label: 'Fall' },
];

export const SCORE_OPTIONS = [6, 7, 7.5, 8, 8.5, 9];

const FIRST_YEAR = 1960;

/** Anime season in progress (Japan time). */
export function getCurrentSeason(): { season: SeasonKey; year: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(new Date());
  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const season: SeasonKey =
    month <= 3 ? 'winter' : month <= 6 ? 'spring' : month <= 9 ? 'summer' : 'fall';
  return { season, year };
}

export const CURRENT_SEASON = getCurrentSeason();

export const YEAR_OPTIONS: number[] = Array.from(
  { length: CURRENT_SEASON.year + 2 - FIRST_YEAR + 1 },
  (_, i) => CURRENT_SEASON.year + 2 - i,
);

// ─── URL <-> state ────────────────────────────────────────────────────────

function parseList(raw: string | null, allowed?: Option[]): string[] {
  if (!raw) return [];
  const values = raw
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  const unique = Array.from(new Set(values));
  if (!allowed) return unique;
  const valid = new Set(allowed.map((o) => o.value));
  return unique.filter((v) => valid.has(v));
}

function parseNumber(raw: string | null, min: number, max: number): number | null {
  if (raw === null || raw.trim() === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

function isSeason(value: string): value is SeasonKey {
  return SEASON_OPTIONS.some((s) => s.value === value);
}

/**
 * Reads the catalogue state from the query string.
 *
 * Legacy params still linked from other pages are mapped here:
 *   tab=top                → sort by score
 *   tab=seasonal           → current season (unless a status is given)
 *   tab=all | by-genre     → no effect
 *   season=current         → current season + year
 *   season=spring_2026     → season + year
 *   season=later           → upcoming
 *   ratingMin / episodesMin / episodesMax → score / epMin / epMax
 */
export function parseCatalogueState(sp: URLSearchParams): CatalogueState {
  const tab = sp.get('tab');

  const sortRaw = sp.get('sort');
  const sort: SortKey = SORT_OPTIONS.some((o) => o.value === sortRaw)
    ? (sortRaw as SortKey)
    : tab === 'top'
      ? 'score'
      : DEFAULT_SORT;

  let status = parseList(sp.get('status'), STATUS_OPTIONS);
  // tv_special / pv / cm are folded into their UI option
  const type = Array.from(
    new Set(
      parseList(sp.get('type')).map((t) => {
        const lower = t.toLowerCase();
        const group = Object.keys(TYPE_TO_API).find((k) => TYPE_TO_API[k].includes(lower));
        return group ?? lower;
      }),
    ),
  ).filter((t) => TYPE_OPTIONS.some((o) => o.value === t));

  let season: SeasonKey | '' = '';
  let year = parseNumber(sp.get('year'), FIRST_YEAR, 2100);
  if (year !== null) year = Math.trunc(year);

  const seasonRaw = (sp.get('season') ?? '').toLowerCase();
  const legacySeason = seasonRaw.match(/^(winter|spring|summer|fall)_(\d{4})$/);
  if (seasonRaw === 'current') {
    season = CURRENT_SEASON.season;
    year = CURRENT_SEASON.year;
  } else if (legacySeason) {
    season = legacySeason[1] as SeasonKey;
    year = Number(legacySeason[2]);
  } else if (seasonRaw === 'later') {
    if (status.length === 0) status = ['not_yet_aired'];
  } else if (isSeason(seasonRaw)) {
    season = seasonRaw;
  }

  if (tab === 'seasonal' && !season && year === null && status.length === 0) {
    season = CURRENT_SEASON.season;
    year = CURRENT_SEASON.year;
  }

  const epMin = parseNumber(sp.get('epMin') ?? sp.get('episodesMin'), 1, 9999);
  const epMax = parseNumber(sp.get('epMax') ?? sp.get('episodesMax'), 1, 9999);
  const minScore = parseNumber(sp.get('score') ?? sp.get('ratingMin'), 0.1, 10);
  const page = parseNumber(sp.get('page'), 1, 100000);

  return {
    q: (sp.get('q') ?? '').trim(),
    sort,
    status,
    type,
    season,
    year,
    genres: parseList(sp.get('genre')),
    minScore,
    epMin: epMin !== null ? Math.trunc(epMin) : null,
    epMax: epMax !== null ? Math.trunc(epMax) : null,
    page: page !== null ? Math.trunc(page) : 1,
  };
}

/** Canonical query string: defaults are omitted so URLs stay short. */
export function serializeCatalogueState(state: CatalogueState): URLSearchParams {
  const sp = new URLSearchParams();
  if (state.q) sp.set('q', state.q);
  if (state.sort !== DEFAULT_SORT) sp.set('sort', state.sort);
  if (state.status.length) sp.set('status', state.status.join(','));
  if (state.type.length) sp.set('type', state.type.join(','));
  if (state.season) sp.set('season', state.season);
  if (state.year !== null) sp.set('year', String(state.year));
  if (state.genres.length) sp.set('genre', state.genres.join(','));
  if (state.minScore !== null) sp.set('score', String(state.minScore));
  if (state.epMin !== null) sp.set('epMin', String(state.epMin));
  if (state.epMax !== null) sp.set('epMax', String(state.epMax));
  if (state.page > 1) sp.set('page', String(state.page));
  return sp;
}

// ─── State → API ──────────────────────────────────────────────────────────

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function toApiParams(state: CatalogueState, limit: number): GetAnimesParams {
  const filters: Record<string, string | number> = {};

  if (state.q) filters['search[eq]'] = state.q;
  if (state.status.length) filters['status[in]'] = state.status.join(',');
  if (state.type.length) {
    filters['mediaType[in]'] = state.type
      .flatMap((t) => TYPE_TO_API[t] ?? [t])
      .join(',');
  }
  if (state.season) filters['premieredSeason[eq]'] = capitalize(state.season);
  if (state.year !== null) filters['premieredYear[eq]'] = state.year;
  if (state.genres.length) filters['genres[all]'] = state.genres.join(',');
  if (state.minScore !== null) filters['malMean[gte]'] = state.minScore;
  if (state.epMin !== null) filters['numEpisodes[gte]'] = state.epMin;
  if (state.epMax !== null) filters['numEpisodes[lte]'] = state.epMax;

  return {
    page: state.page,
    limit,
    sort: SORT_TO_API[state.sort],
    filters:
      Object.keys(filters).length > 0
        ? (filters as GetAnimesParams['filters'])
        : undefined,
  };
}

// ─── Presets ──────────────────────────────────────────────────────────────

export interface Preset {
  key: string;
  label: string;
  state: CatalogueState;
}

export const PRESETS: Preset[] = [
  { key: 'all', label: 'All', state: EMPTY_STATE },
  { key: 'top', label: 'Top rated', state: { ...EMPTY_STATE, sort: 'score' } },
  {
    key: 'season',
    label: 'This season',
    state: { ...EMPTY_STATE, season: CURRENT_SEASON.season, year: CURRENT_SEASON.year },
  },
  { key: 'upcoming', label: 'Upcoming', state: { ...EMPTY_STATE, status: ['not_yet_aired'] } },
  { key: 'airing', label: 'Airing', state: { ...EMPTY_STATE, status: ['currently_airing'] } },
];

function sameSet(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((v) => b.includes(v));
}

function sameFilters(a: CatalogueState, b: CatalogueState): boolean {
  return (
    a.q === b.q &&
    sameSet(a.status, b.status) &&
    sameSet(a.type, b.type) &&
    a.season === b.season &&
    a.year === b.year &&
    sameSet(a.genres, b.genres) &&
    a.minScore === b.minScore &&
    a.epMin === b.epMin &&
    a.epMax === b.epMax
  );
}

export function getActivePreset(state: CatalogueState): string | null {
  const match = PRESETS.find(
    (p) => p.state.sort === state.sort && sameFilters(p.state, state),
  );
  return match?.key ?? null;
}

// ─── Active filters ───────────────────────────────────────────────────────

export interface ActiveFilter {
  key: string;
  label: string;
  /** Patch that removes just this filter. */
  remove: CataloguePatch;
}

function labelOf(options: Option[], value: string): string {
  return options.find((o) => o.value === value)?.label ?? value;
}

export function getActiveFilters(state: CatalogueState): ActiveFilter[] {
  const out: ActiveFilter[] = [];

  if (state.q) out.push({ key: 'q', label: `“${state.q}”`, remove: { q: '' } });

  for (const s of state.status) {
    out.push({
      key: `status:${s}`,
      label: labelOf(STATUS_OPTIONS, s),
      remove: { status: state.status.filter((v) => v !== s) },
    });
  }
  for (const t of state.type) {
    out.push({
      key: `type:${t}`,
      label: labelOf(TYPE_OPTIONS, t),
      remove: { type: state.type.filter((v) => v !== t) },
    });
  }
  if (state.season) {
    out.push({
      key: 'season',
      label: labelOf(SEASON_OPTIONS, state.season),
      remove: { season: '' },
    });
  }
  if (state.year !== null) {
    out.push({ key: 'year', label: String(state.year), remove: { year: null } });
  }
  for (const g of state.genres) {
    out.push({
      key: `genre:${g}`,
      label: g,
      remove: { genres: state.genres.filter((v) => v !== g) },
    });
  }
  if (state.minScore !== null) {
    out.push({ key: 'score', label: `Score ${state.minScore}+`, remove: { minScore: null } });
  }
  if (state.epMin !== null || state.epMax !== null) {
    const label =
      state.epMin !== null && state.epMax !== null
        ? `${state.epMin}–${state.epMax} episodes`
        : state.epMin !== null
          ? `${state.epMin}+ episodes`
          : `Up to ${state.epMax} episodes`;
    out.push({ key: 'episodes', label, remove: { epMin: null, epMax: null } });
  }

  return out;
}

/** Clears every filter but keeps the chosen sort. */
export function clearFilters(state: CatalogueState): CatalogueState {
  return { ...EMPTY_STATE, sort: state.sort };
}

// ─── Grid sizing ──────────────────────────────────────────────────────────

const PAGE_MAX_LIMIT = 110; // backend cap

export interface GridMetrics {
  columns: number;
  gap: number;
  /** Largest multiple of `columns` under the backend cap, so pages end on a full row. */
  limit: number;
}

export function getGridMetrics(width: number, density: Density): GridMetrics {
  const narrow = width < 520;
  const gap = narrow ? 10 : 14;
  const minCard =
    density === 'compact' ? (narrow ? 78 : 122) : narrow ? 104 : 158;
  const columns = Math.max(2, Math.floor((width + gap) / (minCard + gap)));
  const limit = Math.max(columns, Math.floor(PAGE_MAX_LIMIT / columns) * columns);
  return { columns, gap, limit };
}
