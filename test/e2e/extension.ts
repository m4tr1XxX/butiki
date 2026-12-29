/* PLUGINS */
import { test as base, chromium, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

/* TYPES */
import type { BrowserContext, Page } from '@playwright/test';

const path = (from: string) => fileURLToPath(new URL(from, import.meta.url));
const EXTENSION = path('../../dist/extension');

/** The extension really installed in a real browser, and `click()` really presses its icon. */
export const test = base.extend<{
    flags: string[];
    context: BrowserContext;
    page: Page;
    click: () => Promise<void>;
    open: (name: string) => Promise<void>;
    show: (body: string, head?: string) => Promise<void>;
}>({
    flags: [[], { option: true }],

    context: async ({ flags }, use) => {
        const args = [
            '--enable-unsafe-extension-debugging',
            `--disable-extensions-except=${EXTENSION}`,
            `--load-extension=${EXTENSION}`,
            ...flags,
        ];
        const context = await chromium.launchPersistentContext('', {
            channel: 'chromium',
            args,
            viewport: { width: 1440, height: 813 },
        });
        await context.route('http://butiki.test/**', (route) =>
            route.fulfill({ path: path(`../pages${new URL(route.request().url()).pathname}`) }),
        );
        await context.route('http://demo.test/**', (route) =>
            route.fulfill({
                path: path(`../../dist/demo${new URL(route.request().url()).pathname}`),
            }),
        );
        await context.route('https://fonts.*/**', (route) => route.abort());
        await use(context);
        await context.close();
    },

    page: async ({ context }, use) => use(context.pages()[0]),

    /** Opens a file from test/pages. */
    open: async ({ page }, use) =>
        use(async (name) => {
            await page.goto(`http://butiki.test/${name}`);
        }),

    /** Opens a page made for one test. */
    show: async ({ page }, use) =>
        use(async (body, head = '') => {
            const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Made for a test</title>${head}</head><body style="background: #fff">${body}</body></html>`;
            await page.route('http://butiki.test/made', (route) =>
                route.fulfill({ contentType: 'text/html', body: html }),
            );
            await page.goto('http://butiki.test/made');
        }),

    click: async ({ context }, use) => {
        const browser = await context.browser()!.newBrowserCDPSession();
        // These two commands are newer than Playwright's own list of them.
        const send = browser.send.bind(browser) as unknown as <T>(
            method: string,
            params?: object,
        ) => Promise<T>;
        await use(async () => {
            const { extensions } = await send<{ extensions: { id: string }[] }>(
                'Extensions.getExtensions',
            );
            // A click before the extension has started and is listening would be lost.
            const own = () =>
                context.serviceWorkers().find((worker) => worker.url().includes(extensions[0].id));
            await expect
                .poll(async () => await own()?.evaluate('chrome.action.onClicked.hasListeners()'))
                .toBe(true);
            const { targetInfos: targets } = await send<
                Record<'targetInfos', Record<'targetId', string>[]>
            >('Target.getTargets', { filter: [{ type: 'tab' }] });
            await send('Extensions.triggerAction', {
                id: extensions[0].id,
                targetId: targets[0].targetId,
            });
        });
    },
});

export { expect };
