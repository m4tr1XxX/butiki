/* UTILS */
import { words } from './words.ts';

/* TYPES */
import type { Bug } from '../types/index.ts';

/** As code, so that nothing the page wrote can put a picture, a link or someone's name into an issue. */
function code(text: string) {
    return `\`${text.replace(/`/g, "'").replace(/\s+/g, ' ')}\``;
}

/** The bugs as Markdown, ready for a GitHub issue or an email. */
export function report(bugs: Bug[], address: string): string {
    const sections = bugs.map((bug, index) => {
        const [first] = bug.copies;
        const is_repeated = bug.copies.length > 1;
        const { title, why, before, after } = words(bug, first);
        return `## ${index + 1}. ${title}${is_repeated ? ` (${bug.copies.length} places)` : ''}

${why === first.summary ? code(why) : why}

${is_repeated ? 'First one' : 'Where'}: ${code(first.where)}

\`\`\`
Now: ${before}${after && `\nFix: ${after}`}
\`\`\`

More: ${bug.url}
`;
    });
    // What follows ? or # in an address can be private, such as a token or a name.
    return [
        `# Accessibility bugs on ${address.replace(/[?#].*$/, '')}\n`,
        ...sections,
        'Found with axe-core. A checker finds only some problems, so a person should still try the page.\n',
    ].join('\n');
}
