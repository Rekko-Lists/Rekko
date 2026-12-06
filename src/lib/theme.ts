export function applyTheme(dark: boolean): void {
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.dataset.theme = dark ? 'rekkoDark' : 'rekko';
  try {
    localStorage.setItem('rekko-theme', dark ? 'dark' : 'light');
  } catch {
    // Theme remains active for this session if storage is unavailable.
  }
}

const CHOICE_KEY = 'rekko-theme-choice';

/** True once the person has picked a theme themself on this device (Settings). */
function hasChosenTheme(): boolean {
  try {
    return localStorage.getItem(CHOICE_KEY) === '1';
  } catch {
    return false;
  }
}

function systemPrefersDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/**
 * Theme coming from the account. Dark is always honoured; light only wins
 * over a phone or computer set to dark once the person has chosen it here,
 * because an account that never touched the setting also says "light".
 */
export function applyAccountTheme(accountDark: boolean): void {
  applyTheme(accountDark || (!hasChosenTheme() && systemPrefersDark()));
}

export async function saveTheme(
  dark: boolean,
  saveRemote: (dark: boolean) => Promise<unknown>,
): Promise<void> {
  const previous = document.documentElement.classList.contains('dark');
  applyTheme(dark);
  try {
    localStorage.setItem(CHOICE_KEY, '1');
  } catch {
    // Without storage the choice still holds for this session.
  }
  try {
    await saveRemote(dark);
  } catch (error) {
    applyTheme(previous);
    throw error;
  }
}
