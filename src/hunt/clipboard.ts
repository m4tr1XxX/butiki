/**
 * Copies a text, and says whether that worked. The newer navigator.clipboard is missing on http
 * pages, and a page can forbid it.
 */
export function copyText(text: string) {
    const write = (event: ClipboardEvent) => {
        // Some pages add their own words to what is copied.
        event.stopImmediatePropagation();
        event.preventDefault();
        event.clipboardData!.clearData();
        event.clipboardData!.setData('text/plain', text);
    };
    addEventListener('copy', write, { capture: true, once: true });
    const is_copied = document.execCommand('copy');
    removeEventListener('copy', write, { capture: true });
    return is_copied;
}
