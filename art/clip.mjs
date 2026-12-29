// Films the demo page for the README, frame by frame. Time stands still between two frames, so it is smooth on any computer.
// Run: npm run clip
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = (from) => fileURLToPath(new URL(from, import.meta.url));
const FRAME = 70; // milliseconds
const frames = [];

const browser = await chromium.launch({ channel: 'chromium' });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
  await page.route('http://demo.test/**', (route) => route.fulfill({ path: path(`../dist/demo${new URL(route.request().url()).pathname}`) }));
  await page.clock.install();
  await page.goto('http://demo.test/index.html');
  await page.waitForTimeout(1500); // fonts and pictures load in real time

  const film = async (seconds) => {
    for (let left = seconds * 1000; left > 0; left -= FRAME) {
      await page.clock.runFor(FRAME);
      frames.push(await sharp(await page.screenshot()).resize(800).removeAlpha().raw().toBuffer({ resolveWithObject: true }));
    }
  };
  const moth = (name) => page.getByRole('button', { name }).dispatchEvent('click');

  await film(3.6);
  await moth(/^Too faint/);
  await film(5.2);
  await moth(/^Picture/);
  await film(5.4);
} finally {
  await browser.close();
}

const { width, height, channels } = frames[0].info;
await sharp(Buffer.concat(frames.map(({ data }) => data)), { raw: { width, height: height * frames.length, channels, pageHeight: height }, limitInputPixels: false })
  .webp({ quality: 55, effort: 5, loop: 0, delay: frames.map(() => FRAME) })
  .toFile(path('../docs/butiki.webp'));
console.log(`docs/butiki.webp: ${frames.length} frames, ${(statSync(path('../docs/butiki.webp')).size / 1024 / 1024).toFixed(1)} MB`);
