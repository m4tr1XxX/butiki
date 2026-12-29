/* PLUGINS */
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

/** The bytes of one pixel: red, green, blue and alpha. */
export const PIXEL = { BYTES: 4, ALPHA: 3, FULL: 255 };

const KILOBYTE = 1024;
const WEBP = { quality: 84, alphaQuality: 95 };
/** A pixel with less alpha is empty, and one with nearly full alpha becomes solid. */
const EMPTY_BELOW = 10;
const SOLIDER = 1.012;

/** The full path of a file, from this folder. */
export function pathTo(file) {
    return fileURLToPath(new URL(file, import.meta.url));
}

/** Says how big a file is. */
export function logSize(file) {
    console.log(file, `${(statSync(pathTo(file)).size / KILOBYTE).toFixed(0)} KB`);
}

/** The pixels of a picture, without the dirt in its empty parts. */
export async function read(file) {
    const { data, info } = await sharp(pathTo(file))
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
    for (let index = PIXEL.ALPHA; index < data.length; index += PIXEL.BYTES) {
        const alpha = data[index];
        data[index] = alpha < EMPTY_BELOW ? 0 : Math.min(PIXEL.FULL, alpha * SOLIDER);
    }
    return { data, width: info.width, height: info.height };
}

/** Writes a picture as WebP, this wide. With a box only that part of it. */
export async function save({ data, width, height }, file, new_width, box) {
    await sharp(data, { raw: { width, height, channels: PIXEL.BYTES } })
        .extract(box ?? { left: 0, top: 0, width, height })
        .resize(new_width)
        .webp(WEBP)
        .toFile(pathTo(file));
    logSize(file);
}
