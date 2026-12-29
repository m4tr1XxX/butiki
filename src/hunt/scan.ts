import type { AxeResults, ElementContext, RunOptions } from 'axe-core';
import type { Bug, Measured, Options } from '../types.ts';

/** WCAG 2.2, levels A and AA: the rules most accessibility laws ask for. */
export const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const WORST_FIRST = ['critical', 'serious', 'moderate', 'minor'];

/** One bug for each cause, not for each element, with the worst and the most repeated first. */
export function group(violations: AxeResults['violations']): Bug[] {
  const bugs = new Map<string, Bug>();
  for (const { id, impact, help, helpUrl, nodes } of violations) {
    for (const node of nodes) {
      const measured: Measured = [...node.any, ...node.all, ...node.none].map((check) => check.data).find((data) => data?.fgColor || data?.width) ?? {};
      // The same two colours are one cause, wherever they are used. For any other rule, the rule is the cause.
      const cause = [id, measured.fgColor, measured.bgColor, measured.expectedContrastRatio].join(' ');
      if (!bugs.has(cause)) bugs.set(cause, { rule: id, impact: impact ?? 'minor', help, url: helpUrl, copies: [] });
      const [, ...reasons] = (node.failureSummary ?? '').split('\n').map((line) => line.trim());
      bugs.get(cause)!.copies.push({ el: node.element as Element, html: node.html, where: node.target.flat().join(' '), measured, summary: reasons.join('. ') });
    }
  }
  return [...bugs.values()].sort((a, b) => WORST_FIRST.indexOf(a.impact) - WORST_FIRST.indexOf(b.impact) || b.copies.length - a.copies.length);
}

export type Scanner = ReturnType<typeof createScanner>;

export function createScanner(axe: Options['axe']) {
  let last: Promise<unknown> = Promise.resolve();

  /** axe-core takes one run at a time, so each waits for the one before. Without `preload` it asks no server for anything. */
  function run(where: ElementContext, options: RunOptions) {
    const next = last.catch(() => {}).then(() => axe.run(where, { elementRef: true, iframes: false, preload: false, ...options }));
    last = next;
    return next;
  }

  return {
    /** Every clear failure on the page, and how many places axe-core leaves for a person to judge. */
    async page() {
      const { violations, incomplete } = await run(
        { exclude: ['butiki-app'] },
        { resultTypes: ['violations', 'incomplete'], runOnly: TAGS, rules: { 'target-size': { enabled: true } } },
      );
      return { bugs: group(violations), judge: incomplete.reduce((sum, { nodes }) => sum + nodes.length, 0) };
    },

    /** How many of these elements still have faint text. */
    async faint(els: Element[]) {
      const { violations } = await run({ include: els as unknown as string[] }, { resultTypes: ['violations'], runOnly: ['color-contrast'] });
      return violations.flatMap(({ nodes }) => nodes).filter((node) => els.includes(node.element as Element)).length;
    },
  };
}
