/* UTILS */
import { test, expect } from './extension.ts';

/* TYPES */
import type { Page } from '@playwright/test';

const moths = (page: Page) => page.getByRole('button', { name: /Send the butiki\.$/ });

test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('the shop has five bugs, and axe-core is sure of each', async ({ page }) => {
    await page.goto('http://demo.test/index.html');
    await expect(moths(page)).toHaveCount(5);
    const names = await moths(page).evaluateAll((all) =>
        all.map((moth) => moth.ariaLabel!.split('.')[0]).sort(),
    );
    expect(names).toEqual([
        'Button with no name',
        'Field with no label',
        'Picture with no description',
        'Too faint to read',
        'Too small to tap',
    ]);
    await expect(page.getByRole('region', { name: 'Butiki' })).toContainText('5 kinds of bugs');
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

test('when a check fails, it says so, logs why, and can be tried again', async ({ page }) => {
    const logged: string[] = [];
    page.on('console', (message) => logged.push(`${message.type()}: ${message.text()}`));
    await page.goto('http://demo.test/index.html');
    await expect(moths(page)).toHaveCount(5);
    // The next one to read the page trips, once.
    await page.evaluate(() =>
        Object.defineProperty(document.body, 'childNodes', {
            configurable: true,
            get() {
                Reflect.deleteProperty(document.body, 'childNodes');
                throw new Error('Broken on purpose');
            },
        }),
    );
    await page.getByRole('button', { name: 'Start again' }).click();
    await expect(page.getByRole('heading', { name: 'The butiki tripped' })).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('The butiki tripped');
    await expect(page.getByText('Broken on purpose')).toHaveCount(0);
    expect(logged.join('\n')).toMatch(/^error: .*Broken on purpose/m);
    await page.getByRole('button', { name: 'Check again' }).click();
    await expect(moths(page)).toHaveCount(5);
    await expect(page.getByRole('alert')).toHaveCount(0);
});

test('on a phone the card is small, and never lies on the bug', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('http://demo.test/index.html');
    const card = page.getByRole('region', { name: 'Butiki' });
    for (const [bug, at] of [
        [/^Too faint/, '.faint'],
        [/^Field/, 'input'],
        [/^Picture/, 'img:not([alt])'],
        [/^Button/, '.bag'],
    ] as const) {
        await page.getByRole('button', { name: bug }).press('Enter');
        await expect(card).toContainText(/Checked again|Nothing was changed/);
        const [over, under] = [
            (await card.boundingBox())!,
            (await page.locator(at).boundingBox())!,
        ];
        expect(over.height).toBeLessThan(370);
        expect(
            under.y + under.height <= over.y || under.y >= over.y + over.height,
            `${at} is at ${under.y}, the card from ${over.y} to ${over.y + over.height}`,
        ).toBe(true);
    }
});

for (const [width, height] of [
    [1440, 813],
    [1280, 720],
    [392, 760],
    [360, 640],
]) {
    test(`nothing is cut at ${width} by ${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto('http://demo.test/index.html');
        await expect(moths(page)).toHaveCount(5);
        // A wide font: other computers have other ones to fall back on when ours can't be loaded.
        await page.addStyleTag({ content: 'body { font-family: Verdana, "DejaVu Sans" }' });
        const cut = await page
            .locator('body :is(a, button, p, h1, input, img)')
            .evaluateAll((all) =>
                all
                    .map((element) => ({
                        what: element.textContent || element.tagName,
                        box: element.getBoundingClientRect(),
                    }))
                    .filter(({ box }) => box.left < 0 || box.right > innerWidth)
                    .map(({ what }) => what),
            );
        expect(cut).toEqual([]);
        expect(
            await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        ).toBeLessThanOrEqual(0);
    });
}

test('the first Tab leads past the banner, straight to the shop', async ({ page }) => {
    await page.goto('http://demo.test/index.html');
    const skip = page.getByRole('link', { name: 'Skip to the shop' });
    await expect(skip).not.toBeInViewport();
    await page.keyboard.press('Tab');
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
});

test('the text grows with the size someone set in the browser', async ({ page }) => {
    const browser_settings = await page.context().newCDPSession(page);
    await browser_settings.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
    await page.goto('http://demo.test/index.html');
    await expect(page.getByText('Lamps for small rooms')).toHaveCSS('font-size', '52px');
    await expect(page.getByRole('button', { name: 'Start again' })).toHaveCSS('font-size', '32px');
    // Also on a small phone it all stays in the window.
    await page.setViewportSize({ width: 360, height: 640 });
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBe(360);
});
