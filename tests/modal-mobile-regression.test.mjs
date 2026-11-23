import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const crop = await readFile(new URL('../src/components/ui/profile/ImageUploadModal.tsx', import.meta.url), 'utf8');
const editor = await readFile(new URL('../src/components/ui/list/ListEditModal.tsx', import.meta.url), 'utf8');

test('crop measures its available width and retains the crop aspect ratio', () => {
  assert.match(crop, /ResizeObserver/);
  assert.match(crop, /aspectRatio/);
  assert.match(crop, /cropW \* scaleX/);
  assert.match(crop, /cropH \* scaleY/);
});

test('editor footer wraps on narrow screens and reports failed operations', () => {
  assert.match(editor, /footer:\s*'[^']*flex-wrap/);
  assert.match(editor, /deleteConfirm:\s*'[^']*flex-wrap/);
  assert.match(editor, /role="alert"/);
  assert.match(editor, /catch\s*\(/);
});
