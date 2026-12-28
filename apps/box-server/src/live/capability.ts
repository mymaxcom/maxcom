import { CAPABILITY_LIMITS, decideBoxLevel, levelRank } from '@surau/core';
import type { BoxCapabilityStatus, BoxFacts, BoxLevel, CapabilityDecision, CapabilityReason, CapabilityTrials, TrialNumbers } from '@surau/core';
import { TrialAborted, createTrialRunner, trialSpeed } from './capabilityTrial.ts';
import type { TrialRunner, TrialSpec } from './capabilityTrial.ts';
import { CAPABILITY_FILE_VERSION, capabilityMtime, gatherFacts, readCapability, releaseCapabilityLock, sameFingerprint, takeCapabilityLock, writeCapability } from './capabilityStore.ts';
import type { CapabilityFingerprint, CapabilityRecord } from './capabilityStore.ts';
import type { X264Preset } from './pipPump.ts';

/*
 * The Box capability service (design-box-capability.md): keeps the stored result, reads the fast facts at start, runs
 * the trials when they are needed and the Box is idle, and answers what the level allows. Nothing here may slow or stop
 * a live: no trial beside a live, an upload join or a store move, none in the first 2 minutes, one at a time, and an
 * interrupted trial keeps the old result. Every failure is caught and logged once.
 */

export interface CapabilityServiceDeps {
  /** Where `state/capability.json` lives; null: kept in memory only (tests, a Box without a data folder). */
  dataDir: string | null;
  ffmpegPath: () => string | null;
  now?: () => Date;
  /** A live is open. */
  isLive: () => boolean;
  /** Other heavy work that a trial must not run beside (an upload join, a store move): a code, or null when idle. */
  busy: () => string | null;
  /** The local health address the trial times each second; null when there is none to ask. */
  healthUrl: () => string | null;
  runTrial?: TrialRunner;
  gather?: () => Promise<{ facts: BoxFacts; fingerprint: CapabilityFingerprint }>;
  /** Called when the level changes (it is reported to the cloud with the features). Never awaited. */
  onLevel?: (level: BoxLevel) => void;
  log?: (line: string) => void;
  /** How often the scheduler looks whether a trial is needed (default 60 s). */
  tickMs?: number;
  /** No trial this long after the start (default 2 minutes). */
  startQuietMs?: number;
}

export type MeasureOutcome = 'measured' | 'busy' | 'aborted' | 'not_ready';

/** A trial's hard limit is its length plus this much for ffmpeg to start and end. */
const TRIAL_SLACK_MS = 5_000;
/** The probes of the facts never take longer than this inside a measurement. */
const GATHER_BOUND_MS = 12_000;
/** A probe without an answer is asked again at most this many times in all (a broken ffmpeg is not asked for ever). */
const MAX_UNKNOWN_READS = 10;
/** stop() never waits longer than this for a trial to end. */
const STOP_WAIT_MS = 8_000;
/** The pip trial's chain must encode at least this many times faster than real time for YouTube to have two pictures. */
const PIP_MIN_SPEED = 2.0;
/** Under this (real time) the Box does not offer two pictures at all; up to PIP_MIN_SPEED only the TVs have them. */
const PIP_TV_MIN_SPEED = 1.0;
/** What ffmpeg may need to start in a pip run: not ended after its length / PIP_MIN_SPEED plus this, it is under the rule. */
const PIP_START_MS = 4_000;

export class CapabilityService {
  private readonly d: CapabilityServiceDeps;
  private readonly now: () => Date;
  private readonly runTrial: TrialRunner;
  private record: CapabilityRecord | null;
  private facts: BoxFacts | null = null;
  private fingerprint: CapabilityFingerprint | null = null;
  private gathering: Promise<void> | null = null;
  private regathering: Promise<void> | null = null;
  /** Reads in a row that left a probe without an answer (libx264 or the hardware encoder not known). */
  private unknownReads = 0;
  /** The stored file's time when it was last read or written here: a different time means another process wrote it. */
  private seenMtime: number | null = null;
  private running: { ac: AbortController; done: Promise<MeasureOutcome> } | null = null;
  private requested = false;
  /** Missing numbers are measured automatically once per process (a trial that cannot run is not retried in a loop). */
  private missingTried = false;
  private readonly startedAtMs: number;
  private timer: NodeJS.Timeout | null = null;
  private lastLevel: BoxLevel | null = null;
  private stopped = false;
  private readonly logged = new Set<string>();

