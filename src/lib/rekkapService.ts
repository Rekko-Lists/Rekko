import api from '@/lib/api';

export const SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;
export type Season = (typeof SEASONS)[number];
/** Una temporada o el ano entero (el Rekko Recap). */
export type Period = Season | 'year';

export interface RekkapAnime {
  malId: number;
  name: string;
  img: string;
}

export interface YearSocial {
  posts: number;
  likesReceived: number;
  comments: number;
  topPost: { postId: number; title: string; likes: number } | null;
  topRecommendation: (RekkapAnime & { postId: number; title: string; likes: number }) | null;
  busiestSeason: { season: Season; count: number } | null;
}

export interface SeasonRekkap {
  version: 1;
  year: number;
  season: Period;
  social?: YearSocial;
  generatedAt: string;
  empty: boolean;
  totals: {
    animes: number;
    premieres: number;
    completed: number;
    watching: number;
    onHold: number;
    dropped: number;
    episodes: number;
    minutes: number;
  };
  animes: (RekkapAnime & { state: string })[];
  genres: { name: string; count: number }[];
  studios: { name: string; count: number }[];
  favorites: (RekkapAnime & { score: number })[];
  crowd: {
    mostPopular: (RekkapAnime & { members: number }) | null;
    rarest: (RekkapAnime & { members: number }) | null;
  };
  alsoWatched: (RekkapAnime & { sharedWith: number })[];
  graveyard: {
    count: number;
    commonGenre: string | null;
    items: (RekkapAnime & { episode: number; totalEpisodes: number })[];
  };
}

export interface SeasonRekkapResponse {
  user: { username: string; profileImage: string };
  rekkap: SeasonRekkap;
}

/** Temporada en curso, en UTC como la calcula el backend. */
export function currentSeason(now = new Date()): { year: number; season: Season } {
  return { year: now.getUTCFullYear(), season: SEASONS[Math.floor(now.getUTCMonth() / 3)] };
}

export function previousSeason(year: number, season: Season): { year: number; season: Season } {
  const index = SEASONS.indexOf(season);
  return index === 0 ? { year: year - 1, season: 'fall' } : { year, season: SEASONS[index - 1] };
}

export function seasonLabel(year: number, season: Period): string {
  if (season === 'year') return String(year);
  return `${season[0].toUpperCase()}${season.slice(1)} ${year}`;
}

export function isSeason(value: string | undefined): value is Season {
  return SEASONS.includes(value as Season);
}

export async function getSeasonRekkap(
  username: string,
  year: number,
  season: Period,
  signal?: AbortSignal,
): Promise<SeasonRekkapResponse> {
  const res = await api.get<{ data: SeasonRekkapResponse }>(
    season === 'year'
      ? `/rekkap/${encodeURIComponent(username)}/year/${year}`
      : `/rekkap/${encodeURIComponent(username)}/season/${year}/${season}`,
    { signal },
  );
  return res.data.data;
}

export function capitalize(word: string): string {
  return `${word[0].toUpperCase()}${word.slice(1)}`;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * El rekkap que toca anunciar hoy, si hay alguno: la ultima semana de una
 * temporada (cuando el worker ya lo tiene calculado) y las dos primeras de
 * la siguiente. Entre finales de diciembre y mediados de enero manda el
 * recap del ano.
 */
export function announcedRekkap(now = new Date()): { year: number; period: Period } | null {
  const { year, season } = currentSeason(now);
  const index = SEASONS.indexOf(season);
  const start = Date.UTC(year, index * 3, 1);
  const end = Date.UTC(year, index * 3 + 3, 1);
  const time = now.getTime();
  if (end - time <= 7 * DAY) {
    return season === 'fall' ? { year, period: 'year' } : { year, period: season };
  }
  if (time - start < 14 * DAY) {
    const prev = previousSeason(year, season);
    return prev.season === 'fall' ? { year: prev.year, period: 'year' } : { year: prev.year, period: prev.season };
  }
  return null;
}

export function rekkapPath(username: string, year: number, period: Period): string {
  return period === 'year' ? `/rekkap/${username}/${year}` : `/rekkap/${username}/${year}/${period}`;
}
