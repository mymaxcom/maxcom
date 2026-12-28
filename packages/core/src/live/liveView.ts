/**
 * One status model for the live (2026.12.1 redesign, package N1): the phase of the live, the state of each part
 * (picture, small picture, sound, TV, YouTube, recording), the one headline problem, the choices kept for the next live,
 * and the table of refusal codes. Pure rules only; the Box fills the states, the app and the TV word them.
 * Everything here is additive: older fields of `LiveStatus` and `KioskLive` stay.
 */

import { LIVE_WARNINGS } from './types.ts';
import type { AudioSourceId } from './sources.ts';
import { AUDIO_SOURCE_IDS } from './sources.ts';
import type { PictureRef, PipCorner, SmallLayout } from './videoSources.ts';
import { PIP_CORNERS, SMALL_LAYOUTS, isPictureRef } from './videoSources.ts';

export const LIVE_PHASES = ['ready', 'starting', 'live', 'attention', 'ending', 'ended'] as const;
/** `attention`: the live goes on and something needs a look. `ended` shows for `LIVE_ENDED_MS` after a stop. */
export type LivePhase = (typeof LIVE_PHASES)[number];

/** How long the phase stays `ended` after a live stopped (the TV shows "Siaran telah tamat" for this long). */
export const LIVE_ENDED_MS = 8000;

export type LivePictureState = 'ready' | 'received' | 'lost' | 'resting' | 'unreachable' | 'off';
export type LiveSmallState = 'received' | 'lost' | 'hidden';
export type LiveSoundState = 'onAir' | 'silent' | 'lost' | 'none';
export type LiveTvState = 'off' | 'ready' | 'showing' | 'waiting' | 'failed';
export type LiveYoutubeState = 'off' | 'needsSignIn' | 'ready' | 'starting' | 'live' | 'behind' | 'failed';
export type LiveRecordingState = 'off' | 'ready' | 'recording' | 'saved' | 'failed';

/** The state of each part. Names are display names the Box already shows (never an address, a key or a login). */
export interface LiveParts {
  picture: { state: LivePictureState; name: string };
  /** Only when the Box can show two pictures. */
  small?: { state: LiveSmallState; name: string };
  /** `source` names the chosen sound source when there is one (`camera`, `deviceMic`, `boxInput`). */
  sound: { state: LiveSoundState; name: string; source?: AudioSourceId };
  tv: { state: LiveTvState; count: number };
  youtube: { state: LiveYoutubeState };
  recording: { state: LiveRecordingState };
}

/** The single most important problem: a code of `LiveStatus.warnings` (one of `LIVE_WARNINGS`, or a YouTube code). */
export type LiveHeadline = string;

export interface LiveView {
  phase: LivePhase;
  parts: LiveParts;
  headline: LiveHeadline | null;
}

/** Stands in the order for every warning code that is not in `LIVE_WARNINGS` (the YouTube codes). */
const YOUTUBE_SLOT = '*youtube';

/**
 * The fixed order of the headline, most important first: picture lost, sound lost or silent, YouTube failed, then
 * "behind", the Box busy, and the rest. Every code of `LIVE_WARNINGS` has exactly one place.
 */
export const HEADLINE_ORDER: readonly string[] = [
  // the picture
  'no_video_from_device',
  'no_video_from_camera',
  'media_ports_blocked',
  'camera_h265',
  'small_lost',
  'pip_stepped_down',
  // the sound
  'audio_source_lost',
  'audio_mix_failed',
  'box_mic_silent',
  'audio_all_muted',
  'camera_no_audio',
  'audio_align_failed',
  'box_mic_drops',
  'tv_sound_failed',
  'audio_align_searching',
  // YouTube failed, then behind
  YOUTUBE_SLOT,
  'kiosk_restored',
  'upload_behind',
  // the Box
  'server_busy',
  // advisory: the live is fine
  'controller_quiet',
  'camera_slow',
  'camera_bitrate_high',
  'quality_lowered',
  'reencode_stepped_down',
  'youtube_pip_stepped_down',
  'reencode_unsupported',
  'ingest_wrong_key',
];

