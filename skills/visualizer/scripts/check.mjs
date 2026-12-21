#!/usr/bin/env node
// Checks a visual brief the way a restricted viewer will show it, and saves screenshots to look at.
// Usage: node check.mjs brief.html [out-folder]
// Needs `playwright` or `playwright-core` (npm i playwright-core) and Chrome or a Playwright browser.
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, statSync } from 'node:fs';
import { resolve, join, basename } from 'node:path';
import { createRequire } from 'node:module';

const [file, outArg] = process.argv.slice(2);
if (!file) { console.error('usage: node check.mjs brief.html [out-folder]'); process.exit(2); }
const path = resolve(file);
const out = resolve(outArg || join(path, '..', basename(path, '.html') + '-check'));
mkdirSync(out, { recursive: true });
const html = readFileSync(path, 'utf8');
const problems = [];
const notes = [];

// 1. Self-contained: a strict viewer allows no network, no web fonts and only data: images.
const staticRules = [
  [/<script[^>]+src=/i, 'external <script src>'],
  [/<link[^>]+rel=["']?stylesheet/i, 'external stylesheet'],
  [/@font-face|@import/i, '@font-face or @import (strict viewers block web fonts; use a system font stack)'],
  [/<img[^>]+src=["'](?!data:)/i, '<img> pointing at a file or URL (inline the SVG, or use a data: URI)'],
  [/url\((?!["']?(data:|#))/i, 'CSS url() pointing outside the file'],
  [/<foreignObject/i, '<foreignObject> (HTML inside a diagram)'],
  [/<iframe/i, '<iframe>'],
];
for (const [re, what] of staticRules) if (re.test(html)) problems.push(`self-contained: ${what}`);
const bytes = statSync(path).size;
if (bytes > 25 * 1024 * 1024) problems.push(`file is ${(bytes / 1e6).toFixed(1)} MB, over 25 MB`);

// Served with the same rules as Acobot's viewer: sandboxed, no network, no fonts, data: images only.
const CSP = "sandbox allow-scripts allow-popups; default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'";
const frameHost = `<!doctype html><body style="margin:0;background:#888"><iframe id=f src="/brief.html" sandbox="allow-scripts allow-popups" style="width:768px;height:448px;border:0;background:#fff"></iframe>`;
const server = createServer((req, res) => {
  if (req.url === '/brief.html') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': CSP }); res.end(html); }
  else { res.writeHead(200, { 'content-type': 'text/html' }); res.end(frameHost); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const require = createRequire(import.meta.url);
const tryReq = (m) => { for (const from of [process.cwd() + '/', import.meta.url]) { try { return createRequire(from)(m); } catch {} } return null; };
const pw = tryReq('playwright') || tryReq('playwright-core');
if (!pw) { console.error('Install playwright-core first: npm i playwright-core'); process.exit(2); }
let browser;
for (const opts of [{}, { channel: 'chrome' }, { executablePath: '/usr/bin/google-chrome' }]) {
  try { browser = await pw.chromium.launch(opts); break; } catch {}
}
if (!browser) { console.error('No Chrome found. Run: npx playwright install chromium'); process.exit(2); }

// Measures every diagram: rendered text size, labels running into each other or out of their shape or the drawing.
const measure = () => {
  const figs = [...document.querySelectorAll('svg')].filter((s) => !s.parentElement.closest('svg') && s.getBoundingClientRect().width > 120);
  const shapeSel = 'rect,ellipse,circle,polygon,path';
  return figs.map((svg, i) => {
    const box = svg.getBoundingClientRect();
    const texts = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim() && getComputedStyle(t).visibility !== 'hidden' && getComputedStyle(t).display !== 'none');
    const rects = texts.map((t) => t.getBoundingClientRect());
    const shapeEls = [...svg.querySelectorAll(shapeSel)].filter((s) => getComputedStyle(s).fill !== 'none' && getComputedStyle(s).fill !== 'rgba(0, 0, 0, 0)').map((s) => ({ r: s.getBoundingClientRect(), fill: getComputedStyle(s).fill }));
    const shapes = shapeEls.map((s) => s.r).filter((r) => r.width > 4 && r.height > 4 && r.width < box.width * 0.9);
    // Text contrast against the smallest filled shape behind it (or white paper).
    const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
    const lumOf = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const faint = [];
    const sizes = rects.map((r, k) => parseFloat(getComputedStyle(texts[k]).fontSize) * (box.width / (svg.viewBox.baseVal?.width || box.width)));
    const overlaps = [];
    for (let a = 0; a < rects.length; a++) for (let b = a + 1; b < rects.length; b++) {
      const A = rects[a], B = rects[b];
      const w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
      if (w > 2 && h > 2 && texts[a].parentNode !== texts[b].parentNode) overlaps.push(`"${texts[a].textContent.trim().slice(0, 30)}" / "${texts[b].textContent.trim().slice(0, 30)}"`);
    }
    const outside = [], spill = [];
    rects.forEach((r, k) => {
      const label = texts[k].textContent.trim().slice(0, 40);
      if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) outside.push(label);
      const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
      const holders = shapes.filter((s) => s.left <= cx && cx <= s.right && s.top <= cy && cy <= s.bottom);
      const behind = shapeEls.filter(({ r: s }) => s.left <= cx && cx <= s.right && s.top <= cy && cy <= s.bottom && s.width < box.width * 0.98);
      const bgEl = behind.length ? behind.reduce((m, x) => (x.r.width * x.r.height < m.r.width * m.r.height ? x : m)) : null;
      const bgc = bgEl && rgb(bgEl.fill).length >= 3 && !(rgb(bgEl.fill)[3] < 0.5) ? rgb(bgEl.fill) : [255, 255, 255];
      const tcs = getComputedStyle(texts[k]), tc = rgb(tcs.fill), a = Math.min(tc[3] ?? 1, parseFloat(tcs.fillOpacity), parseFloat(tcs.opacity));
      if (tc.length >= 3) {
        const mix = tc.slice(0, 3).map((v, j) => v * a + bgc[j] * (1 - a));
        const [hi, lo] = [lumOf(mix), lumOf(bgc)].sort((x, y) => y - x);
        if ((hi + 0.05) / (lo + 0.05) < 4.5) faint.push(label);
      }
      if (!holders.length) return;
      const s = holders.reduce((m, x) => (x.width * x.height < m.width * m.height ? x : m));
      if (r.left < s.left - 2 || r.right > s.right + 2) spill.push(label);
    });
    // Lines running through a label, unless a filled shape painted later covers the line there.
    const filled = [...svg.querySelectorAll(shapeSel)].filter((s) => { const f = getComputedStyle(s).fill; return f !== 'none' && f !== 'rgba(0, 0, 0, 0)'; });
    // Faint lines (chart gridlines, light dividers) may pass behind text; only strong lines count.
    const strong = (cs) => {
      const c = (cs.stroke.match(/[\d.]+/g) || []).map(Number);
      if (c.length < 3 || (c.length > 3 && c[3] < 0.5)) return false;
      const lum = (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
      return lum < 0.75 && parseFloat(cs.strokeWidth) >= 0.8 && parseFloat(cs.strokeOpacity) >= 0.5 && parseFloat(cs.opacity) >= 0.5;
    };
    const lines = [...svg.querySelectorAll('path,line,polyline')].filter((p) => { const cs = getComputedStyle(p); return cs.stroke !== 'none' && (cs.fill === 'none' || cs.fill === 'rgba(0, 0, 0, 0)') && strong(cs) && !p.closest('marker,defs'); });
    const crossed = new Set();
    for (const p of lines) {
      if (crossed.size > 8) break;
      let len = 0; try { len = p.getTotalLength(); } catch { continue; }
      const m = p.getScreenCTM(); if (!m || len < 4) continue;
      const later = filled.filter((s) => p.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING).map((s) => s.getBoundingClientRect());
      for (let d = 0; d <= len; d += 3) {
        const q = p.getPointAtLength(d), x = m.a * q.x + m.c * q.y + m.e, y = m.b * q.x + m.d * q.y + m.f;
        const k = rects.findIndex((r) => x > r.left + 2 && x < r.right - 2 && y > r.top + 3 && y < r.bottom - 3);
        if (k < 0 || later.some((s) => x >= s.left && x <= s.right && y >= s.top && y <= s.bottom)) continue;
        crossed.add(texts[k].textContent.trim().slice(0, 30));
      }
    }
    const id = svg.closest('figure')?.id || svg.id || `svg#${i + 1}`;
    // Wider than the page, or inside a box that scrolls sideways: part of the picture is hidden.
    let sideways = box.right > innerWidth + 1 || box.left < -1;
    for (let el = svg.parentElement; el && el !== document.body; el = el.parentElement) if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== 'visible') sideways = true;
    return { id, width: Math.round(box.width), height: Math.round(box.height), labels: texts.length, minText: sizes.length ? +Math.min(...sizes).toFixed(1) : null, overlaps, outside, spill, sideways, crossed: [...crossed], faint };
  });
};

const report = { file: path, bytes, problems, notes, widths: {} };
// The 768px width is Acobot's inline viewer; it gets only measured, not screenshotted (the frame shot below shows it).
for (const [name, vw, vh, scale] of [['desktop', 1280, 900, 1], ['viewer', 768, 448, 1], ['phone', 390, 844, 2]]) {
  const page = await browser.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: scale });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 160)));
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  await page.goto(base + '/brief.html');
  await page.waitForTimeout(600);
  const info = await page.evaluate(() => ({
    scrollW: document.scrollingElement.scrollWidth, innerW: innerWidth, height: document.scrollingElement.scrollHeight,
    svgs: document.querySelectorAll('svg').length,
    font: getComputedStyle(document.body).fontFamily,
    smallBody: [...document.querySelectorAll('p,li,figcaption,td')].filter((e) => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 13).length,
    // Main-path clutter: long captions and long note lists outside the "More detail" blocks.
    longCaptions: [...document.querySelectorAll('figcaption')].filter((c) => !c.closest('details') && c.textContent.trim().split(/\s+/).length > 45).map((c) => c.closest('figure')?.id || c.textContent.trim().slice(0, 20)),
    // Figures in the main story: everything outside the reference part and the "More detail" blocks.
    storyFigs: [...document.querySelectorAll('figure')].filter((f) => !f.closest('.reference, details')).length,
    longNotes: [...document.querySelectorAll('figure')].filter((f) => [...f.querySelectorAll(':scope > ol > li, :scope > ul > li')].length > 6).map((f) => f.id || f.querySelector('figcaption')?.textContent.trim().slice(0, 12) || 'a figure'),
  }));
  // Measure with every "More detail" block open, then close them again for the screenshots.
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.dataset.wasOpen = d.open ? '1' : ''; d.open = true; }));
  const figs = await page.evaluate(measure);
  if (name === 'desktop') report.details = await page.evaluate(() => [...document.querySelectorAll('details')].map((d) => {
    let el = d, h = null;
    while (el && !h) { el = el.previousElementSibling || el.parentElement; if (el && /^H[1-3]$/.test(el.tagName)) h = el; else if (el) h = el.querySelector('h2, h3'); }
    return `## ${h ? h.textContent.trim() : 'More detail'}\n\n${d.innerText.trim()}`;
  }));
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = d.dataset.wasOpen === '1'; }));
  report.widths[name] = { ...info, errors, figures: figs };
  if (info.scrollW > info.innerW + 1) problems.push(`${name}: page scrolls sideways (${info.scrollW}px wide in ${info.innerW}px)`);
  if (errors.length) problems.push(`${name}: console errors: ${errors.slice(0, 3).join(' | ')}`);
  if (info.smallBody) problems.push(`${name}: ${info.smallBody} text blocks under 13px`);
  if (name === 'desktop' && info.longCaptions.length) problems.push(`captions over 45 words (keep the main path short; move the rest into "More detail"): ${info.longCaptions.slice(0, 6).join(', ')}`);
  if (name === 'desktop' && info.longNotes.length) problems.push(`more than 6 visible notes under a figure (move edge cases into "More detail"): ${info.longNotes.slice(0, 6).join(', ')}`);
  if (name === 'desktop' && info.storyFigs > 12) problems.push(`${info.storyFigs} figures in the main story (want 12 or fewer): keep the story to what a newcomer needs and move rare cases, exhaustive lists, formats and lookup tables into the reference part (<section class="reference">)`);
  const floor = name === 'desktop' ? 14 : 11;
  for (const f of figs) {
    if (f.minText !== null && f.minText < floor) problems.push(`${name}: ${f.id} smallest label renders at ${f.minText}px (want ${floor}+; use larger text, simplify, or show the portrait version at this width)`);
    if (f.overlaps.length) problems.push(`${name}: ${f.id} labels overlap: ${f.overlaps.slice(0, 4).join('; ')}`);
    if (f.outside.length) problems.push(`${name}: ${f.id} labels cut off at the edge: ${f.outside.slice(0, 4).join('; ')}`);
    if (f.spill.length) problems.push(`${name}: ${f.id} labels spill out of their shape: ${f.spill.slice(0, 4).join('; ')}`);
    if (f.faint.length) problems.push(`${name}: ${f.id} labels too faint to read (contrast under 4.5:1): ${f.faint.slice(0, 4).join('; ')}`);
    if (f.crossed.length) problems.push(`${name}: ${f.id} lines run through labels: ${f.crossed.slice(0, 4).join('; ')}`);
    if (f.sideways) problems.push(`${name}: ${f.id} is wider than the column and must be scrolled sideways (draw a ${name === 'desktop' ? 'version that fits' : 'portrait version for narrow screens'})`);
  }
  // Screenshots in slices a person (or model) can read.
  const slice = name === 'phone' ? 1400 : 1600;
  let n = 0;
  if (name === 'viewer') { notes.push(`viewer: ${figs.length} diagrams measured at 768px`); await page.close(); continue; }
  for (let y = 0; y < info.height; y += slice, n++) {
    await page.screenshot({ path: join(out, `${name}-${String(n + 1).padStart(2, '0')}.png`), fullPage: true, clip: { x: 0, y, width: vw, height: Math.min(slice, info.height - y) } });
  }
  notes.push(`${name}: ${n} screenshots, page ${info.height}px tall, ${figs.length} diagrams, body font: ${info.font}`);
  await page.close();
}

