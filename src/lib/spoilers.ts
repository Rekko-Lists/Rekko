import api from '@/lib/api';

// Posts the reader chose to uncover, remembered for the tab's lifetime so a
// post opened from the feed is not covered again on its own page.
const KEY = 'rekko-revealed-spoilers';

function load(): Set<string> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

export function isRevealed(postId: string | number): boolean {
  return load().has(String(postId));
}

export function rememberRevealed(postId: string | number): void {
  const ids = load();
  ids.add(String(postId));
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...ids].slice(-200)));
  } catch {
    // Private mode: the post simply covers itself again next time.
  }
}

export async function setPostSpoiler(postId: string | number, spoiler: boolean): Promise<void> {
  await api.patch(`/post/${postId}/spoiler`, { spoiler });
}
