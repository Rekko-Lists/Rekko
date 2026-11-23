import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('security email can wrap without pushing the change button out', async () => {
  const settings = await source('pages/Settings.tsx');
  assert.match(settings, /min-w-0 break-all[^"]*".*user\?\.email/s);
  assert.match(settings, /changeBtn:.*shrink-0/);
});

test('weekly calendar columns adapt to available container width', async () => {
  const calendar = await source('components/ui/explore/ExploreWeeklyCalendar.tsx');
  assert.match(calendar, /grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,180px\),1fr\)\)/);
  assert.doesNotMatch(calendar, /lg:grid-cols-4/);
});

test('watch states become visible when a keyboard user focuses within them', async () => {
  const hero = await source('components/ui/anime-detail/HeroCard.tsx');
  assert.match(hero, /overlay:.*focus-within:opacity-100/);
  assert.match(hero, /stateBtn:.*focus-visible:/);
});
