/* TYPES */
import type { Measured } from '../types/index.ts';

const HEX = 16;
const HEX_DIGITS = 2;
const BRIGHTEST = 255;
const PARTS = 3;

/** WCAG's formula for how bright a colour looks. */
const LINEAR = { UNTIL: 0.04045, SLOPE: 12.92, OFFSET: 0.055, POWER: 2.4 } as const;
const WEIGHT = { RED: 0.2126, GREEN: 0.7152, BLUE: 0.0722 } as const;
const FLARE = 0.05;

/** In how many steps to look for a better colour, on the way to black or white. */
const STEPS = 50;

function parse(hex: string) {
    return hex
        .match(/\w\w/g)!
        .slice(0, PARTS)
        .map((part) => parseInt(part, HEX));
}

function print(color: number[]) {
    const parts = color.map((part) => Math.round(part).toString(HEX).padStart(HEX_DIGITS, '0'));
    return `#${parts.join('')}`;
}

/** How bright a colour looks, from 0 to 1. */
function luminance(hex: string) {
    const [red, green, blue] = parse(hex).map((part) => {
        const value = part / BRIGHTEST;
        return value <= LINEAR.UNTIL
            ? value / LINEAR.SLOPE
            : ((value + LINEAR.OFFSET) / (1 + LINEAR.OFFSET)) ** LINEAR.POWER;
    });
    return WEIGHT.RED * red + WEIGHT.GREEN * green + WEIGHT.BLUE * blue;
}

/** WCAG's contrast between two colours, from 1 (the same) to 21 (black on white). */
export function contrast(one: string, other: string) {
    const [dark, light] = [luminance(one), luminance(other)].sort((low, high) => low - high);
    return (light + FLARE) / (dark + FLARE);
}

/** The colour nearest to `text` that can be read on `back`: the same colour, only darker or lighter. */
export function mend(text: string, back: string, needed: number): string | null {
    const old = parse(text);
    for (let step = 0; step <= STEPS; step++) {
        for (const end of [0, BRIGHTEST]) {
            const color = print(old.map((part) => part + ((end - part) * step) / STEPS));
            if (contrast(color, back) >= needed) {
                return color;
            }
        }
    }
    return null;
}

/**
 * The colour that would mend this faint text, or null when none can. The colours measured on
 * see-through text are not its own, so for that there is none either.
 */
export function readable(measured: Measured): string | null {
    const { text_color, back_color, needed_contrast, opacity } = measured;
    if (!text_color || !back_color || !needed_contrast || opacity) {
        return null;
    }
    return mend(text_color, back_color, needed_contrast);
}
