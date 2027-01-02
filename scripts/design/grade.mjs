#!/usr/bin/env node
/**
 * Vision grader harness for the ATTS UI redesign.
 *
 * Sends a round's candidate screenshots + reference targets + rubric to an
 * independent vision model:
 *   - opus  -> Anthropic API, claude-opus-5-6 (design rubric D1–D8)
 *   - astra -> OpenRouter API, openai/gpt-6.3-astra (functionality rubric F1–F8)
 *
 * Usage:
 *   node scripts/design/grade.mjs --round docs/design/review/round1 [--grader opus|astra|both]
 *                                 [--max-candidate 10] [--max-ref 8] [--dry-run]
 *
 * API keys come from ANTHROPIC_API_KEY / OPENROUTER_API_KEY, else the macOS
 * keychain items used by project-swarm (service project-swarm, accounts
 * anthropic.api_key / openrouter.api_key). Keys never print.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, '../..');

const argv = process.argv.slice(2);
const arg = (name, def = null) => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : def; };
const flag = (name) => argv.includes('--' + name);

const ROUND = path.resolve(REPO, arg('round', 'docs/design/review/round1'));
const GRADER = arg('grader', 'both');
// Astra lane: 'auto' tries OpenRouter then falls back to the Codex/ChatGPT account lane;
// 'codex' forces `codex exec -m gpt-6.3-astra`; 'openrouter' forces the API key path.
const ASTRA_LANE = arg('astra-lane', process.env.GRADER_ASTRA_LANE || 'auto');
const MAX_CANDIDATE = Number(arg('max-candidate', '10'));
const MAX_REF = Number(arg('max-ref', '8'));
const DRY = flag('dry-run');
const RUBRIC_PATH = path.resolve(REPO, arg('rubric', 'docs/design/rubric.md'));
const REF_ROOT = path.resolve(REPO, arg('references', 'docs/design/reference/curated'));

const IMG_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(p));
    else if (IMG_EXT.has(path.extname(ent.name).toLowerCase())) out.push(p);
  }
  return out;
}

function spread(list, max) {
  if (list.length <= max) return list;
  const out = [];
  for (let i = 0; i < max; i++) out.push(list[Math.round((i * (list.length - 1)) / (max - 1))]);
  return [...new Set(out)];
}

function pickCandidateImages() {
  const candDir = path.join(ROUND, 'candidate');
  const all = walk(candDir).sort();
  if (!all.length) throw new Error(`no candidate images under ${candDir}`);
  const isMotion = (p) => p.split(path.sep).includes('motion') || /^motion-/i.test(path.basename(p)) || /load-|video-/.test(path.basename(p));
  const motion = all.filter(isMotion);
  const reduced = all.filter((p) => /reduced-motion/i.test(path.basename(p)) && !isMotion(p));
  const scroll = all.filter((p) => /-scroll-\d+/i.test(path.basename(p)) && !isMotion(p) && !reduced.includes(p));
  // Top-of-screen shots + interaction states (everything that is not a scroll tile, motion frame or reduced-motion still).
  const tops = all.filter((p) => !isMotion(p) && !reduced.includes(p) && !scroll.includes(p));
  // Prioritise the canonical full-screen shots first, then key states, so loading/offline captures never crowd out the main screens.
  const topRank = (p) => {
    const b = path.basename(p);
    if (/^(desktop|mobile)-jsa-test-(submitted|review|record|history)/.test(b)) return 0;
    if (/^(desktop|mobile)-(home|admin|forms|profile|announcements|settings|contact|team-contacts|admin-operations|admin-rewards|admin-jsa|forms-jsa|admin-users|admin-telemetry|admin-rto|admin-work-sites|admin-job-progress|admin-safety-rewards|admin-compliance-audit|admin-activity|admin-redemption-fulfillment|admin-parts-fixes|my-points|rewards-store|resources|assigned-jobs|mechanic-dvir-center|mechanic-equipment-center|mechanic-parts-repairs|admin-safety-compliance|admin-requests-oversight|admin-manual-awards|admin-grade-tests|admin-worker-qualifications|admin-reward-catalog|admin-mass-sms|admin-email-recipients)\.jpg$/.test(b)) return (b.startsWith('desktop') ? 0 : 1);
    if (/home-(error|validation|focus|hover|signup|loading)/.test(b)) return 1;
    if (/keyboard/.test(b)) return 2;
    if (/-open\.|-sections|expanded|modal|jsa-step/.test(b)) return 3;
    if (/empty/.test(b)) return 4;
    if (/home-(error|validation|focus|hover|signup|loading)/.test(b)) return 5;
    if (/loading/.test(b)) return 6;
    if (/offline/.test(b)) return 7;
    return 8;
  };
  tops.sort((a, b) => topRank(a) - topRank(b) || a.localeCompare(b));
  const picked = [];
  // Always include one reduced-motion still and a few motion frames when present.
  if (reduced.length) picked.push(reduced[0]);
  const seqMotion = motion.filter((p) => /motion-seq-/.test(path.basename(p)));
  if (seqMotion.length) {
    for (const re of [/seq-contact-sheet/, /seq-search-sheet/, /seq-transition-sheet/]) {
      const sheet = motion.find((p) => re.test(path.basename(p)));
      if (sheet) picked.push(sheet);
    }
    if (seqMotion.length >= 24) {
      // Dense ms burst: JSA route load (16-19), step-2 click (20-23)
      const idxs = [22, 23, 24, 28, 29];
      picked.push(...idxs.map((i) => seqMotion[i]).filter(Boolean));
    } else if (seqMotion.length >= 12) {
      const idxs = [4, 5, 10, 11, seqMotion.length - 1];
      picked.push(...idxs.map((i) => seqMotion[i]).filter(Boolean));
    } else {
      picked.push(...spread(seqMotion, Math.min(5, seqMotion.length)));
    }
  } else if (motion.length) {
    picked.push(...spread(motion, Math.min(3, Math.max(1, Math.floor(MAX_CANDIDATE * 0.2)))));
  }
  // Then cover every screen/state top shot, then fill remaining slots with scroll tiles evenly.
  const cap = (n) => Math.max(0, Math.min(n, MAX_CANDIDATE - picked.length));
  picked.push(...tops.slice(0, cap(tops.length)));
  picked.push(...spread(scroll, cap(MAX_CANDIDATE - picked.length)));
  if (picked.length < MAX_CANDIDATE) {
    picked.push(...spread(all.filter((p) => !picked.includes(p)), MAX_CANDIDATE - picked.length));
  }
  return [...new Set(picked)].slice(0, MAX_CANDIDATE);
}

function pickReferenceImages() {
  const all = walk(REF_ROOT).sort();
  if (!all.length) return [];
  // Balance sites where names make it possible.
  const bySite = new Map();
  for (const p of all) {
    const key = p.split(path.sep).slice(-2, -1)[0] || 'ref';
    if (!bySite.has(key)) bySite.set(key, []);
    bySite.get(key).push(p);
  }
  const sites = [...bySite.keys()].sort();
  const per = Math.max(1, Math.floor(MAX_REF / Math.max(1, sites.length)));
  const out = [];
  for (const s of sites) out.push(...spread(bySite.get(s), per));
  return out.slice(0, MAX_REF);
}

function imgInfo(file) {
  const buf = fs.readFileSync(file);
  const ext = path.extname(file).toLowerCase();
  return { file, name: path.relative(REPO, file), mime: MIME[ext] || 'image/jpeg', data: buf.toString('base64'), bytes: buf.length };
}

function keychainKey(account) {
  const r = spawnSync('security', ['find-generic-password', '-s', 'project-swarm', '-a', account, '-w'], { encoding: 'utf8' });
  if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  return null;
}

function getKey(envName, account) {
  if (process.env[envName]) return process.env[envName];
  const k = keychainKey(account);
  if (k) return k;
  throw new Error(`missing ${envName} (env or keychain project-swarm/${account})`);
}

function parseJsonLoose(text) {
  if (!text) throw new Error('empty model response');
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  const first = t.indexOf('{');
  const last = t.lastIndexOf('}');
  if (first >= 0 && last > first) t = t.slice(first, last + 1);
  return JSON.parse(t);
}

function computeVerdict(scores, ids) {
  const criteria = (scores.criteria || []).map((c) => ({ id: String(c.id || '').toUpperCase(), score: Number(c.score), reason: String(c.reason || '') }));
  for (const id of ids) {
    if (!criteria.some((c) => c.id === id)) criteria.push({ id, score: 0, reason: 'missing from grader response' });
  }
  const ordered = ids.map((id) => criteria.find((c) => c.id === id));
  const overall = ordered.reduce((a, c) => a + (Number.isFinite(c.score) ? c.score : 0), 0) / ids.length;
  const pass = ordered.every((c) => c.score >= 4) && overall >= 4.0;
  return {
    grader: scores.grader || '', criteria: ordered, overall: Number(overall.toFixed(2)),
    verdict: pass ? 'pass' : 'fail',
    strengths: Array.isArray(scores.strengths) ? scores.strengths.slice(0, 12) : [],
    top_fixes: Array.isArray(scores.top_fixes) ? scores.top_fixes.slice(0, 12) : [],
    raw_model: scores.model || scores.modelId || undefined,
  };
}

async function callAnthropic({ prompt, images, rubric }) {
  const key = getKey('ANTHROPIC_API_KEY', 'anthropic.api_key');
  const model = process.env.GRADER_OPUS_MODEL || 'claude-opus-5-6';
  const content = [{ type: 'text', text: prompt }];
  for (const im of images) content.push({ type: 'image', source: { type: 'base64', media_type: im.mime, data: im.data } });
  const body = {
    model, max_tokens: 3500,
    system: `You are the INDEPENDENT DESIGN GRADER (Opus 5.6) for the ATTS Employee Portal redesign. You see only screenshots and the rubric — never source code or the builder's claims. Be exacting and fair. Score every design criterion on the 1–5 scale, cite what you actually see, and return ONLY the JSON object requested. Rubric:\n\n${rubric}`,
    messages: [{ role: 'user', content }],
  };
  const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${JSON.stringify(data.error || data).slice(0, 500)}`);
  const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
  const parsed = parseJsonLoose(text);
  parsed.grader = 'opus';
  parsed.model = data.model;
  parsed.usage = data.usage;
  return parsed;
}

async function callOpenRouter({ prompt, images, rubric }) {
  const key = getKey('OPENROUTER_API_KEY', 'openrouter.api_key');
  const model = process.env.GRADER_ASTRA_MODEL || 'openai/gpt-6.3-astra';
  const content = [{ type: 'text', text: prompt }];
  for (const im of images) content.push({ type: 'image_url', image_url: { url: `data:${im.mime};base64,${im.data}` } });
  const body = {
    model, max_tokens: 3500, temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: `You are the INDEPENDENT FUNCTIONALITY GRADER (GPT Astra 6.3) for the ATTS Employee Portal redesign. You see only screenshots and the rubric — never source code or the builder's claims. Score every functionality criterion on the 1–5 scale from visible evidence, and return ONLY the JSON object requested. Rubric:\n\n${rubric}` },
      { role: 'user', content },
    ],
  };
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}`, 'HTTP-Referer': 'https://github.com/BradenTabor/ATTSemployeePortal-main-2', 'X-Title': 'ATTS UI Graders' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${JSON.stringify(data.error || data).slice(0, 500)}`);
  const text = data.choices?.[0]?.message?.content || '';
  const parsed = parseJsonLoose(text);
  parsed.grader = 'astra';
  parsed.model = data.model || model;
  parsed.usage = data.usage;
  return parsed;
}

/**
 * GPT Astra 6.3 on the user's ChatGPT plan via the Codex CLI (no OpenRouter credits needed).
 * Writes the JSON schema to disk, attaches screenshots with -i, reads the last message.
 */