// 2. Inside a 768x448 sandboxed frame, as Acobot shows it inline: the brief must scroll and its links must move it.
const host = await browser.newPage({ viewport: { width: 800, height: 500 } });
await host.goto(base + '/');
await host.waitForTimeout(600);
const frame = host.frames().find((f) => f.url().endsWith('/brief.html'));
const scroll = await frame.evaluate(async () => {
  const before = scrollY;
  window.scrollBy(0, 600);
  await new Promise((r) => setTimeout(r, 300));
  const moved = scrollY > before;
  window.scrollTo(0, 0);
  const links = [...document.querySelectorAll('a[href^="#"]')].filter((a) => a.getAttribute('href').length > 1);
  const first = [...document.querySelectorAll('svg')].find((s) => !s.parentElement.closest('svg') && s.getBoundingClientRect().width > 120);
  const box = first?.getBoundingClientRect();
  const firstTop = box ? Math.round(box.top) : null;
  const shown = box ? Math.round(100 * (Math.min(innerHeight, box.bottom) - Math.max(0, box.top)) / box.height) : 0;
  return { moved, links: links.length, scrollH: document.scrollingElement.scrollHeight, firstTop, shown, viewH: innerHeight };
});
if (scroll.firstTop === null || scroll.firstTop > scroll.viewH / 2) problems.push(`frame: the overview diagram must fill at least the lower half of a 768x448 viewer's first screen (it starts at ${scroll.firstTop}px, want ${scroll.viewH / 2} or less); shorten the headline and lead so it comes right after them`);
else if (scroll.shown < 50) problems.push(`frame: only ${scroll.shown}% of the overview diagram shows on a 768x448 viewer's first screen (want half or more); keep the overview to a few steps, drawn landscape and short enough to stay wide at 768px (a portrait version only for phones), with lines labelled directly instead of a key`);
await host.mouse.move(380, 250);
await host.mouse.wheel(0, 800);
await host.waitForTimeout(400);
const wheeled = await frame.evaluate(() => scrollY);
if (!scroll.moved || wheeled === 0) problems.push('frame: brief does not scroll inside a 768x448 viewer (avoid fixed-height wrappers, overflow:hidden on html/body, 100vh layouts)');
const linkResults = [];
const hrefs = await frame.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')).filter((h) => h.length > 1));
for (const href of [...new Set(hrefs)].slice(0, 30)) {
  await frame.evaluate(() => window.scrollTo(0, 0));
  const ok = await frame.evaluate(async (h) => {
    const target = document.getElementById(decodeURIComponent(h.slice(1)));
    if (!target) return 'missing target';
    const a = [...document.querySelectorAll('a')].find((x) => x.getAttribute('href') === h && x.offsetParent);
    if (!a) return 'ok (link hidden at this width)';
    a.click();
    await new Promise((r) => setTimeout(r, 700));
    const top = target.getBoundingClientRect().top;
    return top > -5 && top < innerHeight ? 'ok' : `target not in view (top ${Math.round(top)})`;
  }, href);
  linkResults.push(`${href}: ${ok}`);
  if (!ok.startsWith('ok')) problems.push(`frame: link ${href} ${ok}`);
}
await frame.evaluate(() => window.scrollTo(0, 0));
await host.screenshot({ path: join(out, 'frame-768x448.png') });
notes.push(`frame: scrolls=${scroll.moved && wheeled > 0}, ${hrefs.length} in-page links checked`);
report.links = linkResults;
await browser.close();
server.close();

const { writeFileSync } = await import('node:fs');
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
// The "More detail" text, which the screenshots show closed, for reviewers who read screenshots only.
writeFileSync(join(out, 'details.md'), (report.details || []).join('\n\n'));
console.log(notes.join('\n'));
for (const [name, w] of Object.entries(report.widths)) for (const f of w.figures) console.log(`${name} ${f.id}: ${f.width}x${f.height}, ${f.labels} labels, smallest ${f.minText}px`);
console.log(problems.length ? `\n${problems.length} problem(s):\n- ` + problems.join('\n- ') : '\nNo problems found. Now look at every screenshot yourself.');
console.log(`\nScreenshots and report: ${out}`);
process.exit(problems.length ? 1 : 0);
