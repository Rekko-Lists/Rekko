import releasesJson from '@/content/whatsnew.json';

export interface WhatsNewItem {
  title: string;
  description: string;
  /** In-app path the "Take a look" link navigates to. */
  link?: string;
}

export interface WhatsNewRelease {
  id: string;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  title: string;
  items: WhatsNewItem[];
}

interface SeenRecord {
  /** Id of the newest release this user has already been shown (or skipped). */
  lastSeenId: string;
  /** ISO timestamp of the previous visit on this device. */
  lastVisit: string;
}

/** Newest first, as written in src/content/whatsnew.json. */
export const RELEASES = releasesJson as WhatsNewRelease[];

const KEY_PREFIX = 'rekko-whatsnew:';
/** Testing aid: /feed?whatsnew=1 always opens the modal with the latest release. */
export const WHATS_NEW_FORCE_PARAM = 'whatsnew';

function storageKey(userId: number): string {
  return `${KEY_PREFIX}${userId}`;
}

function readRecord(userId: number): SeenRecord | null {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SeenRecord>;
    if (typeof parsed.lastSeenId !== 'string') return null;
    return { lastSeenId: parsed.lastSeenId, lastVisit: String(parsed.lastVisit ?? '') };
  } catch {
    return null;
  }
}

function writeRecord(userId: number, lastSeenId: string): void {
  try {
    const record: SeenRecord = { lastSeenId, lastVisit: new Date().toISOString() };
    localStorage.setItem(storageKey(userId), JSON.stringify(record));
  } catch {
    // Storage full or blocked: the modal may show again next visit, nothing worse.
  }
}

/** Releases published after the one with `lastSeenId`, newest first. */
function releasesAfter(lastSeenId: string): WhatsNewRelease[] {
  const index = RELEASES.findIndex((r) => r.id === lastSeenId);
  // Unknown id (a release that was later removed from the file): only the latest.
  return index === -1 ? RELEASES.slice(0, 1) : RELEASES.slice(0, index);
}

const OPEN_EVENT = 'rekko:whatsnew';

/** Opens the modal on demand (account menu), with every release. */
export function openWhatsNew(): void {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onWhatsNewOpen(handler: () => void): () => void {
  window.addEventListener(OPEN_EVENT, handler);
  return () => window.removeEventListener(OPEN_EVENT, handler);
}

export function isWhatsNewForced(search: string): boolean {
  return new URLSearchParams(search).has(WHATS_NEW_FORCE_PARAM);
}

/**
 * Decides what to show a logged-in user on app load and records the visit.
 *
 * - Returning user with an older release on record: the releases they missed.
 * - Nothing on record and the account predates the latest release: that
 *   release (they knew the old Rekko, on this or another device).
 * - Nothing on record and the account is new, or its age is unknown: nothing.
 *   The latest release is recorded as seen so it never pops up later.
 */
export function getUnseenReleases(userId: number, createdAt?: string): WhatsNewRelease[] {
  const latest = RELEASES[0];
  if (!latest) return [];

  const record = readRecord(userId);
  if (record) {
    const unseen = releasesAfter(record.lastSeenId);
    // Keep the pointer where it is until the modal is closed; refresh the visit time.
    writeRecord(userId, record.lastSeenId);
    return unseen;
  }

  const created = createdAt ? new Date(createdAt).getTime() : NaN;
  const released = new Date(`${latest.date}T00:00:00`).getTime();
  if (!Number.isNaN(created) && created < released) {
    // Not written yet: closing the modal is what marks it as seen.
    return [latest];
  }

  writeRecord(userId, latest.id);
  return [];
}

/** Called when the modal is closed. */
export function markWhatsNewSeen(userId: number): void {
  const latest = RELEASES[0];
  if (latest) writeRecord(userId, latest.id);
}

export function formatReleaseDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}