function callCodexAstra({ prompt, images, rubric }) {
  const model = process.env.GRADER_ASTRA_MODEL || 'gpt-6.3-astra';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'atts-astra-'));
  const schemaFile = path.join(tmp, 'schema.json');
  const outFile = path.join(tmp, 'out.json');
  fs.writeFileSync(schemaFile, JSON.stringify({
    type: 'object', additionalProperties: false,
    properties: {
      grader: { type: 'string' },
      criteria: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { id: { type: 'string' }, score: { type: 'number' }, reason: { type: 'string' } }, required: ['id', 'score', 'reason'] } },
      overall: { type: 'number' }, verdict: { type: 'string' },
      strengths: { type: 'array', items: { type: 'string' } },
      top_fixes: { type: 'array', items: { type: 'string' } },
    },
    required: ['grader', 'criteria', 'overall', 'verdict', 'strengths', 'top_fixes'],
  }));
  const combined = `You are the INDEPENDENT FUNCTIONALITY GRADER (GPT Astra 6.3) for the ATTS Employee Portal redesign. You see only screenshots and the rubric — never source code or the builder's claims. Score every functionality criterion on the 1–5 scale from visible evidence. Do not use tools; just inspect the attached images and answer.\n\nRubric:\n\n${rubric}\n\n${prompt}`;
  const args = ['exec', '-m', model, '--skip-git-repo-check', '-s', 'read-only', '--output-schema', schemaFile, '-o', outFile];
  for (const im of images) args.push('-i', im.file);
  args.push('-');
  const r = spawnSync('codex', args, { cwd: tmp, input: combined, encoding: 'utf8', timeout: 900000, maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`codex lane failed (${r.status}): ${(r.stderr || r.stdout || '').slice(-400)}`);
  if (!fs.existsSync(outFile)) throw new Error('codex lane produced no output file');
  const parsed = parseJsonLoose(fs.readFileSync(outFile, 'utf8'));
  parsed.grader = 'astra';
  parsed.model = `${model} (Codex/ChatGPT account)`;
  return parsed;
}

