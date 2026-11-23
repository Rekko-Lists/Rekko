import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE_PATH);
const browser = await chromium.launch({ executablePath: process.env.BRAVE_PATH, headless: true });
try {
  const page = await browser.newPage();
  const url = 'http://127.0.0.1:5299/tests/list-partial.fixture.html';
  const calls = async () => page.evaluate(() => window.testCalls);
  await page.goto(url);
  await page.getByRole('button', { name: 'Completed', exact: true }).click();
  await page.getByRole('button', { name: 'Rate 5 out of 10' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByRole('alert').waitFor();
  await page.getByRole('button', { name: 'Watching', exact: true }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  assert.deepEqual(await calls(), ['state:COMPLETED:1', 'rating:5', 'state:WATCHING:1', 'rating:5']);

  await page.goto(url);
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, remove' }).click();
  await page.getByRole('alert').waitFor();
  assert.deepEqual(await calls(), ['delete-rating', 'delete-watch']);
  assert.equal(JSON.parse(await page.locator('#entry').textContent()).userRate, null);
  assert.match(await page.getByRole('alert').textContent(), /Rating removed/);
  await page.getByRole('button', { name: 'Yes, remove' }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  assert.deepEqual(await calls(), ['delete-rating', 'delete-watch', 'delete-watch']);

  await page.goto(`${url}?fail-rating-delete`);
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, remove' }).click();
  await page.getByRole('alert').waitFor();
  assert.deepEqual(await calls(), ['delete-rating']);
  assert.equal(JSON.parse(await page.locator('#entry').textContent()).userRate, 4);

  await page.goto(`${url}?unrated`);
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, remove' }).click();
  await page.getByRole('alert').waitFor();
  assert.deepEqual(await calls(), ['delete-watch']);

  await page.goto(`${url}?real-hook`);
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, remove' }).click();
  await page.getByRole('alert').waitFor();
  assert.deepEqual(await calls(), ['delete-rating']);
  await page.getByRole('button', { name: 'Yes, remove' }).click();
  await page.waitForFunction(() => window.testCalls.length === 3);
  assert.deepEqual(await calls(), ['delete-rating', 'delete-rating', 'delete-watch']);
  assert.match(await page.getByRole('alert').textContent(), /Rating removed/);

  for (const scenario of ['before-mutation', 'other-404']) {
    await page.goto(`${url}?real-hook&${scenario}`);
    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    await page.getByRole('button', { name: 'Yes, remove' }).click();
    await page.getByRole('alert').waitFor();
    await page.getByRole('button', { name: 'Yes, remove' }).click();
    await page.waitForFunction(() => window.testCalls.length === 2);
    assert.deepEqual(await calls(), ['delete-rating', 'delete-rating']);
  }
  await page.goto(`${url}?real-watch&unrated`);
  await page.waitForFunction(() => document.querySelector('#hook-entries').textContent.includes('"malId":1'));
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, remove' }).click();
  await page.getByRole('alert').waitFor();
  assert.equal(JSON.parse(await page.locator('#hook-entries').textContent()).length, 1);
  await page.getByRole('button', { name: 'Yes, remove' }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached', timeout: 4000 });
  assert.deepEqual(await calls(), ['delete-watch', 'delete-watch']);
  assert.deepEqual(JSON.parse(await page.locator('#hook-entries').textContent()), []);

  for (const scenario of ['before-mutation', 'other-404', 'wrong-code']) {
    await page.goto(`${url}?real-watch&unrated&${scenario}`);
    await page.waitForFunction(() => document.querySelector('#hook-entries').textContent.includes('"malId":1'));
    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    await page.getByRole('button', { name: 'Yes, remove' }).click();
    await page.getByRole('alert').waitFor();
    await page.getByRole('button', { name: 'Yes, remove' }).click();
    await page.waitForFunction(() => window.testCalls.length === 2);
    await page.getByRole('alert').waitFor();
    assert.deepEqual(await calls(), ['delete-watch', 'delete-watch']);
    assert.equal(JSON.parse(await page.locator('#hook-entries').textContent()).length, 1);
  }
  console.log('Partial-save and partial-delete browser regressions passed');
} finally {
  await browser.close();
}
