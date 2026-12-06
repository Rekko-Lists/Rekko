import { useEffect, useState } from 'react';

/** 'off' when the user turned the decorations off; anything else means on. */
export const SEASONAL_PREF_KEY = 'rekko-seasonal-decor';
/** Testing aid: 'christmas' shows the layer outside the season. */
export const SEASONAL_FORCE_KEY = 'rekko-seasonal-force';

const CHANGE_EVENT = 'rekko:seasonal-change';

/** The whole month of December, in the visitor's local time. */
export function isChristmasSeason(date: Date = new Date()): boolean {
  return date.getMonth() === 11;
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function isSeasonalDecorEnabled(): boolean {
  return read(SEASONAL_PREF_KEY) !== 'off';
}

export function setSeasonalDecorEnabled(enabled: boolean): void {
  try {
    if (enabled) localStorage.removeItem(SEASONAL_PREF_KEY);
    else localStorage.setItem(SEASONAL_PREF_KEY, 'off');
  } catch {
    // The choice still applies to this tab through the event below.
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: enabled }));
}

function isForced(): boolean {
  if (read(SEASONAL_FORCE_KEY) === 'christmas') return true;
  return new URLSearchParams(window.location.search).get('season') === 'christmas';
}

/** Whether the Christmas layer should be on screen right now. */
export function shouldShowChristmas(): boolean {
  return isSeasonalDecorEnabled() && (isForced() || isChristmasSeason());
}

/** True while the Christmas layer is on: December (or forced) and not switched off. */
export function useChristmasActive(): boolean {
  const [enabled] = useSeasonalDecorPref();
  const [active, setActive] = useState(false);
  useEffect(() => {
    setActive(enabled && shouldShowChristmas());
  }, [enabled]);
  return active;
}

/** The user's preference, kept in sync across components and tabs. */
export function useSeasonalDecorPref(): [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabled] = useState(isSeasonalDecorEnabled);

  useEffect(() => {
    const sync = () => setEnabled(isSeasonalDecorEnabled());
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail;
      setEnabled(typeof detail === 'boolean' ? detail : isSeasonalDecorEnabled());
    };
    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onChange);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return [enabled, setSeasonalDecorEnabled];
}
