/** Makes dist/extension, the folder that Chrome loads, and dist/demo, the page that shows it. */

/* PLUGINS */
import { cpSync, rmSync } from 'node:fs';
import { build } from 'esbuild';

const EXTENSION = 'dist/extension';
const DEMO = 'dist/demo';
const AXE = 'node_modules/axe-core';
/**
 * The extension is not minified on purpose: the store's reviewers, and anyone else, can read what
 * runs on their pages.
 */
const OPTIONS = {
    bundle: true,
    format: 'iife',
    target: 'chrome120',
    loader: { '.webp': 'binary', '.css': 'text' },
    charset: 'utf8',
    logLevel: 'warning',
};

rmSync('dist', { recursive: true, force: true });

cpSync('public', EXTENSION, { recursive: true });
cpSync(`${AXE}/axe.min.js`, `${EXTENSION}/axe.min.js`);
for (const file of ['LICENSE', 'LICENSE-3RD-PARTY.txt']) {
    cpSync(`${AXE}/${file}`, `${EXTENSION}/axe-core-${file}`);
}
await build({
    ...OPTIONS,
    entryPoints: { background: 'src/background.ts', butiki: 'src/extension.ts' },
    outdir: EXTENSION,
});

// The demo page runs the same code without the extension.
cpSync('demo', DEMO, { recursive: true, filter: (file) => !file.endsWith('.ts') });
cpSync('public/icons/32.png', `${DEMO}/icon.png`);
await build({ ...OPTIONS, entryPoints: ['demo/main.ts'], outdir: DEMO, minify: true });
