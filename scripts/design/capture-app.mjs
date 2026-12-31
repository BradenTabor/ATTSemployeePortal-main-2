#!/usr/bin/env node
/**
 * Captures candidate screenshots of the ATTS portal for a design review round.
 *
 * - starts the Vite dev server on a local port with placeholder Supabase env
 * - renders each in-scope route at 1440x900 (desktop) and 390x844 (mobile)
 * - captures scroll tiles when a page is taller than the viewport
 * - captures the auth Sign-Up state, a hero-load motion burst, and a
 *   prefers-reduced-motion frame
 * - writes into <round>/candidate/ so scripts/design/grade.mjs can grade it
 *
 * Usage: node scripts/design/capture-app.mjs --round docs/design/review/round1
 *        [--routes /] [--port 5199]
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, '../..');
const argv = process.argv.slice(2);
const arg = (n, d = null) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const ROUND = path.resolve(REPO, arg('round', 'docs/design/review/round1'));
const ROUTES = String(arg('routes', '/')).split(',').map((s) => s.trim()).filter(Boolean);
let PORT = Number(arg('port', '0'));
let BASE = '';
const OUT = path.join(ROUND, 'candidate');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ensure = (d) => fs.mkdirSync(d, { recursive: true });
const slug = (s) => (s === '/' ? 'home' : s.replace(/^\/+|\/+$/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase()) || 'home';

async function waitForServer(url, timeoutMs = 90000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return true;
    } catch { /* not up yet */ }
    await sleep(500);
  }
  return false;
}

async function dismissUpdateIfPresent(page) {
  try {
    const btn = page.getByRole('button', { name: /Update Now/i }).first();
    if (await btn.isVisible({ timeout: 800 }).catch(() => false)) {
      await btn.click({ timeout: 2500 }).catch(() => {});
      await sleep(4500);
    }
  } catch { /* ignore */ }
}

async function shot(page, file, opts = {}) {
  await page.screenshot({ path: file, type: 'jpeg', quality: 86, timeout: 45000, ...opts }).catch((e) => console.warn('shot fail', path.basename(file), e.message.slice(0, 120)));
}