  constructor(d: CapabilityServiceDeps) {
    this.d = d;
    this.now = d.now ?? (() => new Date());
    this.runTrial = d.runTrial ?? createTrialRunner();
    this.startedAtMs = Date.now();
    this.record = d.dataDir === null ? null : readCapability(d.dataDir);
    this.seenMtime = d.dataDir === null ? null : capabilityMtime(d.dataDir);
  }

  /** Reads the facts in the background and starts the scheduler. Never throws. */
  start(): void {
    void this.ready();
    if (this.timer !== null || this.stopped) return;
    this.timer = setInterval(() => void this.tick(), this.d.tickMs ?? 60_000);
    this.timer.unref();
  }

  /** Resolves once the facts were read (or could not be). */
  ready(): Promise<void> {
    this.gathering ??= this.gather(undefined).then(() => this.publish());
    return this.gathering;
  }

  /** Stops the scheduler and any running trial (the child is killed and reaped). */
  async stop(waitMs: number = STOP_WAIT_MS): Promise<void> {
    this.stopped = true;
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    const r = this.running;
    if (r === null) return;
    r.ac.abort();
    let t: NodeJS.Timeout | null = null;
    await Promise.race([r.done.catch(() => undefined), new Promise<void>((res) => { t = setTimeout(res, waitMs); t.unref(); })]);
    if (t !== null) clearTimeout(t);
  }

  /* ------------------------------------------------------------------ what the level allows */

  /** The decision now; null while neither facts nor a stored result is known. */
  decision(): CapabilityDecision | null {
    this.syncRecord();
    const facts = this.knownFacts();
    if (facts === null) return null;
    const stale = this.isStale();
    const rec = stale ? null : this.record;
    return this.judge(facts, rec?.trials ?? null, rec?.unreliable === true, rec?.adminLimit ?? null, rec?.youtubePreset ?? null);
  }

  /**
   * The level rule of core with the pip trial's own rule in front. That run is unpaced and loads every core, so its
   * loop, health and gap numbers refuse nothing: speed and a clean end decide. A chosen preset passed. Without one, pip
   * stands from real time on (the TVs lay the two pictures out themselves), also for a run stopped at its deadline.
   */
  private judge(facts: BoxFacts, trials: CapabilityTrials | null, unreliable: boolean, adminLimit: BoxLevel | null, preset: X264Preset | null): CapabilityDecision {
    const pip = trials?.pip ?? null;
    let judged = trials;
    if (trials !== null && pip !== null && pip.outcome !== 'error') {
      const whole = pip.outcome === 'timeout' || pip.framesOut / pip.framesIn >= CAPABILITY_LIMITS.minFramesRatio;
      const ok = preset !== null || (whole && trialSpeed(pip) >= PIP_TV_MIN_SPEED);
      judged = { ...trials, pip: { ...pip, loopDelayP99Ms: null, healthWorstMs: null, longestGapMs: 0, framesOut: ok ? pip.framesIn : pip.framesOut, outcome: ok ? 'done' : 'timeout' } };
    }
    return decideBoxLevel({ facts, trials: judged, unreliable, adminLimit });
  }

  /** May the Box do this level's work? True while nothing is known yet (the existing probes decide, as before). */
  allows(level: BoxLevel): boolean {
    // a probe that has not answered yet refuses nothing (as while nothing is known): it is asked again
    if (this.factsUnknown()) return true;
    const d = this.decision();
    return d === null || levelRank(d.level) >= levelRank(level);
  }

  /** The reason code of `pip` when the level is under it; null when pip is reached or nothing is known. */
  pipReason(): CapabilityReason | null {
    return this.decision()?.refused.find((r) => r.level === 'pip')?.reason ?? null;
  }

  /** The x264 preset the last pip trial chose; null when pip was not measured, neither preset met the speed rule, or the result is stale. */
  youtubePreset(): X264Preset | null {
    this.syncRecord();
    if (this.record === null || this.isStale()) return null;
    return this.record.youtubePreset;
  }

  /** Why YouTube cannot have two pictures although pip was measured: neither preset met the speed rule. Null otherwise. */
  youtubeRefusal(): CapabilityReason | null {
    this.syncRecord();
    if (this.record === null || this.isStale() || this.record.youtubePreset !== null) return null;
    const pip = this.record.trials?.pip ?? null;
    return pip === null || pip.outcome === 'error' ? null : 'encoder_behind';
  }

