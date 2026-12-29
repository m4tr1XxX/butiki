import { hunt } from './hunt/index.ts';
import { assets } from './assets.ts';

// Chrome puts axe.min.js into the page just before this file.
declare const axe: typeof import('axe-core');

globalThis.butiki?.close(); // on a slow page, two quick clicks both get this far
globalThis.butiki = hunt({ assets, axe, follow: false });
