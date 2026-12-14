// Opt-in proof against the REAL media server (plan 2026.12.1, Task 7): the saved sources, the inbound manager and the
// source test, wired as the box wires them, with a running SRT publisher and a reader on it.
//
// Skipped unless both programs are named:
//   MAXCOM_REAL_MEDIAMTX=<path to mediamtx.exe>  MAXCOM_REAL_FFMPEG=<path to ffmpeg.exe>
// Everything listens on 127.0.0.1 test ports (RTSP 38554, SRT 38890, API 39997, SRT listener of the pull test 38891).
// Every program it starts is ended by its own process id when the test ends.
import { spawn, spawnSync } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { fileLogTail } from '../src/live/camera.ts';
import { MediamtxApi, mediamtxPasswordHash } from '../src/live/mediamtx.ts';
import { SLOT_PATH, SLOT_USER, SourceIngest } from '../src/live/sourceIngest.ts';
import { SourceStore } from '../src/live/sourceStore.ts';
import { SourceTester } from '../src/live/sourceTest.ts';

const MTX = process.env.MAXCOM_REAL_MEDIAMTX ?? '';
const FFMPEG = process.env.MAXCOM_REAL_FFMPEG ?? '';
const present = MTX !== '' && FFMPEG !== '' && existsSync(MTX) && existsSync(FFMPEG);

const RTSP = 38554;
const SRT = 38890;
const SRT_LISTEN = 38891;
const API = 39997;
const BOX_PASS = 'Zk3pQ8wLm2Xv9TnR4bYh7CdE5sFgJ6aU';
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const kids = new Set<ChildProcess>();
function killTree(pid: number | undefined): void {
  if (pid === undefined) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
  else {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      /* gone */
    }
  }
}
function stopAll(): void {
  for (const k of kids) killTree(k.pid);
  kids.clear();
}
afterAll(stopAll);

/** The media server's output, as the box's supervisor keeps it: one `out` line each (what the log tail reads). */
function tail(c: ChildProcess, file: string): void {
  for (const s of [c.stdout, c.stderr]) {
    s?.on('data', (d: Buffer) => {
      try {
        appendFileSync(file, d.toString('utf8').split(/\r?\n/).filter((l) => l !== '').map((l) => `out ${l}\n`).join(''));
      } catch {
        /* the folder is gone: the test ended */
      }
    });
  }
}

/** The measured values go to the console and, when MAXCOM_REAL_RESULT names a file, to that file. */
function report(line: string): void {
  console.log(line);
  const f = process.env.MAXCOM_REAL_RESULT;
  if (f !== undefined && f !== '') appendFileSync(f, `${line}\n`);
}

function config(): string {
  const paths = [...Array.from({ length: 8 }, (_, i) => `surau-src-${i + 1}`), 'surau-uji'].map((p) => `  ${p}:\n    source: publisher\n`).join('');
  return `logLevel: info
logDestinations: [stdout]
api: yes
apiAddress: 127.0.0.1:${API}
rtsp: yes
rtspAddress: 127.0.0.1:${RTSP}
rtspTransports: [tcp]
rtmp: no
rtmpAddress: 127.0.0.1:31935
hls: no
playback: no
metrics: no
pprof: no
webrtc: no
srt: yes
srtAddress: 127.0.0.1:${SRT}
authMethod: internal
authInternalUsers:
  - user: box
    pass: ${mediamtxPasswordHash(BOX_PASS)}
    ips: ['127.0.0.1', '::1']
    permissions:
      - action: publish
      - action: read
      - action: api
pathDefaults:
  record: no
paths:
${paths}`;
}

