import { test, expect } from './extension.ts';
import type { Page } from '@playwright/test';

const moths = (page: Page) => page.locator('butiki-app .moth');

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('the shop has five bugs, and axe-core is sure of each', async ({ page }) => {
  await page.goto('http://demo.test/index.html');
  await expect(moths(page)).toHaveCount(5);
  const names = await moths(page).evaluateAll((all) => all.map((moth) => moth.ariaLabel!.split('.')[0]).sort());
  expect(names).toEqual(['Button with no name', 'Field with no label', 'Picture with no description', 'Too faint to read', 'Too small to tap']);
  await expect(page.locator('butiki-app .count')).toContainText('5 kinds of bugs on this page');
});

test('it can be started again', async ({ page }) => {
  await page.goto('http://demo.test/index.html');
  const start = page.getByRole('button', { name: 'Start again' });
  await moths(page).first().press('Enter');
  await expect(moths(page)).toHaveCount(4);
  await start.click();
  await expect(moths(page)).toHaveCount(5);
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('butiki-app')).toHaveCount(0);
  await start.click();
  await expect(moths(page)).toHaveCount(5);
});

test('when a check fails, it can be tried again', async ({ page }) => {
  await page.goto('http://demo.test/index.html');
  await expect(moths(page)).toHaveCount(5);
  // The next one to read the page trips, once.
  await page.evaluate(() => Object.defineProperty(document.body, 'childNodes', { configurable: true, get() { delete (document.body as Partial<HTMLElement>).childNodes; throw new Error('Broken on purpose'); } }));
  await page.getByRole('button', { name: 'Start again' }).click();
  await expect(page.getByRole('heading', { name: 'The butiki tripped' })).toBeVisible();
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect(moths(page)).toHaveCount(5);
});

test('on a phone the card is small, and never lies on the bug', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('http://demo.test/index.html');
  const card = page.getByRole('region', { name: 'Butiki' });
  for (const [bug, at] of [[/^Too faint/, '.faint'], [/^Field/, 'input'], [/^Picture/, 'img:not([alt])'], [/^Button/, '.bag']] as const) {
    await page.getByRole('button', { name: bug }).press('Enter');
    await expect(card).toContainText(/Checked again|Nothing was changed/);
    const [a, b] = [(await card.boundingBox())!, (await page.locator(at).boundingBox())!];
    expect(a.height).toBeLessThan(370);
    expect(b.y + b.height <= a.y || b.y >= a.y + a.height, `${at} is at ${b.y}, the card from ${a.y} to ${a.y + a.height}`).toBe(true);
  }
});

for (const [width, height] of [[1440, 813], [1280, 720], [392, 760], [360, 640]]) {
  test(`nothing is cut at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('http://demo.test/index.html');
    await expect(moths(page)).toHaveCount(5);
    // A wide font: other computers have other ones to fall back on when ours can't be loaded.
    await page.addStyleTag({ content: 'body { font-family: Verdana, "DejaVu Sans" }' });
    const cut = await page.locator('body :is(a, button, p, h1, input, img)').evaluateAll((all) => all
      .map((el) => ({ what: el.textContent || el.tagName, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.left < 0 || box.right > innerWidth)
      .map(({ what }) => what));
    expect(cut).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
