/* COMPONENTS */
import { Hunter } from './hunter.ts';

/* TYPES */
import type { Hunt, Options } from '../types/index.ts';

/**
 * Checks the page, lets out a moth for each cause it finds, and sends the butiki after the ones
 * that are clicked.
 */
export function hunt({ assets, axe, should_focus }: Options): Hunt {
    const hunter = new Hunter(axe);
    hunter.start(assets, should_focus);
    return hunter;
}