interface Reader {
  times: number[];
  stop: () => void;
}
/** A reader as the box: loopback login on the RTSP port; every frame is stamped with its arrival time. */
function reader(path: string): Reader {
  const w = 32;
  const h = 18;
  const args = ['-hide_banner', '-loglevel', 'error', '-nostdin', '-fflags', 'nobuffer', '-flags', 'low_delay', '-rtsp_transport', 'tcp', '-i', `rtsp://box:${BOX_PASS}@127.0.0.1:${RTSP}/${path}`, '-map', '0:v:0', '-vf', `scale=${w}:${h},format=gray`, '-f', 'rawvideo', '-fps_mode', 'passthrough', '-flush_packets', '1', 'pipe:1'];
  const c = spawn(FFMPEG, args, { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  kids.add(c);
  const r: Reader = { times: [], stop: () => killTree(c.pid) };
  let held = 0;
  c.stdout.on('data', (d: Buffer) => {
    const now = performance.now();
    held += d.length;
    while (held >= w * h) {
      held -= w * h;
      r.times.push(now);
    }
  });
  return r;
}
function maxGap(r: Reader, a: number, b: number): number {
  let g = 0;
  let prev: number | null = null;
  for (const t of r.times) {
    if (t < a) {
      prev = t;
      continue;
    }
    if (t > b) break;
    if (prev !== null) g = Math.max(g, t - prev);
    prev = t;
  }
  return Math.round(g);
}

function publisher(url: string): ChildProcess {
  const c = spawn(
    FFMPEG,
    ['-hide_banner', '-loglevel', 'error', '-nostdin', '-re', '-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=25', '-re', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency', '-b:v', '1M', '-g', '25', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-f', 'mpegts', '-pkt_size', '1316', url],
    { stdio: 'ignore', windowsHide: true },
  );
  kids.add(c);
  return c;
}

async function until(cond: () => Promise<boolean> | boolean, ms: number, every = 100): Promise<boolean> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      if (await cond()) return true;
    } catch {
      /* the media server is slow or not up yet */
    }
    await sleep(every);
  }
  return false;
}

