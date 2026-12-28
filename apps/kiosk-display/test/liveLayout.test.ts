import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { themesCss } from './themeCss.ts';
import { liveLayoutOf } from '../src/themes/index.ts';
import { KIOSK_TEMPLATE_IDS } from '@surau/core';
import type { InstalledPack } from '@surau/core';

// jsdom lays nothing out, so the live screen's size contract is checked on the stylesheets (like layout.test.ts).
// 1rem = min(1vw, 1.7777vh) = 19.2px on a 1920x1080 TV; 18px there is 0.9375rem, the legibility floor, and the
// live screen's own text is read from 3 m: about 24px (1.25rem) and up.
function src(file: string): string {
  const hit = [file, `apps/kiosk-display/${file}`].map((p) => resolve(process.cwd(), p)).find(existsSync);
  if (!hit) throw new Error(`${file} not found from ${process.cwd()}`);
  return readFileSync(hit, 'utf8');
}
const live = src('src/live/live.css');
const templates = themesCss();

/** The body of the first top-level rule whose selector list is exactly `selector`. */
function rule(css: string, selector: string): string {
  const re = new RegExp(`(^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`);
  const m = css.match(re);
  if (!m) throw new Error(`rule not found: ${selector}`);
  return m[2]!;
}
function rem(body: string, prop: string): number {
  const m = body.match(new RegExp(`(^|[\\s;])${prop}:\\s*([\\d.]+)rem`));
  if (!m) throw new Error(`${prop} (rem) not found in: ${body.trim()}`);
  return Number(m[2]);
}
/** Every rule body whose selector list is exactly `selector` (a template may have several). */
function bodies(css: string, selector: string): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('}')
    .filter((b) => b.split('{')[0]!.trim() === selector)
    .map((b) => b.split('{')[1] ?? '')
    .join('\n');
}
const FULL = KIOSK_TEMPLATE_IDS.filter((id) => liveLayoutOf({ base: id }) === 'full');
const FLOOR = 18 / 19.2;
const HALL = 24 / 19.2;

describe('the live screen: the frame and the video share one box', () => {
  it('the stage defines the frame from custom properties; the height follows the width at 16:9', () => {
    const stage = rule(live, '.stage');
    for (const v of ['--live-pad-top', '--live-pad-x', '--live-pad-bottom', '--live-gap', '--live-frame-w', '--live-blur', '--live-veil', '--live-veil-dim']) {
      expect(stage, v).toContain(`${v}:`);
    }
    expect(stage).toMatch(/--live-frame-h:\s*calc\(var\(--live-frame-w\) \* 9 \/ 16\)/);
    // The frame is the main area: at least 65 % of the stage width (100rem).
    expect(rem(stage, '--live-frame-w')).toBeGreaterThanOrEqual(65);
  });

  it('the clear video box and the live screen grid use the same properties', () => {
    const clear = rule(live, '.live--clear');
    expect(clear).toMatch(/inset-inline-start:\s*var\(--live-pad-x\)/);
    expect(clear).toMatch(/top:\s*var\(--live-pad-top\)/);
    expect(clear).toMatch(/width:\s*var\(--live-frame-w\)/);
    expect(clear).toMatch(/height:\s*var\(--live-frame-h\)/);
    const screen = rule(live, '.screen--live');
    expect(screen).toMatch(/grid-template-columns:\s*var\(--live-frame-w\)/);
    expect(screen).toMatch(/grid-template-rows:\s*var\(--live-frame-h\)/);
    expect(screen).toMatch(/padding:\s*var\(--live-pad-top\) var\(--live-pad-x\)/);
    expect(screen).toContain("'frame side'");
    expect(screen).toContain("'strip side'");
  });

  it('nothing is placed on the frame cell but the frame; the templates dress the pieces but never move them', () => {
    const areas = [...live.matchAll(/grid-area:\s*([a-z-]+)/g)].map((m) => m[1]);
    expect(areas.filter((a) => a === 'frame')).toHaveLength(1);
    expect(rule(live, '.live-screen__frame')).toMatch(/grid-area:\s*frame/);
    const liveRules = templates
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('}')
      // (the background's frame / slab pseudo-elements shared with the blurred veil are full-stage by design)
      .filter((b) => !/\.bg::/.test(b.split('{')[0] ?? ''))
      // (only rules whose own subject is a live piece place anything; a rule that lays out the children INSIDE a
      // piece, such as the clock in the time region, is the piece's own business and is not a placement)
      .filter((b) => (b.split('{')[0] ?? '').split(',').some((sel) => /live-screen|screen--live|live-strip|\.live\b|\.live--/.test(sel.trim().split(/\s+/).pop() ?? '')));
    expect(liveRules.length).toBeGreaterThan(10);
    for (const r of liveRules) {
      const body = r.split('{')[1] ?? '';
      expect(body, r).not.toMatch(/grid-area|grid-template|position:\s*absolute|(^|[\s;])(inset|left|top):/);
    }
  });
});

