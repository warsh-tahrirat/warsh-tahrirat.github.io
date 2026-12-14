// Builds the PWA: stylesheet with local font files, the app bundle, and reports what is ready.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const pwa = '/downloads/pwa';
const css = fs.readFileSync('/downloads/offline/style.css', 'utf8');
const fontFaces = `
@font-face { font-family: 'WarshNaskh'; font-style: normal; font-weight: 400; font-display: swap; src: url('naskh.woff') format('woff'); }
@font-face { font-family: 'WarshSans'; font-style: normal; font-weight: 400 700; font-display: swap; src: url('sans.woff') format('woff'); }
`;
fs.writeFileSync(`${pwa}/style.css`, fontFaces + css, 'utf8');

execFileSync('npx', ['esbuild', '/downloads/offline/app.ts', '--bundle', '--minify', '--charset=utf8',
    '--format=iife', '--target=es2019', `--outfile=${pwa}/app.js`, '--log-level=warning'], { stdio: 'inherit' });

const files = fs.readdirSync(pwa, { recursive: true }).filter((f) => fs.statSync(`${pwa}/${f}`).isFile());
let total = 0;
for (const f of files.sort()) {
    const size = fs.statSync(`${pwa}/${f}`).size;
    total += size;
    console.log(String(size).padStart(8), f);
}
console.log('total', total, 'bytes');
