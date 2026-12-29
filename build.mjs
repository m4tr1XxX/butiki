// Makes dist/extension, the folder that Chrome loads, and dist/demo, the page that shows it.
import { build } from 'esbuild';
import { cpSync, rmSync } from 'node:fs';

const out = 'dist/extension';
rmSync('dist', { recursive: true, force: true });
cpSync('public', out, { recursive: true });
for (const file of ['axe.min.js', 'LICENSE', 'LICENSE-3RD-PARTY.txt']) {
  cpSync(`node_modules/axe-core/${file}`, `${out}/${file === 'axe.min.js' ? file : `axe-core-${file}`}`);
}

const options = {
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  loader: { '.webp': 'binary', '.css': 'text' },
  charset: 'utf8',
  logLevel: 'warning',
  // Not minified on purpose: the store's reviewers, and anyone else, can read what runs on their pages.
};
await build({ ...options, entryPoints: { background: 'src/background.ts', butiki: 'src/extension.ts' }, outdir: out });

// The demo page runs the same code without the extension.
const demo = 'dist/demo';
cpSync('demo', demo, { recursive: true, filter: (file) => !file.endsWith('.ts') });
cpSync('public/icons/32.png', `${demo}/icon.png`);
await build({ ...options, entryPoints: ['demo/main.ts'], outdir: demo, minify: true });
