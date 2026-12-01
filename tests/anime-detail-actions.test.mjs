import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(path, modules) {
  const source = readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: name => modules[name] ?? { default: name }, AbortController });
  return exports;
}

test('authentication follows the store immediately even while anime is loading', () => {
  let user = null;
  let savedState;
  const modules = {
    react: {
      useState: initial => [savedState ??= initial, value => { savedState = typeof value === 'function' ? value(savedState) : value; }],
      useEffect: effect => effect(),
      useCallback: fn => fn,
    },
    '@/store/useAuthStore': { useAuthStore: selector => selector({ user }) },
  };
  const { useAnimeUserActions } = load('hooks/useAnimeUserActions.ts', modules);
  assert.equal(useAnimeUserActions(null).isAuthenticated, false);
  user = { id: 1 };
  assert.equal(useAnimeUserActions(null).isAuthenticated, true);
  user = null;
  assert.equal(useAnimeUserActions(null).isAuthenticated, false);
});

test('authentication transitions resynchronize local actions from the anime snapshot', async () => {
  let user = { id: 1 };
  let savedState;
  let previousDeps;
  let pendingEffect;
  const modules = {
    react: {
      useState: initial => [savedState ??= initial, value => { savedState = typeof value === 'function' ? value(savedState) : value; }],
      useEffect: (effect, deps) => {
        if (!previousDeps || deps.some((dep, index) => !Object.is(dep, previousDeps[index]))) {
          pendingEffect = effect;
          previousDeps = deps;
        }
      },
      useCallback: fn => fn,
    },
    '@/store/useAuthStore': { useAuthStore: selector => selector({ user }) },
    '@/lib/animeService': { setRating: async () => {} },
  };
  const { useAnimeUserActions } = load('hooks/useAnimeUserActions.ts', modules);
  const anime = { malId: 1, userRating: 2 };
  const render = () => useAnimeUserActions(anime);
  const flushEffect = () => { const effect = pendingEffect; pendingEffect = undefined; effect?.(); };
  render();
  flushEffect();
  await render().setRating(8);
  assert.equal(render().rating, 8);
  user = null;
  assert.equal(render().isAuthenticated, false);
  flushEffect();
  assert.equal(render().rating, 2);
  user = { id: 2 };
  assert.equal(render().isAuthenticated, true);
  flushEffect();
  assert.equal(render().rating, 2);
});

test('failed watch-state save rolls back and exposes an action error', async () => {
  let savedState;
  let initialized = false;
  const modules = {
    react: {
      useState: initial => [savedState ??= initial, value => { savedState = typeof value === 'function' ? value(savedState) : value; }],
      useEffect: effect => { if (!initialized) { initialized = true; effect(); } },
      useCallback: fn => fn,
    },
    '@/store/useAuthStore': { useAuthStore: selector => selector({ user: { id: 1 } }) },
    '@/lib/animeService': { setWatchState: async () => { throw new Error('private'); } },
    '@/lib/apiErrors': { extractApiError: () => 'request failed' },
  };
  const { useAnimeUserActions } = load('hooks/useAnimeUserActions.ts', modules);
  const anime = { malId: 1, inListCount: 4 };
  useAnimeUserActions(anime);
  await useAnimeUserActions(anime).setWatchState('watching');
  const result = useAnimeUserActions(anime);
  assert.equal(result.watchState, null);
  assert.equal(result.inListCount, 4);
  assert.equal(result.error, 'request failed');
});

test('anime detail exposes an accessible generic action error without backend details', () => {
  const jsx = (type, props) => ({ type, props: props ?? {} });
  const modules = {
    react: { useState: initial => [initial, () => {}], useEffect: () => {} },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-router-dom': { useNavigate: () => () => {}, useParams: () => ({ malId: '1' }) },
    '@/hooks/useAnimeDetail': { useAnimeDetail: () => ({ anime: { name: 'Test', malId: 1 }, loading: false }) },
    '@/hooks/useAnimeUserActions': { useAnimeUserActions: () => ({ error: 'secret backend details', isAuthenticated: true }) },
    '@/hooks/useAnimePosts': { useAnimePosts: () => ({ posts: [] }) },
    '@/hooks/useSimilarAnimes': { useSimilarAnimes: () => ({ animes: [] }) },
    '@/hooks/useRecommendedAnimes': { useRecommendedAnimes: () => ({ animes: [] }) },
    '@/hooks/useRelatedAnimes': { useRelatedAnimes: () => ({ relations: [] }) },
    '@/components/seo/jsonLd': { absoluteUrl: x => x, pageJsonLd: () => ({}) },
  };
  const tree = load('pages/AnimeDetail.tsx', modules).default();
  function find(node) {
    if (!node || typeof node !== 'object') return null;
    if (node.props?.role === 'alert') return node;
    const children = node.props?.children;
    for (const child of Array.isArray(children) ? children : [children]) {
      const found = find(child);
      if (found) return found;
    }
    return null;
  }
  const alert = find(tree);
  assert.ok(alert, 'action error should be announced');
  assert.match(JSON.stringify(alert.props.children), /could not|failed|unable/i);
  assert.doesNotMatch(JSON.stringify(alert.props.children), /secret backend details/);
});
