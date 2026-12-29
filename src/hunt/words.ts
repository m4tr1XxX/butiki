import type { Bug, Copy, Measured, Words } from '../types.ts';
import { readable } from './colour.ts';

const shorten = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1)}…` : text);

/** The attributes that help someone find the element in their own code. */
const USEFUL = /^(id|class|name|type|src|href|role|title|for|alt|content|aria-.*)$/;

/** An element's opening tag, without the attributes that only make it long. */
function openingTag(html: string) {
  const tag = html.match(/^<([\w-]+)((?:"[^"]*"|'[^']*'|[^>"'])*)/);
  if (!tag) return '<element>';
  const attributes = [...tag[2].matchAll(/([\w:-]+)(?:=("[^"]*"|'[^']*'|[^\s"']+))?/g)]
    .filter(([, name]) => USEFUL.test(name))
    .map(([, name, value]) => (value ? ` ${name}=${shorten(value, 60)}` : ` ${name}`));
  return `<${tag[1]}${attributes.join('')}>`;
}

const add = (tag: string, attribute: string) => tag.replace(/^<([\w-]+)/, `<$1 ${attribute}`);
const without = (tag: string, name: string) => tag.replace(new RegExp(` ${name}=("[^"]*"|'[^']*'|[^\\s>]+)`), '');

type Rule = {
  title: string;
  why: string | ((measured: Measured) => string);
  /** The code as it is, and the code mended. */
  code: (tag: string, measured: Measured) => [before: string, after: string];
};

const nameless = (thing: string, missing: string, attribute = 'aria-label'): Rule => ({
  title: `${thing} with no name`,
  why: `A screen reader says “${thing.toLowerCase()}”, and never ${missing}.`,
  code: (tag) => [tag, add(tag, `${attribute}="${missing}"`)],
});

const unlabelled = (title: string, why: string, label: string): Rule => ({
  title,
  why,
  code: (tag) => [tag, `<label for="name">${label}</label>\n${add(without(tag, 'id'), 'id="name"')}`],
});

const RULES: Record<string, Rule> = {
  'color-contrast': {
    title: 'Too faint to read',
    why: ({ contrastRatio, expectedContrastRatio }) =>
      `The text and its background are too alike${contrastRatio && expectedContrastRatio ? `: ${contrastRatio} to 1. Text this size needs ${parseFloat(expectedContrastRatio)} to 1` : ''}.`,
    code: (tag, measured) => {
      const colour = readable(measured);
      return [measured.fgColor ? `color: ${measured.fgColor};` : tag, colour ? `color: ${colour};` : 'Change the background: no text colour can be read on it.'];
    },
  },
  'target-size': {
    title: 'Too small to tap',
    why: ({ width, height }) => `${width && height ? `This is ${Math.round(width)} by ${Math.round(height)} pixels. ` : ''}A finger needs at least 24 by 24, or more empty space around it.`,
    code: (tag) => [tag, 'min-width: 24px; min-height: 24px;'],
  },
  'image-alt': {
    title: 'Picture with no description',
    why: 'Someone who can’t see it may only hear its file name, or nothing at all.',
    code: (tag) => [tag, add(tag, 'alt="what the picture shows"')],
  },
  'link-name': nameless('Link', 'where it goes'),
  'button-name': nameless('Button', 'what it does'),
  'input-button-name': nameless('Button', 'what it does'),
  'summary-name': nameless('Button', 'what it opens'),
  'frame-title': nameless('Frame', 'what is inside', 'title'),
  label: unlabelled('Field with no label', 'Nothing tells a screen reader what to type here.', 'What to type'),
  'select-name': unlabelled('List with no label', 'A screen reader reads the choices, and never what they are for.', 'What to choose'),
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
    code: (tag) => [tag, '<meta name="viewport" content="width=device-width, initial-scale=1">'],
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
  if (!rule) return { title: bug.help, why: summary, before: tag, after: '' };
  const [before, after] = rule.code(tag, measured);
  return { title: rule.title, why: typeof rule.why === 'string' ? rule.why : rule.why(measured), before, after };
}
