import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/preact';
import { makeView } from './helpers.tsx';
import type { KioskView } from '../src/data/kiosk.ts';
import type { CloudStatus } from '../src/data/cloud.ts';
import { parseLink } from '../src/data/linkState.ts';
import type { LinkView } from '../src/data/linkState.ts';

const holder = vi.hoisted(() => ({
  view: null as unknown as KioskView,
  cloud: { linked: false, lastOkAt: null, enabled: false, offline: false } as CloudStatus,
  box: null as unknown,
  link: null as unknown as LinkView | null,
}));
vi.mock('../src/data/kiosk.ts', () => ({ useKiosk: () => holder.view }));
vi.mock('../src/data/boxState.ts', async (orig) => ({
  ...(await orig<typeof import('../src/data/boxState.ts')>()),
  useBoxState: () => ({ view: holder.box, error: null }),
}));
vi.mock('../src/data/cloud.ts', async (orig) => ({
  ...(await orig<typeof import('../src/data/cloud.ts')>()),
  useCloudStatus: () => holder.cloud,
}));
vi.mock('../src/data/linkState.ts', async (orig) => ({
  ...(await orig<typeof import('../src/data/linkState.ts')>()),
  useLinkState: () => ({ view: holder.link, offsetMs: 0 }),
}));

import { App } from '../src/app.tsx';

const online = { linked: true, enabled: true, lastOkAt: '2026-11-03T07:50:00Z', offline: false };
const boxState = (extra: Record<string, unknown>) => ({ state: 'active', surauName: 'Surau', appDownloadUrl: '', version: '1', ...extra });

function show(view: KioskView, box: unknown, link: LinkView | null, cloud: Partial<CloudStatus> = online) {
  holder.view = view;
  holder.box = box;
  holder.link = link;
  holder.cloud = { linked: false, lastOkAt: null, enabled: false, offline: false, ...cloud };
  return render(<App />);
}

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

describe('MainBoxIcon (follower box)', () => {
  it('follower with the main box reachable: the box icon, no cloud icon', () => {
    const r = show(makeView('2026-11-03', '15:52'), boxState({ mode: 'follower', master: { name: 'Dewan' }, connected: true, awayMinutes: 0 }), null);
    const icon = r.getByTestId('main-box-icon');
    expect(icon.getAttribute('data-state')).toBe('ok');
    expect(icon.getAttribute('role')).toBe('img');
    expect(icon.getAttribute('aria-label')).toBe('Box utama: bersambung');
    expect(icon.getAttribute('title')).toBe('Box utama: bersambung');
    expect(icon.textContent).toBe('');
    expect(r.queryByTestId('main-box-x')).toBeNull();
    expect(r.queryByTestId('cloud-icon')).toBeNull();
  });

  it('a short break (under 10 minutes) is not "lost": the follower definition of away is kept, no flicker', () => {
    const r = show(makeView('2026-11-03', '15:52'), boxState({ mode: 'follower', connected: false, awayMinutes: 4 }), null);
    expect(r.getByTestId('main-box-icon').getAttribute('data-state')).toBe('ok');
    expect(r.queryByTestId('main-box-x')).toBeNull();
  });

  it('follower with the main box away 10 minutes or more: the box icon with the red X, still no cloud icon', () => {
    const r = show(makeView('2026-11-03', '15:52'), boxState({ mode: 'follower', connected: false, awayMinutes: 12 }), null);
    const icon = r.getByTestId('main-box-icon');
    expect(icon.getAttribute('data-state')).toBe('lost');
    expect(icon.getAttribute('aria-label')).toBe('Box utama: terputus');
    expect(r.getByTestId('main-box-x')).toBeTruthy();
    expect(r.queryByTestId('follower-marks')).toBeNull();
    expect(r.container.textContent).not.toContain('tidak dapat dihubungi');
    expect(r.queryByTestId('cloud-icon')).toBeNull();
  });

  it('a follower known only by the link answer, with the main box silent for hours, shows the X', () => {
    const link = parseLink({ mode: 'follower', masterUnreachableSince: '2000-01-01T00:00:00Z' });
    const r = show(makeView('2026-11-03', '15:52'), boxState({}), link);
    expect(r.getByTestId('main-box-icon').getAttribute('data-state')).toBe('lost');
  });

  it('speaks English', () => {
    const v = makeView('2026-11-03', '15:52', { settings: { language: { lang: 'en' } } });
    const ok = show(v, boxState({ mode: 'follower', connected: true, awayMinutes: 0 }), null);
    expect(ok.getByTestId('main-box-icon').getAttribute('aria-label')).toBe('Main box: connected');
    cleanup();
    const lost = show(v, boxState({ mode: 'follower', connected: false, awayMinutes: 30 }), null);
    expect(lost.getByTestId('main-box-icon').getAttribute('aria-label')).toBe('Main box: disconnected');
  });

  it('dims in a prayer phase, hides during solat and in the admin preview', () => {
    const f = boxState({ mode: 'follower', connected: true, awayMinutes: 0 });
    expect(show(makeView('2026-11-03', '16:25'), f, null).getByTestId('main-box-icon').getAttribute('data-dim')).toBe('true');
    cleanup();
    expect(show(makeView('2026-11-03', '16:35'), f, null).queryByTestId('main-box-icon')).toBeNull();
    cleanup();
    window.history.replaceState(null, '', '/?preview=1');
    expect(show(makeView('2026-11-03', '15:52'), f, null).queryByTestId('main-box-icon')).toBeNull();
  });

  it('a main box keeps the cloud icon exactly as before', () => {
    const r = show(makeView('2026-11-03', '15:52'), boxState({ mode: 'main' }), parseLink({ mode: 'main' }));
    expect(r.getByTestId('cloud-icon').getAttribute('data-state')).toBe('online');
    expect(r.queryByTestId('main-box-icon')).toBeNull();
  });

  it('an unlinked box and an older box that sends no follower fact keep the cloud icon rules', () => {
    const a = show(makeView('2026-11-03', '15:52'), null, null);
    expect(a.getByTestId('cloud-icon')).toBeTruthy();
    expect(a.queryByTestId('main-box-icon')).toBeNull();
    cleanup();
    const b = show(makeView('2026-11-03', '15:52'), boxState({}), null, { linked: false, enabled: true, offline: false });
    expect(b.queryByTestId('cloud-icon')).toBeNull();
    expect(b.queryByTestId('main-box-icon')).toBeNull();
  });
});
