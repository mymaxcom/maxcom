/**
 * `?view=yt-column#code=...`: the TV's own side column and nothing else, at 480x810 (a quarter of the 1920x1080 TV).
 * The box photographs it with a hidden Edge for the YouTube picture. No clock and no next prayer: the picture stands
 * still. It reads one route with its one-use code and never asks for anything a TV would.
 */
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { resolveSettings, tvLanguage } from '@surau/core';
import type { Settings } from '@surau/core';
import { logoUrlOf } from '../data/bundle.ts';
import { parseKioskLive } from '../data/live.ts';
import type { LiveView } from '../data/live.ts';
import { dirOfLang, surauNameOf } from '../i18n.ts';
import { LiveStrip } from '../live/LiveLayer.tsx';
import { builtInTheme, resolveTheme } from '../themes/index.ts';
import { stageStyleFor, styleVars } from '../themes/styleVars.ts';
import { resolveTone, toneVars } from '../ui/Background.tsx';
import { nameShownOf } from '../ui/Logo.tsx';
import { LiveIdent, SideColumn } from './LiveScreen.tsx';

export function isColumnView(search: string = globalThis.location?.search ?? ''): boolean {
  return new URLSearchParams(search).get('view') === 'yt-column';
}

interface Data {
  settings: Settings;
  logo: string | null;
  live: LiveView;
}

/** The TV's rem at 1920x1080 (styles.css): the column is written at the TV's own size. */
const TV_REM = '19.2px';

export function ColumnOnly({ fetchImpl, hash = globalThis.location?.hash ?? '' }: { fetchImpl?: typeof fetch; hash?: string }) {
  const [data, setData] = useState<Data | null>(null);
  useLayoutEffect(() => {
    document.documentElement.style.fontSize = TV_REM;
  }, []);
  useEffect(() => {
    const code = new URLSearchParams(hash.slice(1)).get('code');
    if (!code) return;
    void (async () => {
      try {
        const res = await (fetchImpl ?? fetch)('/api/live/yt-column', { headers: { 'x-yt-code': code } });
        if (!res.ok) return;
        const body = (await res.json()) as { settings?: Record<string, unknown>; logo?: unknown; kuliah?: unknown };
        const live = parseKioskLive({ live: true, kuliah: body.kuliah });
        // only the parts the box sends are read; every other setting keeps its default
        const settings = { ...resolveSettings({}), ...body.settings } as Settings;
        if (live) setData({ settings, logo: logoUrlOf(body.logo), live: { ...live, playable: false } });
      } catch {
        // an empty page: the box keeps its plain column
      }
    })();
  }, []);

  if (data === null) return <div class="stage" data-yt-column="true" />;
  const { settings, logo, live } = data;
  const lang = tvLanguage(settings);
  // an uploaded theme is not loaded here (its files need a TV's login): its base theme is drawn
  const found = resolveTheme(settings);
  const theme = found.pack !== null ? builtInTheme(found.base) : found;
  const vars = {
    ...(theme.base === 'default' ? toneVars(resolveTone(null, settings)) : {}),
    ...styleVars(stageStyleFor(settings, theme, 'live'), () => null).vars,
  };
  if (lang === 'ar') vars['--font'] = `'MX Arabic', ${vars['--font'] ?? "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif"}`;
  const name = nameShownOf(settings, logo) ? surauNameOf(settings, lang) : '';
  const k = live.kuliah;
  return (
    <div
      class="stage"
      data-yt-column="true"
      data-phase="normal"
      data-screen="live"
      data-kind="live"
      data-live="clear"
      data-live-layout="full"
      data-live-side="right"
      data-template={theme.base}
      data-theme={theme.name}
      data-lang={lang}
      lang={lang}
      dir={dirOfLang(lang)}
      style={vars}
    >
      <div class="screen screen--live live--side" data-screen="live" data-playing="true">
        <SideColumn fitKey={[lang, name, k?.penceramah, k?.label, k?.topic, theme.name].join('|')}>
          <LiveIdent name={name} logo={logo} />
          <div class="live-screen__strip">
            <LiveStrip live={live} lang={lang} onAir />
          </div>
        </SideColumn>
      </div>
    </div>
  );
}
