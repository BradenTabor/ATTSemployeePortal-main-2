import path from 'node:path';
import fs from 'node:fs/promises';
import sharp from 'sharp';
const dir = process.argv[2];
const name = process.argv[3];
const picks = process.argv[4].split(',').map(Number);
const cols = Number(process.argv[5] || 4), tileW = Number(process.argv[6] || 480), tileH = Number(process.argv[7] || 300);
const times = JSON.parse(await fs.readFile(path.join(dir, 'seq-times.json'), 'utf8'));
const labelH = 30, gap = 10, rows = Math.ceil(picks.length / cols);
const W = cols * tileW + (cols - 1) * gap, H = rows * (tileH + labelH) + (rows - 1) * gap;
const composites = [];
for (let k = 0; k < picks.length; k++) {
  const idx = picks[k];
  const f = path.join(dir, `motion-seq-${String(idx).padStart(2, '0')}.jpg`);
  try { await sharp(f).metadata(); } catch { continue; }
  const img = await sharp(f).resize(tileW, tileH, { fit: 'cover' }).toBuffer();
  const x = (k % cols) * (tileW + gap), y = Math.floor(k / cols) * (tileH + labelH + gap);
  const t = typeof times[idx] === 'number' ? times[idx].toFixed(3) : '?';
  const dt = k > 0 && typeof times[idx] === 'number' && typeof times[picks[k - 1]] === 'number' ? ` · Δ+${(times[idx] - times[picks[k - 1]]).toFixed(3)}s` : '';
  const svg = `<svg width="${tileW}" height="${labelH}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#080b09"/><rect x="1" y="1" width="${tileW - 2}" height="${labelH - 2}" fill="none" stroke="#FF3D00" stroke-width="1"/><text x="10" y="21" font-family="ui-monospace,monospace" font-size="15" font-weight="700" fill="#F4F7F2">SEQ ${String(idx).padStart(2, '0')} · +${t}s${dt}</text></svg>`;
  composites.push({ input: Buffer.from(svg), left: x, top: y }, { input: img, left: x, top: y + labelH });
}
await sharp({ create: { width: W, height: H, channels: 3, background: '#080b09' } }).composite(composites).jpeg({ quality: 88 }).toFile(path.join(dir, name));
console.log('wrote', name, picks.length);
