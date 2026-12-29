import { test, expect } from './extension.ts';
import type { Page } from '@playwright/test';

const moths = (page: Page) => page.locator('butiki-app .moth');

/** The middle of everything drawn on the layer, and how much there is. The moths are few and small: what counts is the butiki. */
const drawn = (page: Page) => page.locator('butiki-app canvas').evaluate((canvas: HTMLCanvasElement) => {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height);
  let [count, x, y] = [0, 0, 0];
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) continue;
    count++;
    x += ((i - 3) / 4) % width;
    y += Math.floor((i - 3) / 4 / width);
  }
  return { count, x: x / count / (width / innerWidth), y: y / count / (height / innerHeight) };
});

test('it comes out, hunts a moth and eats it', async ({ page, open, click }) => {
  await open('app.html');
  await click();
  const moth = page.getByRole('button', { name: /^Picture with no description/ });
  await moth.press('Enter');
  await expect(moth).toBeVisible(); // it has to walk there first
  await expect(moth).toHaveCount(0, { timeout: 12_000 });
  await expect(page.getByRole('region', { name: 'Butiki' })).toContainText('1 of 2 eaten');
});

test('it follows the cursor on any page', async ({ page, open, click }) => {
  await open('clean.html');
  await click();
  for (const [x, y] of [[1000, 500], [300, 250]]) {
    await expect.poll(async () => {
      await page.mouse.move(x + Math.random() * 4, y);
      const at = await drawn(page);
      return Math.hypot(at.x - x, at.y - y);
    }, { timeout: 8000 }).toBeLessThan(330);
  }
});

test('with nothing to hunt it rests at the side of the window', async ({ page, open, click }) => {
  await open('clean.html');
  await click();
  await expect.poll(async () => {
    const { x, count } = await drawn(page);
    return count > 3000 && Math.min(x, 1440 - x) < 110;
  }, { timeout: 10_000 }).toBe(true);
});

test('Hold still finishes the hunt at once', async ({ page, open, click }) => {
  await open('app.html');
  await click();
  await expect(moths(page)).toHaveCount(2);
  await moths(page).first().press('Enter');
  await expect(page.getByRole('button', { name: 'Hold still' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Hold still' }).click();
  await expect(moths(page)).toHaveCount(1, { timeout: 500 });
});

for (const [width, height] of [[1440, 813], [360, 640]]) {
  test(`the card's buttons stand in tidy rows at ${width} by ${height}`, async ({ page, open, click }) => {
    await page.setViewportSize({ width, height });
    await open('app.html');
    await click();
    const shown = page.locator('butiki-app .buttons button:visible');
    /** The main button has a row to itself, and the others share one evenly. */
    const tidy = async (count: number) => {
      await expect(shown).toHaveCount(count);
      const row = (await page.locator('butiki-app .buttons').boundingBox())!;
      const [main, ...others] = await shown.evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
      expect(main.width).toBeCloseTo(row.width, 0);
      for (const other of others) {
        expect(other.top).toBe(others[0].top);
        expect(other.width).toBeCloseTo(others[0].width, 0);
      }
      expect(others.at(-1)!.right).toBeCloseTo(row.x + row.width, 0);
    };
    await tidy(3);
    await page.locator('main > button').evaluate((el) => el.remove());
    await tidy(4); // now there is “Check again” too
  });
}

test('“Hold still” shows whether it is on', async ({ page, open, click }) => {
  await open('app.html');
  await click();
  const still = page.getByRole('button', { name: 'Hold still' });
  const colour = () => still.evaluate((el) => getComputedStyle(el).backgroundColor);
  await expect(still).toBeVisible();
  const off = await colour();
  await still.click();
  expect(await colour()).not.toBe(off);
  await still.click();
  expect(await colour()).toBe(off);
});

test.describe('less motion', () => {
  test('it sits at the edge, also after scrolling', async ({ page, open, click }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open('odd.html');
    await click();
    await expect.poll(async () => (await drawn(page)).count).toBeGreaterThan(3000);
    const before = await page.locator('butiki-app canvas').evaluate((canvas: HTMLCanvasElement) => canvas.getContext('2d')!.getImageData(canvas.width * 0.9, 0, canvas.width * 0.1, canvas.height * 0.6).data.filter((_, i) => i % 4 === 3).reduce((sum, a) => sum + a, 0));
    expect(before).toBeGreaterThan(100_000);
    await page.evaluate(() => scrollTo(0, 1200));
    await page.waitForTimeout(200);
    const after = await page.locator('butiki-app canvas').evaluate((canvas: HTMLCanvasElement) => canvas.getContext('2d')!.getImageData(canvas.width * 0.9, 0, canvas.width * 0.1, canvas.height * 0.6).data.filter((_, i) => i % 4 === 3).reduce((sum, a) => sum + a, 0));
    expect(Math.abs(after / before - 1)).toBeLessThan(0.02);
  });
});

test.describe('a browser that can’t draw with the graphics card', () => {
  test.use({ flags: ['--disable-3d-apis'] });
  test('shows a still butiki, and the bugs all the same', async ({ page, open, click }) => {
    await open('app.html');
    await click();
    await expect(moths(page)).toHaveCount(2);
    await expect.poll(async () => (await drawn(page)).count).toBeGreaterThan(3000);
    await moths(page).first().press('Enter');
    await expect(page.getByRole('region', { name: 'Butiki' })).toContainText('1 of 2 eaten');
    await expect(page.getByRole('button', { name: 'Hold still' })).toBeHidden();
  });
});
