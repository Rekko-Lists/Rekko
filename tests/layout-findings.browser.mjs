import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');
const browser = await chromium.launch({ executablePath: process.env.BRAVE_PATH, headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', error => console.error(error));
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto('http://127.0.0.1:5198/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    const react = await import('/node_modules/.vite/deps/react.js');
    const React = react.default || react;
    const client = await import('/node_modules/.vite/deps/react-dom_client.js');
    const createRoot = client.createRoot || client.default.createRoot;
    const seoSource = await (await fetch('/src/components/seo/Seo.tsx')).text();
    const routerUrl = seoSource.match(/["'](\/node_modules\/\.vite\/deps\/react-router-dom\.js\?[^"']+)["']/)[1];
    const { MemoryRouter } = await import(routerUrl);
    const { default: Calendar } = await import('/src/components/ui/explore/ExploreWeeklyCalendar.tsx');
    const { default: Hero } = await import('/src/components/ui/anime-detail/HeroCard.tsx');
    const { default: Settings } = await import('/src/pages/Settings.tsx');
    const { useAuthStore } = await import('/src/store/useAuthStore.ts');
    const { authService } = await import('/src/lib/authService.ts');
    authService.getUserProfile = async () => ({ emailVerified: true });
    useAuthStore.setState({ user: { userId: 1, username: 'example', email: 'averylongsyntheticaddresswithoutspaces123456789@example.invalid', emailVerified: true } });
    document.body.innerHTML = '<div id="fixture"></div>';
    createRoot(document.getElementById('fixture')).render(React.createElement(MemoryRouter, null,
      React.createElement('div', { id: 'settings', style: { width: '320px' } }, React.createElement(Settings)),
      React.createElement('div', { id: 'calendar', style: { width: '532px' } }, React.createElement(Calendar, { animes: [] })),
      React.createElement('button', { id: 'before-hero' }, 'Before hero'),
      React.createElement(Hero, { name: 'Synthetic', watchState: null, onChangeState: () => {} })));
  });
  await page.setViewportSize({ width: 320, height: 900 });
  await page.getByText('Security & Login').click();
  for (const dark of [false, true]) {
    await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), dark);
    await page.setViewportSize({ width: 320, height: 900 });
    const email = await page.evaluate(() => {
      const row = [...document.querySelectorAll('#settings button')].find(b => b.textContent === 'Change').parentElement;
      const label = row.firstElementChild.getBoundingClientRect(), button = row.lastElementChild.getBoundingClientRect(), bounds = row.getBoundingClientRect();
      return { buttonRight: button.right, rowRight: bounds.right, labelRight: label.right, buttonLeft: button.left };
    });
    assert.ok(email.buttonRight <= email.rowRight && email.rowRight <= 320 && email.labelRight <= email.buttonLeft);
    const mobileCalendar = await page.evaluate(() => {
      const calendar = document.querySelector('#calendar');
      calendar.style.width = '320px';
      const grid = calendar.querySelector('article').parentElement;
      const titlesFit = [...grid.querySelectorAll('h4')].every(h => h.firstElementChild.getBoundingClientRect().right <= h.lastElementChild.getBoundingClientRect().left);
      const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      calendar.style.width = '532px';
      return { columns, titlesFit };
    });
    assert.deepEqual(mobileCalendar, { columns: 1, titlesFit: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    const dimensions = await page.evaluate(() => {
      const grid = document.querySelector('#calendar article').parentElement;
      const titles = [...grid.querySelectorAll('h4')].map(h => {
        const [day, count] = [...h.children].map(el => el.getBoundingClientRect());
        return { dayRight: day.right, countLeft: count.left };
      });
      return { columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length, titles };
    });
    console.log({ dark, email, mobileCalendar, ...dimensions });
    assert.equal(dimensions.columns, 2);
    assert.ok(dimensions.titles.every(t => t.dayRight <= t.countLeft));
    await page.locator('#before-hero').focus();
    await page.keyboard.press('Tab');
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[aria-label="Watch state"]')).opacity === '1');
    assert.equal(await page.locator('[aria-label="Watch state"]').evaluate(el => getComputedStyle(el).opacity), '1');
    assert.equal(await page.locator('[aria-label="Completed"]').evaluate(el => el.matches(':focus-visible')), true);
  }
} finally {
  await browser.close();
}