/** Codes that do not move the phase to `attention`: the live is fine, the admin may like to know. */
const ADVISORY: ReadonlySet<string> = new Set(['controller_quiet', 'camera_slow', 'camera_bitrate_high', 'quality_lowered', 'reencode_stepped_down', 'youtube_pip_stepped_down', 'reencode_unsupported', 'ingest_wrong_key']);

const KNOWN: ReadonlySet<string> = new Set(LIVE_WARNINGS as readonly string[]);

function rank(code: string): number {
  const i = HEADLINE_ORDER.indexOf(KNOWN.has(code) ? code : YOUTUBE_SLOT);
  return i < 0 ? HEADLINE_ORDER.length : i;
}

/** The one most important warning by the fixed order; null with none. Ties (two YouTube codes) keep the first seen. */
export function headlineOf(warnings: readonly string[]): LiveHeadline | null {
  let best: string | null = null;
  for (const w of warnings) if (best === null || rank(w) < rank(best)) best = w;
  return best;
}

export interface LiveViewInput {
  parts: LiveParts;
  warnings: readonly string[];
  /** A live is open (running or being made). */
  sessionOpen: boolean;
  /** A stop is still cleaning up. */
  ending: boolean;
  /** A live ended less than `LIVE_ENDED_MS` ago. */
  endedRecently: boolean;
  /** The picture of the open live has been received at least once. */
  everReceived: boolean;
}

/** Puts the phase and the headline together with the parts. */
export function composeLiveView(i: LiveViewInput): LiveView {
  const headline = headlineOf(i.warnings);
  let phase: LivePhase;
  if (!i.sessionOpen) phase = i.ending ? 'ending' : i.endedRecently ? 'ended' : 'ready';
  else if (i.ending) phase = 'ending';
  else if (!i.everReceived && i.parts.picture.state !== 'received') phase = 'starting';
  else if (i.parts.picture.state === 'lost' || (headline !== null && !ADVISORY.has(headline))) phase = 'attention';
  else phase = 'live';
  return { phase, parts: i.parts, headline };
}

/* ---------------------------------------------------------------- the choices for the next live */

/**
 * What the surau chose for its next live, kept on the Box so every admin sees the same. `picture` is `phone` or the id
 * of a saved source; `sound` is the chosen sound source or null (the Box default order); `youtube` is the surau's
 * `liveYoutube.nextLiveOn`; `recording` starts from the recording setting.
 */
export interface LiveNextLive {
  picture: PictureRef;
  sound: AudioSourceId | null;
  tv: boolean;
  youtube: boolean;
  recording: boolean;
  /** The small picture of two pictures (`phone` or a saved source id), or null for one picture. Default null. */
  small: PictureRef | null;
  /** The corner of the small picture. Default `br`. */
  corner: PipCorner;
  /** Over the picture or side by side. Default `corner`. */
  layout: SmallLayout;
}

export const LIVE_NEXT_KEYS: readonly (keyof LiveNextLive)[] = ['picture', 'sound', 'tv', 'youtube', 'recording', 'small', 'corner', 'layout'];

/** The body of `PUT /api/live/next`: any non-empty subset of the eight choices, nothing else. Null = refuse it (400). */
export function parseNextLivePatch(body: unknown): Partial<LiveNextLive> | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  const keys = Object.keys(b);
  if (keys.length === 0 || keys.some((k) => !(LIVE_NEXT_KEYS as readonly string[]).includes(k))) return null;
  const out: Partial<LiveNextLive> = {};
  if ('picture' in b) {
    if (!isPictureRef(b.picture)) return null;
    out.picture = b.picture;
  }
  if ('sound' in b) {
    if (b.sound !== null && !(typeof b.sound === 'string' && (AUDIO_SOURCE_IDS as readonly string[]).includes(b.sound))) return null;
    out.sound = b.sound as AudioSourceId | null;
  }
  if ('small' in b) {
    if (b.small !== null && !isPictureRef(b.small)) return null;
    out.small = b.small as PictureRef | null;
  }
  if ('corner' in b) {
    if (typeof b.corner !== 'string' || !(PIP_CORNERS as readonly string[]).includes(b.corner)) return null;
    out.corner = b.corner as PipCorner;
  }
  if ('layout' in b) {
    if (!(SMALL_LAYOUTS as readonly unknown[]).includes(b.layout)) return null;
    out.layout = b.layout as SmallLayout;
  }
  for (const k of ['tv', 'youtube', 'recording'] as const) {
    if (k in b) {
      if (typeof b[k] !== 'boolean') return null;
      out[k] = b[k] as boolean;
    }
  }
  return out;
}

