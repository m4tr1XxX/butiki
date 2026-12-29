/* UTILS */
import gecko from '../art/gecko.webp';
import mesh from '../art/gecko.json';
import trunk from '../art/moth-body.webp';
import wings from '../art/moth-wings.webp';

/* TYPES */
import type { Assets, Mesh } from './types/index.ts';

/** Packed into the script as bytes, so a page's own rules about pictures can't block them. */
export const ASSETS: Assets = { mesh: mesh as unknown as Mesh, gecko, wings, trunk };
