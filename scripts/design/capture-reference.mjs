#!/usr/bin/env node
/**
 * Reference capture harness for the ATTS UI design project.
 *
 * Captures the target sites (sumslab.com, endurosat.com/space-service) in a real
 * headful Chrome (endurosat blocks headless), producing:
 *   - full-page + scroll-tile screenshots at desktop / tablet / mobile
 *   - a screenshot around every heading
 *   - interactive-state screenshots (menus, tabs, carousels, modals)
 *   - animation frames (hero load burst + video frames of the desktop tour)
 *   - design-token / outline / asset analysis JSON + rendered DOM snapshot
 *
 * Raw output:   .swarm/reference/<site>/           (gitignored, full library)
 * Usage:        node scripts/design/capture-reference.mjs [--site sumslab|endurosat] [--no-video]
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, '../..');
const RAW = path.join(REPO, '.swarm/reference');

const args = process.argv.slice(2);
const onlySite = args.includes('--site') ? args[args.indexOf('--site') + 1] : null;
const noVideo = args.includes('--no-video');

const SITES = {
  sumslab: { url: 'https://sumslab.com/', host: 'sumslab.com' },
  endurosat: { url: 'https://www.endurosat.com/space-service/', host: 'www.endurosat.com' },
};

const VIEWPORTS = {
  desktop: { width: 1440, height: 900, isMobile: false, hasTouch: false },
  mobile: { width: 390, height: 844, isMobile: true, hasTouch: true },
  tablet: { width: 768, height: 1024, isMobile: false, hasTouch: true },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'untitled';
const ensure = (d) => fs.mkdirSync(d, { recursive: true });

async function dismissBanners(page) {
  const labels = ['Accept all', 'Accept All', 'Allow all', 'I agree', 'Accept', 'Got it', 'Close'];
  for (const label of labels) {
    try {
      const btn = page.getByRole('button', { name: new RegExp('^' + label + '$', 'i') }).first();
      if (await btn.isVisible({ timeout: 400 }).catch(() => false)) {
        await btn.click({ timeout: 1000 }).catch(() => {});
        await sleep(300);
      }
    } catch { /* ignore */ }
  }
}

