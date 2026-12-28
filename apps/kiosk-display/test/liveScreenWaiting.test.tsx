import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/preact';
import { makeView } from './helpers.tsx';
import type { LiveView } from '../src/data/live.ts';
import { LiveScreen, liveOverlayHidden } from '../src/screens/LiveScreen.tsx';

const LIVE: LiveView = { live: true, since: '2026-11-05T06:00:00Z', kuliah: null, audio: true, volume: 50, playable: true };
const view = () => makeView('2026-11-05', '14:00', {});
const viewOff = () => makeView('2026-11-05', '14:00', { settings: { liveOnKiosk: { enabled: true, showStrip: false } } });

afterEach(cleanup);

describe('LiveScreen waiting card', () => {
  it('shows the card over the picture while waiting, and drops it when waiting clears', () => {
    const r = render(<LiveScreen view={view()} live={{ ...LIVE, waiting: true }} lang="ms" onAir />);
    const card = r.container.querySelector('[data-testid="live-lost"]') as HTMLElement;
    expect(card.textContent).toBe('Siaran akan bersambung sebentar lagi');
    expect(r.container.querySelector('.screen--live')!.getAttribute('data-playing')).toBe('true');
    expect(card.className).toBe('live-screen__lost');
    r.rerender(<LiveScreen view={view()} live={{ ...LIVE, waiting: false }} lang="ms" onAir />);
    expect(r.container.querySelector('[data-testid="live-lost"]')).toBeNull();
  });
  it('the card style is scrimmed, shadowed and has no backdrop-filter', () => {
    const css = readFileSync(resolve(__dirname, '../src/live/live.css'), 'utf8');
    const rule = css.slice(css.indexOf('.live-screen__lost {'), css.indexOf('}', css.indexOf('.live-screen__lost {')));
    expect(rule).toContain('rgba(0, 0, 0');
    expect(rule).toContain('text-shadow');
    expect(rule).not.toContain('backdrop-filter');
  });
  it('no card when the flag is absent', () => {
    const r = render(<LiveScreen view={view()} live={LIVE} lang="ms" onAir />);
    expect(r.container.querySelector('[data-testid="live-lost"]')).toBeNull();
  });
});

describe('LiveScreen showStrip off: nothing over the live', () => {
  it('on air the side column, the strip and the notice are not drawn', () => {
    const r = render(<LiveScreen view={viewOff()} live={LIVE} lang="ms" onAir />);
    expect(r.container.querySelector('.live-screen__side')).toBeNull();
    expect(r.container.querySelector('.live-screen__strip')).toBeNull();
    expect(r.container.querySelector('[data-testid="live-strip"]')).toBeNull();
    expect(r.container.querySelector('[data-testid="live-next"]')).toBeNull();
    expect(r.container.querySelector('[data-testid="live-frame"]')).not.toBeNull();
    expect(r.container.querySelector('.screen--live')!.getAttribute('data-playing')).toBe('true');
  });

  it('the syuruk notice is hidden too while on air', () => {
    const syuruk = (showStrip: boolean) =>
      makeView('2026-11-03', '06:50', { settings: { liveOnKiosk: { enabled: true, showStrip } } });
    const r = render(<LiveScreen view={syuruk(false)} live={LIVE} lang="ms" onAir />);
    expect(r.container.querySelector('[data-testid="live-notice"]')).toBeNull();
    r.rerender(<LiveScreen view={syuruk(true)} live={LIVE} lang="ms" onAir />);
    expect(r.container.querySelector('[data-testid="live-notice"]')).not.toBeNull();
  });

  it('while waiting, before on air or with the switch on the whole screen stays', () => {
    const r = render(<LiveScreen view={viewOff()} live={{ ...LIVE, waiting: true }} lang="ms" onAir />);
    expect(r.container.querySelector('.live-screen__side')).not.toBeNull();
    expect(r.container.querySelector('[data-testid="live-lost"]')).not.toBeNull();
    expect(r.container.querySelector('.live-screen__strip')).not.toBeNull();
    r.rerender(<LiveScreen view={viewOff()} live={LIVE} lang="ms" onAir={false} />);
    expect(r.container.querySelector('.live-screen__side')).not.toBeNull();
    expect(r.container.querySelector('.live-screen__strip')).not.toBeNull();
    r.rerender(<LiveScreen view={view()} live={LIVE} lang="ms" onAir />);
    expect(r.container.querySelector('.live-screen__side')).not.toBeNull();
    expect(r.container.querySelector('[data-testid="live-strip"]')).not.toBeNull();
  });

  it('the same condition drives the stage marker the video and the screen share', () => {
    expect(liveOverlayHidden(viewOff().settings, LIVE, true)).toBe(true);
    expect(liveOverlayHidden(viewOff().settings, LIVE, false)).toBe(false);
    expect(liveOverlayHidden(viewOff().settings, { ...LIVE, waiting: true }, true)).toBe(false);
    expect(liveOverlayHidden(view().settings, LIVE, true)).toBe(false);
  });
});
