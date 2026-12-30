/* TYPES */
import type { AxeResults, ElementContext, NodeResult, RunOptions } from 'axe-core';
import type { Bug, Copy, Measured, Options, Scanner } from '../types/index.ts';

/** WCAG 2.2, levels A and AA: the rules most accessibility laws ask for. */
export const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** For how see-through something is. */
const DECIMALS = 2;

const WORST_FIRST = ['critical', 'serious', 'moderate', 'minor'];

/** How see-through an element is, with everything it is in. 1 is solid. */
function opacityOf(element: Element) {
    let opacity = 1;
    let next: Element | null = element;
    while (next) {
        opacity *= Number(getComputedStyle(next).opacity);
        next = next.parentElement ?? (next.getRootNode() as ShadowRoot).host;
    }
    return Number(opacity.toFixed(DECIMALS));
}

/** Picks what we use from the numbers axe-core gives, in our own names. */
function measure(node: NodeResult): Measured {
    const data = [...node.any, ...node.all, ...node.none]
        .map((check) => check.data)
        .find((numbers) => numbers?.fgColor || numbers?.width);
    if (!data?.fgColor) {
        return { width: data?.width, height: data?.height };
    }
    const opacity = opacityOf(node.element as Element);
    return {
        text_color: data.fgColor,
        back_color: data.bgColor,
        contrast: data.contrastRatio,
        // It comes as '4.5:1'.
        needed_contrast: parseFloat(data.expectedContrastRatio) || undefined,
        opacity: opacity < 1 ? opacity : undefined,
    };
}

function copyOf(node: NodeResult): Copy {
    const [, ...reasons] = (node.failureSummary ?? '').split('\n').map((line) => line.trim());
    return {
        element: node.element as Element,
        html: node.html,
        where: node.target.flat().join(' '),
        measured: measure(node),
        summary: reasons.join('. '),
    };
}

/**
 * The same two colours are one cause, wherever they are used. For any other rule, the rule is
 * the cause.
 */
function causeOf(rule: string, { text_color, back_color, needed_contrast, opacity }: Measured) {
    return [rule, text_color, back_color, needed_contrast, opacity].join(' ');
}

/** One bug for each cause, not for each element, with the worst and the most repeated first. */
export function group(violations: AxeResults['violations']): Bug[] {
    const bugs = new Map<string, Bug>();
    for (const { id, impact, help, helpUrl: url, nodes } of violations) {
        for (const copy of nodes.map(copyOf)) {
            const cause = causeOf(id, copy.measured);
            const bug = bugs.get(cause) ?? {
                rule: id,
                impact: impact ?? 'minor',
                help,
                url,
                copies: [],
            };
            bug.copies.push(copy);
            bugs.set(cause, bug);
        }
    }
    return [...bugs.values()].sort(
        (one, other) =>
            WORST_FIRST.indexOf(one.impact) - WORST_FIRST.indexOf(other.impact) ||
            other.copies.length - one.copies.length,
    );
}

/** Reads the page with axe-core. `around` gets each run of it, to make room for it. */
export function createScanner(
    axe: Options['axe'],
    around: <Result>(run: () => Promise<Result>) => Promise<Result>,
): Scanner {
    let last: Promise<unknown> = Promise.resolve();

    /**
     * Axe-core takes one run at a time, so each waits for the one before.
     * Without `preload` it asks no server for anything.
     */
    function run(where: ElementContext, options: RunOptions) {
        const settings = { elementRef: true, iframes: false, preload: false, ...options };
        const next = last.catch(() => {}).then(() => around(() => axe.run(where, settings)));
        last = next;
        return next;
    }

    return {
        async page() {
            const { violations, incomplete } = await run(
                { exclude: ['butiki-app'] },
                {
                    resultTypes: ['violations', 'incomplete'],
                    runOnly: TAGS,
                    rules: { 'target-size': { enabled: true } },
                },
            );
            const to_judge = incomplete.reduce((sum, { nodes }) => sum + nodes.length, 0);
            return { bugs: group(violations), to_judge };
        },

        async faint(elements) {
            const { violations, incomplete } = await run(
                { include: elements as unknown as string[] },
                { resultTypes: ['violations', 'incomplete'], runOnly: ['color-contrast'] },
            );
            const count = (results: AxeResults['violations']) =>
                results
                    .flatMap(({ nodes }) => nodes)
                    .filter((node) => elements.includes(node.element as Element)).length;
            if (count(incomplete)) {
                throw new Error('Not measured');
            }
            return count(violations);
        },
    };
}