async function collectDesignTokens(page) {
  return page.evaluate(() => {
    const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const freq = new Map();
    const bump = (map, key, n = 1) => { if (!key) return; map.set(key, (map.get(key) || 0) + n); };
    const top = (map, n = 60) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, c]) => ({ value: k, count: c }));
    const colors = new Map(), bgs = new Map(), fonts = new Map(), sizes = new Map(), weights = new Map(),
      lineHeights = new Map(), letterSpacings = new Map(), radii = new Map(), shadows = new Map(),
      transitions = new Map(), animations = new Map(), timings = new Map(), paddings = new Map(),
      maxWidths = new Map(), zIndexes = new Map(), transforms = new Map(), textTransforms = new Map();
    const els = [...document.querySelectorAll('body *')].slice(0, 4000);
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const cs = getComputedStyle(el);
      bump(colors, cs.color);
      if (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') bump(bgs, cs.backgroundColor);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') bump(bgs, 'image:' + cs.backgroundImage.slice(0, 120));
      bump(fonts, `${cs.fontFamily} | ${cs.fontWeight} | ${cs.fontStyle}`);
      bump(sizes, `${cs.fontSize} / ${cs.lineHeight} / ${cs.letterSpacing} / ${cs.textTransform}`);
      bump(weights, cs.fontWeight);
      bump(lineHeights, cs.lineHeight);
      bump(letterSpacings, cs.letterSpacing);
      bump(radii, `${cs.borderTopLeftRadius} ${cs.borderTopRightRadius} ${cs.borderBottomRightRadius} ${cs.borderBottomLeftRadius}`);
      if (cs.boxShadow && cs.boxShadow !== 'none') bump(shadows, cs.boxShadow.slice(0, 160));
      if (cs.transition && cs.transition !== 'all 0s ease 0s' && cs.transition !== 'none') bump(transitions, cs.transition.slice(0, 200));
      if (cs.animationName && cs.animationName !== 'none') bump(animations, `${cs.animationName} ${cs.animationDuration} ${cs.animationTimingFunction} ${cs.animationIterationCount}`);
      if (cs.animationDuration && cs.animationDuration !== '0s') bump(timings, cs.animationDuration);
      if (cs.transitionDuration && cs.transitionDuration !== '0s') bump(timings, 't:' + cs.transitionDuration);
      if (cs.padding && cs.padding !== '0px') bump(paddings, cs.padding);
      if (cs.maxWidth && cs.maxWidth !== 'none') bump(maxWidths, cs.maxWidth);
      if (cs.zIndex && cs.zIndex !== 'auto') bump(zIndexes, cs.zIndex);
      if (cs.transform && cs.transform !== 'none') bump(transforms, cs.transform.slice(0, 120));
      bump(textTransforms, cs.textTransform);
    }

    // CSS variables declared in stylesheets
    const cssVars = {};
    const keyframes = [];
    const fontFaces = [];
    for (const sheet of [...document.styleSheets]) {
      let rules = [];
      try { rules = [...sheet.cssRules]; } catch { continue; }
      const walk = (list) => {
        for (const rule of list) {
          try {
            if (rule.type === 1 /* style */ && /:root|^html|^body/.test(rule.selectorText || '')) {
              for (const prop of rule.style || []) {
                if (prop.startsWith('--')) cssVars[prop] = rule.style.getPropertyValue(prop).trim();
              }
            }
            if (rule.type === 7 /* keyframes */) keyframes.push({ name: rule.name, css: rule.cssText.slice(0, 2000) });
            if (rule.type === 5 /* font-face */) {
              fontFaces.push({ family: rule.style.getPropertyValue('font-family'), weight: rule.style.getPropertyValue('font-weight'), style: rule.style.getPropertyValue('font-style'), src: rule.style.getPropertyValue('src').slice(0, 400) });
            }
            if (rule.cssRules) walk([...rule.cssRules]);
          } catch { /* ignore malformed */ }
        }
      };
      walk(rules);
    }

    const loadedFonts = [...document.fonts].map((f) => ({ family: f.family, weight: f.weight, style: f.style, status: f.status }));

    const images = [...document.querySelectorAll('img')].map((img) => ({ src: img.currentSrc || img.src, alt: img.alt, w: img.naturalWidth, h: img.naturalHeight })).filter((x) => x.src);
    const videos = [...document.querySelectorAll('video')].map((v) => ({ src: v.currentSrc || v.src, poster: v.poster, w: v.videoWidth, h: v.videoHeight }));
    const bgImages = [...new Set(els.map((el) => getComputedStyle(el).backgroundImage).filter((x) => x && x !== 'none' && x.includes('url(')))].slice(0, 80);
    const svgs = document.querySelectorAll('svg').length;
    const canvases = [...document.querySelectorAll('canvas')].map((c) => ({ w: c.width, h: c.height, cls: String(c.className).slice(0, 80) }));

    const sections = [...document.querySelectorAll('section, header, footer, main > div, body > div')].slice(0, 80).map((s) => {
      const r = s.getBoundingClientRect();
      return { tag: s.tagName, cls: String(s.className || '').slice(0, 120), id: s.id || undefined, top: Math.round(r.top + scrollY), height: Math.round(r.height), w: Math.round(r.width) };
    });

    const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => ({ tag: h.tagName, text: norm(h.innerText).slice(0, 200), cls: String(h.className || '').slice(0, 80) })).filter((h) => h.text);
    const buttons = [...document.querySelectorAll('button, [role="button"], input[type="submit"], input[type="button"]')].slice(0, 120).map((b) => ({ text: norm(b.innerText || b.value || '').slice(0, 100), aria: b.getAttribute('aria-label') || undefined, cls: String(b.className || '').slice(0, 100) }));
    const links = [...document.querySelectorAll('a[href]')].slice(0, 200).map((a) => ({ text: norm(a.innerText || '').slice(0, 80), href: a.getAttribute('href'), cls: String(a.className || '').slice(0, 80) }));
    const meta = { title: document.title, url: location.href, scrollHeight: document.documentElement.scrollHeight, scrollWidth: document.documentElement.scrollWidth, viewport: { w: innerWidth, h: innerHeight } };

    return {
      meta,
      colors: { text: top(colors), backgrounds: top(bgs), borderColors: [] },
      typography: { fontStacks: top(fonts, 40), sizes: top(sizes, 50), weights: top(weights), lineHeights: top(lineHeights, 30), letterSpacings: top(letterSpacings, 30), textTransforms: top(textTransforms), loadedFonts, fontFaces },
      surfaces: { radii: top(radii, 30), shadows: top(shadows, 30), paddings: top(paddings, 30), maxWidths: top(maxWidths, 30), zIndexes: top(zIndexes, 20) },
      motion: { transitions: top(transitions, 40), animations: top(animations, 40), timings: top(timings, 30), keyframes },
      cssVars,
      assets: { images, videos, bgImages, svgs, canvases },
      structure: { sections, headings, buttons, links },
    };
  });
}