describe('the blurred live: a plain filter, never backdrop-filter', () => {
  it('blurs the video itself, in one class, and lays the template veil over it', () => {
    expect(rule(live, '.live--blurred')).toMatch(/inset:\s*0/);
    expect(rule(live, '.live--blurred .live__video')).toMatch(/filter:\s*blur\(var\(--live-blur\)\)/);
    expect(rule(live, '.live--blurred .live__veil')).toMatch(/background:\s*var\(--live-veil\)/);
    expect(rule(live, ".stage[data-dim='true'] .live--blurred .live__veil")).toMatch(/var\(--live-veil-dim\)/);
    expect(rule(live, '.live__veil')).toMatch(/display:\s*none/);
    expect(live).not.toMatch(/backdrop-filter\s*:/);
  });

  it('every layout template sets its own veil for normal and dimmed screens', () => {
    for (const id of ['oldschool', 'minimal', 'colourful', 'creative']) {
      const all = bodies(templates, `.stage[data-template='${id}']`);
      expect(all, id).toMatch(/--live-veil:/);
      expect(all, id).toMatch(/--live-veil-dim:/);
    }
  });
});

describe('the kuliah strip: read across the hall', () => {
  it('every line is at least about 24px at 1080p, the penceramah largest', () => {
    const tag = rem(rule(live, '.live-strip__tag'), 'font-size');
    const who = rem(rule(live, '.live-strip__who'), 'font-size');
    const about = rem(rule(live, '.live-strip__about'), 'font-size');
    for (const size of [tag, who, about]) expect(size).toBeGreaterThanOrEqual(HALL);
    expect(who).toBeGreaterThan(about);
  });

  it('two lines under the video: the penceramah, then the label and the topic', () => {
    expect(rule(live, '.live-strip__body')).toMatch(/flex-direction:\s*column/);
    expect(rule(live, '.live-screen__strip')).toMatch(/grid-area:\s*strip/);
  });

  it('the side column and the next prayer chip are legible too', () => {
    expect(rem(rule(live, ".stage[data-kind='live'] .screen--live .live-screen__time .clock--compact .hm"), 'font-size')).toBeGreaterThanOrEqual(4);
    expect(rem(rule(live, ".stage[data-kind='live'] .screen--live .next--chip .chip-t"), 'font-size')).toBeGreaterThanOrEqual(2);
    expect(rem(rule(live, ".stage[data-kind='live'] .screen--live .next--chip .chip-cd > b"), 'font-size')).toBeGreaterThanOrEqual(1.8);
    expect(rem(rule(live, '.live-screen__ident .brand-name'), 'font-size')).toBeGreaterThanOrEqual(FLOOR);
  });
});

