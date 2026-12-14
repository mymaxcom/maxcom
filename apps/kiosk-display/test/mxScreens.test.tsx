import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/preact';
import { boxView, qrPayload } from './boxFixture.ts';
import { makeView } from './helpers.tsx';
import { tb } from '../src/i18n-box.ts';
import type { BoxLang } from '../src/i18n-box.ts';
import { Setup } from '../src/screens/Setup.tsx';
import { Recovery } from '../src/screens/Recovery.tsx';
import { Locked } from '../src/screens/Locked.tsx';
import { altText } from './mxHelpers.ts';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const LANGS: BoxLang[] = ['ms', 'en', 'ar'];
const view = makeView('2026-11-03', '15:52');
const qr = (type?: 'recovery') => ({
  payload: type ? qrPayload({ type }) : qrPayload(),
  expiresAt: new Date(Date.now() + 300_000).toISOString(),
});
const marks = (root: ParentNode) => [...root.querySelectorAll('img[alt="MAXCOM"]')] as HTMLImageElement[];

describe('the standalone name as the wordmark on the setup screen', () => {
  for (const lang of LANGS) {
    it(`${lang}: the title and lead show the image and the screen text is unchanged`, () => {
      const r = render(<Setup box={boxView({ state: 'setup', qr: qr() })} view={view} lang={lang} />);
      const title = r.container.querySelector('h1.box-title')!;
      expect(title.querySelectorAll('img[alt="MAXCOM"]').length).toBe(1);
      expect(title.textContent).not.toContain('MAXCOM');
      expect(altText(title)).toBe(tb('setupTitle', lang).replace(/\s+/g, ' ').trim());
      const lead = r.container.querySelector('p.box-lead')!;
      expect(lead.querySelectorAll('img[alt="MAXCOM"]').length).toBe(1);
      expect(altText(lead)).toBe(`${tb('setupLead', lang)} ${tb('setupLead2', lang)}`.replace(/\s+/g, ' ').trim());
      // the brand wordmark of the head is its own image and stays
      expect(r.container.querySelector('img[data-role="maxcom-logo"]')).toBeTruthy();
      // the marks are plain images: never hidden from a screen reader, never mirrored
      for (const img of marks(r.container)) {
        expect(img.getAttribute('aria-hidden')).toBeNull();
        expect(img.getAttribute('src')).toBe(r.container.querySelector<HTMLImageElement>('img[data-role="maxcom-logo"]')!.getAttribute('src'));
      }
    });
  }

  it('the status rows show Pelayan and Awan MAXCOM as image too', () => {
    const r = render(<Setup box={boxView({ state: 'setup', qr: qr() })} view={view} lang="ms" />);
    const rows = [...r.container.querySelectorAll('.netitem b')].map((b) => altText(b));
    expect(rows).toContain('Pelayan MAXCOM');
    expect(rows).toContain('Awan MAXCOM');
    expect([...r.container.querySelectorAll('.netitem b img[alt="MAXCOM"]')].length).toBe(2);
  });
});

describe('the standalone name as the wordmark on the recovery screen', () => {
  const noAdmin = boxView({ state: 'recovery', reason: 'no_admin', name: 'MAXCOM Dewan Utama', surauName: 'Surau Contoh', qr: qr('recovery') });
  const noCode = boxView({ state: 'recovery', reason: 'no_admin', name: 'MAXCOM Dewan Utama', surauName: 'Surau Contoh', recoveryCodeSet: false });
  for (const lang of LANGS) {
    it(`${lang}: the how-linked line shows two images, the role names stay text`, () => {
      const r = render(<Recovery box={{ ...noAdmin, linked: true }} view={view} lang={lang} />);
      const h2 = r.container.querySelector('.box-how h2')!;
      expect(h2.querySelectorAll('img[alt="MAXCOM"]').length).toBe(2);
      expect(altText(h2)).toBe(tb('recoveryHowLinked', lang).replace(/\s+/g, ' ').trim());
      // "Pentadbir MAXCOM" / "MAXCOM Administrator" / "مسؤول MAXCOM" inside the steps stay text
      const steps = r.container.querySelector('.box-steps')!;
      expect(steps.textContent).toContain('MAXCOM');
      expect(steps.querySelector('img')).toBeNull();
    });
    it(`${lang}: no recovery code line and contact line`, () => {
      const r = render(<Recovery box={{ ...noCode, qr: undefined }} view={view} lang={lang} />);
      const box = r.container.querySelector('[data-role="no-recovery-code"]')!;
      expect(box.querySelectorAll('h2 img[alt="MAXCOM"]').length).toBe(1);
      // "pemasang MAXCOM" / "MAXCOM installer" / "مُركِّب MAXCOM": a role, so text
      expect(box.querySelector('p img')).toBeNull();
      expect(box.querySelector('p')!.textContent).toContain('MAXCOM');
      expect(altText(box.querySelector('h2')!)).toBe(tb('recoveryNoCodeMade', lang));
    });
  }
});

describe('the box name and role names stay text', () => {
  it('the locked screen keeps "Pentadbir MAXCOM" as text in every language', () => {
    for (const lang of LANGS) {
      const r = render(<Locked boxId="4f2a9c1e77b0d3a1" lang={lang} />);
      const body = r.container.querySelector('.locked__body')!;
      expect(body.querySelector('img')).toBeNull();
      expect(body.textContent).toBe(tb('lockedBody', lang));
      cleanup();
    }
  });
});
