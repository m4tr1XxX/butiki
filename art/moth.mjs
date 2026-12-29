/* PLUGINS */
import sharp from 'sharp';

/* UTILS */
import { PIXEL, read, save } from './pictures.mjs';

const WIDTH = 280;
/** The line down its middle. */
const MIDDLE = 627;
const BLUR = { BODY: 5, WINGS: 1 };
/** Where there is a body between the wings. */
const NOT_WINGS =
    '<path d="M350 150 480 316 560 402 572 440H682L694 402 774 316 904 150Z M560 700H694L654 1230H600Z" fill="#fff"/>';

/** A black and white picture the size of the moth, as one number for each pixel. */
function drawMask({ width, height }, shape, blur) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%"/>${shape}</svg>`;
    return sharp(Buffer.from(svg)).blur(blur).extractChannel(0).raw().toBuffer();
}

function cutOut(moth, mask) {
    const data = Buffer.from(moth.data);
    mask.forEach((share, index) => {
        const at = index * PIXEL.BYTES + PIXEL.ALPHA;
        data[at] = (data[at] * share) / PIXEL.FULL;
    });
    return { ...moth, data };
}

/** The wings flap and the body does not, so they become two pictures. */
export async function cutMoth(left_side) {
    const moth = await read('moth.png');
    const right_side = left_side.map(([x, y]) => [2 * MIDDLE - x, y]).reverse();
    const outline = `<polygon points="${[...left_side, ...right_side].join(' ')}" fill="#fff"/>`;
    const body = await drawMask(moth, outline, BLUR.BODY);
    const not_wings = await drawMask(moth, NOT_WINGS, BLUR.WINGS);
    const wings = not_wings.map((share) => PIXEL.FULL - share);
    await save(cutOut(moth, body), 'moth-body.webp', WIDTH);
    await save(cutOut(moth, wings), 'moth-wings.webp', WIDTH);
}
