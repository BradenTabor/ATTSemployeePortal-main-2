/**
 * DashboardLayout owns the page gutters and the bottom dock clearance.
 * Pages that add them again get doubled side margins and a dead zone above the
 * dock on phones, so keep those utilities out of page-root containers.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const PAGES = path.resolve(__dirname, '../../src/pages');
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.tsx') ? [path.join(dir, e.name)] : [],
  );

const files = walk(PAGES)
  .map((file) => ({ file: path.relative(PAGES, file), src: readFileSync(file, 'utf8') }))
  .filter(({ src }) => src.includes('<DashboardLayout'));

describe('page gutters inside DashboardLayout', () => {
  it('scans the real pages', () => expect(files.length).toBeGreaterThan(40));

  it('page roots do not repeat the layout gutters', () => {
    const offenders = files.flatMap(({ file, src }) =>
      [...src.matchAll(/className="([^"]*max-w-\[1(?:320|400)px\][^"]*)"/g)]
        .map((m) => m[1].split(/\s+/))
        .filter((c) => !c.includes('border') && c.some((t) => /^(sm:|lg:)?px-\d+$/.test(t)))
        .map((c) => `${file}: ${c.join(' ')}`),
    );
    expect(offenders).toEqual([]);
  });

  it('pages do not repeat the dock clearance', () => {
    const offenders = files
      .filter(({ src }) => /pb-\[[^\]]*canopy-dock-clearance/.test(src))
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });
});
