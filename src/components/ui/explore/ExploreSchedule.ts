import type { Anime } from '@/types/anime';

export const WEEK_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

const JST_DAY_INDEX: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

const DAY_BY_SHORT = new Map(WEEK_DAYS.map((day) => [day.slice(0, 3), day]));

export interface LocalBroadcastInfo {
  day: (typeof WEEK_DAYS)[number];
  time: string;
  timezone: string;
  sortMinutes: number;
}

export function getLocalBroadcastInfo(anime: Anime): LocalBroadcastInfo | null {
  return convertJstSlot(anime.broadcast?.dayOfWeek, anime.broadcast?.startTime);
}

/** JST weekday + "HH:mm" -> the viewer's local weekday and time. */
export function convertJstSlot(jstDay?: string | null, jstTime?: string | null): LocalBroadcastInfo | null {
  const dayOfWeek = jstDay?.toLowerCase();
  const startTime = jstTime;
  if (!dayOfWeek || !startTime) return null;

  const dayIndex = JST_DAY_INDEX[dayOfWeek];
  const match = startTime.match(/^(\d{1,2}):(\d{2})/);
  if (dayIndex === undefined || !match) return null;

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const jstReferenceSunday = 7;
  const date = new Date(
    Date.UTC(2024, 0, jstReferenceSunday + dayIndex, Number(match[1]) - 9, Number(match[2])),
  );

  const localDayShort = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: timezone,
  }).format(date);

  const day = DAY_BY_SHORT.get(localDayShort) ?? WEEK_DAYS[dayIndex === 0 ? 6 : dayIndex - 1];
  const time = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: timezone,
  }).format(date);
  const localParts = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: timezone,
  }).formatToParts(date);
  const hour = Number(localParts.find((part) => part.type === 'hour')?.value ?? 0);
  const minute = Number(localParts.find((part) => part.type === 'minute')?.value ?? 0);

  return { day, time, timezone, sortMinutes: hour * 60 + minute };
}

export function groupAnimesByLocalBroadcastDay(animes: Anime[]) {
  const grouped = new Map<(typeof WEEK_DAYS)[number], Array<{ anime: Anime; broadcast: LocalBroadcastInfo }>>(
    WEEK_DAYS.map((day) => [day, []]),
  );

  for (const anime of animes) {
    const broadcast = getLocalBroadcastInfo(anime);
    if (!broadcast) continue;
    grouped.get(broadcast.day)?.push({ anime, broadcast });
  }

  // The API returns the most popular first; keep that order so each day
  // leads with its biggest shows instead of its earliest time slots.

  return grouped;
}

// ─── Weekly calendar (full list per day) ───────────────────────────────────

export type WeekDay = (typeof WEEK_DAYS)[number];

/** One entry of the `schedule` map returned by GET /anime/weekly-airing (JST). */
export interface WeeklyAiringSlot {
  day: string;
  time: string | null;
  /** true when the day was derived from the premiere date (no broadcast slot). */
  approximate: boolean;
  mediaType?: string;
}

export interface CalendarEntry {
  anime: Anime;
  day: WeekDay;
  /** Local time, or null when the slot has no known time. */
  time: string | null;
  approximate: boolean;
  mediaType?: string;
}

const DAY_BY_JST_NAME = new Map<string, WeekDay>(WEEK_DAYS.map((day) => [day.toLowerCase(), day]));

export function getViewerTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

export function getTodayName(): WeekDay {
  const name = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date());
  return (WEEK_DAYS as readonly string[]).includes(name) ? (name as WeekDay) : 'Monday';
}

/**
 * Places every anime on the viewer's local weekday. The input order (most
 * popular first) is kept inside each day. Exact slots are converted from JST;
 * entries without a time stay on their JST day.
 */
export function buildWeekCalendar(
  animes: Anime[],
  schedule: Record<string, WeeklyAiringSlot> = {},
): Map<WeekDay, CalendarEntry[]> {
  const week = new Map<WeekDay, CalendarEntry[]>(WEEK_DAYS.map((day) => [day, []]));

  for (const anime of animes) {
    const slot = schedule[String(anime.malId)];

    if (!slot) {
      // Older API without the schedule map: fall back to the broadcast object.
      const local = getLocalBroadcastInfo(anime);
      if (local) week.get(local.day)?.push({ anime, day: local.day, time: local.time, approximate: false });
      continue;
    }

    const local = slot.time ? convertJstSlot(slot.day, slot.time) : null;
    if (local) {
      week.get(local.day)?.push({
        anime,
        day: local.day,
        time: local.time,
        approximate: slot.approximate,
        mediaType: slot.mediaType,
      });
      continue;
    }

    const day = DAY_BY_JST_NAME.get(slot.day.toLowerCase());
    if (!day) continue;
    week.get(day)?.push({ anime, day, time: null, approximate: slot.approximate, mediaType: slot.mediaType });
  }

  return week;
}
