import { setKioskBusy } from './data/recovery.ts';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import '@fontsource/amiri-quran/400.css';
import './styles.css';

import { useEffect, useRef, useState } from 'preact/hooks';
import type { Tone } from '@surau/core';
import { rememberTvLang, useBoxLang } from './data/boxLang.ts';
import { useBoxState } from './data/boxState.ts';
import { followerInfoOf, linkScreenOf, useLinkState, useMasterLostSince } from './data/linkState.ts';
import { NotPairedError } from './data/bundle.ts';
import { useCloudStatus } from './data/cloud.ts';
import { useKiosk } from './data/kiosk.ts';
import { useLive } from './data/live.ts';
import { useNotPaired } from './data/pairing.ts';
import { isForcedScreen } from './data/content.ts';
import { menuImageIds } from './data/offline.ts';
import { isPreview, usePreviewExtraAssets, usePreviewTheme } from './data/preview.ts';
import { assetSrc } from './content/assets.ts';
import { useRemoteKeys } from './data/remote.ts';
import { isBoxLang } from './i18n-box.ts';
import { dirOfLang, t } from './i18n.ts';
import type { Lang } from './i18n.ts';
import { LiveEnded, useLiveEnded } from './live/LiveEnded.tsx';
import { LiveVideo } from './live/LiveLayer.tsx';
import type { LiveSide } from './live/LiveLayer.tsx';
import { liveDisplayMode, useLiveAnchors } from './live/liveMode.ts';
import { LiveDecoderContext } from './video/decoder.ts';
import { LiveScreen, liveOverlayHidden } from './screens/LiveScreen.tsx';
import { FollowerMarks, Link } from './screens/Link.tsx';
import { Locked } from './screens/Locked.tsx';
import { Main } from './screens/Main.tsx';
import { NetCheck } from './screens/NetCheck.tsx';
import { Pair } from './screens/Pair.tsx';
import { Phase, CALM_PHASES, azanFullOf } from './screens/Phase.tsx';
import { Recovery } from './screens/Recovery.tsx';
import { kindOf } from './screens/kind.ts';
import { screenIdOf } from './screens/screenId.ts';
import { zikirOptions } from './content/ZikirOverlay.tsx';
import type { Shown } from './screens/screenId.ts';
import { Setup } from './screens/Setup.tsx';
import { ColumnOnly, isColumnView } from './screens/ColumnOnly.tsx';
import { Background, ownListPictureOn, pictureTone, resolveTone, themeListPicture, toneVars } from './ui/Background.tsx';
import { useBeep } from './ui/Beep.ts';
import { useFirstAzan } from './audio/firstAzan.ts';
import { CloudIcon } from './ui/CloudIcon.tsx';
import { MainBoxIcon } from './ui/MainBoxIcon.tsx';
import { HostExit } from './ui/HostExit.tsx';
import { QuietBoundary } from './ui/QuietBoundary.tsx';
import { useBoxNav } from './ui/LangSwitch.tsx';
import { SafeBoundary } from './ui/SafeBoundary.tsx';
import { arabLooksOf, builtInTheme, liveLayoutOf, packPictureKey, resolvePreviewTheme } from './themes/index.ts';
import { ArabEnvContext } from './themes/arabContext.ts';
import type { ResolvedTheme } from './themes/index.ts';
import { usePackCss, usePackPicture } from './themes/packLoader.ts';
import { useThemeHealth } from './themes/useThemeHealth.ts';
import { createFailedPictures } from './themes/failedPictures.ts';
import { effectiveShade, harakatOn, stageStyleFor, styleVars } from './themes/styleVars.ts';
import { ThemeTraitsContext, traitsOf } from './themes/traits.ts';
import { FlipContext, useFlipControl } from './ui/flip.ts';
import { SCALE_FACTOR, isAlarmBeep, tvLanguage } from '@surau/core';
import { ScaleContext } from './content/scale.ts';
// After every component import, so the contract's rules follow styles.css and content.css and a template's rules follow the contract.
import './themes/contract.css';
import './templates.css';
// After the templates: the whole-screen azan countdown restyles the phase screen with the same theme tokens.
import './screens/azan-full.css';
// Last: an Arabic TV screen (right to left, the Arabic face) over every theme.
import './rtl.css';