/* ---------------------------------------------------------------- refusal codes */

/**
 * Every code the live routes answer a refusal with (`{ errors: [sentence], code }`), with its HTTP status. The code is
 * the contract: the app words it in the screen's language; `errors[0]` stays for an older app. A new refusal must be
 * added here (a Box test reads the sources and fails otherwise).
 */
export const LIVE_ERROR_CODES = {
  bad_request: 400,
  bad_offer: 400,
  bad_notice: 400,
  no_destination: 400,
  not_owner: 403,
  tv_live_off: 403,
  privacy_not_allowed: 403,
  no_session: 409,
  no_notice: 404,
  no_stream: 404,
  live_busy: 409,
  live_off: 409,
  busy: 409,
  already_on: 409,
  youtube_off: 409,
  not_signed_in: 409,
  wrong_source: 409,
  resume_mismatch: 409,
  audio_unsupported: 409,
  last_output: 409,
  preview_off: 409,
  camera_off: 409,
  camera_not_set: 409,
  camera_test_busy: 409,
  camera_h265: 409,
  camera_in_use: 409,
  kuliah_batal: 409,
  kuliah_not_found: 404,
  unknown_tv: 404,
  source_not_found: 404,
  source_in_use: 409,
  sources_full: 409,
  pip_unavailable: 409,
  picture_same: 409,
  no_small: 409,
  auto_frame_unavailable: 409,
  youtube_pip_unavailable: 409,
  youtube_live_not_enabled: 409,
  box_clock_wrong: 409,
  youtube_busy_other_box: 409,
  at_surau_only: 409,
  youtube_at_box: 409,
  too_many_viewers: 429,
  live_rate: 429,
  unsupported_media: 415,
  tools_missing: 503,
  mediamtx_down: 503,
  mediamtx_auth: 503,
  mediamtx_error: 502,
} as const satisfies Record<string, number>;
export type LiveErrorCode = keyof typeof LIVE_ERROR_CODES;

export function isLiveErrorCode(v: unknown): v is LiveErrorCode {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(LIVE_ERROR_CODES, v);
}


/* ---------------------------------------------------------------- the sound delay measured by the Box (N6) */

/** The microphone the Box can measure on its own: the one on the Box. The phone microphone reaches the Box only during a live. */
export type AudioMeasureMic = 'boxInput';

/** `LiveStatus.audioMeasure`: `idle` before the first measure since the Box started; `running`; then `done` or `failed` until the next one. */
export interface AudioMeasureStatus {
  state: 'idle' | 'running' | 'done' | 'failed';
  mic?: AudioMeasureMic;
  /** `done`: the measured delay of the microphone, a multiple of 50 between 50 and 2000 (the value of `liveCamera.avOffsetMs`). */
  avOffsetMs?: number;
  /** `failed`: one of `AUDIO_MEASURE_CODES`. */
  code?: AudioMeasureCode;
  /** When the last measure ended (`done` or `failed`). */
  at?: string;
}

/** Every refusal of `POST /api/live/audio/measure` with its HTTP status (`{ errors: [sentence], code }` as the other live routes). */
export const AUDIO_MEASURE_CODES = {
  bad_request: 400,
  source_not_found: 404,
  live_busy: 409,
  measure_unsupported: 409,
  measure_no_mic: 409,
  measure_busy: 409,
  measure_no_camera_sound: 409,
  measure_camera_unreachable: 409,
  measure_no_sound: 409,
  measure_out_of_range: 409,
  measure_rate: 429,
  measure_failed: 502,
} as const satisfies Record<string, number>;
export type AudioMeasureCode = keyof typeof AUDIO_MEASURE_CODES;