describe.skipIf(!present)('the real media server, with the box wiring of the saved sources', () => {
  it('a reconcile that changes nothing, then one that adds a source, does not interrupt a running SRT publisher and its reader', { timeout: 120_000 }, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'maxcom-real-'));
    mkdirSync(join(dir, 'live'), { recursive: true });
    const logFile = join(dir, 'live', 'mediamtx.out.log');
    writeFileSync(logFile, '');
    const cfg = join(dir, 'mediamtx.yml');
    writeFileSync(cfg, config());
    const mtx = spawn(MTX, [cfg], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    kids.add(mtx);
    tail(mtx, logFile);
    const logs: string[] = [];
    try {
      const api = new MediamtxApi({ port: API, user: 'box', pass: BOX_PASS, timeoutMs: 8000 });
      expect(await until(async () => (await api.globalGet().then(() => true, () => false)), 15_000)).toBe(true);

      const store = new SourceStore(dir, { boxIps: ['10.168.1.2'] });
      const ingest = new SourceIngest({ api: () => api, store, lanHost: () => '10.168.1.2', liveOpen: () => false, log: (l) => logs.push(l), redact: () => undefined, watchMs: 60_000 });
      const first = store.create({ name: 'Kamera SRT satu', kind: 'pushCamera', type: 'srt' });
      await ingest.reconcile();
      expect(first.slot).toBe(1);

      // a publisher with the saved key and passphrase, and a reader on the slot path
      const url = `srt://127.0.0.1:${SRT}?streamid=publish:${SLOT_PATH(1)}:${SLOT_USER(1)}:${first.key}&passphrase=${first.passphrase}`;
      const pub = publisher(url);
      expect(await until(async () => (await api.pathGet(SLOT_PATH(1))).ready, 20_000)).toBe(true);
      expect(await ingest.stateOf(first.id)).toBe('ready');
      const rd = reader(SLOT_PATH(1));
      expect(await until(() => rd.times.length >= 50, 30_000)).toBe(true);
      await sleep(2000);

      // 1. reconcile with nothing changed, three times
      const t0 = performance.now();
      for (let i = 0; i < 3; i++) {
        await ingest.reconcile();
        await sleep(700);
      }
      await sleep(2500);
      const t1 = performance.now();
      const gapNoChange = maxGap(rd, t0, t1);
      const frames1 = rd.times.filter((t) => t >= t0 && t <= t1).length;

      // 2. reconcile after a second source is saved (a user, a passphrase and a path for slot 2)
      const second = store.create({ name: 'Kamera SRT dua', kind: 'pushCamera', type: 'srt' });
      const t2 = performance.now();
      await ingest.reconcile();
      await sleep(4000);
      const t3 = performance.now();
      const gapAdd = maxGap(rd, t2, t3);
      const frames2 = rd.times.filter((t) => t >= t2 && t <= t3).length;
      const alive = pub.exitCode === null;

      // the second slot works with its own key, and the first publisher is still the one on slot 1
      const pub2 = publisher(`srt://127.0.0.1:${SRT}?streamid=publish:${SLOT_PATH(2)}:${SLOT_USER(2)}:${second.key}&passphrase=${second.passphrase}`);
      const second2 = await until(async () => (await api.pathGet(SLOT_PATH(2))).ready, 20_000);
      const wrong = publisher(`srt://127.0.0.1:${SRT}?streamid=publish:${SLOT_PATH(2)}:${SLOT_USER(1)}:${first.key}&passphrase=${first.passphrase}`);
      await sleep(2500);
      const intruder = wrong.exitCode === null;
      const stillFirst = (await api.connsOf(SLOT_PATH(1)).catch(() => [])).length;
      rd.stop();
      report(`REAL-MEDIAMTX longest reader gap: no-change reconcile ${gapNoChange} ms over ${frames1} frames; reconcile adding a source ${gapAdd} ms over ${frames2} frames; first publisher alive=${alive}; slot 2 accepted its own key=${second2}; slot 1 key on slot 2 still running=${intruder}; connections on slot 1=${stillFirst}; ingest log lines=${JSON.stringify(logs)}`);
      void pub2;

      expect(alive).toBe(true);
      expect(gapNoChange).toBeLessThan(1000);
      expect(gapAdd).toBeLessThan(1000);
      expect(second2).toBe(true);
      ingest.close();
    } finally {
      stopAll();
      try {
        rmSync(dir, { recursive: true, force: true });
      } catch {
        /* a log still open on Windows */
      }
    }
    expect(logs.join('\n')).not.toMatch(/passphrase|key/i);
  });

  it('the source test of an srt pull: ok with the right passphrase, login with a wrong one, the path put back', { timeout: 120_000 }, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'maxcom-real-'));
    mkdirSync(join(dir, 'live'), { recursive: true });
    const logFile = join(dir, 'live', 'mediamtx.out.log');
    writeFileSync(logFile, '');
    const cfg = join(dir, 'mediamtx.yml');
    writeFileSync(cfg, config());
    const mtx = spawn(MTX, [cfg], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    kids.add(mtx);
    tail(mtx, logFile);
    try {
      const api = new MediamtxApi({ port: API, user: 'box', pass: BOX_PASS });
      expect(await until(async () => (await api.globalGet().then(() => true, () => false)), 15_000)).toBe(true);
      // a camera that listens for the box to call it, with a passphrase
      const camera = spawn(
        FFMPEG,
        ['-hide_banner', '-loglevel', 'error', '-nostdin', '-re', '-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=25', '-re', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency', '-g', '25', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-f', 'mpegts', '-pkt_size', '1316', `srt://127.0.0.1:${SRT_LISTEN}?mode=listener&passphrase=correct-horse-staple`],
        { stdio: 'ignore', windowsHide: true },
      );
      kids.add(camera);
      await sleep(1500);
      const store = new SourceStore(dir, { boxIps: [] });
      const tester = new SourceTester({ api: () => api, log: fileLogTail(dir), readyTimeoutMs: 8000, pollMs: 100 });
      const mk = (pass: string) => ({ id: 'sabcd1234', name: 'x', kind: 'srtCamera' as const, type: 'srt' as const, mode: 'pull' as const, enabled: true, camera: { url: `srt://127.0.0.1:${SRT_LISTEN}?passphrase=${pass}` }, lastTest: null, createdAt: '2026-12-08T00:00:00Z' });
      const bad = await tester.test(mk('wrong-passphrase-here'));
      const lines = fileLogTail(dir).since(0).filter((l) => /surau-uji/.test(l));
      report(`REAL-MEDIAMTX srt wrong passphrase: code=${bad.code}; lines=${JSON.stringify(lines.slice(-6))}`);
      expect((await api.pathGet('surau-uji')).source).toBeNull();
      expect(bad.code).toBe('login');
      const good = await tester.test(mk('correct-horse-staple'));
      report(`REAL-MEDIAMTX srt right passphrase: code=${good.code}; codecs=${good.codecs.join('+')}; hasAudio=${String(good.hasAudio)}`);
      expect(good).toMatchObject({ code: 'ok', ok: true, hasAudio: true });
      expect((await api.pathGet('surau-uji')).source).toBeNull();
      // nobody listens on that port: unreachable
      const none = await new SourceTester({ api: () => api, log: fileLogTail(dir), readyTimeoutMs: 3000, pollMs: 100 }).test({ ...mk('x'), camera: { url: 'srt://127.0.0.1:38999?passphrase=correct-horse-staple' } });
      expect(none.code).toBe('unreachable');
      void store;
    } finally {
      stopAll();
      try {
        rmSync(dir, { recursive: true, force: true });
      } catch {
        /* a log still open on Windows */
      }
    }
  });
});
