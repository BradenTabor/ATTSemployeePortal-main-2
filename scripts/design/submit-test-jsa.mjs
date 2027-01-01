#!/usr/bin/env node
/**
 * QA harness: submit ONE clearly-marked test Daily JSA through the real UI
 * against the local preview build (production Supabase), capture the
 * confirmation + history evidence, and print the new record id so the
 * caller can verify and clean it up.
 *
 * Writes only a marked test record ("DESIGN QA TEST — DO NOT USE").
 * Credentials come from ATTS_CAPTURE_CRED_FILE (never stored in the repo).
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
const ROUND = path.resolve(REPO, arg('round', '.swarm/private-review/round47'));
const OUT = path.join(ROUND, 'candidate');
const CRED_FILE = process.env.ATTS_CAPTURE_CRED_FILE;
const PROD_URL = 'https://emqqxfzahmwnehxcpxzp.supabase.co';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ensure = (d) => fs.mkdirSync(d, { recursive: true });

if (!CRED_FILE) { console.error('ATTS_CAPTURE_CRED_FILE is required'); process.exit(2); }
const cred = JSON.parse(fs.readFileSync(CRED_FILE, 'utf8'));
if (!cred.email || !cred.password || !cred.anon) { console.error('cred file needs email, password, anon'); process.exit(2); }
ensure(OUT);

const MARK = 'DESIGN QA TEST — DO NOT USE';
const TEST = {
  workLocation: `${MARK} — 100 Test Site Rd, QA City`,
  ocContact: 'QA OnCall · 870-555-0101',
  docContact: '870-555-0102',
  gfContact: 'QA Foreman · 870-555-0103',
  safetyContact: 'QA Safety · 870-555-0104',
  spanLocation: `${MARK} — Span 1 test pole`,
  signature: 'Design QA Test Automated',
  notes: `${MARK} — automated design-review submission; safe to delete.`,
};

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
async function dismissOverlays(page) {
  for (const name of [/^Skip$/i, /^Close$/i, /^Got it$/i, /^Not now$/i, /^Dismiss$/i, /^Maybe later$/i, /^No thanks$/i]) {
    const b = page.getByRole('button', { name }).first();
    if (await b.isVisible().catch(() => false)) { await b.click({ timeout: 2000 }).catch(() => {}); await sleep(500); }
  }
  const discard = page.locator('button[aria-label="Discard draft and start fresh"]').first();
  if (await discard.isVisible().catch(() => false)) { await discard.click({ timeout: 2500 }).catch(() => {}); await sleep(700); }
  await page.keyboard.press('Escape').catch(() => {});
  await sleep(300);
}
async function shot(page, file) {
  await sleep(250);
  await page.screenshot({ path: file, type: 'jpeg', quality: 86, timeout: 45000 }).catch(() => {});
  console.log('shot ->', path.relative(REPO, file));
}
async function signIn(browser, viewport, mobile = false) {
  const ctx = await browser.newContext({ viewport, ...(mobile ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {}), serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(2200);
  await page.locator('#auth-email').fill(cred.email);
  await page.locator('#auth-password').fill(cred.password);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL((u) => !/\/$/.test(new URL(u).pathname), { timeout: 30000 }).catch(() => {});
  await sleep(3000);
  await dismissOverlays(page);
  return { ctx, page };
}
async function fillIfPresent(page, sel, value) {
  const loc = page.locator(sel).first();
  await loc.waitFor({ state: 'visible', timeout: 12000 });
  await loc.fill(value);
  await sleep(180);
}
async function clickNext(page) {
  const next = page.getByRole('button', { name: /^Next$/ }).first();
  await next.waitFor({ state: 'visible', timeout: 12000 });
  await next.click();
  await sleep(900);
}

let BASE = '';
async function main() {
  const env = { ...process.env, VITE_SUPABASE_URL: PROD_URL, VITE_SUPABASE_ANON_KEY: cred.anon };
  console.log('building preview bundle with production Supabase env...');
  const bld = spawnSync('npm', ['run', 'build'], { cwd: REPO, env, encoding: 'utf8' });
  if (bld.status !== 0) { console.error('build failed:', (bld.stderr || '').slice(-800)); process.exit(1); }
  const port = await freePort();
  BASE = `http://127.0.0.1:${port}`;
  console.log('starting preview on', BASE);
  const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: REPO, env, detached: true, stdio: 'ignore' });
  if (!(await waitForServer(BASE + '/'))) { console.error('preview did not start'); try { process.kill(-server.pid, 'SIGTERM'); } catch {} process.exit(1); }

  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  let recordUrl = '';
  try {
    const { ctx, page } = await signIn(browser, { width: 1440, height: 900 });
    console.log('desktop signed in ->', new URL(page.url()).pathname);
    await page.goto(BASE + '/forms/jsa', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
    await sleep(2200);
    await dismissOverlays(page);

    // Step 1 — Job Info
    await fillIfPresent(page, '#workLocation', TEST.workLocation);
    await fillIfPresent(page, '#ocContact', TEST.ocContact);
    await fillIfPresent(page, '#docContact', TEST.docContact);
    await fillIfPresent(page, '#gfContact', TEST.gfContact);
    await fillIfPresent(page, '#safetyContact', TEST.safetyContact);
    await shot(page, path.join(OUT, 'desktop-jsa-test-jobinfo.jpg'));

    // Step 2 — PPE + jobs performed
    await clickNext(page);
    const bucket = page.getByRole('button', { name: /Bucket Truck/i }).first();
    await bucket.waitFor({ state: 'visible', timeout: 12000 });
    await bucket.click();
    await sleep(300);
    const hardHatGood = page.getByRole('button', { name: /^Good$/ }).first();
    if (await hardHatGood.isVisible().catch(() => false)) { await hardHatGood.click().catch(() => {}); await sleep(250); }
    await shot(page, path.join(OUT, 'desktop-jsa-test-ppe.jpg'));

    // Step 3 — Weather
    await clickNext(page);
    await shot(page, path.join(OUT, 'desktop-jsa-test-weather.jpg'));

    // Step 4 — Hazards
    await clickNext(page);
    await shot(page, path.join(OUT, 'desktop-jsa-test-hazards.jpg'));

    // Step 5 — Spans (one valid span)
    await clickNext(page);
    await fillIfPresent(page, '#span-1-location', TEST.spanLocation);
    await shot(page, path.join(OUT, 'desktop-jsa-test-spans.jpg'));

    // Step 6 — Review + signature
    await clickNext(page);
    const sig = page.locator('#employeeSignature').first();
    await sig.waitFor({ state: 'visible', timeout: 15000 });
    await sig.fill(TEST.signature);
    await sleep(500);
    const notes = page.locator('#jsa-review-notes').first();
    if (await notes.count() && await notes.isVisible().catch(() => false)) { await notes.fill(TEST.notes); await sleep(300); }
    await shot(page, path.join(OUT, 'desktop-jsa-test-review.jpg'));

    const submit = page.locator('button[aria-label="Submit JSA form"]').first();
    await submit.waitFor({ state: 'visible', timeout: 12000 });
    console.log('submit disabled?', await submit.isDisabled().catch(() => 'n/a'));
    await submit.click();
    await sleep(1500);
    // Handle a possible confirmation dialog or validation panel.
    const confirm = page.getByRole('button', { name: /^(Submit|Confirm|Submit JSA|Yes, submit)$/i }).last();
    if (await confirm.isVisible().catch(() => false) && !(await page.locator('[aria-label="Form submitted successfully"]').isVisible().catch(() => false))) {
      await confirm.click().catch(() => {});
      await sleep(800);
    }
    const success = page.locator('[aria-label="Form submitted successfully"]').first();
    const ok = await success.waitFor({ state: 'visible', timeout: 30000 }).then(() => true).catch(() => false);
    console.log('success dialog visible:', ok);
    if (!ok) {
      const errs = await page.locator('[role="alert"], .text-danger, [aria-live]').allInnerTexts().catch(() => []);
      console.log('page errors:', errs.filter(Boolean).slice(0, 8).join(' | ').slice(0, 900));
      await shot(page, path.join(OUT, 'desktop-jsa-test-after-submit.jpg'));
    }
    await sleep(900);
    await shot(page, path.join(OUT, 'desktop-jsa-test-submitted.jpg'));
    recordUrl = page.url();
    console.log('RECORD_URL', recordUrl);
    const html = await page.locator('body').innerText().catch(() => '');
    console.log('success text:', html.replace(/\s+/g, ' ').slice(0, 500));

    // Mobile evidence: submitted record + history list (same record, no extra write)
    const m = await signIn(browser, { width: 390, height: 844 }, true);
    await m.page.goto(BASE + '/forms-history/jsa', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await m.page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
    await sleep(2600);
    await dismissOverlays(m.page);
    await shot(m.page, path.join(OUT, 'mobile-jsa-test-history.jpg'));
    if (recordUrl && recordUrl.startsWith(BASE)) {
      await m.page.goto(recordUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await m.page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
      await sleep(2600);
      await dismissOverlays(m.page);
      await shot(m.page, path.join(OUT, 'mobile-jsa-test-record.jpg'));
    }
    await m.ctx.close(); await ctx.close();
  } finally {
    await browser.close().catch(() => {});
    try { process.kill(-server.pid, 'SIGTERM'); } catch {}
  }
}
main().catch((e) => { console.error('FATAL', e); process.exit(1); });
