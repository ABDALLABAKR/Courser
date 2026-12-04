// Builds an artifact-hostable copy in dist-artifact/: the same app, with the hand
// model shipped as base64 JSON ({"glb": "..."}) for hosts that cannot serve .glb.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
const out = 'dist-artifact';
execSync(`npx vite build --outDir ${out} --emptyOutDir`, { stdio: 'inherit' });
const glb = readFileSync(`${out}/models/right-hand.glb`);
writeFileSync(`${out}/models/right-hand.glb.json`, JSON.stringify({ glb: glb.toString('base64') }));
rmSync(`${out}/models/right-hand.glb`);
// browsers use the woff2 KaTeX fonts; drop the older formats
const files = readdirSync(`${out}/assets`);
const font = (f) => f.split('-').slice(0, 2).join('-'); // e.g. KaTeX_Main-Regular
const has2 = new Set(files.filter((f) => f.endsWith('.woff2')).map(font));
for (const f of files) if (/\.(woff|ttf)$/.test(f) && (has2.has(font(f)) || f.endsWith('.ttf'))) rmSync(`${out}/assets/${f}`);
console.log(`wrote ${out}/models/right-hand.glb.json (${(glb.length / 1048576).toFixed(1)} MB model)`);