  status(): BoxCapabilityStatus | null {
    const d = this.decision();
    if (d === null) return null;
    const stale = this.isStale();
    const facts = this.knownFacts()!;
    return {
      level: d.level,
      refused: d.refused,
      measuredAt: stale ? null : (this.record?.measuredAt ?? null),
      limit: this.record?.adminLimit ?? null,
      unreliable: !stale && this.record?.unreliable === true,
      measuring: this.running !== null ? 'running' : this.requested ? 'queued' : null,
      numbers: stale || this.record?.trials == null ? null : this.record.trials,
      facts: { processors: facts.logicalProcessors, memoryMb: Math.round(facts.memoryBytes / 1024 ** 2), hardwareEncoder: facts.hardwareEncoder },
    };
  }

  /* ------------------------------------------------------------------ admin and guard */

  /** An admin asked for a new trial: it runs when the Box is idle (after the quiet time of a start). */
  requestMeasure(): BoxCapabilityStatus | null {
    this.requested = true;
    setImmediate(() => void this.tick());
    return this.status();
  }

  /** The admin's lower limit (null clears it). Null when nothing is known yet to keep it with. */
  setLimit(limit: BoxLevel | null): BoxCapabilityStatus | null {
    const base = this.baseRecord();
    if (base === null) return null;
    this.record = { ...base, adminLimit: limit === 'pip' ? null : limit };
    this.save();
    this.publish();
    return this.status();
  }

  /** A live is starting: a running trial stops at once (its result is not kept). */
  liveStarting(): void {
    this.running?.ac.abort();
  }

  /** The guard stepped a live down: counted; three inside the window mark the stored result unreliable. */
  noteStepDown(): void {
    try {
      const base = this.baseRecord();
      if (base === null) return;
      const nowMs = this.now().getTime();
      const win = CAPABILITY_LIMITS.unreliableWindowMs;
      const stepDowns = [...base.stepDowns.filter((t) => nowMs - Date.parse(t) < win), new Date(nowMs).toISOString()].slice(-20);
      const unreliable = base.unreliable || stepDowns.length >= CAPABILITY_LIMITS.unreliableStepDowns;
      if (unreliable && !base.unreliable) this.logOnce('unreliable', 'capability: three step-downs in 7 days, the measured level is lowered until the next trial (reason: unreliable)');
      this.record = { ...base, stepDowns, unreliable };
      this.save();
      this.publish();
    } catch {
      this.logOnce('stepdown', 'capability: a step-down could not be recorded');
    }
  }

  /* ------------------------------------------------------------------ the scheduler */

  /** One look: run a trial when one is needed and the Box is idle. Never throws. */
  async tick(): Promise<void> {
    try {
      if (this.stopped || this.running !== null) return;
      await this.ready();
      this.syncRecord();
      if (this.factsUnknown()) {
        this.regathering ??= this.gather(undefined).finally(() => {
          this.regathering = null;
        });
        await this.regathering;
        this.publish();
      }
      if (this.stopped || this.running !== null || this.facts === null || !this.needed()) return;
      if (Date.now() - this.startedAtMs < (this.d.startQuietMs ?? CAPABILITY_LIMITS.startQuietMs)) return;
      if (this.d.isLive() || this.d.busy() !== null) return;
      const asked = this.requested;
      this.requested = false;
      const out = await this.measure({ budgetMs: CAPABILITY_LIMITS.totalTrialMs, regather: false, asked });
      // an asked trial that was interrupted, could not take the lock or found the facts not ready waits for the next idle moment
      if (asked && (out === 'aborted' || out === 'busy' || out === 'not_ready')) this.requested = true;
    } catch {
      this.logOnce('tick', 'capability: the scheduler failed once; it tries again later');
    }
  }

  private needed(): boolean {
    if (this.requested) return true;
    // an unreliable mark is not a reason: the same synthetic trial would pass again and wipe it. Only an asked trial or a
    // changed fingerprint clears it
    if (this.record === null || this.isStale()) return true;
    return !this.missingTried && this.missing(this.record.trials);
  }

  /** A trial the facts would allow is not kept. */
  private missing(trials: CapabilityTrials | null): boolean {
    const f = this.facts;
    if (f === null || !f.ffmpeg || f.platform === 'android' || f.libx264 !== true) return false;
    const absent = (t: TrialNumbers | null | undefined): boolean => t == null || t.outcome === 'error';
    if (absent(trials?.reencode)) return true;
    return this.decision()?.refused.some((r) => r.level === 'pip' && r.reason === 'not_measured') === true && (f.hardwareEncoder === 'h264_qsv' || f.hardwareEncoder === 'h264_mf');
  }