async function scrollTour(page, dir, vp, opts = {}) {
  ensure(dir);
  const stepPx = Math.round(vp.height * (opts.stepFactor || 0.8));
  const maxSteps = opts.maxSteps || 90;
  const scrollHeight = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
  const positions = [];
  for (let y = 0, i = 0; i <= maxSteps; i++) {
    positions.push(y);
    if (y >= scrollHeight - vp.height) break;
    y += stepPx;
  }
  const shots = [];
  for (let i = 0; i < positions.length; i++) {
    const y = positions[i];
    await page.evaluate((yy) => window.scrollTo(0, yy), y).catch(() => {});
    // Wheel events help sites that hijack scroll / use virtual scroll.
    if (i > 0) await page.mouse.wheel(0, 0).catch(() => {});
    await sleep(opts.waitMs ?? 700);
    const actualY = await page.evaluate(() => Math.round(window.scrollY));
    const name = `scroll-${String(i).padStart(3, '0')}-y${String(actualY).padStart(5, '0')}.jpg`;
    await page.screenshot({ path: path.join(dir, name), type: 'jpeg', quality: 82, timeout: 30000 }).catch((e) => console.warn('shot fail', name, e.message));
    shots.push({ i, requestedY: y, actualY, file: name });
  }
  return shots;
}

async function captureHeadings(page, dir, vp) {
  ensure(dir);
  const items = await page.evaluate(() => {
    return [...document.querySelectorAll('h1,h2,h3,h4')].map((h, idx) => ({
      idx,
      tag: h.tagName,
      text: (h.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 90),
      y: Math.round(h.getBoundingClientRect().top + scrollY),
    })).filter((h) => h.text && h.text.length > 1);
  });
  const seen = new Set();
  let n = 0;
  for (const h of items) {
    const key = h.text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    try {
      await page.evaluate((yy) => window.scrollTo(0, Math.max(0, yy - 160)), h.y);
      await sleep(650);
      const name = `${String(n).padStart(3, '0')}-${slug(h.text)}.jpg`;
      await page.screenshot({ path: path.join(dir, name), type: 'jpeg', quality: 82, timeout: 30000 });
      n++;
    } catch { /* ignore */ }
  }
  return n;
}

async function captureHeroBurst(page, dir, totalFrames = 18, intervalMs = 320) {
  ensure(dir);
  let n = 0;
  for (let i = 0; i < totalFrames; i++) {
    await page.screenshot({ path: path.join(dir, `load-${String(i).padStart(3, '0')}.jpg`), type: 'jpeg', quality: 82, timeout: 30000 }).catch(() => {});
    n++;
    await sleep(intervalMs);
  }
  return n;
}