/** The data layer reports errors as message strings; this is the one `loadBundle` throws for a 401 with no cache. */
const NOT_PAIRED_MESSAGE = new NotPairedError().message;

/** The admin app's preview shows the normal kiosk: it never asks the box which state it is in. */
const noBoxFetch: typeof fetch = () => Promise.reject(new Error('preview'));

/** The text font of styles.css (:root --font), for an Arabic screen that adds its Arabic face in front of it. */
const DEFAULT_FONT = "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";

/** The themes whose ground (and so the scrim over a picture) is light. */
const LIGHT_GROUND: ReadonlySet<string> = new Set(['minimal', 'oldschool', 'bar']);

export function App() {
  // the box's hidden browser drawing the column of the YouTube picture: nothing of the kiosk runs there
  return isColumnView() ? <ColumnOnly /> : <Kiosk />;
}

function Kiosk() {
  const view = useKiosk();
  const { state, settings } = view;
  const lang: Lang = tvLanguage(settings);
  // The next boot screen says "loading" in this TV's language (once the surau's settings are known; never a preview).
  useEffect(() => {
    if (view.ready && !isPreview()) rememberTvLang(lang);
  }, [lang, view.ready]);
  const [measured, setMeasured] = useState<Tone | null>(null);
  const tone = resolveTone(measured, settings);
  // A preview is not a display of its own: it never pairs, and a thin ribbon says so.
  const preview = isPreview();
  // The menu pictures of the theme on stage: fetched in preview (a paired display loads /assets/<id> itself); one that
  // fails to load is dropped for good so the next layer shows (spec 6.10.1).
  // The preview page may be asked (Ubah suai) to wear another theme, another screen and unsaved values.
  const previewTheme = usePreviewTheme();
  const themeNow: ResolvedTheme = resolvePreviewTheme(previewTheme, settings);
  // What the theme (or the base of an uploaded one) needs of the markup, and how its digit cells flip: never under a pack.
  const traits = traitsOf(themeNow);
  const flip = useFlipControl(traits.flip, themeNow.pack !== null, !preview);
  // A failed poll keeps the last answer, and no answer yet means the normal kiosk: display fails safe.
  const box = useBoxState(preview ? { fetchImpl: noBoxFetch } : {}).view;
  const locked = box?.state === 'locked';
  // The link of this box to another one (its own TV only: any other display gets nothing back) and the follower marks.
  // Read defensively: a box that sends none of it is a normal box and the page stays as it was.
  const link = useLinkState({ enabled: !preview });
  const follower = followerInfoOf(box);
  const linkNow = Date.now() + link.offsetMs;
  const lostSince = useMasterLostSince(box, link.view, linkNow);
  // A follower talks to its main box, not to the cloud: it shows the main-box icon where the cloud icon would be.
  const isFollowerBox = follower.follower || link.view?.mode === 'follower';
  const linkScreen = !preview && box !== null && !locked && box.state !== 'recovery' ? linkScreenOf(link.view, linkNow) : null;
  // A follower with nothing stored yet says whom it is connecting to; with data on screen a lost master is a small mark (K11).
  const connecting =
    !preview && box !== null && box.state === 'active' && (follower.follower || link.view?.mode === 'follower') && state.phase === 'noData';
  // The never-set-up box shows its link QR inside the setup screen, beside the setup QR.
  const linkKind = linkScreen === 'qr' && box?.state === 'setup' ? null : (linkScreen ?? (connecting ? 'connecting' : null));
  // Setup and recovery take the screen only for the display that is given their QR (the box's own loopback kiosk, or a
  // damaged-database box that shows its own notice). A paired hall display gets the state without a QR and keeps its
  // normal content: it must not turn into a screen that asks someone to scan.
  const boxScreen =
    box !== null &&
    (box.state === 'setup' || box.state === 'recovery') &&
    (box.qr !== undefined || box.recoveryCodeSet !== undefined || box.reason === 'db_damaged');
  // Pairing takes the whole screen only when there is nothing else to show: the box refused this
  // display and no cached bundle exists. With data on screen the prayer layer wins and pairing is a badge.
  const showPair = !preview && view.error === NOT_PAIRED_MESSAGE && state.phase === 'noData';
  const onBoxScreen = (box !== null && (locked || boxScreen)) || showPair;
  // An uploaded theme: its stylesheet over the base theme. Until it has loaded (and whenever it failed the health check)
  // the stage is the base theme exactly: no pack defaults, no pack pictures, none of the surau's values for the pack.
  // The box's own screens (setup, pairing, recovery, stopped) never load it: no pack stylesheet is in the page there.
  const packLoad = usePackCss(themeNow, { staged: previewTheme?.staged ?? null, enabled: !onBoxScreen });
  const packOn = themeNow.pack !== null && packLoad.state === 'ready';
  const styleTheme: ResolvedTheme = themeNow.pack !== null && !packOn ? builtInTheme(themeNow.base) : themeNow;
  const styleOverride = previewTheme !== null && styleTheme.name === previewTheme.theme ? previewTheme.entry : undefined;
  // Failed pictures are kept per id and retried (a settings change, else once a minute); `bump` re-renders when one fails.
  const failedPictures = useRef(createFailedPictures()).current;
  const [, bumpFailed] = useState(0);
  // The measured mean luminance of the menu picture, with the picture it belongs to (free text over a picture is dressed from it).
  const [menuLuma, setMenuLuma] = useState<{ id: string | null; luma: number | null }>({ id: null, luma: null });
  const [failedPackPicture, setFailedPackPicture] = useState<string | null>(null);
  const [failedListPicture, setFailedListPicture] = useState<string | null>(null);
  usePreviewExtraAssets(menuImageIds(settings, styleTheme.name, styleOverride));
  // The live (operator decision 2026-11-14): owned here, above the phase switch, so one WHEP session runs for
  // the whole live. Clear = the live screen takes priority; blurred = the prayer screen of a window (1 min either
  // side of the azan or the iqamah time) on top of the still-playing, blurred video; none = no live.
  // It runs only where the kiosk program runs: never on a box screen (setup, recovery, stopped) and never before
  // there is prayer data (the no-data screen, a preview still waiting for its token).
  const live = useLive(settings, { active: !locked && !boxScreen && state.phase !== 'noData' });
  const liveAnchors = useLiveAnchors(state, settings);
  // What the live wants (keeps the video mounted) versus what is shown: the live takes the screen only while its
  // video really has frames (liveOnAir); with none, or none for 10 s, the normal screens and their tones stay.
  const liveWanted = liveDisplayMode(view.now, state, settings, live.live === true, liveAnchors);
  const [liveOnAir, setLiveOnAir] = useState(false);
  // on the TV but with no picture to draw (the main one is hidden, the other not there yet): the waiting card
  const [liveBlank, setLiveBlank] = useState(false);
  // two pictures side by side (told by the video, only while both really run)
  const [liveSide, setLiveSide] = useState<LiveSide | null>(null);
  // The preview has no player by design (nothing can play): it keeps showing the live screen as the illustration.
  // The Ubah suai preview can ask for the live screen with no video (the waiting panel).
  const forcedLive = preview && previewTheme?.screen === 'live';
  // The Box says the live is only starting (phase `starting`): the normal screens stay and the player is silent until it is live.
  const liveStarting = !forcedLive && live.live === true && live.phase === 'starting';
  const liveMode = forcedLive ? 'clear' : liveStarting ? 'none' : liveOnAir || (live.live === true && !live.playable) ? liveWanted : 'none';
  // A page reload for a new version waits while a live is on, or starting.
  useEffect(() => {
    setKioskBusy('live', live.live === true || liveMode !== 'none');
    return () => setKioskBusy('live', false);
  }, [live.live, liveMode]);
  // "Siaran telah tamat" for a few seconds after a live this TV was showing ends.
  const liveEnded = useLiveEnded(live, liveMode !== 'none');
  // A stopped box shows nothing of the surau, and that includes the prayer tones. While the live has priority
  // (clear) no prayer tone sounds over it either: the tones of the windows (masuk waktu, the iqamah end warning)
  // still sound, because their screens are up then.
  // The syuruk, isyraq and dhuha alarms are the exception (owner decision 2026-11-28): they still sound over a live,
  // from their own <audio>, while their notice shows beside the picture. Locked stays silent.
  const aloneOverLive = liveMode === 'clear' && !isAlarmBeep(state.beep);
  useBeep(locked || aloneOverLive ? { ...state, beep: null } : state, settings);
  // The first Subuh azan (an audio file) follows the same rule: silent on a stopped box and under a live with priority.
  useFirstAzan(state, settings, { muted: locked || liveMode === 'clear', now: view.now });
  // The card (or the zikir overlay) Main has on screen: the stage names the catalog screen after it.
  const [shown, setShown] = useState<Shown>(null);
  const liveClear = liveMode === 'clear';
  // A forced content screen of the preview is on the stage's data-screen even when its card has nothing to show.
  const forcedScreen = preview && previewTheme && state.phase === 'normal' && isForcedScreen(previewTheme.screen) ? previewTheme.screen : null;
  const screen = forcedScreen ?? screenIdOf(state, liveClear, shown);
  // The pack's own picture for this screen (the surau's menu picture, when there is one, comes first).
  const packKey = packOn && themeNow.pack !== null ? packPictureKey(themeNow.pack, screen) : null;
  const packPicture = usePackPicture(themeNow, packKey, previewTheme?.staged ?? null);
  useThemeHealth({ active: packOn, theme: themeNow, screen, logoSet: view.logo !== null, clockHidden: (screen === 'zikir' || screen === 'arab-zikir') && !zikirOptions(settings).showClock, reject: packLoad.reject, report: !preview });
  const notPaired = useNotPaired();
  const cloud = useCloudStatus(preview ? { fetchImpl: noBoxFetch } : {});
  const [netCheckOpen, setNetCheckOpen] = useState(false);
  // A screen with the on-screen button: a damaged box has no network check route to open.
  const hasNetButton = boxScreen && (box.state === 'setup' || (box.state === 'recovery' && box.reason !== 'db_damaged'));
  const canOpenNetCheck = !preview && !locked;
  // The box's own screens (setup, recovery, stopped, pairing, network check) speak BM, English or Arabic, chosen on
  // this display. Everything else keeps the surau's language: the main program does not change.
  const [boxLang, setBoxLang] = useBoxLang(lang, { remember: !preview });
  const boxFocus = useBoxNav({ enabled: onBoxScreen && !netCheckOpen, hasNet: hasNetButton && !locked, lang: boxLang });
  useRemoteKeys({
    onOk: () => {
      if (netCheckOpen) return;
      if (isBoxLang(boxFocus)) setBoxLang(boxFocus);
      else if (hasNetButton) setNetCheckOpen(true);
    },
    onHoldOk: () => {
      if (canOpenNetCheck) setNetCheckOpen(true);
    },
  });
  // A box stopped while the check is open must not bring it back when it is released.
  useEffect(() => {
    if (locked) setNetCheckOpen(false);
  }, [locked]);
  const overlay =
    netCheckOpen && canOpenNetCheck ? (
      <NetCheck
        lang={boxLang}
        onLang={setBoxLang}
        settings={settings}
        boxState={box?.state ?? 'active'}
        keyFp={box?.keyFp ?? ''}
        onClose={() => setNetCheckOpen(false)}
      />
    ) : null;

  if (box !== null && locked) {
    return (
      <div class="stage" data-phase="locked" data-dim="false">
        <Locked boxId={box.boxId} lang={boxLang} onLang={setBoxLang} focus={boxFocus} />
      </div>
    );
  }

  if (box !== null && linkKind !== null) {
    return (
      <div class="stage" data-phase="link" data-dim="true" style={toneVars(tone)}>
        <SafeBoundary today={state.today} settings={settings} lang={lang}>
          <Link
            lang={boxLang}
            kind={linkKind}
            view={link.view}
            offsetMs={link.offsetMs}
            masterName={follower.masterName ?? link.view?.master?.name ?? null}
          />
        </SafeBoundary>
      </div>
    );
  }

  if (box !== null && boxScreen) {
    const Screen = box.state === 'setup' ? Setup : Recovery;
    return (
      <div class="stage" data-phase={box.state} data-dim="true" style={toneVars(tone)}>
        <SafeBoundary today={state.today} settings={settings} lang={lang}>
          <Background settings={settings} now={view.now} onTone={setMeasured} />
          <Screen
            key={box.state}
            box={box}
            view={view}
            lang={boxLang}
            surauLang={lang}
            onLang={setBoxLang}
            focus={boxFocus}
            onNetCheck={() => setNetCheckOpen(true)}
            link={link.view}
            linkOffsetMs={link.offsetMs}
          />
          {overlay}
        </SafeBoundary>
      </div>
    );
  }

  const normal = state.phase === 'normal' && !liveClear;
  const dim = !liveClear && CALM_PHASES.has(state.phase);
  const showDot = view.stale || (view.ready && view.daysAhead < 30);
  const showBadge = !preview && notPaired && !showPair && !dim;

  if (showPair) {
    return (
      <div class="stage" data-phase="pair" data-dim="false" style={toneVars(tone)}>
        <SafeBoundary today={state.today} settings={settings} lang={lang}>
          <Background settings={settings} now={view.now} onTone={setMeasured} />
          <Pair key="pair" lang={boxLang} onLang={setBoxLang} focus={boxFocus} settings={settings} />
          {overlay}
        </SafeBoundary>
      </div>
    );
  }

  // A presentation template owns its colours (templates.css); the measured tone dresses only the default look.
  const theme = styleTheme;
  const packDefaults = packOn && themeNow.pack !== null ? themeNow.pack.defaults : undefined;
  const screenStyle = stageStyleFor(settings, theme, screen, packDefaults, styleOverride);
  const wall = Date.now();
  // Spec 6.10.1: under the menu and the pack pictures, the surau's backgrounds list (Tetapan) is the picture of every
  // theme. The default look draws it itself (Background's list picture, measured for autoTone); any other theme takes
  // the list's own pictures as its picture layer, dressed like a menu picture: the theme's shade over it and free text
  // on plates by the measured tone (data-pic), so the theme keeps it legible.
  const listPicture = theme.base !== 'default' ? themeListPicture(settings, view.now) : null;
  const layerPicture =
    packPicture !== null && packPicture !== failedPackPicture
      ? packPicture
      : listPicture !== null && listPicture !== failedListPicture
        ? listPicture
        : null;
  const menu = styleVars(
    screenStyle,
    (id) => (failedPictures.blocked(id, settings, wall) ? null : assetSrc(id)),
    layerPicture,
  );
  // The layer darkness over a menu picture is always explicit on the stage: the surau's value, else the theme's own
  // default (kept above a readable minimum on the default look). Without a picture only the surau's own value applies.
  const ownShade = stageStyleFor(settings, theme, screen, packDefaults ?? {}, styleOverride).shade;
  const hasPicture = menu.bgAssetId !== null || menu.packImageUrl !== null;
  const pictureId = menu.bgAssetId ?? menu.packImageUrl;
  const shade = effectiveShade(screenStyle.shade, theme.base, tone.shadeAlpha, hasPicture);
  if (hasPicture) menu.vars['--shade'] = String(shade / 100);
  else if (ownShade === undefined) delete menu.vars['--shade'];
  // Text that sits directly on the stage (not in a panel) reads against the picture: its tone, light or dark, is
  // measured from the picture and the surau's shade, and each theme dresses its free text from it (`data-pic`).
  // The calm phases (solat, khutbah...) dim the whole picture away, so no tone applies there.
  // A picture the surau (or the pack) put under the text: the menu or pack picture, the list picture of a theme, or
  // the default look's own list picture. The stage wears `data-picture` and the contract lays a theme-tinted scrim over
  // the picture, plates under the text blocks and a soft glow on the text (theme round 2, operator 2026-11-16).
  // Not under a full-screen live: the video covers the picture and every word stands on the theme's own solid plate.
  // side by side takes the whole stage in every layout, a framed theme pack included
  const side = liveClear ? liveSide : null;
  const liveLayout = side !== null ? 'full' : liveLayoutOf(themeNow);
  const coveredByLive = liveClear && liveLayout === 'full';
  const pictureOn = !coveredByLive && (hasPicture || (theme.base === 'default' && ownListPictureOn(settings, view.now)));
  const measuredPic =
    !dim && !coveredByLive && pictureId !== null && menuLuma.id === pictureId
      ? pictureTone(menuLuma.luma, shade / 100)
      : null;
  // The scrim over a picture (contract.css, data-picture) is the theme's own ground: light in Minimal and Old School,
  // dark in the others. Text then reads against that ground, so the free-text tone follows the theme, not the picture.
  const pic = measuredPic !== null && pictureOn ? (LIGHT_GROUND.has(theme.base) ? 'light' : 'dark') : measuredPic;
  // The default look keeps its measured tone (from the menu picture when one shows). A theme owns its colours: its
  // panels are light or dark by design, so a text colour measured from the picture is not forced onto them.
  const baseVars: Record<string, string> = theme.base === 'default' ? toneVars(tone) : {};
  const stageVars = { ...baseVars, ...menu.vars };
  // An Arabic TV screen: every theme writes its Arabic letters in the bundled Amiri ('MX Arabic' covers the Arabic
  // letters only, rtl.css), while Latin words and the digits keep the theme's (or the surau's) own font.
  if (lang === 'ar') stageVars['--font'] = `'MX Arabic', ${stageVars['--font'] ?? DEFAULT_FONT}`;
  const scaleFactor = SCALE_FACTOR[screenStyle.scale ?? 'S'] ?? 1;
  // The Arabic-led looks of this theme, the preview's forced arab-* screen, and the style of the screen (translation place).
  const arabEnv = {
    looks: arabLooksOf(theme),
    forced: forcedScreen !== null && String(forcedScreen).startsWith('arab-') ? String(forcedScreen) : null,
    style: screenStyle,
  };
  return (
    <ThemeTraitsContext.Provider value={traits}>
    <FlipContext.Provider value={flip}>
    <ScaleContext.Provider value={scaleFactor}>
    <ArabEnvContext.Provider value={arabEnv}>
    <LiveDecoderContext.Provider value={liveWanted !== 'none' && live.playable}>
    <div
      class="stage"
      data-phase={state.phase}
      data-screen={screen}
      data-azan-full={azanFullOf(view) && !liveClear ? 'true' : undefined}
      data-kind={kindOf(screen)}
      data-live-layout={liveLayout}
      data-live-side={side ?? undefined}
      data-live-bare={liveClear && liveOverlayHidden(settings, live, liveOnAir) ? 'true' : undefined}
      data-harakat={harakatOn(screenStyle) ? 'on' : undefined}
      data-live={liveMode}
      data-dim={dim ? 'true' : 'false'}
      data-template={themeNow.base}
      data-theme={packLoad.state === 'failed' ? themeNow.base : themeNow.name}
      data-pack={themeNow.pack !== null ? packLoad.state : undefined}
      data-flip={traits.flip ? flip.level : undefined}
      data-lang={lang}
      lang={lang}
      dir={dirOfLang(lang)}
      {...menu.attrs}
      data-pic={pic ?? undefined}
      data-picture={pictureOn ? 'on' : undefined}
      style={Object.keys(stageVars).length > 0 ? stageVars : undefined}
    >
      <SafeBoundary today={state.today} settings={settings} lang={lang}>
        <Background
          settings={settings}
          now={view.now}
          onTone={setMeasured}
          menuImage={menu.bgAssetId}
          packImageUrl={menu.packImageUrl}
          onMenuImageFailed={() => {
            if (menu.bgAssetId !== null) failedPictures.mark(menu.bgAssetId, settings, Date.now());
            else if (menu.packImageUrl === packPicture) setFailedPackPicture(menu.packImageUrl);
            else setFailedListPicture(menu.packImageUrl);
            bumpFailed((n) => n + 1);
          }}
          onMenuLuma={(luma) => setMenuLuma({ id: pictureId, luma })}
        />
        <div class="deco" aria-hidden="true">
          <i class="d1" />
          <i class="d2" />
          <i class="d3" />
        </div>
        {liveWanted !== 'none' ? (
          <QuietBoundary>
            <LiveVideo key={live.since ?? 'live'} live={live} settings={settings} mode={liveWanted} onAir={setLiveOnAir} onSide={setLiveSide} onBlank={setLiveBlank} silent={liveStarting} />
          </QuietBoundary>
        ) : null}
        {liveClear ? (
          <LiveScreen key="live" view={view} live={live} lang={lang} onAir={liveOnAir && !liveBlank} side={side} />
        ) : normal ? (
          <Main key="main" view={view} lang={lang} onScreen={setShown} forceShell={forcedScreen !== null} />
        ) : (
          <Phase key={state.phase} view={view} lang={lang} />
        )}
        {liveEnded && !preview ? <LiveEnded lang={lang} /> : null}
        {showBadge ? (
          <div class="pair-badge" data-testid="pair-badge" data-dim={normal ? 'false' : 'true'} role="status">
            <span class="pair-badge__dot" aria-hidden="true" />
            {t('pairBadge', lang)}
          </div>
        ) : null}
        {isFollowerBox && !preview && !dim ? (
          <MainBoxIcon lost={follower.away || lostSince !== null} lang={lang} dim={!normal} />
        ) : cloud.linked && cloud.enabled && !preview && !dim ? (
          <CloudIcon offline={cloud.offline} lastOkAt={cloud.lastOkAt} settings={settings} lang={lang} dim={!normal} />
        ) : null}
        {showDot ? <span class="status-dot" data-testid="status-dot" aria-hidden="true" /> : null}
        <HostExit />
        {!preview ? (
          <FollowerMarks
            info={follower}
            lang={lang}
            lostSince={lostSince}
            timeFormat={settings.prayerBar.timeFormat === '24h' ? '24h' : '12h'}
            tz={view.tz}
            nowMs={linkNow}
          />
        ) : null}
        {preview ? <div class="preview-ribbon" data-testid="preview-ribbon">{t('previewRibbon', lang)}</div> : null}
        {overlay}
      </SafeBoundary>
    </div>
    </LiveDecoderContext.Provider>
    </ArabEnvContext.Provider>
    </ScaleContext.Provider>
    </FlipContext.Provider>
    </ThemeTraitsContext.Provider>
  );
}
