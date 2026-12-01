import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');
const browser = await chromium.launch({ executablePath: process.env.BRAVE_PATH, headless: true });
try {
  for (const width of [320, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    await page.goto('http://127.0.0.1:5347/tests/episode-save.fixture.html');
    const save = page.getByRole('button', { name: 'Save', exact: true });
    await save.waitFor();
    assert.equal(await save.isDisabled(), true);
    await page.locator('input').fill('7');
    await page.locator('select').selectOption('8');
    assert.equal(await page.locator('output').textContent(), '6:0');
    const boxes = await Promise.all([page.locator('input').locator('..').boundingBox(), page.locator('select').locator('..').boundingBox(), save.boundingBox()]);
    assert.ok(boxes.every(box => Math.abs(box.y - boxes[0].y) < 1));
    assert.ok(boxes[0].x + boxes[0].width <= boxes[1].x && boxes[1].x + boxes[1].width <= boxes[2].x);
    assert.ok(boxes[2].x + boxes[2].width <= boxes[0].x + 209);
    await page.getByRole('button', { name: 'Toggle failure' }).click();
    await save.click();
    await page.getByRole('alert').waitFor();
    assert.equal(await page.locator('output').textContent(), '7:0');
    assert.equal(await save.isEnabled(), true);
    await page.getByRole('button', { name: 'Toggle failure' }).click();
    await save.click();
    await page.waitForFunction(() => document.querySelector('output')?.textContent === '7:8');
    assert.equal(await save.isDisabled(), true);
    await page.close();
  }
  console.log('Episode and rating save: layout, partial failure and retry passed');
} finally {
  await browser.close();
}