async function captureStates(page, siteName, outDir) {
  ensure(outDir);
  const snap = async (name) => {
    await sleep(700);
    await page.screenshot({ path: path.join(outDir, `${name}.jpg`), type: 'jpeg', quality: 82, timeout: 30000 }).catch(() => {});
    console.log('state', name);
  };
  const clickIf = async (locator, name, waitAfter = 800) => {
    try {
      if (!(await locator.count())) return false;
      const el = locator.first();
      await el.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
      await sleep(350);
      await el.click({ timeout: 3000 }).catch(() => {});
      await sleep(waitAfter);
      await snap(name);
      return true;
    } catch (e) { console.warn('state fail', name, e.message.slice(0, 120)); return false; }
  };

  if (siteName === 'sumslab') {
    // Header nav hover states
    for (const [i, label] of [['0', 'Product'], ['1', 'Architecture'], ['2', 'Company']]) {
      try {
        const link = page.getByRole('link', { name: new RegExp('^' + label + '$', 'i') }).first();
        if (await link.isVisible({ timeout: 800 }).catch(() => false)) {
          await page.evaluate(() => window.scrollTo(0, 0));
          await sleep(300);
          await link.hover({ timeout: 2000 });
          await snap(`nav-hover-${slug(label)}`);
        }
      } catch { /* ignore */ }
    }
    // Request access modal (do not submit — only open and close)
    try {
      const btn = page.getByText('Request access', { exact: false }).first();
      if (await btn.isVisible({ timeout: 800 }).catch(() => false)) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await btn.click({ timeout: 3000 }).catch(() => {});
        await sleep(900);
        await snap('access-modal-open');
        const close = page.getByRole('button', { name: /^Close$/i }).first();
        if (await close.isVisible({ timeout: 800 }).catch(() => false)) await close.click({ timeout: 2000 }).catch(() => {});
        await sleep(500);
      }
    } catch { /* ignore */ }
    // Scenes: scroll to each section and capture a settled view + click available example buttons
    const sceneSelectors = [
      ['ask-graph', '.scene.ask'],
      ['trace', '.scene.trace'],
      ['sheets', '.scene.sheets'],
      ['arch', '.scene.arch'],
      ['flow-fin', '.flow.fin2'],
    ];
    for (const [name, sel] of sceneSelectors) {
      try {
        const el = page.locator(sel).first();
        if (!(await el.count())) continue;
        await el.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
        await sleep(900);
        await snap(`scene-${name}`);
      } catch { /* ignore */ }
    }
    // Ask-the-graph example question buttons
    for (const [i, q] of [[0, 'What drives gross margin'], [1, 'What sets our runway']]) {
      try {
        const b = page.getByRole('button', { name: new RegExp(q, 'i') }).first();
        if (await b.count()) {
          await b.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
          await sleep(400);
          await b.click({ timeout: 2500 }).catch(() => {});
          await sleep(1200);
          await snap(`ask-question-${i}`);
        }
      } catch { /* ignore */ }
    }
    // Testimonial next buttons
    for (let i = 0; i < 4; i++) {
      try {
        const next = page.getByRole('button', { name: /^Next$/i }).first();
        if (!(await next.count())) break;
        await next.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
        await sleep(300);
        await next.click({ timeout: 2500 }).catch(() => {});
        await snap(`testimonial-next-${i + 1}`);
      } catch { break; }
    }
  }

  if (siteName === 'endurosat') {
    // Mega menu open (hover/click SATELLITES nav)
    try {
      const sat = page.getByRole('link', { name: /^SATELLITES$/i }).first();
      if (await sat.count()) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await sleep(400);
        await sat.hover({ timeout: 2500 }).catch(() => {});
        await sleep(900);
        await snap('menu-satellites-hover');
        await sat.click({ timeout: 2500 }).catch(() => {});
        await sleep(900);
        await snap('menu-satellites-click');
        await page.keyboard.press('Escape').catch(() => {});
        await sleep(500);
      }
    } catch { /* ignore */ }
    // Application chips + sensing tabs
    for (const label of ['HYPERSPECTRAL', 'MULTISPECTRAL', 'SAR', 'THERMAL', 'VHR']) {
      await clickIf(page.getByRole('button', { name: new RegExp('^' + label + '$', 'i') }), `app-${label.toLowerCase()}`, 900);
    }
    for (const label of ['REMOTE SENSING', 'CONNECTIVITY']) {
      await clickIf(page.getByRole('button', { name: new RegExp('^' + label + '$', 'i') }), `tab-${slug(label)}`, 900);
    }
    // Primary CTA hover
    try {
      const cta = page.getByRole('link', { name: /DESIGN YOUR MISSION/i }).first();
      if (await cta.count()) {
        await cta.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
        await sleep(500);
        await cta.hover({ timeout: 2500 }).catch(() => {});
        await snap('cta-design-hover');
      }
    } catch { /* ignore */ }
    // Range sliders (if present) — drag through a couple of positions
    try {
      const ranges = page.locator('input[type="range"]');
      const count = Math.min(await ranges.count(), 4);
      for (let i = 0; i < count; i++) {
        const r = ranges.nth(i);
        await r.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
        await sleep(300);
        const box = await r.boundingBox().catch(() => null);
        if (!box) continue;
        await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2, { steps: 8 });
        await page.mouse.up();
        await snap(`slider-${i}-moved`);
      }
    } catch { /* ignore */ }
  }
}

