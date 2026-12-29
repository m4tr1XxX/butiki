import type { Measured } from '../types.ts';

type Rgb = [r: number, g: number, b: number];

const parse = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Rgb;
const print = (colour: number[]) => `#${colour.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;

/** How bright a colour looks, from 0 to 1, by WCAG's formula. */
function luminance(hex: string) {
  const [r, g, b] = parse(hex).map((part) => {
    const v = part / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG's contrast between two colours, from 1 (the same) to 21 (black on white). */
export function contrast(a: string, b: string) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

/** The colour nearest to `text` that can be read on `back`: the same colour, only darker or lighter. */
export function mend(text: string, back: string, need: number): string | null {
  const old = parse(text);
  for (let step = 0; step <= 50; step++) {
    for (const end of [0, 255]) {
      const colour = print(old.map((part) => part + ((end - part) * step) / 50));
      if (contrast(colour, back) >= need) return colour;
    }
  }
  return null;
}

/** The colour that would mend this faint text, or null when none can. The colours measured on see-through text are not its own. */
export function readable({ fgColor, bgColor, expectedContrastRatio, opacity }: Measured): string | null {
  if (!fgColor || !bgColor || !expectedContrastRatio || opacity) return null;
  return mend(fgColor, bgColor, parseFloat(expectedContrastRatio));
}
