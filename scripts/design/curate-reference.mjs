#!/usr/bin/env node
/**
 * Copies a curated subset of the raw target captures into
 * docs/design/reference/curated/{sumslab,endurosat} for graders/builders.
 * Raw library: .swarm/reference/<site>/ (gitignored, full capture).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, '../..');
const RAW = path.join(REPO, '.swarm/reference');
const OUT = path.join(REPO, 'docs/design/reference/curated');

const pick = (arr, n) => {
  if (!arr.length) return [];
  if (arr.length <= n) return arr;
  return [...new Set(Array.from({ length: n }, (_, i) => arr[Math.round((i * (arr.length - 1)) / (n - 1))]))];
};
const list = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort() : []);
const has = (dir, f) => fs.existsSync(path.join(dir, f));

async function copyResized(src, dest, maxWidth = 1280) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const buf = await sharp(src).rotate().resize({ width: maxWidth, withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
  fs.writeFileSync(dest, buf);
}

async function curate(site, cfg) {
  const rawSite = path.join(RAW, site);
  const out = path.join(OUT, site);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const copied = [];
  const add = async (src, namePrefix) => {
    if (!src || !fs.existsSync(src)) return;
    const dest = path.join(out, namePrefix ? `${namePrefix}-${path.basename(src)}` : path.basename(src));
    await copyResized(src, dest);
    copied.push(path.basename(dest));
  };

  // desktop scroll tiles
  const dscroll = list(path.join(rawSite, 'desktop/scroll'));
  for (const f of pick(dscroll, cfg.desktop)) await add(path.join(rawSite, 'desktop/scroll', f), 'desktop');

  // mobile scroll tiles
  const mscroll = list(path.join(rawSite, 'mobile/scroll'));
  for (const f of pick(mscroll, cfg.mobile)) await add(path.join(rawSite, 'mobile/scroll', f), 'mobile');

  // headings
  const heads = list(path.join(rawSite, 'desktop/headings'));
  for (const f of pick(heads, cfg.headings)) await add(path.join(rawSite, 'desktop/headings', f), 'desktop-heading');

  // states (explicit picks or all)
  const statesDir = path.join(rawSite, 'states');
  const stateFiles = cfg.states === 'all' ? list(statesDir) : cfg.states.filter((s) => has(statesDir, s));
  for (const f of stateFiles) await add(path.join(statesDir, f), 'state');

  // motion frames
  const hero = list(path.join(rawSite, 'motion/hero-load'));
  for (const f of pick(hero, cfg.hero)) await add(path.join(rawSite, 'motion/hero-load', f), 'motion');
  const video = list(path.join(rawSite, 'motion/video'));
  for (const f of pick(video, cfg.video)) await add(path.join(rawSite, 'motion/video', f), 'motion');

  console.log(`${site}: curated ${copied.length} images -> ${path.relative(REPO, out)}`);
  return copied.length;
}

const CFG = {
  sumslab: {
    desktop: 14, mobile: 8, headings: 8, hero: 4, video: 4,
    states: ['access-modal-open.jpg', 'scene-ask-graph.jpg', 'scene-trace.jpg', 'scene-sheets.jpg', 'scene-arch.jpg', 'scene-flow-fin.jpg', 'ask-question-0.jpg', 'ask-question-1.jpg', 'testimonial-next-2.jpg'],
  },
  endurosat: {
    desktop: 18, mobile: 10, headings: 10, hero: 4, video: 4,
    states: 'all',
  },
};

const totals = {};
for (const site of Object.keys(CFG)) totals[site] = await curate(site, CFG[site]);

const readme = `# Target reference library (curated)

Captured from the two design targets with \`scripts/design/capture-reference.mjs\`
in a real headful Chrome (endurosat rejects headless requests).

| Site | Raw captures (gitignored: \`.swarm/reference/<site>/\`) | Curated here |
|---|---|---|
| sumslab.com | ${fs.existsSync(path.join(RAW, 'sumslab')) ? fs.readdirSync(path.join(RAW, 'sumslab')).length : 0} folders | ${totals.sumslab} images |
| endurosat.com/space-service | ${fs.existsSync(path.join(RAW, 'endurosat')) ? fs.readdirSync(path.join(RAW, 'endurosat')).length : 0} folders | ${totals.endurosat} images |

Curated files are prefixed \`desktop-*\`, \`mobile-*\`, \`state-*\`, \`motion-*\`.
Full raw library (scroll tiles, heading shots, motion frames, DOM snapshot,
\`analysis/tokens.json\`) lives in \`.swarm/reference/\` and can be regenerated:

\`\`\`bash
node scripts/design/capture-reference.mjs
node scripts/design/curate-reference.mjs
\`\`\`

Design spec distilled from these captures: [../../design-system.md](../../design-system.md).
`;
fs.writeFileSync(path.join(REPO, 'docs/design/reference/README.md'), readme);
console.log('written docs/design/reference/README.md');