async function captureRoute(browser, route, label) {
  const results = { route, label, desktop: [], mobile: [], states: [], motion: 0 };

  // ---------- desktop ----------
  const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await dctx.newPage();
  page.on('pageerror', (e) => console.warn('pageerror:', e.message.slice(0, 160)));
  await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch((e) => console.warn('goto:', e.message.slice(0, 120)));
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await sleep(2600);
  await dismissUpdateIfPresent(page);
  await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  await sleep(600);
  results.body = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 180);
  const dFile = path.join(OUT, `desktop-${label}.jpg`);
  await shot(page, dFile);
  results.desktop.push(path.basename(dFile));

  // scroll tiles if the page is taller than one viewport
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  const vh = 900;
  if (h > vh + 120) {
    let i = 0;
    for (let y = vh * 0.85; y < h && i < 10; y += vh * 0.85) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await sleep(500);
      const f = path.join(OUT, `desktop-${label}-scroll-${String(i).padStart(2, '0')}.jpg`);
      await shot(page, f);
      results.desktop.push(path.basename(f));
      i++;
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await sleep(500);
  }

  // auth mode toggle state (sign-up)
  try {
    await page.evaluate(() => window.scrollTo(0, 0));
    const toggle = page.locator('button').filter({ hasText: /^\s*Sign Up\s*$/i }).first();
    if (await toggle.count() && await toggle.isVisible().catch(() => false)) {
      await toggle.click({ timeout: 2500 }).catch(() => {});
      await sleep(1100);
      const f = path.join(OUT, `desktop-${label}-signup.jpg`);
      await shot(page, f);
      results.states.push(path.basename(f));
      const back = page.locator('button').filter({ hasText: /^\s*Sign In\s*$/i }).first();
      if (await back.count() && await back.isVisible().catch(() => false)) { await back.click({ timeout: 2000 }).catch(() => {}); await sleep(600); }
    }
  } catch { /* ignore */ }

  // interaction states: hover, focus, validation, loading, auth error
  try {
    const submitBtn = page.locator('button[type="submit"]').first();
    if (await submitBtn.count()) {
      await submitBtn.hover();
      await sleep(350);
      let f = path.join(OUT, `desktop-${label}-hover.jpg`);
      await shot(page, f); results.states.push(path.basename(f));
      await page.mouse.move(8, 8);
      await sleep(200);
    }
    const emailInput = page.locator('#auth-email');
    if (await emailInput.count()) {
      await emailInput.focus();
      await sleep(350);
      let f = path.join(OUT, `desktop-${label}-focus.jpg`);
      await shot(page, f); results.states.push(path.basename(f));

      await emailInput.fill('not-an-email');
      await page.keyboard.press('Tab');
      await sleep(600);
      f = path.join(OUT, `desktop-${label}-validation.jpg`);
      await shot(page, f); results.states.push(path.basename(f));

      await emailInput.fill('design-check@atts.test');
      await page.locator('#auth-password').fill('definitely-wrong-123');
      // Hold the auth request so the button's loading/disabled state stays visible.
      const authRoute = /\/auth\/v1\/token/;
      await page.route(authRoute, async (route) => {
        await new Promise((r) => setTimeout(r, 5000));
        await route.abort('failed').catch(() => {});
      });
      await page.locator('button[type="submit"]').first().click({ timeout: 2500 }).catch(() => {});
      await sleep(700);
      f = path.join(OUT, `desktop-${label}-loading.jpg`);
      await shot(page, f); results.states.push(path.basename(f));
      await sleep(5200);
      f = path.join(OUT, `desktop-${label}-error.jpg`);
      await shot(page, f); results.states.push(path.basename(f));
      await page.unroute(authRoute).catch(() => {});
    }
  } catch { /* ignore */ }

  // hero load motion burst
  ensure(path.join(OUT, 'motion'));
  await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  await sleep(450);
  for (let i = 0; i < 12; i++) {
    const f = path.join(OUT, 'motion', `motion-hero-${label}-${String(i).padStart(2, '0')}.jpg`);
    await shot(page, f).catch(() => {});
    await sleep(320);
    results.motion++;
  }
  await page.close().catch(() => {});
  await dctx.close().catch(() => {});

  // ---------- mobile ----------
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const mp = await mctx.newPage();
  await mp.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  await mp.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await sleep(2600);
  await dismissUpdateIfPresent(mp);
  await mp.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  await sleep(500);
  const mFile = path.join(OUT, `mobile-${label}.jpg`);
  await shot(mp, mFile);
  results.mobile.push(path.basename(mFile));
  const mh = await mp.evaluate(() => document.documentElement.scrollHeight);
  if (mh > 844 + 100) {
    let i = 0;
    for (let y = 844 * 0.85; y < mh && i < 10; y += 844 * 0.85) {
      await mp.evaluate((yy) => window.scrollTo(0, yy), y);
      await sleep(450);
      const f = path.join(OUT, `mobile-${label}-scroll-${String(i).padStart(2, '0')}.jpg`);
      await shot(mp, f);
      results.mobile.push(path.basename(f));
      i++;
    }
  }
  // mobile signup state (if toggle exists)
  try {
    await mp.evaluate(() => window.scrollTo(0, 0));
    const toggle = mp.locator('button').filter({ hasText: /^\s*Sign Up\s*$/i }).first();
    if (await toggle.count() && await toggle.isVisible().catch(() => false)) {
      await toggle.click({ timeout: 2500 }).catch(() => {});
      await sleep(1000);
      const f = path.join(OUT, `mobile-${label}-signup.jpg`);
      await shot(mp, f);
      results.states.push(path.basename(f));
    }
  } catch { /* ignore */ }
  await mp.close().catch(() => {});
  await mctx.close().catch(() => {});

  // ---------- reduced motion ----------
  const rctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const rp = await rctx.newPage();
  await rp.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  await sleep(2200);
  const rFile = path.join(OUT, `reduced-motion-desktop-${label}.jpg`);
  await shot(rp, rFile);
  results.states.push(path.basename(rFile));
  await rp.close().catch(() => {});
  await rctx.close().catch(() => {});

  return results;
}

async function main() {
  ensure(OUT);
  ensure(path.join(OUT, 'motion'));
  console.log(`round: ${path.relative(REPO, ROUND)}`);
  console.log('building production bundle for preview...');
  const env = { ...process.env, VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co', VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY || 'placeholder-anon-key' };
  spawnSync('npm', ['run', 'build'], { cwd: REPO, env, stdio: 'inherit' });
  if (!PORT) {
    PORT = await new Promise((resolve, reject) => {
      const s = net.createServer();
      s.once('error', reject);
      s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
    });
  }
  BASE = `http://127.0.0.1:${PORT}`;
  console.log('starting vite preview server on', BASE);
  const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: REPO,
    env,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (d) => { serverLog += d.toString(); });
  server.stderr.on('data', (d) => { serverLog += d.toString(); });
  const up = await waitForServer(BASE + '/');
  if (!up) { console.error('dev server did not start:\n' + serverLog.slice(-2000)); server.kill('SIGTERM'); process.exit(1); }
  console.log('dev server up at', BASE);

  const browser = await chromium.launch({ headless: true, channel: 'chrome', args: ['--disable-blink-features=AutomationControlled'] });
  const summary = [];
  try {
    for (const route of ROUTES) summary.push(await captureRoute(browser, route, slug(route)));
  } finally {
    await browser.close().catch(() => {});
    try { process.kill(-server.pid, 'SIGTERM'); } catch { /* ignore */ }
    try { server.kill('SIGTERM'); } catch { /* ignore */ }
  }
  const meta = { capturedAt: new Date().toISOString(), routes: summary, totalImages: fs.readdirSync(OUT).filter((f) => f.endsWith('.jpg')).length + (fs.existsSync(path.join(OUT, 'motion')) ? fs.readdirSync(path.join(OUT, 'motion')).length : 0) };
  fs.writeFileSync(path.join(ROUND, 'capture-meta.json'), JSON.stringify(meta, null, 2) + '\n');
  console.log(JSON.stringify(meta, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