/* ---------------------------------------------------------------- every warning code the live screen may see */

export type LiveWarningKind = 'picture' | 'sound' | 'youtube' | 'box' | 'advisory';
export interface LiveWarningInfo {
  /** `status`: `LiveStatus.warnings` (and the kiosk headline); `start`: only in the warnings of the answer to a start; `sources`: `GET /api/live/sources` warnings. */
  where: 'status' | 'start' | 'sources';
  kind: LiveWarningKind;
}

/**
 * The one table of the warning codes the app may see (the table of `LIVE_WARNINGS` plus the YouTube codes, the start-only
 * codes and the codes of the sources list). A code that is not here is not sent: a Box test reads the Box's sources and
 * fails otherwise. The app words each one; a code it does not know reads "Ada perkara yang perlu diperhatikan".
 */
export const LIVE_WARNING_CODES = {
  // the picture
  no_video_from_device: { where: 'status', kind: 'picture' },
  no_video_from_camera: { where: 'status', kind: 'picture' },
  media_ports_blocked: { where: 'status', kind: 'picture' },
  camera_h265: { where: 'status', kind: 'picture' },
  small_lost: { where: 'status', kind: 'picture' },
  pip_stepped_down: { where: 'status', kind: 'picture' },
  // the sound
  audio_source_lost: { where: 'status', kind: 'sound' },
  audio_mix_failed: { where: 'status', kind: 'sound' },
  box_mic_silent: { where: 'status', kind: 'sound' },
  audio_all_muted: { where: 'status', kind: 'sound' },
  camera_no_audio: { where: 'status', kind: 'sound' },
  audio_align_failed: { where: 'status', kind: 'sound' },
  box_mic_drops: { where: 'status', kind: 'sound' },
  tv_sound_failed: { where: 'status', kind: 'sound' },
  audio_align_searching: { where: 'status', kind: 'sound' },
  // YouTube (the Box's fixed vocabulary; `youtube_off` and `youtube_not_signed_in` come only in the answer to a start)
  youtube_quota: { where: 'status', kind: 'youtube' },
  youtube_reauthorise: { where: 'status', kind: 'youtube' },
  youtube_forbidden: { where: 'status', kind: 'youtube' },
  box_clock_wrong: { where: 'status', kind: 'youtube' },
  youtube_live_not_enabled: { where: 'status', kind: 'youtube' },
  youtube_client_refused: { where: 'status', kind: 'youtube' },
  youtube_busy_other_box: { where: 'status', kind: 'youtube' },
  cloud_unreachable: { where: 'status', kind: 'youtube' },
  no_internet: { where: 'status', kind: 'youtube' },
  youtube_off: { where: 'start', kind: 'youtube' },
  youtube_not_signed_in: { where: 'start', kind: 'youtube' },
  kiosk_restored: { where: 'status', kind: 'youtube' },
  upload_behind: { where: 'status', kind: 'youtube' },
  // the Box
  server_busy: { where: 'status', kind: 'box' },
  // advisory: the live is fine
  controller_quiet: { where: 'status', kind: 'advisory' },
  camera_slow: { where: 'status', kind: 'advisory' },
  camera_bitrate_high: { where: 'status', kind: 'advisory' },
  quality_lowered: { where: 'status', kind: 'advisory' },
  reencode_stepped_down: { where: 'status', kind: 'advisory' },
  youtube_pip_stepped_down: { where: 'status', kind: 'advisory' },
  reencode_unsupported: { where: 'status', kind: 'advisory' },
  ingest_wrong_key: { where: 'sources', kind: 'advisory' },
  // the sources list (a saved source pushing in)
  rtmp_after_live: { where: 'sources', kind: 'advisory' },
  rtmp_port_blocked: { where: 'sources', kind: 'picture' },
} as const satisfies Record<string, LiveWarningInfo>;
export type LiveWarningCode = keyof typeof LIVE_WARNING_CODES;

export function isLiveWarningCode(v: unknown): v is LiveWarningCode {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(LIVE_WARNING_CODES, v);
}