function writeScores(grader, graded) {
  const file = path.join(ROUND, grader === 'opus' ? 'opus-scores.json' : 'astra-scores.json');
  fs.writeFileSync(file, JSON.stringify(graded, null, 2) + '\n');
  return file;
}

function writeMarkdown() {
  const lines = [`# Round scores — ${path.basename(ROUND)}`, ''];
  const files = [['opus-scores.json', 'Opus 5.6 — Design (D1–D8)'], ['astra-scores.json', 'GPT Astra 6.3 — Functionality (F1–F8)']];
  let any = false;
  for (const [f, title] of files) {
    const p = path.join(ROUND, f);
    if (!fs.existsSync(p)) continue;
    any = true;
    const d = JSON.parse(fs.readFileSync(p, 'utf8'));
    lines.push(`## ${title}`, '', `**Overall: ${d.overall}/5 — ${d.verdict.toUpperCase()}** (model: ${d.model || d.raw_model || '?'})`, '', '| Criterion | Score | Reason |', '|---|---|---|');
    for (const c of d.criteria) lines.push(`| ${c.id} | ${c.score} | ${String(c.reason).replace(/\|/g, '\\|')} |`);
    lines.push('', '**Top fixes**');
    for (const fix of d.top_fixes || []) lines.push(`- ${fix}`);
    lines.push('');
  }
  if (!any) return;
  fs.writeFileSync(path.join(ROUND, 'scores.md'), lines.join('\n') + '\n');
}

