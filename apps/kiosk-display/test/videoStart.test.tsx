import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/preact';
import type { KioskContent, KioskVideo } from '@surau/core';
import { makeView } from './helpers.tsx';
import { VideoScreen } from '../src/screens/content/VideoScreen.tsx';
import type { CardProps } from '../src/content/ContentLayer.tsx';
import { YT_ORIGIN } from '../src/video/youtube.ts';

const base = { updatedAt: '2026-11-01T00:00:00Z', updatedBy: 'test', days: ['umum' as const], order: 1 };
const yt: KioskVideo = { ...base, id: 'v-yt', title: 'Kuliah', source: 'youtube', youtubeId: 'dQw4w9WgXcQ' };
const clip = { ...base, id: 'v-rk', title: 'Rakaman', source: 'rakaman', youtubeId: 'dQw4w9WgXcQ', startSec: 90, endSec: 600 } as unknown as KioskVideo;
const file: KioskVideo = { ...base, id: 'v-up', title: 'Salam', source: 'upload', assetId: 'd'.repeat(64), durationSec: 60 };

function props(v: KioskVideo, ago: number, handPlayed: boolean): CardProps {
  const view = makeView('2026-11-06', '12:00');
  const content = { videos: [v], tilawah: { slots: [], available: {} }, zikir: [] } as unknown as KioskContent;
  return { view, lang: 'ms', content, itemId: v.id, startedAt: new Date(view.now.getTime() - ago * 1000), durationSeconds: 600, handPlayed };
}
const later = (p: CardProps, s: number): CardProps => ({ ...p, view: { ...p.view, now: new Date(p.view.now.getTime() + s * 1000) } });
const src = (c: Element) => new URL(c.querySelector('iframe')!.getAttribute('src')!);

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('VideoScreen: where a video starts', () => {
  it('a scheduled YouTube video always says where to begin', () => {
    const { container } = render(<VideoScreen {...props(yt, 40, false)} />);
    expect(src(container).searchParams.get('start')).toBe('0');
  });

  it('a hand-played video starts at the time elapsed, and a re-render keeps the address', () => {
    const p = props(yt, 17, true);
    const { container, rerender } = render(<VideoScreen {...p} />);
    const first = container.querySelector('iframe')!.getAttribute('src');
    expect(src(container).searchParams.get('start')).toBe('17');
    act(() => { rerender(<VideoScreen {...later(p, 30)} />); });
    expect(container.querySelector('iframe')!.getAttribute('src')).toBe(first);
  });

  it('a hand-played recording adds the elapsed time to its clip start and keeps its end', () => {
    const { container } = render(<VideoScreen {...props(clip, 17, true)} />);
    expect(src(container).searchParams.get('start')).toBe('107');
    expect(src(container).searchParams.get('end')).toBe('600');
  });

  it('seeks once when the player answers, so a remembered place is not used', () => {
    const p = props(yt, 17, true);
    const { container, rerender } = render(<VideoScreen {...p} />);
    const frame = container.querySelector('iframe')!;
    const post = vi.spyOn(frame.contentWindow!, 'postMessage').mockImplementation(() => undefined);
    act(() => { rerender(<VideoScreen {...later(p, 3)} />); });
    const say = () => act(() => {
      window.dispatchEvent(new MessageEvent('message', { origin: YT_ORIGIN, source: frame.contentWindow, data: JSON.stringify({ event: 'onStateChange', info: 1 }) }));
    });
    say();
    say();
    const seeks = post.mock.calls.map((c) => JSON.parse(c[0] as string) as { func?: string; args?: unknown[] }).filter((m) => m.func === 'seekTo');
    expect(seeks.map((m) => m.args)).toEqual([[20, true]]);
  });

  it('a hand-played file starts at the time elapsed', () => {
    const { container } = render(<VideoScreen {...props(file, 17, true)} />);
    const v = container.querySelector('video')!;
    Object.defineProperty(v, 'duration', { value: 60, configurable: true });
    fireEvent.loadedMetadata(v);
    expect(v.currentTime).toBe(17);
  });
});
