import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');
const browser = await chromium.launch({ executablePath: process.env.BRAVE_PATH, headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 900 } });
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto('http://127.0.0.1:5198/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    const react = await import('/node_modules/.vite/deps/react.js');
    const React = react.default || react;
    const client = await import('/node_modules/.vite/deps/react-dom_client.js');
    const createRoot = client.createRoot || client.default.createRoot;
    const seoSource = await (await fetch('/src/components/seo/Seo.tsx')).text();
    const routerUrl = seoSource.match(/["'](\/node_modules\/\.vite\/deps\/react-router-dom\.js\?[^"']+)["']/)[1];
    const { MemoryRouter, Routes, Route } = await import(routerUrl);
    const { default: Profile } = await import('/src/pages/Profile.tsx');
    const { useAuthStore } = await import('/src/store/useAuthStore.ts');
    const { authService } = await import('/src/lib/authService.ts');
    authService.getPublicProfile = async () => ({ username: 'example' });
    useAuthStore.setState({ user: { userId: 1, username: 'example' } });
    document.body.innerHTML = '<div id="fixture"></div>';
    createRoot(document.getElementById('fixture')).render(
      React.createElement(MemoryRouter, { initialEntries: ['/profile/example'] },
        React.createElement(Routes, null,
          React.createElement(Route, { path: '/profile/:username', element: React.createElement(Profile) }))));
  });
  const background = page.getByRole('button', { name: 'Background', exact: true });
  await background.waitFor();
  for (const width of [320, 390, 768, 1023, 1024, 1440]) {
    for (const dark of [false, true]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(value => document.documentElement.classList.toggle('dark', value), dark);
      const bounds = await page.evaluate(() => {
        const bg = [...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Background');
        const banner = document.querySelector('.bg-gradient-banner button');
        const a = bg.getBoundingClientRect(), b = banner.getBoundingClientRect();
        return { a: a.toJSON(), b: b.toJSON() };
      });
      assert.ok(bounds.a.right <= bounds.b.left || bounds.b.right <= bounds.a.left ||
        bounds.a.bottom <= bounds.b.top || bounds.b.bottom <= bounds.a.top,
      `Controls overlap at ${width}px, dark=${dark}: ${JSON.stringify(bounds)}`);
      const banner = page.getByRole('button', { name: 'Edit banner', exact: true });
      await banner.click();
      await page.getByText('Upload Banner Image').waitFor();
      await page.getByRole('button', { name: 'Cancel' }).click();
      await background.click();
      await page.getByText('Upload Background Image').waitFor();
      await page.getByRole('button', { name: 'Cancel' }).click();
    }
  }
} finally {
  await browser.close();
}
