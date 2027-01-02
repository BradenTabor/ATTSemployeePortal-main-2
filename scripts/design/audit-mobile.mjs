#!/usr/bin/env node
/**
 * Mobile layout audit in WebKit (Safari's engine) at iPhone size.
 *
 * Measures defects instead of asking a grader: sideways overflow, side
 * gutters, dead space above the dock, small tap targets, tiny or clipped text,
 * page errors. Read-only: it only navigates and scrolls, never submits.
 * Screenshots are redacted and stay in the gitignored round directory.
 *
 * It cannot reproduce iOS GPU compositing, safe-area insets or the home-screen
 * app's viewport. Those still need a real iPhone.
 *
 *   ATTS_CAPTURE_CRED_FILE=... node scripts/design/audit-mobile.mjs --round .swarm/private-review/roundN [--routes /a,/b] [--skip-build]
 */
import { webkit, devices } from 'playwright';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const arg = (n, d = null) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const ROUND = path.resolve(REPO, arg('round', '.swarm/private-review/mobile-audit'));
const OUT = path.join(ROUND, 'candidate');
const CRED_FILE = process.env.ATTS_CAPTURE_CRED_FILE;
if (!CRED_FILE) { console.error('ATTS_CAPTURE_CRED_FILE is required'); process.exit(2); }
const cred = JSON.parse(fs.readFileSync(CRED_FILE, 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slug = (s) => s.replace(/^\/+|\/+$/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'home';

// Every static route. /safety-briefing is left out: finishing it records a briefing.
const routesSrc = fs.readFileSync(path.join(REPO, 'src/routes/index.tsx'), 'utf8');
const ALL = [...new Set([...routesSrc.matchAll(/path="(\/[^"]*)"/g)].map((m) => m[1]))]
  .filter((r) => !/[:*]/.test(r) && !['/', '/reset-password', '/safety-briefing'].includes(r));
const ROUTES = arg('routes') ? arg('routes').split(',') : ALL;

const redact = () => {
  const rules = [[/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '•••@•••'], [/\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, '•••-•••-••••']];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    let v = n.nodeValue || '';
    for (const [re, to] of rules) v = v.replace(re, to);
    if (v !== n.nodeValue) n.nodeValue = v;
  }
};

const measure = () => {
  const vw = window.innerWidth;
  const sc = document.querySelector('[data-scroll-container]') || document.scrollingElement;
  const main = document.querySelector('main') || document.body;
  const name = (el) => `${el.tagName.toLowerCase()}${el.getAttribute('data-testid') ? '#' + el.getAttribute('data-testid') : ''} "${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 32)}"`;
  // Visible means visible: a page stranded at opacity 0 by an ancestor must not pass.
  const pageOpacity = (() => { let o = 1; for (let e = main; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return +o.toFixed(2); })();
  const shown = (el) => {
    const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05 && !el.closest('.sr-only,[aria-hidden="true"]') && s.clip !== 'rect(0px, 0px, 0px, 0px)';
  };
  const scrollsX = (el) => { for (let p = el.parentElement; p && p !== sc; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== 'visible') return true; } return false; };
  const els = [...main.querySelectorAll('*')].filter(shown);
  const overflow = els.filter((el) => { const r = el.getBoundingClientRect(); return (r.right > vw + 1 || r.left < -1) && !scrollsX(el); });
  const texts = els.filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()));
  const tiny = texts.filter((el) => parseFloat(getComputedStyle(el).fontSize) < 11);
  const clipped = texts.filter((el) => { const s = getComputedStyle(el); return s.overflowX === 'hidden' && s.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2; });
  const truncated = texts.filter((el) => { const s = getComputedStyle(el); return s.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1; });
  const taps = [...main.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=tab]')].filter(shown).filter((el) => {
    const r = el.getBoundingClientRect();
    if (el.matches('a') && getComputedStyle(el).display === 'inline') return false;
    const lab = el.closest('label') || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`));
    if (el.matches('input[type=checkbox],input[type=radio],input[type=file]') && lab && lab.getBoundingClientRect().height >= 40) return false;
    if (el.closest('.tap-44')) return false; // ::after extends the hit area to 44px
    return Math.min(r.width, r.height) < 40;
  });
  const zoomers = [...main.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=file]),select,textarea')].filter(shown).filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16);
  const lefts = texts.filter((el) => !scrollsX(el)).map((el) => el.getBoundingClientRect().left).filter((x) => x >= 0);
  const st = sc.scrollTop; const base = sc === document.scrollingElement ? 0 : sc.getBoundingClientRect().top;
  const bottoms = els.filter((el) => !scrollsX(el) && (el.matches('button,a,input,img,svg,canvas') || texts.includes(el))).map((el) => el.getBoundingClientRect().bottom + st - base);
  const clearance = parseFloat(getComputedStyle(sc).paddingBottom) || 0;
  return {
    path: location.pathname, h1: (document.querySelector('h1')?.textContent || '').trim().slice(0, 40), h1s: document.querySelectorAll('h1').length,
    screens: +(sc.scrollHeight / window.innerHeight).toFixed(1), gutter: lefts.length ? Math.round(Math.min(...lefts)) : null,
    dead: bottoms.length ? Math.round(sc.scrollHeight - clearance - Math.max(...bottoms)) : null,
    overflow: overflow.slice(0, 4).map(name), nOverflow: overflow.length,
    tiny: [...new Set(tiny.map(name))].slice(0, 4), nTiny: tiny.length,
    clipped: clipped.slice(0, 4).map(name), nClipped: clipped.length,
    truncated: [...new Set(truncated.map(name))].slice(0, 5), nTruncated: truncated.length,
    taps: [...new Set(taps.map((el) => { const r = el.getBoundingClientRect(); return `${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}`; }))].slice(0, 5), nTaps: taps.length,
    zoomers: [...new Set(zoomers.map(name))].slice(0, 4), nZoom: zoomers.length,
    pageOpacity, canvas: document.querySelectorAll('canvas').length,
  };
};

async function main() {
  const env = { ...process.env, VITE_SUPABASE_URL: 'https://emqqxfzahmwnehxcpxzp.supabase.co', VITE_SUPABASE_ANON_KEY: cred.anon };
  if (!argv.includes('--skip-build')) {
    const b = spawnSync('npm', ['run', 'build'], { cwd: REPO, env, encoding: 'utf8' });
    if (b.status !== 0) { console.error('build failed', (b.stderr || '').slice(-600)); process.exit(1); }
  }
  const port = await new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
  const BASE = `http://127.0.0.1:${port}`;
  const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: REPO, env, detached: true, stdio: 'ignore' });
  const results = [];
  let browser;
  try {
    for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* starting */ } await sleep(500); }
    browser = await webkit.launch({ headless: true });
    const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    let errors = [];
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 140)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 140)); });
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${new URL(r.url()).pathname.slice(0, 80)}`); });
    await page.goto(BASE, { waitUntil: 'domcontentloaded' }); await sleep(2000);
    await page.locator('#auth-email').fill(cred.email); await page.locator('#auth-password').fill(cred.password);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((u) => new URL(u).pathname !== '/', { timeout: 30000 });
    await sleep(3000);
    console.log('signed in ->', new URL(page.url()).pathname);
    for (const route of ROUTES) {
      errors = [];
      try {
        await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 45000 });
        await page.waitForLoadState('networkidle', { timeout: 9000 }).catch(() => {});
        await sleep(1200);
        for (const n of [/^Skip$/i, /^Got it$/i, /^Not now$/i, /^Maybe later$/i]) { const b = page.getByRole('button', { name: n }).first(); if (await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await sleep(400); } }
        // Scroll through once so whileInView sections settle before measuring.
        await page.evaluate(async () => { const s = document.querySelector('[data-scroll-container]') || document.scrollingElement; for (let y = 0; y < s.scrollHeight; y += 600) { s.scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 60)); } s.scrollTo({ top: 0, behavior: 'instant' }); });
        await sleep(700);
        const m = await page.evaluate(measure);
        await page.evaluate(redact); await page.screenshot({ path: path.join(OUT, `mobile-${slug(route)}.jpg`), type: 'jpeg', quality: 80 });
        await page.evaluate(() => { const s = document.querySelector('[data-scroll-container]') || document.scrollingElement; s.scrollTo({ top: s.scrollHeight, behavior: 'instant' }); });
        await sleep(450); await page.evaluate(redact); await page.screenshot({ path: path.join(OUT, `mobile-${slug(route)}-end.jpg`), type: 'jpeg', quality: 80 });
        results.push({ route, ...m, errors: [...new Set(errors)].slice(0, 5) });
      } catch (e) { results.push({ route, failed: e.message.slice(0, 160) }); }
      fs.writeFileSync(path.join(ROUND, 'mobile-audit.json'), JSON.stringify(results, null, 1));
    }
  } finally {
    await browser?.close().catch(() => {});
    try { process.kill(-server.pid, 'SIGTERM'); } catch { /* gone */ }
  }
  console.log('audited', results.length, 'routes ->', path.relative(REPO, ROUND));
}
main().then(() => process.exit(0)).catch((e) => { console.error('FAIL', e.message.slice(0, 300)); process.exit(1); });