  /**
   * Both trials inside `budgetMs` (the facts too when `regather`). Writes the result only when it ran to the end:
   * an interrupted measurement leaves the old one. Also the setup's command line calls this.
   */
  async measure(o: { budgetMs: number; regather?: boolean; asked?: boolean }): Promise<MeasureOutcome> {
    if (this.running !== null) return 'busy';
    const ac = new AbortController();
    const done = this.measureInner(o, ac);
    this.running = { ac, done };
    try {
      return await done;
    } finally {
      this.running = null;
    }
  }

  private async measureInner(o: { budgetMs: number; regather?: boolean; asked?: boolean }, ac: AbortController): Promise<MeasureOutcome> {
    const end = Date.now() + o.budgetMs;
    const dataDir = this.d.dataDir;
    if (dataDir !== null && !takeCapabilityLock(dataDir)) return 'busy';
    // a live or other work starting meanwhile stops the trial (the sessions also call liveStarting)
    const watch = setInterval(() => {
      if (this.d.isLive() || this.d.busy() !== null) ac.abort();
    }, 1_000);
    watch.unref();
    try {
      if (o.regather === true || this.facts === null) await this.gather(Math.min(GATHER_BOUND_MS, Math.max(0, end - Date.now())));
      const facts = this.facts;
      const fingerprint = this.fingerprint;
      if (facts === null || fingerprint === null) return 'not_ready';
      // a probe without an answer would write "basic" over a good result: wait for the next read
      if (this.factsUnknown()) return 'not_ready';
      if (ac.signal.aborted) return 'aborted';
      this.syncRecord();
      const ffmpeg = this.d.ffmpegPath();
      this.missingTried = true;
      // `noTime`: a run was left out because its hard limit no longer fitted the budget
      let noTime = false;
      const run = async (spec: TrialSpec): Promise<TrialNumbers | null> => {
        if (ac.signal.aborted) throw new TrialAborted();
        const deadlineMs = spec.kind === 'pip' ? (spec.seconds * 1000) / PIP_MIN_SPEED + PIP_START_MS : spec.seconds * 1000 + TRIAL_SLACK_MS;
        if (ffmpeg === null) return null;
        if (end - Date.now() < deadlineMs) {
          noTime = true;
          return null;
        }
        try {
          return await this.runTrial(ffmpeg, spec, { deadlineMs, signal: ac.signal, healthUrl: this.d.healthUrl });
        } catch (e) {
          if (e instanceof TrialAborted || ac.signal.aborted) throw new TrialAborted();
          this.logOnce('trial', 'capability: a trial could not run (reason: trial_error)');
          return null;
        }
      };
      const canReencode = facts.ffmpeg && facts.platform !== 'android' && facts.libx264 === true;
      const reencode = canReencode ? await run({ kind: 'reencode', encoder: 'libx264', seconds: CAPABILITY_LIMITS.reencodeTrialSeconds }) : null;
      // the pip trial only when the facts and the reencode trial leave pip open
      const before = decideBoxLevel({ facts, trials: { reencode, pip: null } });
      const pipOpen = before.level === 'reencode' && before.refused.every((r) => r.level !== 'pip' || r.reason === 'not_measured');
      const hw = facts.hardwareEncoder === 'h264_qsv' || facts.hardwareEncoder === 'h264_mf' ? facts.hardwareEncoder : null;
      let pip: TrialNumbers | null = null;
      let preset: X264Preset | null = null;
      if (pipOpen && hw !== null) {
        // the trial encodes with libx264 in software: superfast first, then ultrafast when superfast is under twice real time
        const seconds = CAPABILITY_LIMITS.pipTrialSeconds;
        const fast = await run({ kind: 'pip', encoder: 'libx264', preset: 'superfast', seconds });
        if (fast !== null) {
          if (fast.outcome === 'done' && trialSpeed(fast) >= PIP_MIN_SPEED) {
            pip = fast;
            preset = 'superfast';
          } else {
            const fastest = await run({ kind: 'pip', encoder: 'libx264', preset: 'ultrafast', seconds });
            if (fastest !== null) {
              pip = fastest;
              preset = fastest.outcome === 'done' && trialSpeed(fastest) >= PIP_MIN_SPEED ? 'ultrafast' : null;
            } else {
              // no time left: no result is kept, so it is measured again (at the next start). A failed start: the first run stands
              pip = noTime ? null : fast;
            }
          }
        }
      }
      if (ac.signal.aborted) return 'aborted';
      const trials: CapabilityTrials = { reencode, pip };
      const adminLimit = this.record?.adminLimit ?? null;
      // only an asked trial (the setup too) or a changed fingerprint clears the step-downs and the unreliable mark
      const prev = this.record;
      const clears = o.asked !== false || prev === null || !sameFingerprint(prev.fingerprint, fingerprint);
      const unreliable = clears ? false : prev.unreliable;
      const decision = this.judge(facts, trials, unreliable, adminLimit, preset);
      const ran = reencode !== null || pip !== null;
      this.record = {
        version: CAPABILITY_FILE_VERSION,
        measuredAt: ran ? this.now().toISOString() : null,
        fingerprint,
        facts,
        trials,
        level: decision.level,
        refused: decision.refused,
        stepDowns: clears ? [] : prev.stepDowns,
        unreliable,
        adminLimit,
        youtubePreset: preset,
      };
      this.save();
      this.publish();
      this.d.log?.(`capability: level ${decision.level}${decision.refused.length > 0 ? ` (${decision.refused.map((r) => `${r.level} ${r.reason}`).join(', ')})` : ''}`);
      return 'measured';
    } catch (e) {
      if (e instanceof TrialAborted) return 'aborted';
      this.logOnce('measure', 'capability: a measurement failed; the old result stands');
      return 'aborted';
    } finally {
      clearInterval(watch);
      if (dataDir !== null) releaseCapabilityLock(dataDir);
    }
  }

