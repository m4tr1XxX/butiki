import type { Hunt } from './types.ts';

declare global {
  var butiki: Hunt | undefined;
}

/** A click on the icon lets the butiki out on this tab. A second click takes it away again. */
chrome.action.onClicked.addListener(async (tab) => {
  const tabId = tab.id!;
  const target = { tabId };
  try {
    const [closed] = await chrome.scripting.executeScript({ target, func: () => globalThis.butiki?.close() ?? false });
    if (!closed.result) await chrome.scripting.executeScript({ target, files: ['axe.min.js', 'butiki.js'] });
  } catch {
    // Chrome's own pages and the Web Store let no extension in, and files on the computer only when its settings allow it.
    chrome.action.setBadgeText({ tabId, text: 'no' });
    chrome.action.setTitle({ tabId, title: 'Butiki can’t get into this page' });
  }
});
