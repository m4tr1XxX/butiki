import type { Bug } from '../types.ts';
import { words } from './words.ts';

/** As code, so that nothing the page wrote can put a picture, a link or someone's name into an issue. */
const code = (text: string) => `\`${text.replace(/`/g, "'").replace(/\s+/g, ' ')}\``;

/** The bugs as Markdown, ready for a GitHub issue or an email. */
export function report(bugs: Bug[], address: string): string {
  const sections = bugs.map((bug, at) => {
    const [first] = bug.copies;
    const many = bug.copies.length > 1;
    const { title, why, before, after } = words(bug, first);
    return `## ${at + 1}. ${title}${many ? ` (${bug.copies.length} places)` : ''}

${why === first.summary ? code(why) : why}

${many ? 'First one' : 'Where'}: ${code(first.where)}

\`\`\`
Now: ${before}${after && `\nFix: ${after}`}
\`\`\`

More: ${bug.url}
`;
  });
  // What follows ? or # in an address can be private, such as a token or a name.
  return [`# Accessibility bugs on ${address.replace(/[?#].*$/, '')}\n`, ...sections, 'Found with axe-core. A checker finds only some problems, so a person should still try the page.\n'].join('\n');
}