function buildPrompt(kind, ids, candidates, refs) {
  const lines = [];
  lines.push(kind === 'opus'
    ? 'Grade the attached candidate screenshots of the redesigned ATTS Employee Portal against the attached reference screenshots from the two target sites (sumslab.com and endurosat.com/space-service) using the DESIGN rubric (criteria D1–D8).'
    : 'Grade the attached candidate screenshots of the redesigned ATTS Employee Portal for FUNCTIONALITY and app-UI quality using the FUNCTIONALITY rubric (criteria F1–F8). Judge from the visible screenshots only; where a functionality criterion cannot be evidenced from screenshots, score conservatively and say what evidence is missing.');
  lines.push('');
  lines.push('Candidate screenshots (our app):');
  candidates.forEach((im, i) => lines.push(`C${i + 1}. ${path.basename(im.name)} (${im.bytes} bytes)`));
  lines.push('');
  lines.push('Reference target screenshots (sumslab.com / endurosat.com):');
  refs.forEach((im, i) => lines.push(`R${i + 1}. ${path.basename(im.name)}`));
  lines.push('');
  lines.push('Return ONLY valid JSON in this exact shape (no markdown, no prose):');
  lines.push(JSON.stringify({
    grader: kind === 'opus' ? 'opus' : 'astra',
    criteria: ids.map((id) => ({ id, score: 3, reason: 'one sentence citing what is visible' })),
    overall: 3.0, verdict: 'fail',
    strengths: ['...'],
    top_fixes: ['ordered, concrete, fixable items'],
  }, null, 2));
  lines.push('');
  lines.push('Scoring scale: 1 = poor, 3 = acceptable, 5 = excellent. Pass requires every criterion >= 4 and overall >= 4.0. Be strict: a 4 means genuinely strong; a 5 means it matches or beats the references.');
  lines.push('If multiple views of the same screen are attached (desktop + mobile), grade both. Mention specific visual evidence (layout, type, color, motion cues, states) in each reason.');
  return lines.join('\n');
}

