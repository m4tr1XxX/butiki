/* UTILS */
import { test, expect } from './extension.ts';

test('the icon lets the butiki out, and takes it away again', async ({ page, open, click }) => {
    await open('clean.html');
    await click();
    await expect(page.locator('butiki-app')).toBeAttached();
    await click();
    await expect(page.locator('butiki-app')).not.toBeAttached();
    await click();
    await expect(page.locator('butiki-app')).toBeAttached();
});
