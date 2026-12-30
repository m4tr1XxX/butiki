/**
 * Films the demo page for the README, frame by frame. Time stands still between two frames, so it
 * is smooth on any computer.
 *
 * Run: npm run clip
 */

/* PLUGINS */
import { chromium } from '@playwright/test';
import sharp from 'sharp';

/* UTILS */
import { logSize, pathTo } from './pictures.mjs';

const CLIP = '../docs/butiki.webp';
const WINDOW = { width: 1200, height: 700 };
const WIDTH = 800;
const WEBP = { quality: 55, effort: 5, loop: 0 };
/** All in milliseconds. Fonts and pictures load in real time. */
const FRAME = 70;
const LOADING = 1500;
/** What happens: how long to film, and then which moth is clicked. */
const SCENES = [
    { milliseconds: 3600, moth: /^Too faint/ },
    { milliseconds: 5200, moth: /^Picture/ },
    { milliseconds: 5400 },
];

async function openDemo(browser) {
    const page = await browser.newPage({ viewport: WINDOW });
    await page.route('http://demo.test/**', (route) => {
        const { pathname } = new URL(route.request().url());
        return route.fulfill({ path: pathTo(`../dist/demo${pathname}`) });
    });
    await page.clock.install();
    await page.goto('http://demo.test/index.html');
    await page.waitForTimeout(LOADING);
    return page;
}

async function takeFrame(page) {
    await page.clock.runFor(FRAME);
    return sharp(await page.screenshot())
        .resize(WIDTH)
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
}

async function film(page) {
    const frames = [];
    for (const { milliseconds, moth } of SCENES) {
        for (let left = milliseconds; left > 0; left -= FRAME) {
            frames.push(await takeFrame(page));
        }
        if (moth) {
            await page.getByRole('button', { name: moth }).dispatchEvent('click');
        }
    }
    return frames;
}

async function saveClip(frames) {
    const [{ info }] = frames;
    const { width, height, channels } = info;
    const raw = { width, height: height * frames.length, channels, pageHeight: height };
    await sharp(Buffer.concat(frames.map(({ data }) => data)), { raw, limitInputPixels: false })
        .webp({ ...WEBP, delay: frames.map(() => FRAME) })
        .toFile(pathTo(CLIP));
    console.log(`${frames.length} frames`);
    logSize(CLIP);
}

async function makeClip() {
    const browser = await chromium.launch({ channel: 'chromium' });
    try {
        await saveClip(await film(await openDemo(browser)));
    } finally {
        await browser.close();
    }
}

await makeClip();