async function main() {
  if (!fs.existsSync(ROUND)) throw new Error(`round directory not found: ${ROUND}`);
  if (!fs.existsSync(RUBRIC_PATH)) throw new Error(`rubric not found: ${RUBRIC_PATH}`);
  const rubric = fs.readFileSync(RUBRIC_PATH, 'utf8');
  const candidates = pickCandidateImages().map(imgInfo);
  const refs = pickReferenceImages().map(imgInfo);
  console.log(`round: ${path.relative(REPO, ROUND)}`);
  console.log(`candidates: ${candidates.length} ->`, candidates.map((c) => path.basename(c.file)).join(', '));
  console.log(`references: ${refs.length} ->`, refs.map((c) => path.basename(c.file)).join(', '));
  if (DRY) { console.log('dry run — no API calls'); return; }

  const which = GRADER === 'both' ? ['opus', 'astra'] : [GRADER];
  for (const g of which) {
    const ids = g === 'opus' ? ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8'] : ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8'];
    const prompt = buildPrompt(g, ids, candidates, refs);
    const images = [...candidates, ...refs];
    console.log(`\n=== grading with ${g} (${g === 'opus' ? 'claude-opus-5-6' : `gpt-6.3-astra via ${ASTRA_LANE}`}) — ${images.length} images ===`);
    let raw;
    if (g === 'opus') {
      raw = await callAnthropic({ prompt, images, rubric });
    } else if (ASTRA_LANE === 'codex') {
      raw = callCodexAstra({ prompt, images, rubric });
    } else {
      try {
        raw = await callOpenRouter({ prompt, images, rubric });
      } catch (e) {
        if (ASTRA_LANE !== 'auto') throw e;
        console.warn(`OpenRouter lane failed (${String(e.message).slice(0, 120)}); falling back to Codex/ChatGPT account lane`);
        raw = callCodexAstra({ prompt, images, rubric });
      }
    }
    const graded = computeVerdict(raw, ids);
    const file = writeScores(g, graded);
    console.log(`saved ${path.relative(REPO, file)}`);
    console.log(`overall ${graded.overall}/5 — ${graded.verdict}`);
    for (const c of graded.criteria) console.log(`  ${c.id} ${c.score} — ${c.reason}`);
    console.log('  top fixes:', graded.top_fixes.slice(0, 6).join(' | '));
  }
  writeMarkdown();
}

main().catch((e) => { console.error('grade failed:', e.message); process.exit(1); });
