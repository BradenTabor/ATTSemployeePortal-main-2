#!/usr/bin/env node
/**
 * Authenticated candidate capture for the ATTS design review (PRIVATE).
 *
 * Signs in with the owner-provided account against the production Supabase
 * project on a LOCAL preview build, dismisses onboarding overlays, redacts
 * emails / phone numbers / long token-like strings (e.g. monitor passwords)
 * in the page before every screenshot, and writes the images to a gitignored
 * round directory (default `.swarm/private-review/<round>`).
 *
 * Credentials are read from a JSON file passed via ATTS_CAPTURE_CRED_FILE:
 *   { "email": "...", "password": "...", "anon": "<prod anon key>" }
 * The file is never read from or written to the repository.
 *
 * Usage:
 *   ATTS_CAPTURE_CRED_FILE=/path/cred.json node scripts/design/capture-private.mjs \
 *     --round .swarm/private-review/round5 [--routes /admin,/forms,/profile] [--port 0]
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, '../..');
const argv = process.argv.slice(2);
const arg = (n, d = null) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const ROUND = path.resolve(REPO, arg('round', '.swarm/private-review/round5'));
const ROUTES = String(arg('routes', '/admin')).split(',').map((s) => s.trim()).filter(Boolean);
const OUT = path.join(ROUND, 'candidate');
const CRED_FILE = process.env.ATTS_CAPTURE_CRED_FILE;
const PROD_URL = 'https://emqqxfzahmwnehxcpxzp.supabase.co';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ensure = (d) => fs.mkdirSync(d, { recursive: true });
const slug = (s) => (s === '/' ? 'home' : s.replace(/^\/+|\/+$/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase()) || 'home';

if (!CRED_FILE) { console.error('ATTS_CAPTURE_CRED_FILE is required'); process.exit(2); }
const cred = JSON.parse(fs.readFileSync(CRED_FILE, 'utf8'));
if (!cred.email || !cred.password || !cred.anon) { console.error('cred file needs email, password, anon'); process.exit(2); }
ensure(OUT);
ensure(path.join(OUT, 'motion'));

async function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}
async function waitForServer(url, timeoutMs = 90000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const r = await fetch(url); if (r.ok) return true; } catch { /* not up */ }
    await sleep(500);
  }
  return false;
}

async function redact(page) {
  await page.evaluate(() => {
    const email = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
    const longToken = /\b(?=[A-Za-z0-9_-]{16,}\b)(?=.*[0-9])[A-Za-z0-9_-]{16,}\b/g;
    const phone = /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g;
    const maskText = (t) => t.replace(email, '•••@•••').replace(phone, '•••-•••-••••').replace(longToken, '••••••••');
    const run = () => {
      try {
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) {
          const v = n.nodeValue || '';
          const masked = maskText(v);
          if (masked !== v) n.nodeValue = masked;
        }
        document.querySelectorAll('[title],[aria-label],[placeholder],[alt]').forEach((el) => {
          ['title', 'aria-label', 'placeholder', 'alt'].forEach((attr) => {
            const v = el.getAttribute(attr);
            if (v) {
              const masked = maskText(v);
              if (masked !== v) el.setAttribute(attr, masked);
            }
          });
        });
        document.querySelectorAll('input, textarea').forEach((el) => {
          const v = el.value || '';
          if (el.type === 'password' && v) el.value = '••••••••';
          else if (v && (v.match(email) || v.match(longToken) || v.match(phone))) el.value = '••••••••';
        });
      } catch { /* page navigating */ }
    };
    run();
    // Keep masking async-loaded content (e.g., profile email arriving during loading)
    if (!window.__canopyRedactTimer) window.__canopyRedactTimer = setInterval(run, 70);
  });
}

async function dismissOverlays(page) {
  for (const name of [/^Skip$/i, /^Close$/i, /^Got it$/i, /^Not now$/i, /^Dismiss$/i, /^Maybe later$/i, /^No thanks$/i]) {
    const b = page.getByRole('button', { name }).first();
    if (await b.isVisible().catch(() => false)) { await b.click({ timeout: 2000 }).catch(() => {}); await sleep(600); }
  }
  await page.keyboard.press('Escape').catch(() => {});
  await sleep(400);
}

