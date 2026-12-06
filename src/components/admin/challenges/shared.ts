import { Images, Music, Smile, User, type LucideIcon } from 'lucide-react';

export type ChallengeType = 'anime' | 'character' | 'opening' | 'emoji';

/** A challenge as the admin endpoints return it. `challengeId` is needed to edit. */
export interface AdminChallenge {
  challengeId?: number;
  type: ChallengeType;
  anime?: { malId: number; name: string; imgMedium?: string; imgLarge?: string } | null;
  data: Record<string, unknown>;
}

/** Upload slots, named as the API expects them (`challenge_0_<key>`). */
export type FileKey = 'hard' | 'medium' | 'easy' | 'veryEasy' | 'character' | 'opening';

export const TYPE_ORDER: ChallengeType[] = ['anime', 'character', 'opening', 'emoji'];

export const TYPE_META: Record<ChallengeType, { label: string; icon: LucideIcon }> = {
  anime:     { label: 'Anime',            icon: Images },
  character: { label: 'Character',        icon: User },
  opening:   { label: 'Opening / Ending', icon: Music },
  emoji:     { label: 'Emoji',            icon: Smile },
};

/** The game reveals the anime screenshots in this order. */
export const ANIME_IMAGES: { key: FileKey; label: string; hint: string }[] = [
  { key: 'hard',     label: 'Hard',      hint: 'shown 1st' },
  { key: 'medium',   label: 'Medium',    hint: 'shown 2nd' },
  { key: 'easy',     label: 'Easy',      hint: 'shown 3rd' },
  { key: 'veryEasy', label: 'Very easy', hint: 'shown 4th' },
];

export const FILES_BY_TYPE: Record<ChallengeType, FileKey[]> = {
  anime:     ['hard', 'medium', 'easy', 'veryEasy'],
  character: ['character'],
  opening:   ['opening'],
  emoji:     [],
};

export const EMOJI_COUNT = 5;

// Same limits as the upload middleware of the API.
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp'];
export const AUDIO_MIME = ['audio/mpeg', 'audio/mp3', 'audio/x-mpeg', 'audio/x-mp3'];
export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';
export const AUDIO_ACCEPT = 'audio/mpeg,.mp3';

/** Stored media is either a bare URL or `{ url, publicId }`. */
export function mediaUrl(field: unknown): string {
  if (!field) return '';
  if (typeof field === 'string') return field;
  if (typeof field === 'object' && typeof (field as { url?: unknown }).url === 'string') {
    return (field as { url: string }).url;
  }
  return '';
}

/** Canonical shape is `{ emojis: string[] }`; old rows used `emoji1..emoji5`. */
export function readEmojis(data: Record<string, unknown> | undefined): string[] {
  const list = Array.isArray(data?.emojis)
    ? (data!.emojis as unknown[])
    : [data?.emoji1, data?.emoji2, data?.emoji3, data?.emoji4, data?.emoji5];
  const clean = list.map(e => (e == null ? '' : String(e)));
  return [...clean, '', '', '', '', ''].slice(0, EMOJI_COUNT);
}

/** What a saved challenge still lacks before it can be played. */
export function missingParts(ch: AdminChallenge): string[] {
  const data = ch.data ?? {};
  if (ch.type === 'anime') {
    return ANIME_IMAGES
      .filter(img => !mediaUrl(data[img.key]))
      .map(img => `${img.label.toLowerCase()} image`);
  }
  if (ch.type === 'character') return mediaUrl(data.character) ? [] : ['character image'];
  if (ch.type === 'opening') return mediaUrl(data.opening) ? [] : ['audio'];
  const filled = readEmojis(data).filter(e => e.trim()).length;
  return filled === EMOJI_COUNT ? [] : [`${EMOJI_COUNT - filled} of ${EMOJI_COUNT} emojis`];
}

// ── Dates ──────────────────────────────────────────────────────────────────
// Days are plain YYYY-MM-DD strings. The API decides "today" in UTC, so all
// the maths here is done in UTC too.

export function todayString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export function addDays(date: string, amount: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + amount);
  return d.toISOString().slice(0, 10);
}

export function dateRange(start: string, length: number): string[] {
  return Array.from({ length }, (_, i) => addDays(start, i));
}

function formatter(options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });
}

const FORMATS = {
  weekday: formatter({ weekday: 'short' }),
  dayNum:  formatter({ day: 'numeric' }),
  short:   formatter({ weekday: 'short', day: 'numeric', month: 'short' }),
  dayMon:  formatter({ day: 'numeric', month: 'short' }),
  long:    formatter({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
};

export function formatDate(date: string, style: keyof typeof FORMATS): string {
  return FORMATS[style].format(new Date(`${date}T00:00:00Z`));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
