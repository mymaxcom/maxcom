import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import type { BoxCapabilityStatus, BoxFacts, TrialNumbers } from '@surau/core';
import { CapabilityService } from '../live/capability.ts';
import type { CapabilityFingerprint } from '../live/capabilityStore.ts';
import type { TrialRunner } from '../live/capabilityTrial.ts';
import { liveTools } from '../live/tools.ts';

/*
 * `capability --measure` (the installer calls it at the end of an installation or update) and `capability --show`
 * (the doctor). Silent install rule: it never asks anything, never reads input, needs no desktop, camera or internet,
 * ends within 60 s in total and exits 0 whatever the level or the outcome of the trial; only a wrong argument exits 2.
 */

const USAGE = 'usage: node apps/box-server/src/cli/capability.ts (--measure | --show) [--json] [--data <data folder>] [--tools <live tools folder>] [--port <box http port>]';

/** The whole command, the stop of a trial included, never takes longer than this. */
export const CLI_HARD_LIMIT_MS = 55_000;
/** What the measurement itself may use (the facts and both trials); the rest is for stopping and printing. */
const MEASURE_BUDGET_MS = 48_000;
/** After the hard limit the running trial gets this long to be killed and reaped. */
const STOP_WAIT_MS = 4_000;

export interface CapabilityCliDeps {
  out: (line: string) => void;
  /** Test hooks. */
  ffmpegPath?: () => string | null;
  gather?: () => Promise<{ facts: BoxFacts; fingerprint: CapabilityFingerprint }>;
  runTrial?: TrialRunner;
  /** The abort time of a measurement (default CLI_HARD_LIMIT_MS less the stop wait). */
  hardLimitMs?: number;
  env?: NodeJS.ProcessEnv;
}

function trialLine(name: string, t: TrialNumbers | null): string {
  if (t === null) return `${name} trial: not_measured`;
  const mb = (b: number | null): string => (b === null ? '-' : String(Math.round(b / 1024 ** 2)));
  const ms = (v: number | null): string => (v === null ? '-' : String(v));
  return `${name} trial: ${t.outcome} ${t.encoder} frames ${t.framesOut}/${t.framesIn} gap ${ms(t.longestGapMs)} ms loop p99 ${ms(t.loopDelayP99Ms)} ms health ${ms(t.healthWorstMs)} ms free ${mb(t.freeMemoryMinBytes)} MB`;
}

function print(out: (l: string) => void, st: BoxCapabilityStatus | null, json: boolean): void {
  if (json) {
    out(JSON.stringify(st));
    return;
  }
  if (st === null) {
    out('level: not_measured');
    return;
  }
  out(`level: ${st.level}`);
  for (const r of st.refused) out(`refused: ${r.level} ${r.reason}`);
  if (st.limit !== null) out(`limit: ${st.limit}`);
  if (st.unreliable) out('unreliable: yes');
  out(`measured: ${st.measuredAt ?? 'never'}`);
  if (st.facts !== null) out(`facts: processors ${st.facts.processors} memory ${st.facts.memoryMb} MB hardware encoder ${st.facts.hardwareEncoder}`);
  out(trialLine('reencode', st.numbers?.reencode ?? null));
  out(trialLine('pip', st.numbers?.pip ?? null));
}

/** Returns the exit code: 0 always, 2 for a wrong argument. Never throws. */
export async function runCapabilityCli(argv: string[], deps: CapabilityCliDeps): Promise<number> {
  const env = deps.env ?? process.env;
  let values: { measure?: boolean; show?: boolean; json?: boolean; data?: string; tools?: string; port?: string };
  try {
    values = parseArgs({
      args: argv,
      strict: true,
      allowPositionals: false,
      options: { measure: { type: 'boolean' }, show: { type: 'boolean' }, json: { type: 'boolean' }, data: { type: 'string' }, tools: { type: 'string' }, port: { type: 'string' } },
    }).values;
  } catch {
    deps.out(USAGE);
    return 2;
  }
  if (values.measure === values.show || (values.port !== undefined && !/^\d{1,5}$/.test(values.port))) {
    deps.out(USAGE);
    return 2;
  }
  try {
    const dataDir = resolve(values.data ?? env.SURAU_DATA_DIR ?? (env.SURAU_DB !== undefined && env.SURAU_DB !== ':memory:' ? dirname(resolve(env.SURAU_DB)) : './data'));
    const toolsDir = resolve(values.tools ?? (env.SURAU_LIVE_TOOLS?.trim() || resolve(import.meta.dirname, '../../../../tools/live')));
    const port = values.port ?? env.SURAU_PORT ?? '8787';
    const ffmpegPath = deps.ffmpegPath ?? ((): string | null => liveTools(toolsDir).ffmpeg);
    const svc = new CapabilityService({
      dataDir,
      ffmpegPath,
      // the command runs from the setup: the server it would disturb is not live then; its own lock keeps one trial at a time
      isLive: () => false,
      busy: () => null,
      healthUrl: () => `http://127.0.0.1:${port}/api/health`,
      ...(deps.runTrial !== undefined ? { runTrial: deps.runTrial } : {}),
      ...(deps.gather !== undefined ? { gather: deps.gather } : {}),
      log: () => undefined,
    });
    if (values.show === true) {
      // the facts are read in the background: without waiting, a stale or never measured Box prints as not measured
      await svc.ready();
      print(deps.out, svc.status(), values.json === true);
      return 0;
    }
    let timedOut = false;
    let timer: NodeJS.Timeout | null = null;
    const limit = new Promise<'time_limit'>((res) => {
      timer = setTimeout(() => res('time_limit'), deps.hardLimitMs ?? CLI_HARD_LIMIT_MS - STOP_WAIT_MS);
    });
    const outcome = await Promise.race([svc.measure({ budgetMs: MEASURE_BUDGET_MS, regather: true }).catch(() => 'aborted' as const), limit]);
    if (timer !== null) clearTimeout(timer);
    if (outcome === 'time_limit') {
      timedOut = true;
      await svc.stop(STOP_WAIT_MS);
    }
    print(deps.out, svc.status(), values.json === true);
    if (timedOut) deps.out('trial: not_measured (time_limit)');
    else if (outcome !== 'measured') deps.out(`trial: not_measured (${outcome})`);
    return 0;
  } catch {
    deps.out('level: not_measured');
    deps.out('trial: not_measured (internal_error)');
    return 0;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void runCapabilityCli(process.argv.slice(2), { out: (l) => process.stdout.write(l + '\n') }).then((code) => {
    process.exitCode = code;
    // nothing may keep the setup waiting: whatever is still open after the answer, the process ends
    setTimeout(() => process.exit(code), 500).unref();
  });
}