async function captureMotionFrames(videoPath, outDir, fps = 1) {
  ensure(outDir);
  const ffmpeg = fs.existsSync(path.join(process.env.HOME || '/Users/bean', '.local/bin/ffmpeg'))
    ? path.join(process.env.HOME || '/Users/bean', '.local/bin/ffmpeg') : 'ffmpeg';
  try {
    execFileSync(ffmpeg, ['-y', '-i', videoPath, '-vf', `fps=${fps},scale=960:-2`, '-q:v', '4', path.join(outDir, 'video-%03d.jpg')], { stdio: 'ignore', timeout: 300000 });
    return fs.readdirSync(outDir).filter((f) => f.startsWith('video-')).length;
  } catch (e) {
    console.warn('video frame extraction failed:', e.message.slice(0, 200));
    return 0;
  }
}

async function captureSite(browser, siteName) {
  const site = SITES[siteName];
  if (!site) throw new Error('unknown site ' + siteName);
  const outRoot = path.join(RAW, siteName);
  ensure(outRoot);
  console.log(`\n=== ${siteName}: ${site.url} ===`);
  let videoPath = null;

  const ctxOpts = {
    viewport: VIEWPORTS.desktop,
    deviceScaleFactor: 1,
    recordVideo: noVideo ? undefined : { dir: path.join(outRoot, 'video-raw'), size: { width: 1440, height: 900 } },
  };
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.warn('pageerror:', e.message.slice(0, 160)));
  await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch((e) => console.warn('goto:', e.message.slice(0, 120)));
  await page.waitForLoadState('load', { timeout: 60000 }).catch(() => {});
  await sleep(3500);
  await dismissBanners(page);
  await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  await sleep(800);
  console.log(`loaded: ${await page.title()} (${await page.evaluate(() => document.documentElement.scrollHeight)}px)`);

  // Rendered DOM snapshot
  fs.writeFileSync(path.join(outRoot, 'rendered-dom.html'), await page.content());
  // Design token analysis
  const tokens = await collectDesignTokens(page);
  ensure(path.join(outRoot, 'analysis'));
  fs.writeFileSync(path.join(outRoot, 'analysis', 'tokens.json'), JSON.stringify(tokens, null, 2));
  console.log(`tokens: ${tokens.typography.fontStacks.length} font stacks, ${tokens.typography.sizes.length} type sizes, ${tokens.colors.text.length} text colors, ${tokens.motion.keyframes.length} keyframes`);

  // Desktop scroll tour (also records motion video)
  const desktopTour = await scrollTour(page, path.join(outRoot, 'desktop', 'scroll'), VIEWPORTS.desktop, { stepFactor: 0.8, waitMs: 760 });
  console.log(`desktop scroll shots: ${desktopTour.length}`);

  // Desktop full-page (best effort)
  await page.evaluate(() => window.scrollTo(0, 0)); await sleep(700);
  const fullD = await page.screenshot({ fullPage: true, path: path.join(outRoot, 'desktop', 'full.jpg'), type: 'jpeg', quality: 80, timeout: 60000 }).then(() => true).catch((e) => { console.warn('desktop full-page failed:', e.message.slice(0, 120)); return false; });
  console.log('desktop full page:', fullD);

  // Heading captures
  const hCount = await captureHeadings(page, path.join(outRoot, 'desktop', 'headings'), VIEWPORTS.desktop);
  console.log('heading screenshots:', hCount);

  // Interactive states
  await captureStates(page, siteName, path.join(outRoot, 'states'));

  // Hero load animation burst from a fresh load
  await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
  await sleep(300);
  const burst = await captureHeroBurst(page, path.join(outRoot, 'motion', 'hero-load'), 18, 320);
  console.log('hero burst frames:', burst);

  // Close desktop context to flush the video
  await page.close().catch(() => {});
  await ctx.close().catch(() => {});
  if (!noVideo) {
    try {
      const vids = fs.readdirSync(path.join(outRoot, 'video-raw')).filter((f) => f.endsWith('.webm'));
      if (vids.length) {
        videoPath = path.join(outRoot, 'video-raw', vids.sort().pop());
        const n = captureMotionFrames(videoPath, path.join(outRoot, 'motion', 'video'));
        console.log('video frames:', n);
      }
    } catch (e) { console.warn('video:', e.message.slice(0, 160)); }
  }

  // Mobile tour
  {
    const mctx = await browser.newContext({ viewport: VIEWPORTS.mobile, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const mp = await mctx.newPage();
    await mp.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
    await mp.waitForLoadState('load', { timeout: 60000 }).catch(() => {});
    await sleep(3500);
    await dismissBanners(mp);
    const tour = await scrollTour(mp, path.join(outRoot, 'mobile', 'scroll'), VIEWPORTS.mobile, { stepFactor: 0.85, waitMs: 720 });
    await mp.evaluate(() => window.scrollTo(0, 0)); await sleep(600);
    await mp.screenshot({ fullPage: true, path: path.join(outRoot, 'mobile', 'full.jpg'), type: 'jpeg', quality: 80, timeout: 60000 }).catch((e) => console.warn('mobile full-page failed:', e.message.slice(0, 100)));
    await captureHeadings(mp, path.join(outRoot, 'mobile', 'headings'), VIEWPORTS.mobile).catch(() => {});
    console.log('mobile scroll shots:', tour.length);
    await mp.close().catch(() => {});
    await mctx.close().catch(() => {});
  }

  // Tablet full page + a short tour
  {
    const tctx = await browser.newContext({ viewport: VIEWPORTS.tablet, deviceScaleFactor: 1, hasTouch: true });
    const tp = await tctx.newPage();
    await tp.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
    await sleep(3500);
    await dismissBanners(tp);
    await tp.screenshot({ fullPage: true, path: path.join(outRoot, 'tablet', 'full.jpg'), type: 'jpeg', quality: 80, timeout: 60000 }).catch((e) => console.warn('tablet full-page failed:', e.message.slice(0, 100)));
    const tour = await scrollTour(tp, path.join(outRoot, 'tablet', 'scroll'), VIEWPORTS.tablet, { stepFactor: 0.9, waitMs: 650, maxSteps: 70 });
    console.log('tablet scroll shots:', tour.length);
    await tp.close().catch(() => {});
    await tctx.close().catch(() => {});
  }

  const meta = {
    site: siteName, url: site.url, capturedAt: new Date().toISOString(),
    desktopScrollShots: desktopTour.length, headingShots: hCount, heroBurst: burst,
    tokens: { fontStacks: tokens.typography.fontStacks.length, sizes: tokens.typography.sizes.length },
  };
  fs.writeFileSync(path.join(outRoot, 'capture-meta.json'), JSON.stringify(meta, null, 2));
  console.log('DONE', siteName, JSON.stringify(meta));
}

async function main() {
  ensure(RAW);
  const browser = await chromium.launch({
    headless: false,
    channel: 'chrome',
    args: ['--disable-blink-features=AutomationControlled', '--hide-scrollbars'],
  });
  try {
    for (const name of Object.keys(SITES)) {
      if (onlySite && onlySite !== name) continue;
      await captureSite(browser, name).catch((e) => { console.error('SITE FAILED', name, e.stack?.slice(0, 800)); });
    }
  } finally {
    await browser.close().catch(() => {});
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
