import gecko from '../art/gecko.webp';
import trunk from '../art/moth-body.webp';
import wings from '../art/moth-wings.webp';
import mesh from '../art/gecko.json';
import type { Assets, Mesh } from './types.ts';

// Packed into the script as bytes, so a page's own rules about pictures can't block them.
export const assets: Assets = { mesh: mesh as unknown as Mesh, gecko, wings, trunk };
