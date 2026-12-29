/* TYPES */
import type { Hunt } from './types/index.ts';

declare global {
    var butiki: Hunt | undefined;
}

/** A click on the icon lets the butiki out on this tab. A second click takes it away again. */
chrome.action.onClicked.addListener(async (tab) => {
    const tab_id = tab.id!;
    const target = { tabId: tab_id };
    try {
        const [closed] = await chrome.scripting.executeScript({
            target,
            func: () => globalThis.butiki?.close() ?? false,
        });
        if (!closed.result) {
            await chrome.scripting.executeScript({ target, files: ['axe.min.js', 'butiki.js'] });
        }
    } catch {
        // Chrome's own pages and the Web Store let no extension in.
        // Files on the computer do only when the extension's settings allow it.
        chrome.action.setBadgeText({ tabId: tab_id, text: 'no' });
        chrome.action.setTitle({ tabId: tab_id, title: 'Butiki can’t get into this page' });
    }
});
