#!/usr/bin/env node
// Renders Graphviz DOT to an SVG that scales with the page and takes the page's fonts.
// Usage: node dot.mjs diagram.dot > diagram.svg   (needs: npm i @viz-js/viz)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const src = readFileSync(process.argv[2] || 0, 'utf8');
let viz;
for (const from of [process.cwd() + '/', import.meta.url]) {
  try { viz = createRequire(from)('@viz-js/viz'); break; } catch {}
}
if (!viz) { console.error('Install first: npm i @viz-js/viz'); process.exit(2); }
const svg = (await viz.instance()).renderString(src, { format: 'svg', engine: process.argv[3] || 'dot' });
process.stdout.write(
  svg
    .replace(/^[\s\S]*?(<svg)/, '$1') // drop the XML prolog and doctype
    .replace(/<svg width="[^"]*" height="[^"]*"/, '<svg width="100%"') // scale with the column, keep viewBox
    .replace(/ font-family="[^"]*"/g, '') // let the page's font stack apply
    .replace(/<!--[\s\S]*?-->\n?/g, ''),
);
