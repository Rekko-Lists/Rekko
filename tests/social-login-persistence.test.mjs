import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function storage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
}

function setup({ redirectToken = null, code = null } = {}) {
  const localStorage = storage();
  const sessionStorage = storage();
  const effects = [];
  const states = [];
  let stateIndex = 0;
  const react = {
    useState(initial) {
      const index = stateIndex++;
      states[index] ??= initial;
      return [states[index], value => { states[index] = value; }];
    },
    useEffect: effect => effects.push(effect),
    useRef: value => ({ current: value }),
  };
  const jsx = (type, props) => ({ type, props: props ?? {} });
  const tokens = { accessToken: 'access', refreshToken: 'refresh' };
  const user = { userId: 1, email: 'test@example.com', username: 'test', emailVerified: true };
  const modules = {
    react,
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-router-dom': {
      useNavigate: () => () => {},
      useSearchParams: () => [new URLSearchParams(code ? { code } : {})],
      Link: 'a',
    },
    '@/lib/authService': { authService: {
      login: async () => tokens,
      loginWithGoogle: async () => tokens,
      loginWithDiscord: async () => tokens,
      getMe: async () => user,
    } },
    '@/lib/firebase': {
      signInWithGoogle: async () => 'google-token',
      signInWithGoogleRedirect: async () => {},
      getGoogleRedirectResult: async () => redirectToken,
    },
    '@/lib/apiErrors': { extractApiError: () => 'error' },
    '@/lib/logger': { logger: { info() {}, error() {} } },
    '@/components/seo/pages': { seoPages: { login: {}, register: {}, discordCallback: {} } },
    '@/lib/jwt': { decodeAccessToken: () => ({}) },
    '@/lib/theme': { applyTheme() {} },
    zustand: { create: () => initializer => {
      const state = initializer(() => {});
      return () => state;
    } },
  };
  function load(path) {
    const source = readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
    const compiled = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText.replaceAll('import.meta.env', '{}');
    const exports = {};
    const require = name => modules[name] ?? { default: name };
    vm.runInNewContext(compiled, { exports, require, localStorage, sessionStorage, URLSearchParams });
    return exports;
  }
  modules['@/lib/tokenStorage'] = load('lib/tokenStorage.ts');
  modules['@/store/useAuthStore'] = load('store/useAuthStore.ts');
  return {
    localStorage, sessionStorage, effects,
    render(path) {
      stateIndex = 0;
      return load(path).default();
    },
  };
}

function find(element, predicate) {
  if (!element || typeof element !== 'object') return null;
  if (predicate(element)) return element;
  const children = element.props?.children;
  for (const child of Array.isArray(children) ? children : [children]) {
    const found = find(child, predicate);
    if (found) return found;
  }
  return null;
}

async function flush() {
  await new Promise(resolve => setImmediate(resolve));
}

for (const remember of [false, true]) {
  test(`Google popup persists refresh token with checkbox ${remember}`, async () => {
    const app = setup();
    let tree = app.render('pages/Login.tsx');
    if (remember) {
      find(tree, node => node.type === 'input' && node.props.type === 'checkbox')
        .props.onChange({ target: { checked: true } });
      tree = app.render('pages/Login.tsx');
    }
    await find(tree, node => node.type === 'button' && node.props.children?.includes('Login with Google'))
      .props.onClick();
    assert.equal(app.localStorage.getItem('rekko-refresh'), 'refresh');
    assert.equal(app.sessionStorage.getItem('rekko-refresh'), null);
  });
}

test('Google redirect persists refresh token', async () => {
  const app = setup({ redirectToken: 'google-token' });
  app.render('pages/Login.tsx');
  app.effects[0]();
  await flush();
  assert.equal(app.localStorage.getItem('rekko-refresh'), 'refresh');
  assert.equal(app.sessionStorage.getItem('rekko-refresh'), null);
});

test('Google registration persists refresh token', async () => {
  const app = setup();
  const tree = app.render('pages/Register.tsx');
  await find(tree, node => node.type === 'button' && node.props.children?.includes('Sign up with Google'))
    .props.onClick();
  assert.equal(app.localStorage.getItem('rekko-refresh'), 'refresh');
  assert.equal(app.sessionStorage.getItem('rekko-refresh'), null);
});

test('Discord callback persists refresh token', async () => {
  const app = setup({ code: 'discord-code' });
  app.render('pages/DiscordCallback.tsx');
  app.effects[0]();
  await flush();
  assert.equal(app.localStorage.getItem('rekko-refresh'), 'refresh');
  assert.equal(app.sessionStorage.getItem('rekko-refresh'), null);
});

for (const remember of [false, true]) {
  test(`local login follows checkbox ${remember}`, async () => {
    const app = setup();
    let tree = app.render('pages/Login.tsx');
    if (remember) {
      find(tree, node => node.type === 'input' && node.props.type === 'checkbox')
        .props.onChange({ target: { checked: true } });
      tree = app.render('pages/Login.tsx');
    }
    await find(tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} });
    assert.equal(app.localStorage.getItem('rekko-refresh'), remember ? 'refresh' : null);
    assert.equal(app.sessionStorage.getItem('rekko-refresh'), remember ? null : 'refresh');
  });
}
