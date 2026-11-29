// Turns the single-file build into page content for a claude.ai artifact:
// the artifact host supplies <!doctype>, <html>, <head>, <body> and the viewport meta itself.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const src = readFileSync(new URL('../dist-single/index.html', import.meta.url), 'utf8');
const title = src.match(/<title>[\s\S]*?<\/title>/)?.[0] ?? '<title>Physics Conquest</title>';
let body = src
  .replace(/<!doctype html>/i, '')
  .replace(/<\/?html[^>]*>/gi, '')
  .replace(/<\/?head>/gi, '')
  .replace(/<\/?body[^>]*>/gi, '')
  .replace(/<meta charset[^>]*>/i, '')
  .replace(/<meta name="viewport"[^>]*>/i, '')
  .replace(/<meta name="theme-color"[^>]*>/i, '')
  .replace(/<title>[\s\S]*?<\/title>/, '');
const out = `${title.replace(/<title>.*<\/title>/, '<title>Physics Conquest</title>')}\n<meta name="claude:viewport-fit-sides" content="cover">\n<style>body{background:#040816}</style>\n${body.trim()}\n`;
mkdirSync(new URL('../dist-artifact/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist-artifact/index.html', import.meta.url), out);
console.log(`dist-artifact/index.html  ${(out.length / 1024).toFixed(0)} KB`);
