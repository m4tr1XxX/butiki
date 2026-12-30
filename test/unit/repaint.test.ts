/* PLUGINS */
import { afterEach, describe, expect, it, vi } from 'vitest';

/* UTILS */
import { createRepainter } from '../../src/hunt/repaint.ts';

/* TYPES */
import type { Bug, Scanner } from '../../src/types/index.ts';

const NOTHING = { value: '', priority: '' };

/** As much of an element as repainting needs. */
function createText(color: string) {
    let own = { value: color, priority: '' };
    return {
        isConnected: true,
        isContentEditable: false,
        getAnimations: () => [],
        getAttribute: () => 'color',
        style: {
            getPropertyValue: () => own.value,
            getPropertyPriority: () => own.priority,
            setProperty: (_: string, value: string, priority: string) => {
                own = value ? { value, priority } : NOTHING;
            },
        },
    };
}

function bugOn(element: ReturnType<typeof createText>) {
    const measured = { text_color: '#999999', back_color: '#ffffff', needed_contrast: 4.5 };
    return { copies: [{ element, measured }] } as unknown as Bug;
}

describe('repainting faint text', () => {
    afterEach(() => vi.restoreAllMocks());

    it('gives the text a colour that works, and its own one back', async () => {
        const text = createText('#999999');
        const repainter = createRepainter({ faint: async () => 0 } as unknown as Scanner);
        expect(await repainter.repaint(bugOn(text))).toContain('easy to read now');
        expect(text.style.getPropertyValue()).not.toBe('#999999');
        expect(text.style.getPropertyPriority()).toBe('important');
        await repainter.restore();
        expect(text.style.getPropertyValue()).toBe('#999999');
    });

    it('says when it could not check again, and logs why', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        const reason = new Error('Broken on purpose');
        const scanner = { faint: () => Promise.reject(reason) } as unknown as Scanner;
        const said = await createRepainter(scanner).repaint(bugOn(createText('#999999')));
        expect(said).toContain('could not be checked again');
        expect(said).not.toContain('Broken on purpose');
        expect(log).toHaveBeenCalledWith(expect.any(String), reason);
    });
});
