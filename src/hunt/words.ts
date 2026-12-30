/* UTILS */
import { readable } from './colour.ts';

/* TYPES */
import type { Bug, Copy, Measured, Words } from '../types/index.ts';

/** The longest value of an attribute, and what is left of a longer one. */
const VALUE = { LONGEST: 60, CUT: 58 } as const;

/** An attribute's value on one line, and not too long. It keeps its closing quote. */
function shorten(value: string) {
    const line = value.replace(/\s+/g, ' ');
    if (line.length <= VALUE.LONGEST) {
        return line;
    }
    const [quote] = line.match(/^["']/) ?? [''];
    return `${line.slice(0, VALUE.CUT)}…${quote}`;
}

/** The attributes that help someone find the element in their own code. */
const USEFUL = /^(id|class|name|type|src|href|role|title|for|alt|content|aria-.*)$/;

/** An element's opening tag, without the attributes that only make it long. */
function openingTag(html: string) {
    const tag = html.match(/^<([\w-]+)((?:"[^"]*"|'[^']*'|[^>"'])*)/);
    if (!tag) {
        return '<element>';
    }
    const [, kind, inside] = tag;
    const attributes = [...inside.matchAll(/([\w:-]+)(?:=("[^"]*"|'[^']*'|[^\s"']+))?/g)]
        .filter(([, name]) => USEFUL.test(name))
        .map(([, name, value]) => (value ? ` ${name}=${shorten(value)}` : ` ${name}`));
    return `<${kind}${attributes.join('')}>`;
}

function add(tag: string, attribute: string) {
    return tag.replace(/^<([\w-]+)/, `<$1 ${attribute}`);
}

interface Rule {
    title: string;
    why: string | ((measured: Measured) => string);
    /** The code as it is, and the code mended. */
    code: (tag: string, measured: Measured) => [before: string, after: string];
}

function nameless(thing: string, missing: string, attribute = 'aria-label'): Rule {
    return {
        title: `${thing} with no name`,
        why: `A screen reader says “${thing.toLowerCase()}”, and never ${missing}.`,
        code: (tag) => [tag, add(tag, `${attribute}="${missing}"`)],
    };
}

function unlabelled(title: string, why: string, label: string): Rule {
    return {
        title,
        why,
        code: (tag) => {
            const [, id] = tag.match(/ id=("[^"]+"|'[^']+'|[^\s"'>]+)/) ?? [];
            const field = id ? tag : add(tag, 'id="name"');
            return [tag, `<label for=${id ?? '"name"'}>${label}</label>\n${field}`];
        },
    };
}

function whyFaint({ contrast, needed_contrast, opacity }: Measured) {
    const numbers =
        contrast && needed_contrast
            ? `: ${contrast} to 1. Text this size needs ${needed_contrast} to 1`
            : '';
    const fainter = opacity ? ' It is also see-through, which makes it fainter.' : '';
    return `The text and its background are too alike${numbers}.${fainter}`;
}

function mendFaint(tag: string, measured: Measured): [before: string, after: string] {
    const { text_color, opacity } = measured;
    if (opacity) {
        return [`opacity: ${opacity};`, 'opacity: 1; /* then check the colour again */'];
    }
    const color = readable(measured);
    return [
        text_color ? `color: ${text_color};` : tag,
        color ? `color: ${color};` : 'Change the background: no text colour can be read on it.',
    ];
}

function whySmall({ width, height }: Measured) {
    const size =
        width && height ? `This is ${Math.round(width)} by ${Math.round(height)} pixels. ` : '';
    return `${size}A finger needs at least 24 by 24, or more empty space around it.`;
}

const RULES: Record<string, Rule> = {
    'color-contrast': {
        title: 'Too faint to read',
        why: whyFaint,
        code: mendFaint,
    },
    'target-size': {
        title: 'Too small to tap',
        why: whySmall,
        code: (tag) => [tag, 'display: inline-block; min-width: 24px; min-height: 24px;'],
    },
    'image-alt': {
        title: 'Picture with no description',
        why: 'Someone who can’t see it may only hear its file name, or nothing at all. If it is only decoration, write alt="".',
        code: (tag) => [tag, add(tag, 'alt="what the picture shows"')],
    },
    'link-name': nameless('Link', 'where it goes'),
    'button-name': nameless('Button', 'what it does'),
    'input-button-name': nameless('Button', 'what it does'),
    'summary-name': nameless('Button', 'what it opens'),
    'frame-title': nameless('Frame', 'what is inside', 'title'),
    label: unlabelled(
        'Field with no label',
        'Nothing tells a screen reader what this is for.',
        'What it is for',
    ),
    'select-name': unlabelled(
        'List with no label',
        'A screen reader reads the choices, and never what they are for.',
        'What to choose',
    ),
    'html-has-lang': {
        title: 'Page with no language',
        why: 'A screen reader has to guess the language, and may read every word with the wrong voice.',
        code: () => ['<html>', '<html lang="en">'],
    },
    'document-title': {
        title: 'Page with no title',
        why: 'The title is the first thing a screen reader says, and the name on the tab.',
        code: () => ['<title></title>', '<title>What this page is</title>'],
    },
    'meta-viewport': {
        title: 'Zoom is switched off',
        why: 'People who need bigger text can’t pinch to zoom on a phone.',
        code: (tag) => [
            tag,
            '<meta name="viewport" content="width=device-width, initial-scale=1">',
        ],
    },
    'link-in-text-block': {
        title: 'Link that looks like plain text',
        why: 'Only its colour sets it apart, and not everyone sees colours the same way.',
        code: () => ['a { text-decoration: none; }', 'a { text-decoration: underline; }'],
    },
    'label-content-name-mismatch': {
        title: 'It shows one name and says another',
        why: 'People who speak to their computer say the words they see. This has a different name underneath, so nothing happens.',
        code: (tag) => [tag, 'Start the aria-label with the words on the screen.'],
    },
    list: {
        title: 'List with something else in it',
        why: 'A screen reader counts the items of a list. Anything but an item breaks the count.',
        code: (tag) => [tag, 'Keep only <li> directly inside it.'],
    },
};

/** Explains a bug in plain words, or in axe-core's own when it is a rule we have no words for. */
export function words(bug: Bug, { html, measured, summary }: Copy): Words {
    const rule = RULES[bug.rule];
    const tag = openingTag(html);
    if (!rule) {
        return { title: bug.help, why: summary, before: tag, after: '' };
    }
    const [before, after] = rule.code(tag, measured);
    return {
        title: rule.title,
        why: typeof rule.why === 'string' ? rule.why : rule.why(measured),
        before,
        after,
    };
}
