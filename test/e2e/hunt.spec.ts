/* UTILS */
import { test, expect } from './extension.ts';

/* TYPES */
import type { Page } from '@playwright/test';

const card = (page: Page) => page.getByRole('region', { name: 'Butiki' });
const button = (page: Page, name: string | RegExp) => card(page).getByRole('button', { name });
const moths = (page: Page) => page.getByRole('button', { name: /Send the butiki\.$/ });

// With reduced motion nothing flies or walks, so these tests see only the hunt. The butiki has tests of its own.
test.beforeEach(async ({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

test('one moth for each cause, the worst six first', async ({ page, open, click }) => {
    await open('odd.html');
    await click();
    await expect(moths(page)).toHaveCount(6);
    await expect(card(page)).toContainText('11 kinds of bugs');
    await expect(moths(page).first()).toHaveAccessibleName(/with no (name|description)/);
});

test('no two moths share a place', async ({ page, open, click }) => {
    await open('odd.html');
    await click();
    await expect(moths(page)).toHaveCount(6);
    await page.evaluate(() => new Promise(requestAnimationFrame)); // A moth gets its place in the next frame
    const at = await moths(page).evaluateAll((all) =>
        all.map((moth) => moth.getBoundingClientRect()).map(({ x, y }) => ({ x, y })),
    );
    for (const one of at) {
        for (const other of at.filter((place) => place !== one)) {
            expect(Math.hypot(one.x - other.x, one.y - other.y)).toBeGreaterThan(45);
        }
    }
});

test('every round can be eaten, and then the page can be checked again', async ({
    page,
    open,
    click,
}) => {
    await open('odd.html');
    await click();
    await button(page, 'Let it eat them all').click();
    await button(page, 'Let out the next 5').click({ timeout: 20_000 });
    await button(page, 'Let it eat them all').click();
    await expect(card(page)).toContainText('11 of 11 eaten', { timeout: 20_000 });
    await expect(button(page, 'Check again')).toBeVisible();
});

test('faint text is repainted, checked again, and put back on close', async ({
    page,
    open,
    click,
}) => {
    await open('odd.html');
    const colours = () =>
        page
            .locator('p')
            .evaluateAll((all) =>
                all.map((text) =>
                    [
                        getComputedStyle(text).color,
                        (text as HTMLElement).style.getPropertyPriority('color'),
                        text.getAttribute('style') !== null,
                    ].join(),
                ),
            );
    const before = await colours();
    await click();
    await page
        .getByRole('button', { name: /^Too faint to read/ })
        .first()
        .click();
    await expect(card(page)).toContainText('Found in 2 places.');
    await expect(card(page)).toContainText(
        'Changed on your screen only. Checked again: easy to read now.',
    );
    expect(await colours()).not.toEqual(before);
    await button(page, 'Close').click();
    await expect(page.locator('butiki-app')).not.toBeAttached();
    await expect.poll(colours).toEqual(before);
});

test('a bug it can’t mend is only explained', async ({ page, open, click }) => {
    await open('odd.html');
    await click();
    await page.getByRole('img').scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: /^Picture with no description/ }).click();
    await expect(card(page)).toContainText(
        'Nothing was changed. This one is for whoever builds the page.',
    );
    await expect(card(page).getByRole('link', { name: 'Read more' })).toHaveAttribute(
        'href',
        /image-alt/,
    );
});

test('the card never lies on what it talks about', async ({ page, open, click }) => {
    await page.setViewportSize({ width: 1000, height: 420 });
    await open('odd.html');
    await page.addStyleTag({ content: 'img { margin-left: 700px }' }).catch(() => {});
    await click();
    await page.getByRole('button', { name: /^Picture with no description/ }).press('Enter');
    await expect
        .poll(async () => {
            const [over, under] = [
                await card(page).boundingBox(),
                await page.getByRole('img').boundingBox(),
            ];
            return (
                over!.x < under!.x + under!.width &&
                under!.x < over!.x + over!.width &&
                over!.y < under!.y + under!.height &&
                under!.y < over!.y + over!.height
            );
        })
        .toBe(false);
});

test('it works from the keyboard: the focus goes on to the card, and the page stays at the bug', async ({
    page,
    open,
    click,
}) => {
    await open('odd.html');
    await click();
    await page.getByRole('button', { name: /^Picture with no description/ }).focus();
    await page.keyboard.press('Enter');
    await expect(moths(page)).toHaveCount(5);
    await expect(button(page, 'Eat the other 5')).toBeFocused();
    await expect(page.getByRole('img')).toBeInViewport();
});

test('the page scrolls to a moth that gets the focus', async ({ page, open, click }) => {
    await open('odd.html');
    await click();
    await page.getByRole('button', { name: /^Picture with no description/ }).focus();
    await expect(page.getByRole('img')).toBeInViewport();
});

test('a moth leaves with the element it sat on, and is not counted as eaten', async ({
    page,
    open,
    click,
}) => {
    await open('odd.html');
    await click();
    await expect(moths(page)).toHaveCount(6);
    await page.locator('#leaves').evaluate((element) => element.remove());
    await expect(moths(page)).toHaveCount(5);
    await expect(card(page)).not.toContainText('eaten');
});

test('a page that has changed can be checked again', async ({ page, open, click }) => {
    await open('app.html');
    await click();
    await expect(moths(page)).toHaveCount(2);
    await page.evaluate('go()');
    await expect(card(page).getByRole('heading')).toHaveText('This page has changed');
    await button(page, 'Check again').click();
    await expect(page.getByRole('button', { name: /^Link with no name/ })).toBeVisible();
});

test('a huge page: it says it is looking before it starts to look', async ({
    page,
    open,
    click,
}) => {
    await open('huge.html');
    await click();
    await expect(card(page).getByRole('heading')).not.toHaveText('Looking at this page…', {
        timeout: 25_000,
    });
    expect(await page.evaluate('painted')).toContain('Looking at this page…');
    expect(await page.evaluate('busy')).toEqual(['true', 'false']);
});

test('it can be used while a dialog is open, and after', async ({ page, open, click }) => {
    await open('modal.html');
    await click();
    await page.getByRole('button', { name: /^Picture with no description/ }).click();
    await expect(card(page)).toContainText('Someone who can’t see it');
    await page.getByRole('dialog').evaluate((dialog: HTMLDialogElement) => dialog.close());
    await button(page, 'Close').click();
    await expect(page.locator('butiki-app')).not.toBeAttached();
});

test('code on the page is shown, never run', async ({ page, open, click }) => {
    await open('markup.html');
    await click();
    await page.getByRole('button', { name: /^Picture with no description/ }).click();
    await expect(card(page)).toContainText('onerror=window.ran=true');
    await expect(card(page).locator('img')).toHaveCount(0);
    expect(await page.evaluate('window.ran')).toBeUndefined();
});

test('a clean page has nothing to eat', async ({ page, open, click }) => {
    await open('clean.html');
    await click();
    await expect(card(page).getByRole('heading')).toHaveText('Nothing to eat here');
    await expect(moths(page)).toHaveCount(0);
    await expect(button(page, 'Copy the list')).toBeHidden();
});

test('the list can be copied', async ({ page, open, click }) => {
    await open('app.html?user=secret#token');
    await click();
    await button(page, 'Copy the list').click();
    await expect(button(page, 'Copied')).toBeVisible();
    await page.evaluate(() => {
        const box = document.createElement('textarea');
        box.id = 'box';
        document.body.append(box);
        box.focus();
    });
    await page.keyboard.press('ControlOrMeta+V');
    const pasted = await page.locator('#box').inputValue();
    expect(pasted).toContain('# Accessibility bugs on http://butiki.test/app.html\n');
    expect(pasted).toContain('Picture with no description');
    expect(pasted).not.toMatch(/secret|token/);
});

test('it asks no server for anything', async ({ page, open, click }) => {
    await open('odd.html');
    const asked: string[] = [];
    page.on('request', (request) => asked.push(request.url()));
    await click();
    await button(page, 'Let it eat them all').click();
    await expect(button(page, 'Let out the next 5')).toBeVisible({ timeout: 20_000 });
    expect(asked).toEqual([]);
});

test('on Chrome’s own pages the icon says no', async ({ page, context, click }) => {
    await page.goto('chrome://version');
    await click();
    const badge =
        'chrome.tabs.query({}).then(([tab]) => chrome.action.getBadgeText({ tabId: tab.id }))';
    await expect.poll(() => context.serviceWorkers()[0].evaluate(badge)).toBe('no');
});

test('the page does not notice what happens in the card', async ({ page, open, click }) => {
    await open('app.html');
    await page.evaluate(() => {
        document.title = '';
        for (const type of ['pointerdown', 'click', 'keydown', 'focusin']) {
            document.addEventListener(type, () => {
                document.title += type;
            });
        }
    });
    await click();
    await button(page, 'Copy the list').press('Enter');
    await button(page, 'Copied').click({ timeout: 2000 });
    await expect(page).toHaveTitle('');
});