describe('live video: a portrait picture is shown whole', () => {
  it('a portrait video is contained on a dark background, centred', () => {
    const body = rule(live, ".live__video[data-orientation='portrait']");
    expect(body).toMatch(/object-fit:\s*contain/);
    expect(body).toMatch(/object-position:\s*center/);
    expect(body).toMatch(/background:\s*(#0|rgb\(0 0 0)/);
  });
});

/** Every rule of the built-in themes, comments removed. */
const themeRules = templates
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .split('}')
  .map((b) => ({ sel: (b.split('{')[0] ?? '').trim(), body: b.split('{').pop() ?? '' }))
  .filter((r) => r.sel !== '' && !r.sel.startsWith('@'));

/** A pack record as the display gets it: only its presence counts for the layout. */
const PACK = { assetId: 'a'.repeat(64), version: 1, title: 'x', base: 'bar', contract: 1, bytes: 1, fonts: [], screens: [], images: {}, defaults: {} } as unknown as InstalledPack;

describe('the live layout per theme: the whole stage (owner decision 2026-12-08)', () => {
  const FULL_STAGE = ".stage[data-kind][data-live-layout='full']";
  const BARE_STAGE = ".stage[data-kind][data-live-layout][data-live-bare='true']";
  const full = bodies(live, FULL_STAGE);
  it('the live-overlay switch off gives the bare stage the whole picture in every layout', () => {
    const bare = rule(live, BARE_STAGE);
    for (const v of ['--live-pad-top: 0rem', '--live-pad-x: 0rem', '--live-pad-bottom: 0rem', '--live-frame-w: 100rem', '--live-frame-h: 56.25rem', '--live-frame-radius: 0', '--live-frame-ring: transparent']) expect(bare, v).toContain(v);
    expect(rule(live, `${BARE_STAGE} .screen--live`)).toMatch(/display:\s*block/);
    expect(rule(live, `${BARE_STAGE} .screen--live`)).toMatch(/padding:\s*0/);
    expect(rule(live, `${BARE_STAGE} .live-screen__frame`)).toMatch(/position:\s*absolute/);
    expect(rule(live, `${BARE_STAGE} .live-screen__frame`)).toMatch(/inset:\s*0/);
    // The clear video is placed by the same variables as the frame, which the bare stage sets to the whole stage.
    expect(rule(live, '.live--clear')).toMatch(/width:\s*var\(--live-frame-w\)/);
    expect(rule(live, '.live--clear')).toMatch(/height:\s*var\(--live-frame-h\)/);
  });
  it('every built-in theme gives the live picture the whole stage', () => {
    expect([...FULL].sort()).toEqual([...KIOSK_TEMPLATE_IDS].sort());
    for (const v of ['--live-pad-top: 0rem', '--live-pad-x: 0rem', '--live-pad-bottom: 0rem', '--live-frame-w: 100rem', '--live-frame-h: 56.25rem', '--live-frame-radius: 0']) expect(full, v).toContain(v);
    expect(rule(live, `${FULL_STAGE} .live-screen__frame`)).toMatch(/inset:\s*0/);
  });
  it('no theme can shrink it again: the full sizes are named one attribute higher than any theme names its own', () => {
    const sized = themeRules.filter((r) => /--live-(?:frame-[wh]|pad-[a-z]+):/.test(r.body));
    expect(sized.length).toBeGreaterThan(4);
    for (const r of sized) expect(r.sel).toMatch(/^\.stage\[data-template='[a-z]+'\]$/);
  });
  it('an uploaded theme keeps the layout of the base it was made on: framed, but for Default and Creative', () => {
    for (const id of KIOSK_TEMPLATE_IDS) {
      expect(liveLayoutOf({ base: id, pack: null }), id).toBe('full');
      expect(liveLayoutOf({ base: id, pack: PACK }), id).toBe(id === 'default' || id === 'creative' ? 'full' : 'framed');
    }
    // the framed look those packs wear is still there: the clock and the chip in a grid cell beside the frame
    expect(rule(live, '.screen--live')).toContain("'frame side'");
    expect(rule(live, '.live-screen__side')).toMatch(/grid-area:\s*side/);
    for (const id of ['colourful', 'oldschool', 'minimal', 'arabic']) {
      const w = Number(bodies(templates, `.stage[data-template='${id}']`).match(/--live-frame-w:\s*([\d.]+)rem/)?.[1]);
      expect(w, id).toBeGreaterThanOrEqual(75);
      expect(w, id).toBeLessThanOrEqual(85);
    }
  });
  it('the layer over the picture: the brand and the clock share one row, the chip is under the clock, the strip at the foot', () => {
    const side = rule(live, `${FULL_STAGE} .live-screen__side`);
    expect(side).toContain("'brand time'");
    expect(side).toContain("'brand next'");
    expect(side).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\) auto/);
    expect(rule(live, `${FULL_STAGE} .live-screen__strip`)).toMatch(/bottom:\s*var\(--live-edge-bottom\)/);
  });
  it('solid grounds: the words of a white slide never show through the name, the clock, the chip, the strip or the notice', () => {
    expect(rule(live, '.stage').length).toBeGreaterThan(0);
    expect(live).toMatch(/--live-plate:\s*rgb\(var\(--glass-rgb\)\);/);
    expect(rule(live, ".stage[data-live-layout='full'] :is(.live-strip, .live-notice)")).toMatch(/background:\s*var\(--live-plate\)/);
    const dress = themeRules.filter((r) => r.sel.includes("[data-live-layout='full']") || /\.live-(?:strip|notice)$/.test(r.sel));
    expect(dress.length).toBeGreaterThan(20);
    for (const r of dress) {
      for (const bg of r.body.matchAll(/(?:^|[\s;])(?:background(?:-color)?|--live-plate):\s*([^;]+)/g)) expect(bg[1], r.sel).not.toMatch(/rgb\([^)]*\/|transparent|rgba\(/);
    }
  });
  it('a theme that dresses the shared glass gives its strip and its notice a ground of their own', () => {
    // (.glass is see-through and, in a theme file, as specific as live.css's own solid ground and later)
    for (const id of KIOSK_TEMPLATE_IDS) {
      const css = themeRules.filter((r) => r.sel.includes(`'${id}'`));
      if (!css.some((r) => /\.glass$/.test(r.sel) && /background:/.test(r.body))) continue;
      for (const part of ['live-strip', 'live-notice']) {
        const own = css.some((r) => /background:/.test(r.body) && !r.sel.includes("'framed'") && (r.sel.endsWith(`.${part}`) || (r.sel.endsWith(')') && r.sel.slice(r.sel.lastIndexOf(':is(')).includes(`.${part}`))));
        expect(own, `${id} .${part}`).toBe(true);
      }
    }
  });
  it('the blur is still exactly one rule on the video', () => {
    expect((live.replace(/\/\*[\s\S]*?\*\//g, '').match(/filter:\s*blur/g) ?? []).length).toBe(1);
  });
});
