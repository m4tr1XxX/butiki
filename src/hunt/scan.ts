import type { AxeResults } from 'axe-core';
import type { Bug, Measured } from '../types.ts';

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
      bugs.get(cause)!.copies.push({ el: node.element as Element, html: node.html, measured, summary: reasons.join('. ') });
    }
  }
  return [...bugs.values()].sort((a, b) => WORST_FIRST.indexOf(a.impact) - WORST_FIRST.indexOf(b.impact) || b.copies.length - a.copies.length);
}
