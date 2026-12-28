/**
 * The Video content kind (2026.11.13): limits, coded errors and the YouTube link reader. One constant each, so a
 * change of mind after the device review is one line here (the box, the TV and the app all read these).
 */

/** The limits of a video. Every number the operator may change after the device review lives here. */
export const VIDEO_LIMITS = {
  /** Highest output picture height (720p); the app shrinks a larger video on the phone. */
  maxHeight: 720,
  /** Longest a video is shown, in seconds (10 minutes); a longer one is refused (upload) or cut short on the TV. */
  maxSeconds: 600,
  /** Longest a YouTube video (not a recording clip) may be set to play, in seconds (120 minutes). */
  youtubeMaxSeconds: 7200,
  /** Largest single uploaded file. */
  maxFileBytes: 300 * 1024 * 1024,
  /** Total room all uploaded videos may take on the box. */
  totalBytes: 1024 * 1024 * 1024,
  /** An upload is refused when the box would keep less than this free afterwards. */
  minFreeBytes: 500 * 1024 * 1024,
} as const;

/** Sound switch default (decision 1): a video is silent unless its own switch says otherwise. */
export const VIDEO_SOUND_DEFAULT = false;

/** The MIME type the box stores and serves an uploaded video as (MP4, H.264 only). */
export const VIDEO_MIME = 'video/mp4';

/**
 * The coded errors of the upload route (`code` in the answer); the app maps each to its own text. `busy` (409): another
 * video is being received; the box takes one upload at a time.
 */
export const VIDEO_ERROR_CODES = ['too_big', 'too_long', 'not_h264', 'no_space', 'upload_failed', 'busy'] as const;
export type VideoErrorCode = (typeof VIDEO_ERROR_CODES)[number];

export type VideoSource = 'upload' | 'youtube' | 'rakaman';
export const VIDEO_SOURCES: readonly VideoSource[] = ['upload', 'youtube', 'rakaman'];

/**
 * `afterPrayer` (2026.11.14): the five prayers a video may be tied to. An item with one is not in the normal rotation:
 * the TV plays it once a day right after that prayer's zikir screen (after the solat phase when there is no zikir
 * screen); on a Friday `zohor` means after Jumaat.
 */
export const AFTER_PRAYERS = ['subuh', 'zohor', 'asar', 'maghrib', 'isyak'] as const;
export type AfterPrayer = (typeof AFTER_PRAYERS)[number];
export const isAfterPrayer = (v: unknown): v is AfterPrayer => typeof v === 'string' && (AFTER_PRAYERS as readonly string[]).includes(v);

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
export const isYoutubeId = (v: unknown): v is string => typeof v === 'string' && YT_ID.test(v);

/**
 * The 11-character video id of what the person pasted: the bare id, a youtu.be/<id> link, a watch?v=<id> link, or a
 * /shorts/, /embed/, /live/ or /v/ path (also on m., music. and www.youtube-nocookie.com). Null when it is none of
 * these (a playlist or channel link has no single video).
 */
export function parseYoutubeId(input: string): string | null {
  const text = input.trim();
  if (isYoutubeId(text)) return text;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  if (host === 'youtu.be') {
    const id = url.pathname.split('/')[1] ?? '';
    return isYoutubeId(id) ? id : null;
  }
  if (host !== 'youtube.com' && host !== 'youtube-nocookie.com') return null;
  const v = url.searchParams.get('v');
  if (v !== null && isYoutubeId(v)) return v;
  const m = /^\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})(?:\/|$)/.exec(url.pathname);
  return m ? m[1]! : null;
}

/** The effective length of a video's slot in the rotation, in whole seconds: its known length, capped at the limit. */
export function videoSlotSeconds(v: { source?: VideoSource; durationSec?: number; startSec?: number; endSec?: number }): number {
  const start = v.startSec ?? 0;
  const raw = v.endSec !== undefined ? v.endSec - start : v.durationSec !== undefined ? v.durationSec - start : VIDEO_LIMITS.maxSeconds;
  const max = v.source === 'youtube' ? VIDEO_LIMITS.youtubeMaxSeconds : VIDEO_LIMITS.maxSeconds;
  return Math.max(1, Math.min(max, Math.floor(raw)));
}

/**
 * What this server release supports that an older one does not, as `features` in `GET /api/health` (anonymous and
 * signed in). The app shows the Video kind and the poster "Regangkan gambar" switch only when its server lists them, and
 * Arabic (العربية) in "Bahasa skrin TV" only when it lists `tvLangAr` (the settings validation accepts lang 'ar'), and
 * the video option "Main selepas zikir solat" only when it lists `videoAfterPrayer` (the video item accepts `afterPrayer`),
 * and the "Main sekarang" button on a video item only when it lists `videoPlayNow` (`POST /api/content/video/<id>/play-now`),
 * and its stop button only when it lists `videoPlayNowStop` (`POST .../play-now/stop`, `GET /api/content/play-now`).
 */
export const SERVER_FEATURES = ['video', 'posterStretch', 'tvLangAr', 'videoAfterPrayer', 'videoPlayNow', 'videoPlayNowStop'] as const;
export type ServerFeature = (typeof SERVER_FEATURES)[number];

/**
 * Features that describe the MAIN box of a surau only (2026.12.1). They are not in `SERVER_FEATURES`, which a box sends
 * to the cloud and which the cloud then lists for the surau: these stay out of that list on purpose, so the cloud never
 * claims them and a follower box never switches them off for the surau. A box adds one to its own `features` only when
 * it serves the routes behind it.
 * - `videoSources`: the saved video sources (`/api/live/sources`).
 * `videoPip` (two pictures) and `videoPipSide` (side by side, listed with it) are not here: no box offers them until
 * its encode test has passed. `videoPipYoutube` (the switch of the two pictures on YouTube) is listed with them.
 */
export const MAIN_BOX_FEATURES = ['videoSources'] as const;
/**
 * 2026.12.1 (N2): a box that backs up and relays the saved camera `external` on the saved sources' path says so with this
 * word beside `videoSources`. The cloud then queues a change to the camera on that path for the box; for any other box the
 * phone keeps the old camera route. Not in `MAIN_BOX_FEATURES`: the health lists stay as they were.
 */
export const MERGED_SOURCES_FEATURE = 'videoSourcesMerged';
export type MainBoxFeature = (typeof MAIN_BOX_FEATURES)[number];