  /* ------------------------------------------------------------------ internals */

  private async gather(boundMs: number | undefined): Promise<void> {
    try {
      const g = await (this.d.gather ?? (() => gatherFacts({ ffmpegPath: this.d.ffmpegPath(), ...(boundMs !== undefined ? { boundMs } : {}) })))();
      this.facts = g.facts;
      this.fingerprint = g.fingerprint;
      this.unknownReads = this.rawUnknown(g.facts) ? this.unknownReads + 1 : 0;
    } catch {
      this.logOnce('gather', 'capability: the facts of this Box could not be read');
    }
  }

  /** The facts hold a probe that gave no answer (not "no": not known), with an ffmpeg to ask. */
  private rawUnknown(f: BoxFacts): boolean {
    return f.ffmpeg && (f.libx264 === null || f.hardwareEncoder === 'unknown');
  }

  /** Unknown facts are not final: asked again at the next tick (a few times), never compared, never written. */
  private factsUnknown(): boolean {
    return this.facts !== null && this.rawUnknown(this.facts) && this.unknownReads < MAX_UNKNOWN_READS;
  }

  /** The facts a level is judged on: the stored ones while the read facts hold an unknown; null when nothing is known. */
  private knownFacts(): BoxFacts | null {
    if (this.factsUnknown()) return this.record?.facts ?? null;
    return this.facts ?? this.record?.facts ?? null;
  }

  /** A record that another process wrote (the setup's command line) replaces the one kept here. */
  private syncRecord(): void {
    const dir = this.d.dataDir;
    if (dir === null) return;
    const m = capabilityMtime(dir);
    if (m === this.seenMtime) return;
    this.seenMtime = m;
    const r = m === null ? null : readCapability(dir);
    if (r !== null) this.record = r;
  }

  private isStale(): boolean {
    if (this.factsUnknown()) return false;
    return this.record !== null && this.fingerprint !== null && !sameFingerprint(this.record.fingerprint, this.fingerprint);
  }

  /** The stored record, or a new one without trials when the facts are known; null when neither. */
  private baseRecord(): CapabilityRecord | null {
    this.syncRecord();
    if (this.record !== null) return this.record;
    if (this.facts === null || this.fingerprint === null || this.factsUnknown()) return null;
    const d = decideBoxLevel({ facts: this.facts, trials: null });
    return { version: CAPABILITY_FILE_VERSION, measuredAt: null, fingerprint: this.fingerprint, facts: this.facts, trials: null, level: d.level, refused: d.refused, stepDowns: [], unreliable: false, adminLimit: null, youtubePreset: null };
  }

  private save(): void {
    const r = this.record;
    if (r === null || this.d.dataDir === null) return;
    const d = this.decision();
    if (d !== null) {
      r.level = d.level;
      r.refused = d.refused;
    }
    if (writeCapability(this.d.dataDir, r)) this.seenMtime = capabilityMtime(this.d.dataDir);
    else this.logOnce('write', 'capability: the result could not be written (reason: write_failed)');
  }

  private publish(): void {
    try {
      const l = this.decision()?.level ?? null;
      if (l === null || l === this.lastLevel) return;
      this.lastLevel = l;
      this.d.onLevel?.(l);
    } catch {
      /* the report is best effort */
    }
  }

  private logOnce(key: string, line: string): void {
    if (this.logged.has(key)) return;
    this.logged.add(key);
    (this.d.log ?? ((l: string) => console.warn(l)))(line);
  }
}
