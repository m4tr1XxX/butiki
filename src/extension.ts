/* COMPONENTS */
import { hunt } from './hunt/index.ts';

/* UTILS */
import { ASSETS } from './assets.ts';

/* TYPES */
import type Axe from 'axe-core';

declare global {
    /** Chrome puts axe.min.js into the page just before this file. */
    var axe: typeof Axe;
}

// On a slow page, two quick clicks both get this far.
globalThis.butiki?.close();
globalThis.butiki = hunt({ assets: ASSETS, axe, should_focus: true });
