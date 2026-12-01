import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('OAuth registration does not log tokens or credential-bearing errors', () => {
  const source = readFileSync(new URL('../src/pages/Register.tsx', import.meta.url), 'utf8');
  const handler = source.split('async function handleGoogleLogin()')[1].split('async function handleDiscordLogin()')[0];
  assert.doesNotMatch(handler, /\b(?:console|logger)\s*\./);
});

test('OAuth login and token refresh do not log raw errors', () => {
  for (const file of ['../src/pages/Login.tsx', '../src/lib/api.ts']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /logger\.error\([^;\n]*,\s*(?:err|refreshErr)\s*\)/);
  }
});
