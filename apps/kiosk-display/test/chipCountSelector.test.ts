import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { themesCss } from './themeCss.ts';

function src(file: string): string {
  const hit = [file, `apps/kiosk-display/${file}`].map((p) => resolve(process.cwd(), p)).find(existsSync);
  if (!hit) throw new Error(`${file} not found from ${process.cwd()}`);
  return readFileSync(hit, 'utf8');
}

const live = src('src/live/live.css');
const contract = src('src/themes/contract.css');
const all = `${live}\n${contract}\n${themesCss()}`.replace(/\/\*[\s\S]*?\*\//g, '');

describe('the chip countdown size rules name the count itself, not every <b> inside it', () => {
  it('no selector reaches a <b> below the count with a descendant combinator', () => {
    const selectors = all.split('}').map((b) => b.split('{')[0] ?? '').flatMap((l) => l.split(','));
    for (const s of selectors) expect(s, s).not.toMatch(/\.chip-cd\s+b\b/);
  });

  it('the classic size rules are the same rules with the same sizes, on the direct child', () => {
    expect(contract).toMatch(/\.chip-cd > b \{ font-size: 2\.292rem; font-weight: 800; line-height: 1; \}/);
    expect(live).toMatch(/\.next--chip \.chip-cd > b \{ font-size: 1\.875rem; \}/);
    expect(live).toMatch(/\.next--chip \.chip-cd > b \{ font-size: 2\.292rem; \}/);
  });

  it('the count <b class="num"> is a direct child of .chip-cd in the markup', () => {
    const tsx = src('src/ui/NextChip.tsx');
    expect(tsx).toMatch(/<span class="chip-cd" role="timer">\s*<Hourglass \/>\s*<b class="num"/);
  });

  it('a flip leaf <b> inside the count is not a direct child of .chip-cd', () => {
    const flap = src('src/ui/FlapText.tsx');
    expect(flap).toContain('fd__leaf');
    expect(flap).not.toMatch(/class="chip-cd/);
  });
});