async function shot(page, file) {
  await redact(page).catch(() => {});
  await sleep(140);
  await redact(page).catch(() => {});
  await page.screenshot({ path: file, type: 'jpeg', quality: 84, timeout: 45000 }).catch((e) => console.warn('shot fail', path.basename(file), e.message.slice(0, 100)));
}

async function capture(page, route, label, prefix, tiles) {
  await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  const earlyFiles = [];
  if (prefix === 'desktop' && ['/admin','/forms','/profile','/announcements'].includes(route)) {
    await sleep(180);
    const lf = path.join(OUT, `${prefix}-${label}-loading.jpg`);
    await shot(page, lf); earlyFiles.push(path.basename(lf));
  }
  await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
  await sleep(2600);
  await dismissOverlays(page);
  await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  await sleep(400);
  const files = [];
  const top = path.join(OUT, `${prefix}-${label}.jpg`);
  await shot(page, top); files.push(path.basename(top));
  // The app scrolls an inner container ([data-scroll-container]) instead of the document.
  const sc = await page.evaluate(() => {
    const el = document.querySelector('[data-scroll-container]');
    if (el && el.scrollHeight > el.clientHeight + 80) return { inner: true, h: el.scrollHeight, vh: el.clientHeight };
    return { inner: false, h: document.documentElement.scrollHeight, vh: window.innerHeight };
  });
  if (tiles && sc.h > sc.vh + 120) {
    let i = 0;
    for (let y = sc.vh * 0.85; y < sc.h && i < tiles; y += sc.vh * 0.85) {
      await page.evaluate(({ yy, inner }) => {
        if (inner) { const el = document.querySelector('[data-scroll-container]'); if (el) el.scrollTo(0, yy); }
        else window.scrollTo(0, yy);
      }, { yy: y, inner: sc.inner });
      await sleep(750);
      const f = path.join(OUT, `${prefix}-${label}-scroll-${String(i).padStart(2, '0')}.jpg`);
      await shot(page, f); files.push(path.basename(f));
      i++;
    }
    await page.evaluate((inner) => {
      if (inner) { const el = document.querySelector('[data-scroll-container]'); if (el) el.scrollTo(0, 0); }
      else window.scrollTo(0, 0);
    }, sc.inner);
    await sleep(400);
  }
  // Offline state (desktop): flip the context offline while the page is loaded
  if (prefix === 'desktop' && ['/admin','/forms','/profile','/announcements'].includes(route)) {
    try {
      await page.context().setOffline(true);
      await sleep(1400);
      const of = path.join(OUT, `${prefix}-${label}-offline.jpg`);
      await shot(page, of); files.push(path.basename(of));
      await page.context().setOffline(false);
      await sleep(600);
    } catch { /* ignore offline capture */ }
  }
  files.push(...earlyFiles);
  // Open the first available form from the Forms hub and capture it without submitting (desktop)
  if (prefix === 'desktop' && route === '/forms') {
    try {
      const href = await page.locator('a[href]').evaluateAll((as) => { const list = as.map((a) => a.getAttribute('href')); return list.find((h) => h && !/google|docs\./i.test(h) && /^#?\/forms\//i.test(h.replace(/^#/, ''))) || null; });
      if (href) {
        await page.goto(new URL(href, BASE).toString(), { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});
        await sleep(2200);
        if (page.url().startsWith(BASE) && !/accounts\.google|docs\.google/i.test(page.url())) {
          const ff = path.join(OUT, 'desktop-form-open.jpg');
          await shot(page, ff); files.push(path.basename(ff));
        }
      }
    } catch { /* ignore form open */ }
  }
  // Keyboard-focus evidence on the admin dashboard (desktop)
  if (prefix === 'desktop' && route === '/admin') {
    try {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.locator('body').click({ position: { x: 4, y: 4 } }).catch(() => {});
      for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
      await sleep(350);
      const kf = path.join(OUT, 'desktop-admin-keyboard-focus.jpg');
      await shot(page, kf); files.push(path.basename(kf));
    } catch { /* ignore */ }
  }
  // Expanded mobile admin Sections menu
  if (prefix === 'mobile' && route === '/admin') {
    try {
      const btn = page.locator('button').filter({ hasText: /sections/i }).first();
      if (await btn.count() && await btn.isVisible().catch(() => false)) {
        await btn.click({ timeout: 2000 }).catch(() => {});
        await sleep(600);
        const sf = path.join(OUT, 'mobile-admin-sections-open.jpg');
        await shot(page, sf); files.push(path.basename(sf));
        await page.keyboard.press('Escape').catch(() => {});
      }
    } catch { /* ignore */ }
  }
  // Expanded admin disclosure + opened announcement detail modal (desktop)
  if (prefix === 'desktop' && route === '/admin') {
    try {
      const dis = page.locator('[aria-expanded="false"]').first();
      if (await dis.count() && await dis.isVisible().catch(() => false)) {
        await dis.click({ timeout: 2000 }).catch(() => {});
        await sleep(700);
        const df = path.join(OUT, 'desktop-admin-expanded.jpg');
        await shot(page, df); files.push(path.basename(df));
      }
    } catch { /* ignore */ }
  }
  if ((prefix === 'desktop' || prefix === 'mobile') && route === '/announcements') {
    try {
      const opener = page.locator('button, [role="button"], a').filter({ hasText: /read|open|view/i }).first();
      if (await opener.count() && await opener.isVisible().catch(() => false)) {
        await opener.click({ timeout: 2000 }).catch(() => {});
        await sleep(800);
        const af = path.join(OUT, `${prefix}-announcements-open.jpg`);
        await shot(page, af); files.push(path.basename(af));
        await page.keyboard.press('Escape').catch(() => {});
        await sleep(600);
        const rf = path.join(OUT, `${prefix}-announcements-return.jpg`);
        await shot(page, rf); files.push(path.basename(rf));
      }
    } catch { /* ignore */ }
  }
  // Daily JSA wizard step captures (no submission — navigate steps 2/3/4/6 via stepper)
  if (route === '/forms/jsa') {
    const stepIds = prefix === 'desktop' ? [2, 3, 4, 5, 6] : [5, 6];
    for (const n of stepIds) {
      try {
        const btn = page.locator(`[data-testid="jsa-step-${n}"]`).first();
        await btn.scrollIntoViewIfNeeded().catch(() => {});
        if (await btn.count() && await btn.isVisible().catch(() => false)) {
          await btn.click({ timeout: 2500 }).catch(() => {});
          await sleep(1100);
          const jf = path.join(OUT, `${prefix}-forms-jsa-step${n}.jpg`);
          await shot(page, jf); files.push(path.basename(jf));
        }
      } catch { /* ignore jsa step */ }
    }
  }
  // Forms hub empty-search state (desktop)
  if (route === '/forms' && prefix === 'desktop') {
    try {
      const search = page.locator('#forms-search').first();
      if (await search.count() && await search.isVisible().catch(() => false)) {
        await search.fill('zzzz-no-matching-form'); await sleep(900);
        const ef = path.join(OUT, 'desktop-forms-empty.jpg'); await shot(page, ef); files.push(path.basename(ef));
        await search.fill(''); await sleep(500);
      }
    } catch { /* ignore */ }
  }
  return { route, label, prefix, files };
}

let BASE = '';
async function main() {
  const env = { ...process.env, VITE_SUPABASE_URL: PROD_URL, VITE_SUPABASE_ANON_KEY: cred.anon };
  console.log('building preview bundle with production Supabase env...');
  const bld = spawnSync('npm', ['run', 'build'], { cwd: REPO, env, encoding: 'utf8' });
  if (bld.status !== 0) { console.error('build failed:', (bld.stderr || '').slice(-800)); process.exit(1); }
  const port = Number(arg('port', '0')) || await freePort();
  BASE = `http://127.0.0.1:${port}`;
  console.log('starting preview on', BASE);
  const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: REPO, env, detached: true, stdio: 'ignore' });
  if (!(await waitForServer(BASE + '/'))) { console.error('preview did not start'); try { process.kill(-server.pid, 'SIGTERM'); } catch {} process.exit(1); }

  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  const summary = { capturedAt: new Date().toISOString(), routes: [], files: [] };
  try {
    // Public login screen (logged out)
    const pub = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    const pp = await pub.newPage();
    const r1 = await capture(pp, '/', 'home', 'desktop', 0);
    summary.routes.push(r1); summary.files.push(...r1.files);
    // Public auth interaction states (hover, focus, validation, loading, auth error, signup)
    try {
      const authFiles = [];
      const sub = pp.locator('button[type="submit"]').first();
      await sub.hover().catch(() => {}); await sleep(350);
      let f = path.join(OUT, 'desktop-home-hover.jpg'); await shot(pp, f); authFiles.push(path.basename(f));
      const em = pp.locator('#auth-email');
      await em.focus(); await sleep(300);
      f = path.join(OUT, 'desktop-home-focus.jpg'); await shot(pp, f); authFiles.push(path.basename(f));
      await em.fill('not-an-email'); await pp.keyboard.press('Tab'); await sleep(550);
      f = path.join(OUT, 'desktop-home-validation.jpg'); await shot(pp, f); authFiles.push(path.basename(f));
      await em.fill('design-check@atts.test'); await pp.locator('#auth-password').fill('wrong-password-123');
      const authRoute = /\/auth\/v1\/token/;
      await pp.route(authRoute, async (route) => { await sleep(4000); await route.abort('failed').catch(() => {}); });
      await pp.locator('button[type="submit"]').first().click({ timeout: 2500 }).catch(() => {});
      await sleep(700);
      f = path.join(OUT, 'desktop-home-loading.jpg'); await shot(pp, f); authFiles.push(path.basename(f));
      await sleep(4200);
      f = path.join(OUT, 'desktop-home-error.jpg'); await shot(pp, f); authFiles.push(path.basename(f));
      await pp.unroute(authRoute).catch(() => {});
      await pp.reload({ waitUntil: 'domcontentloaded' }); await sleep(2000);
      const tab = pp.locator('button').filter({ hasText: /^\s*Sign Up\s*$/i }).first();
      if (await tab.count() && await tab.isVisible().catch(() => false)) {
        await tab.click({ timeout: 2000 }).catch(() => {}); await sleep(900);
        f = path.join(OUT, 'desktop-home-signup.jpg'); await shot(pp, f); authFiles.push(path.basename(f));
      }
      summary.files.push(...authFiles);
    } catch { /* ignore auth states */ }
    await pp.close(); await pub.close();
    const pubm = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const pmp = await pubm.newPage();
    const r1m = await capture(pmp, '/', 'home', 'mobile', 0);
    summary.routes.push(r1m); summary.files.push(...r1m.files);
    try {
      const mtab = pmp.locator('button').filter({ hasText: /^\s*Sign Up\s*$/i }).first();
      if (await mtab.count() && await mtab.isVisible().catch(() => false)) {
        await pmp.evaluate(() => window.scrollTo(0, 0));
        await mtab.click({ timeout: 2000 }).catch(() => {}); await sleep(900);
        const mf = path.join(OUT, 'mobile-home-signup.jpg'); await shot(pmp, mf); summary.files.push(path.basename(mf));
      }
    } catch { /* ignore */ }
    await pmp.close(); await pubm.close();

    // Logged-in desktop
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(2200);
    await page.locator('#auth-email').fill(cred.email);
    await page.locator('#auth-password').fill(cred.password);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((u) => !/\/$/.test(new URL(u).pathname), { timeout: 25000 }).catch(() => {});
    await sleep(3200);
    await dismissOverlays(page);
    console.log('signed in ->', new URL(page.url()).pathname);
    for (const r of ROUTES) {
      const res = await capture(page, r, slug(r), 'desktop', 8);
      summary.routes.push(res); summary.files.push(...res.files);
      console.log('desktop', r, '->', res.files.length, 'shots');
    }
    // Motion frames on the primary route (reload for entrance + ambient motion)
    if (ROUTES.length) {
      await page.goto(BASE + ROUTES[0], { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
      await sleep(450);
      for (let i = 0; i < 10; i++) {
        const f = path.join(OUT, 'motion', `motion-admin-${String(i).padStart(2, '0')}.jpg`);
        await shot(page, f); summary.files.push(path.relative(OUT, f));
        await sleep(380);
      }
    }
    // Second motion burst on the Forms hub for broader interaction/motion evidence
    try {
      await page.goto(BASE + '/forms', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
      await sleep(450);
      for (let i = 0; i < 6; i++) {
        const f = path.join(OUT, 'motion', `motion-forms-${String(i).padStart(2, '0')}.jpg`);
        await shot(page, f); summary.files.push(path.relative(OUT, f));
        await sleep(350);
      }
    } catch { /* ignore forms motion */ }
    // Continuous interaction sequence: navigation, scrolling, filter typing and JSA step changes
    try {
      let seqN = 0;
      const seqStart = Date.now();
      const seqTimes = [];
      const cdpSeq = await page.context().newCDPSession(page).catch(() => null);
      const seqShot = async () => {
        const elapsedNum = (Date.now() - seqStart) / 1000;
        const elapsed = elapsedNum.toFixed(3);
        seqTimes.push(Number(elapsedNum.toFixed(3)));
        await page.evaluate((label) => {
          let el = document.getElementById('__seq_hud');
          if (!el) {
            el = document.createElement('div');
            el.id = '__seq_hud';
            el.style.cssText = 'position:fixed;top:10px;right:12px;z-index:2147483000;pointer-events:none;background:#080b09;color:#F4F7F2;border:1px solid #FF3D00;border-radius:2px;padding:4px 8px;font:600 11px/1.2 ui-monospace,monospace;letter-spacing:.06em;box-shadow:0 4px 16px rgba(0,0,0,.55)';
            document.body.appendChild(el);
          }
          el.textContent = label;
        }, `SEQ ${String(seqN).padStart(2, '0')} · +${elapsed}s`).catch(() => {});
        const f = path.join(OUT, 'motion', `motion-seq-${String(seqN++).padStart(2, '0')}.jpg`);
        if (cdpSeq) {
          const { data } = await cdpSeq.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }).catch(() => ({}));
          if (data) fs.writeFileSync(f, Buffer.from(data, 'base64'));
          else await shot(page, f);
        } else await shot(page, f);
        summary.files.push(path.relative(OUT, f));
      };
      await page.goto(BASE + '/admin', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
      await sleep(1000); await seqShot();
      await page.evaluate(() => window.scrollTo(0, 380)).catch(() => {}); await sleep(350); await seqShot();
      await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {}); await sleep(250); await seqShot();
      await page.goto(BASE + '/forms', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
      await seqShot(); await sleep(150); await seqShot(); await sleep(300); await seqShot(); await sleep(700); await seqShot();
      const search = page.locator('input[type="search"], input[placeholder*="Search" i]').first();
      if (await search.count() && await search.isVisible().catch(() => false)) {
        await search.click({ timeout: 2500 }).catch(() => {});
        await page.keyboard.type('safe', { delay: 45 }).catch(() => {});
        await seqShot(); await sleep(120); await seqShot(); await sleep(300); await seqShot(); await sleep(600); await seqShot();
        await page.keyboard.type('ty', { delay: 45 }).catch(() => {});
        await seqShot(); await sleep(120); await seqShot(); await sleep(350); await seqShot();
        await search.fill('').catch(() => {});
        await seqShot(); await sleep(300); await seqShot();
      }
      await page.goto(BASE + '/forms/jsa', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
      await seqShot(); await sleep(150); await seqShot(); await sleep(350); await seqShot();
      const restoreBtn = page.locator('[aria-label="Restore draft"]').first();
      if (await restoreBtn.count() && await restoreBtn.isVisible().catch(() => false)) {
        await restoreBtn.click({ timeout: 2500 }).catch(() => {});
        await sleep(150); await seqShot();
        const contBtn = page.getByRole('button', { name: /^Continue$/ }).first();
        if (await contBtn.count() && await contBtn.isVisible().catch(() => false)) {
          await contBtn.click({ timeout: 2500 }).catch(() => {});
        }
        await sleep(150); await seqShot();
        await sleep(450); await seqShot();
      } else {
        await sleep(400); await seqShot(); await sleep(400); await seqShot();
      }
      // Satisfy the required work-location field so stepper navigation can advance
      const locInput = page.locator('input[placeholder="Street, city, project"]').first();
      if (await locInput.count() && await locInput.isVisible().catch(() => false)) {
        await locInput.fill('Design QA Site').catch(() => {});
        await sleep(200); await seqShot();
      }
      for (const n of [2, 4, 6]) {
        const btn = page.locator(`[data-testid="jsa-step-${n}"]`).first();
        if (await btn.count() && await btn.isVisible().catch(() => false)) {
          await btn.click({ timeout: 2500 }).catch(() => {});
          await seqShot(); await sleep(60); await seqShot(); await sleep(90); await seqShot(); await sleep(140); await seqShot(); await sleep(350); await seqShot();
        }
      }
      // Timestamped contact sheets: dense ms burst frames around route loads, typing and step changes
      try {
        const sharp = (await import('sharp')).default;
        const times = seqTimes;
        try { await (await import('node:fs/promises')).writeFile(path.join(OUT, 'motion', 'seq-times.json'), JSON.stringify(times)); } catch { /* ignore */ }
        const buildSheet = async (name, picks, cols, tileW, tileH) => {
          const labelH = 30, gap = 10, rows = Math.ceil(picks.length / cols);
          const W = cols * tileW + (cols - 1) * gap;
          const H = rows * (tileH + labelH) + (rows - 1) * gap;
          const composites = [];
          for (let k = 0; k < picks.length; k++) {
            const idx = picks[k];
            const f = path.join(OUT, 'motion', `motion-seq-${String(idx).padStart(2, '0')}.jpg`);
            try { await sharp(f).metadata(); } catch { continue; }
            const img = await sharp(f).resize(tileW, tileH, { fit: 'cover' }).toBuffer();
            const x = (k % cols) * (tileW + gap);
            const y = Math.floor(k / cols) * (tileH + labelH + gap);
            const t = typeof times[idx] === 'number' ? times[idx].toFixed(3) : '?';
            const dt = k > 0 && typeof times[idx] === 'number' && typeof times[picks[k - 1]] === 'number' ? ` · Δ+${(times[idx] - times[picks[k - 1]]).toFixed(3)}s` : '';
            const svg = `<svg width="${tileW}" height="${labelH}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#080b09"/><rect x="1" y="1" width="${tileW - 2}" height="${labelH - 2}" fill="none" stroke="#FF3D00" stroke-width="1"/><text x="10" y="21" font-family="ui-monospace,monospace" font-size="15" font-weight="700" fill="#F4F7F2">SEQ ${String(idx).padStart(2, '0')} · +${t}s${dt}</text></svg>`;
            composites.push({ input: Buffer.from(svg), left: x, top: y }, { input: img, left: x, top: y + labelH });
          }
          if (!composites.length) return;
          const file = path.join(OUT, 'motion', name);
          await sharp({ create: { width: W, height: H, channels: 3, background: '#080b09' } }).composite(composites).jpeg({ quality: 88 }).toFile(file);
          summary.files.push(path.relative(OUT, file));
        };
        await buildSheet('seq-contact-sheet.jpg', [3, 6, 9, 17, 22, 33], 3, 640, 400);
        await buildSheet('seq-search-sheet.jpg', [6, 7, 8, 9, 10, 11, 12, 13], 4, 480, 300);
        await buildSheet('seq-transition-sheet.jpg', [21, 22, 23, 24, 25, 28, 29, 33], 4, 480, 300);
      } catch { /* ignore contact sheet */ }
    } catch { /* ignore interaction sequence */ }
    const state = await ctx.storageState();
    await page.close(); await ctx.close();

    // Reduced-motion still of the primary route
    if (ROUTES.length) {
      const rctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block', storageState: state });
      const rp = await rctx.newPage();
      await rp.goto(BASE + ROUTES[0], { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
      await rp.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
      await sleep(2400);
      await dismissOverlays(rp);
      const rf = path.join(OUT, 'reduced-motion-desktop-admin.jpg');
      await shot(rp, rf); summary.files.push(path.relative(OUT, rf));
      await rp.close(); await rctx.close();
    }

    // Logged-in mobile (reuse session)
    const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', storageState: state });
    const mp = await mctx.newPage();
    for (const r of ROUTES) {
      const res = await capture(mp, r, slug(r), 'mobile', 6);
      summary.routes.push(res); summary.files.push(...res.files);
      console.log('mobile', r, '->', res.files.length, 'shots');
    }
    await mp.close(); await mctx.close();
  } finally {
    await browser.close().catch(() => {});
    try { process.kill(-server.pid, 'SIGTERM'); } catch {}
  }
  fs.writeFileSync(path.join(ROUND, 'capture-meta.json'), JSON.stringify({ capturedAt: summary.capturedAt, total: summary.files.length, routes: summary.routes.map((r) => ({ route: r.route, label: r.label, prefix: r.prefix, files: r.files })) }, null, 2) + '\n');
  console.log('captured', summary.files.length, 'images ->', path.relative(REPO, OUT));
}

main().catch((e) => { console.error('FAIL', e.message.slice(0, 300)); process.exit(1); });
