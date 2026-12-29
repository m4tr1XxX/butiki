// Butiki is a guest on other people's pages: it tells the truth about them, stays usable, and leaves them as they were.
/* UTILS */
import { test, expect } from './extension.ts';

/* TYPES */
import type { Page } from '@playwright/test';

const card = (page: Page) => page.getByRole('region', { name: 'Butiki' });
const button = (page: Page, name: string | RegExp) => card(page).getByRole('button', { name });
const moth = (page: Page, name: RegExp) => page.getByRole('button', { name });
const FAINT = '<p id="faint" style="color: #999">Faint text</p>';

test.beforeEach(async ({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

test.describe('it tells the truth', () => {
    test('about faint text in an open dialog', async ({ page, show, click }) => {
        await show(
            `<dialog>${FAINT}<button>Fine</button></dialog><script>document.querySelector('dialog').showModal()</script>`,
        );
        await click();
        await moth(page, /^Too faint/).press('Enter');
        await expect(card(page)).toContainText('Checked again: easy to read now.');
        await expect(button(page, 'Copy the list')).toBeFocused();
    });

    test('when it checks again while its own colours still fade back', async ({
        page,
        show,
        click,
    }) => {
        await show(
            '<a href="#">Faint link</a>',
            '<style>a { color: #999; transition: color .3s }</style>',
        );
        await click();
        await moth(page, /^Too faint/).press('Enter');
        await expect(card(page)).toContainText('Checked again: easy to read now.');
        await button(page, 'Check again').click();
        await expect(card(page).getByRole('heading')).toHaveText('This page has bugs');
    });

    test('about text that is faded, not faint: another colour would not help', async ({
        page,
        show,
        click,
    }) => {
        await show(
            '<div style="opacity: .4"><p id="faded" style="color: #000">Faded text</p></div>',
        );
        await click();
        await moth(page, /^Too faint/).press('Enter');
        await expect(card(page)).toContainText('opacity: 0.4;');
        await expect(card(page)).toContainText('Nothing was changed.');
        await expect(card(page)).not.toContainText('#');
        await expect(page.locator('#faded')).toHaveCSS('color', 'rgb(0, 0, 0)');
    });
});

test.describe('it leaves the page as it was', () => {
    test('a colour the page changed meanwhile is kept', async ({ page, show, click }) => {
        await show(FAINT);
        await click();
        await moth(page, /^Too faint/).press('Enter');
        await expect(card(page)).toContainText('Checked again');
        await page.locator('#faint').evaluate((element) => {
            element.style.setProperty('color', 'blue');
        });
        await button(page, 'Close').click();
        await expect(page.locator('butiki-app')).toHaveCount(0);
        await expect(page.locator('#faint')).toHaveCSS('color', 'rgb(0, 0, 255)');
    });

    test('text that someone is writing is never repainted', async ({ page, show, click }) => {
        await show(
            '<div id="editor" contenteditable aria-label="Letter" role="textbox"><p style="color: #999">Draft</p></div>',
        );
        const before = await page.locator('#editor').innerHTML();
        await click();
        await moth(page, /^Too faint/).press('Enter');
        await expect(card(page)).toContainText('Nothing was changed.');
        expect(await page.locator('#editor').innerHTML()).toBe(before);
    });

    test('two clicks on a slow page let out one butiki', async ({ page, show, click }) => {
        await show(FAINT);
        await page.evaluate(() => {
            setTimeout(() => {
                const end = performance.now() + 900;
                while (performance.now() < end) {}
            });
        });
        await click();
        await click();
        await expect(moth(page, /^Too faint/)).toHaveCount(1);
        await page.waitForTimeout(500);
        await expect(page.locator('butiki-app')).toHaveCount(1);
        await click();
        await expect(page.locator('butiki-app')).toHaveCount(0);
    });
});

test.describe('its card can be used', () => {
    const closes = async (page: Page) => {
        await expect(card(page).getByRole('heading')).not.toHaveText('Looking at this page…');
        await button(page, 'Close').click({ timeout: 3000 });
        await expect(page.locator('butiki-app')).toHaveCount(0);
    };

    test('over two dialogs, the top one first in the page', async ({ page, show, click }) => {
        await show(
            '<dialog id="top" aria-label="Top">Top</dialog><dialog id="under" aria-label="Under">Under</dialog><script>under.showModal(); top_ = document.querySelector("#top"); top_.showModal()</script>',
        );
        await click();
        await closes(page);
    });

    test('over a dialog in a web component', async ({ page, show, click }) => {
        await show(
            '<my-dialog></my-dialog><script>const root = document.querySelector("my-dialog").attachShadow({ mode: "open" }); root.innerHTML = "<dialog aria-label=Hello>Hello</dialog>"; root.firstChild.showModal()</script>',
        );
        await click();
        await closes(page);
    });

    // What the usual focus-trap libraries do: nothing outside the box may be clicked, or have the focus.
    const trap = `<div id="box" role="dialog" aria-label="Trap"><button id="in">Inside</button></div><script>
    const out = (target) => !box.contains(target);
    for (const type of ['mousedown', 'pointerdown', 'touchstart', 'click']) document.addEventListener(type, (event) => { if (out(event.target)) { event.preventDefault(); event.stopImmediatePropagation(); } }, true);
    document.addEventListener('focusin', (event) => { if (out(event.target)) { event.stopImmediatePropagation(); document.querySelector('#in').focus(); } }, true);
    document.addEventListener('focusout', (event) => { if (event.relatedTarget && out(event.relatedTarget)) document.querySelector('#in').focus(); }, true);
    document.querySelector('#in').focus();
  </script>`;

    test('beside a focus trap, with the mouse', async ({ page, show, click }) => {
        await show(trap);
        await click();
        await closes(page);
    });

    test('beside a focus trap, with the keyboard', async ({ page, show, click }) => {
        await show(trap + '<img width="60" height="60">');
        await click();
        await expect(moth(page, /^Picture/)).toBeVisible();
        await page.keyboard.press('Tab');
        await expect(button(page, 'Let it eat it')).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(card(page)).toContainText('Picture with no description');
    });

    test('from the keyboard at once, and the focus goes back where it was', async ({
        page,
        show,
        click,
    }) => {
        await show(
            `<a id="here" href="#">Here</a>${'<a href="#">link</a> '.repeat(150)}<img width="60" height="60">`,
            '<style>a { display: inline-block; padding: 8px }</style>',
        );
        await page.locator('#here').focus();
        await click();
        await expect(moth(page, /^Picture/)).toBeVisible();
        await page.keyboard.press('Tab');
        await expect(button(page, 'Let it eat it')).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(button(page, 'Copy the list')).toBeFocused();
        await button(page, 'Check again').press('Enter');
        await expect(moth(page, /^Picture/)).toBeVisible();
        await page.keyboard.press('Tab');
        await expect(button(page, 'Let it eat it')).toBeFocused();
        await button(page, 'Close').press('Enter');
        await expect(page.locator('#here')).toBeFocused();
    });
});

test('a bug of the whole page waits at the top, and the page does not jump', async ({
    page,
    show,
    click,
}) => {
    await show('<div style="height: 9000px">Long</div>');
    await page.evaluate(() => document.documentElement.removeAttribute('lang'));
    await click();
    const whole = moth(page, /^Page with no language/);
    await expect(whole).toBeVisible();
    await page.evaluate(() => new Promise(requestAnimationFrame)); // A moth gets its place in the next frame
    const { y } = (await whole.boundingBox())!;
    expect(y).toBeLessThan(120);
    await whole.press('Enter');
    await expect(card(page)).toContainText('Page with no language');
    expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('a moth stays when only the words change', async ({ page, show, click }) => {
    await show(`<div style="height: 400px"></div>${FAINT}`);
    await click();
    await expect(moth(page, /^Too faint/)).toBeVisible();
    await page.evaluate(() => new Promise(requestAnimationFrame)); // A moth gets its place in the next frame
    const before = (await moth(page, /^Too faint/).boundingBox())!;
    await page.locator('#faint').evaluate((element) => {
        element.textContent = 'Other words';
    });
    await page.waitForTimeout(100);
    expect(Math.abs((await moth(page, /^Too faint/).boundingBox())!.y - before.y)).toBeLessThan(5);
});

test('it goes on to the next when the page takes away the one it hunts', async ({
    page,
    open,
    click,
}) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await open('app.html');
    await click();
    await moth(page, /^Button/).press('Enter');
    await moth(page, /^Picture/).press('Enter');
    await page.locator('main > button').evaluate((element) => element.remove());
    await expect(card(page)).toContainText('1 of 1 eaten', { timeout: 12_000 });
});

test('“Read more” does not tell the other site where you were', async ({
    page,
    context,
    show,
    click,
}) => {
    let from: string | undefined = 'nobody asked';
    await context.route('https://dequeuniversity.com/**', (route) => {
        from = route.request().headers().referer;
        return route.fulfill({ contentType: 'text/html', body: 'Rule' });
    });
    await show(FAINT);
    await click();
    await moth(page, /^Too faint/).press('Enter');
    const opened = context.waitForEvent('page');
    await card(page).getByRole('link', { name: 'Read more' }).click();
    await (await opened).waitForLoadState();
    expect(from).toBeUndefined();
});
