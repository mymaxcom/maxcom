import { levelRank } from '@surau/core';
import type { BoxLevel } from '@surau/core';
import type { StartCheckResult } from './personDetector.ts';

/**
 * The capability feature `videoAutoFrame` (design-preacher-framing.md). It is offered only on a Windows Box at level `pip`
 * whose detector passed the start check (the model loads and answers a test picture within 3 s). Where it is not offered the
 * app shows the row grey with the reason, never a switch that a live then refuses. Pure: the facts come in as arguments.
 */

export const AUTO_FRAME_FEATURE = 'videoAutoFrame';

/** Fewest logical CPU threads for the framing; box 3 (4 cores) went to 94-100% CPU and the TV picture jerked. */
export const MIN_THREADS = 8;

export type FramingPlatform = 'windows' | 'android' | 'other';

export type AutoFrameReason = 'android' | 'platform' | 'level' | 'weak' | 'not_checked' | 'detector_missing' | 'detector_slow' | 'detector_failed';

export interface AutoFrameFacts {
  platform: FramingPlatform;
  /** The measured capability level of the Box. */
  level: BoxLevel;
  /** The start check of the detector; null while it has not run. */
  check: StartCheckResult | null;
  /** Logical CPU threads of the Box (`os.cpus().length`); fewer than 8 is too weak to crop a live. */
  threads: number;
}

export interface AutoFrameDecision {
  available: boolean;
  reason: AutoFrameReason | null;
}

export function decideAutoFrame(f: AutoFrameFacts): AutoFrameDecision {
  const no = (reason: AutoFrameReason): AutoFrameDecision => ({ available: false, reason });
  if (f.platform === 'android') return no('android');
  if (f.platform !== 'windows') return no('platform');
  if (levelRank(f.level) < levelRank('pip')) return no('level');
  if (f.threads < MIN_THREADS) return no('weak');
  if (f.check === null) return no('not_checked');
  if (f.check.ok) return { available: true, reason: null };
  switch (f.check.reason) {
    case 'model_missing':
    case 'runtime_missing':
    case 'model_unusable':
      return no('detector_missing');
    case 'too_slow':
      return no('detector_slow');
    default:
      return no('detector_failed');
  }
}

/** The health feature list with `videoAutoFrame` added when available and removed when not. Never changes its argument. */
export function autoFrameFeatures(features: readonly string[], d: AutoFrameDecision): string[] {
  const rest = features.filter((x) => x !== AUTO_FRAME_FEATURE);
  return d.available ? [...rest, AUTO_FRAME_FEATURE] : rest;
}

export interface AutoFrameSwitch {
  /** The row can be used. */
  enabled: boolean;
  /** The switch shows on. */
  on: boolean;
  /** Why the row is grey; null when it is not. */
  reason: AutoFrameReason | null;
}

/**
 * The row of the gear page. `stored` is the admin's own choice (null: he has not chosen). Off by default on every Box
 * (operator decision, b9); an admin who turned it on keeps it on where the Box may crop. Grey with the reason elsewhere.
 */
export function autoFrameSwitch(d: AutoFrameDecision, stored: boolean | null): AutoFrameSwitch {
  if (!d.available) return { enabled: false, on: false, reason: d.reason };
  return { enabled: true, on: stored ?? false, reason: null };
}

/** Whether a live crops. A Box that cannot never does, whatever was stored. */
export function effectiveAutoFrame(d: AutoFrameDecision, stored: boolean | null): boolean {
  return autoFrameSwitch(d, stored).on;
}
