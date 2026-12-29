// Makes dist/extension, the folder that Chrome loads.
import { build } from 'esbuild';
import { cpSync, rmSync } from 'node:fs';

const out = 'dist/extension';
rmSync('dist', { recursive: true, force: true });
cpSync('public', out, { recursive: true });
for (const file of ['axe.min.js', 'LICENSE', 'LICENSE-3RD-PARTY.txt']) {
  cpSync(`node_modules/axe-core/${file}`, `${out}/${file === 'axe.min.js' ? file : `axe-core-${file}`}`);
}

await build({
  entryPoints: { background: 'src/background.ts', butiki: 'src/extension.ts' },
  outdir: out,
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  loader: { '.webp': 'binary', '.css': 'text' },
  charset: 'utf8',
  logLevel: 'warning',
  // Not minified on purpose: the store's reviewers, and anyone else, can read what runs on their pages.
});
