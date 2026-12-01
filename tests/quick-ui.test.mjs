import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('filter sections start closed and expose their state', () => {
  const source = read('components/ui/filter/AdvancedFilterPanel.tsx');
  assert.match(source, /genre: false, episodes: false, rating: false, type: false, season: false/);
  assert.match(source, /aria-expanded=\{open\}/);
});

test('post share displays copied confirmation in feed and detail', () => {
  for (const file of ['components/ui/feed/PostCard.tsx', 'pages/PostDetail.tsx']) {
    const source = read(file);
    assert.match(source, /Copied/);
    assert.match(source, /role="status"/);
  }
});

test('profile and settings align desktop controls to header margins', () => {
  assert.match(read('pages/Profile.tsx'), /xl:right-\[6%\]/);
  assert.match(read('pages/Settings.tsx'), /lg:ml-\[6%\]/);
});
