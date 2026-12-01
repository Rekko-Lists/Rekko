import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE_PATH);
const browser = await chromium.launch({ executablePath: process.env.BRAVE_PATH, headless: true });
try {
  const page = await browser.newPage();
  const url = 'http://127.0.0.1:5299/tests/list-partial.fixture.html';
  const calls = async () => page.evaluate(() => window.testCalls);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`${url}?unrated`);
  const stars = page.getByRole('button', { name: /^Rate \d+ out of 10$/ });
  assert.equal(await stars.count(), 10);
  const boxes = await stars.evaluateAll(elements => elements.map(el => {
    const { x, y, width, height, right } = el.getBoundingClientRect();
    return { x, y, width, height, right };
  }));
  assert.ok(boxes.every(box => box.width >= 44 && box.height >= 44 && box.x >= 0 && box.right <= 320));
  assert.equal(new Set(boxes.map(box => box.y)).size, 2);
  assert.equal(boxes.slice(0, 5).every(box => box.y === boxes[0].y), true);
  assert.equal(boxes.slice(5).every(box => box.y === boxes[5].y), true);
  assert.equal(await page.getByText('Not rated').count(), 1);
  await stars.nth(9).focus();
  await page.keyboard.press('Enter');
  assert.equal(await stars.nth(9).getAttribute('aria-pressed'), 'true');
  assert.equal(await page.getByText('10/10').count(), 1);
  await page.getByRole('button', { name: 'Clear rating' }).click();
  assert.equal(await stars.nth(9).getAttribute('aria-pressed'), 'false');
  assert.equal(await page.getByText('Not rated').count(), 1);
  assert.equal(await page.getByLabel('Episodes watched', { exact: true }).count(), 1);
  const decrement = page.getByRole('button', { name: 'Decrease episodes watched' });
  const increment = page.getByRole('button', { name: 'Increase episodes watched' });
  const episodes = page.getByLabel('Episodes watched', { exact: true });
  for (const button of [decrement, increment]) {
    const box = await button.boundingBox();
    assert.ok(box.width >= 44 && box.height >= 44 && box.x >= 0 && box.x + box.width <= 320);
  }
  await episodes.fill('0');
  assert.equal(await decrement.isDisabled(), true);
  await increment.focus();
  await page.keyboard.press('Enter');
  assert.equal(await episodes.inputValue(), '1');
  await episodes.fill('999');
  assert.equal(await increment.isDisabled(), true);
  await decrement.focus();
  await page.keyboard.press('Space');
  assert.equal(Number(await episodes.inputValue()), Number(await episodes.getAttribute('max')) - 1);
  await episodes.fill('2');
  await increment.click();
  assert.equal(await episodes.inputValue(), '3');
  const incBox = await increment.boundingBox();
  await page.mouse.move(incBox.x + 10, incBox.y + 10);
  await page.mouse.down();
  await page.waitForTimeout(750);
  const held = Number(await episodes.inputValue());
  assert.ok(held > 4, `hold should repeat, got ${held}`);
  await page.mouse.up();
  const released = Number(await episodes.inputValue());
  assert.ok(released === held || released === held + 1);
  await page.waitForTimeout(250);
  assert.equal(Number(await episodes.inputValue()), released);
  await episodes.fill('11');
  await page.mouse.down();
  await page.waitForTimeout(800);
  assert.equal(await episodes.inputValue(), '12');
  await page.mouse.up();
  await episodes.fill('2');
  const decBox = await decrement.boundingBox();
  await page.mouse.move(decBox.x + 10, decBox.y + 10);
  await page.mouse.down();
  await decrement.dispatchEvent('pointercancel', { pointerId: 1, pointerType: 'mouse', isPrimary: true });
  await page.waitForTimeout(700);
  assert.equal(await episodes.inputValue(), '2');
  await page.mouse.up();
  assert.equal(await page.getByRole('dialog').evaluate(el => el.scrollWidth <= el.clientWidth), true);
  if (process.env.LIST_EDITOR_SCREENSHOTS) await page.getByRole('dialog').screenshot({ path: '../.models-data/list-editor-320.png' });
  await page.setViewportSize({ width: 1280, height: 800 });
  const starBox = await stars.first().boundingBox();
  const clearBox = await page.getByRole('button', { name: 'Clear rating' }).boundingBox();
  assert.ok(clearBox.x >= starBox.x + 220 && clearBox.y < starBox.y + 88);
  const ratingBox = await page.getByText('Not rated').boundingBox();
  assert.ok(ratingBox.y < clearBox.y && ratingBox.x >= starBox.x + 220);
  if (process.env.LIST_EDITOR_SCREENSHOTS) await page.getByRole('dialog').screenshot({ path: '../.models-data/list-editor-1280.png' });
  await page.setViewportSize({ width: 320, height: 800 });
  assert.equal(await page.getByRole('button', { name: 'Save changes' }).count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Remove', exact: true }).count(), 1);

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
