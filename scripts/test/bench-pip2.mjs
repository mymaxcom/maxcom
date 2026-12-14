#!/usr/bin/env node
// Two-picture bench v2 (design-pip-v2.md section 4; plan 2026.12.1 Task 3 v2). No product code is started: the frame clock is
// pip-pump-proto.mjs, the sound process and the join use the product's real `soundArgs` and `joinArgs`, the sources are the
// films of make-bench-sources.mjs published by copy, MediaMTX is the bench's own on 127.0.0.1 with the ports of bench-pip.yml.
//
// CLI: node bench-pip2.mjs [--only V0,B2,B5a,B8] [--runs 10] [--b8-seconds 1200] [--out-size 1080|720] [--machine laptop|box3]
//        [--not-after HH:MM] [--ffmpeg <exe>] [--mediamtx <exe>] [--scratch <dir>] [--result <file.md>]
//        [--v0-seconds 60] [--b8b-seconds 1200] [--health <url of the installed Box's /api/health>] [--health-baseline-seconds 300]
//        [--viewer qsv|sw] [--feeders lean|qsv] [--src <apps/box-server/src of a copy>]
//   --not-after is required with --machine box3. Exit code 0 only when no line of this run failed or was not measured.
//   Implemented: V0, B1, B2, B3 (from the B1/B2 runs), B4 (from the B1/B2 runs), B5a, B8, B8b, B8c. Not implemented:
//   B5b, B6, B7, B9, B10, B11. The result file is rewritten by every invocation and keeps the lines of checks not rerun.
// A live always wins: before it starts and every 5 s, any ffmpeg.exe that is not a descendant of this process ends the bench
// (its own processes only, by their own PIDs) and "aborted: a live started" is written. Nothing is ever ended by name.

import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomInt } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { cpus, freemem, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { micPublisherArgs } from './fake-mic.mjs';
import { makeSources } from './make-bench-sources.mjs';
import { CORNERS, epoch, pipRect } from './pip-pump-proto.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const API = 'http://127.0.0.1:29998';
const RTSP_PORT = 28555;
const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = join(tmpdir(), 'maxcom-bench');
// absolute system paths, so a hijacked PATH cannot stand in for them
const SYS32 = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32');
const TASKKILL = process.platform === 'win32' ? join(SYS32, 'taskkill.exe') : 'taskkill';
const POWERSHELL = process.platform === 'win32' ? join(SYS32, 'WindowsPowerShell', 'v1.0', 'powershell.exe') : 'powershell.exe';

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) o[a.slice(2)] = argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
  }
  return o;
}

// ownEver: pid -> when last registered. A pid that is gone from the process list for 10 s is dropped, so a recycled pid
// cannot pass for ours (the bench's main safety rule).
const G = { pass: '', ownEver: new Map(), watch: null, snap: null, snapAt: 0, aborting: false, lastLoss: 0, bad: false };

/* ------------------------------------------------------------------ own processes */

const kids = new Set();
function start(exe, args, o = {}) {
  const log = o.log ? openSync(join(G.dir, o.log), 'a') : 'ignore';
  const c = spawn(exe, args, { stdio: [o.stdin ?? 'ignore', o.stdout ?? log, o.stderr ?? log], windowsHide: true, cwd: o.cwd, env: o.env });
  if (o.log) closeSync(log);
  c.exited = false;
  const end = () => { c.exited = true; kids.delete(c); };
  c.once('exit', end);
  c.once('error', end);
  c.stdin?.on('error', () => {});
  kids.add(c);
  if (c.pid) G.ownEver.set(c.pid, epoch());
  return c;
}
/** Ends the trees of the given children of ours, by their own PIDs, in one call. */
function killTrees(list) {
  const pids = list.filter((c) => c && !c.exited && c.pid).map((c) => c.pid);
  if (pids.length === 0) return;
  if (process.platform === 'win32') spawnSync(TASKKILL, ['/F', '/T', ...pids.flatMap((p) => ['/PID', String(p)])], { stdio: 'ignore', windowsHide: true });
  else for (const c of list) c.kill('SIGKILL');
}
/** One ffmpeg of ours (it has no children), by its own handle: does not block the event loop, which stamps the readers' arrivals. */
const stop = (c) => {
  if (c && !c.exited) c.kill('SIGKILL');
};
const killAll = () => killTrees([...kids]);
async function waitExit(c, ms) {
  const t0 = epoch();
  while (!c.exited && epoch() - t0 < ms) await sleep(20);
  return c.exited;
}

/* ------------------------------------------------------------------ suspend (a silent stall) */

/**
 * One PowerShell, compiled before anything is measured. Starting a new one for each stall (as setSuspended of
 * fake-camera.mjs does) runs the C# compiler inside the measured window and loads the machine the control never saw.
 */
async function startSuspender() {
  const ps = `Add-Type -Name N -Namespace W -MemberDefinition '[DllImport("ntdll.dll")] public static extern int NtSuspendProcess(System.IntPtr h);'; [Console]::Out.WriteLine('ready'); while($null -ne ($l = [Console]::In.ReadLine())){ $o = 'done'; try { $r = [W.N]::NtSuspendProcess([System.Diagnostics.Process]::GetProcessById([int]$l).Handle); if($r -ne 0){ $o = 'failed' } } catch { $o = 'failed' }; [Console]::Out.WriteLine($o) }`;
  const c = start(POWERSHELL, ['-NoProfile', '-NonInteractive', '-Command', ps], { stdin: 'pipe', stdout: 'pipe', log: 'suspend.log' });
  let answers = 0;
  let failed = 0;
  c.stdout.on('data', (d) => {
    for (const l of d.toString().split('\n')) {
      if (!l.trim()) continue;
      answers++;
      if (l.trim() === 'failed') failed++;
    }
  });
  const wait = async (n) => {
    const t0 = epoch();
    while (answers < n) {
      if (c.exited || epoch() - t0 > 30_000) throw new Error('the suspend helper gives nothing');
      await sleep(10);
    }
  };
  await wait(1);
  return {
    async suspend(pid) {
      const n = answers + 1;
      const f0 = failed;
      c.stdin.write(`${pid}\n`);
      await wait(n);
      if (failed > f0) throw new Error(`the suspend of pid ${pid} failed`);
    },
  };
}

/** How long this process was held up (it stamps the arrivals, so its own stalls would look like gaps). */
const lags = [];
let lagAt = epoch();
setInterval(() => {
  const t = epoch();
  if (t - lagAt > 60) lags.push({ at: t, ms: t - lagAt - 10 });
  lagAt = t;
}, 10).unref();
const worstLag = (from, to) => Math.round(Math.max(0, ...lags.filter((l) => l.at >= from && l.at <= to).map((l) => l.ms)));
/** The longest gap that ends inside the window, and when it ended. */
function worstGap(times, from, to) {
  let best = { ms: 0, at: from };
  for (let i = 1; i < times.length; i++) {
    if (times[i] < from || times[i - 1] > to) continue;
    if (times[i] - times[i - 1] > best.ms) best = { ms: times[i] - times[i - 1], at: times[i] };
  }
  return best;
}

/* ------------------------------------------------------------------ the guard: a live always wins */

/** One PowerShell for the whole run: every few seconds, one line with every process (pid, parent, name, cpu, memory). */
function startWatch() {
  // If node is ended by force (no exit hook runs), the watch ends what was left of its tree, by pid: every process whose
  // parent chain leads to the dead bench pid, itself excepted. Nothing is ended by name.
  const reaper = `$all = Get-CimInstance -Query 'SELECT ProcessId,ParentProcessId FROM Win32_Process'; $set = @{ ${process.pid} = 1 }; do { $grew = $false; foreach($q in $all){ if($set.ContainsKey([int]$q.ParentProcessId) -and -not $set.ContainsKey([int]$q.ProcessId)){ $set[[int]$q.ProcessId] = 1; $grew = $true } } } while($grew); foreach($k in @($set.Keys)){ if($k -ne ${process.pid} -and $k -ne $PID){ Stop-Process -Id $k -Force -ErrorAction SilentlyContinue } };`;
  const ps = `$ErrorActionPreference='Stop'; while($true){ $l = Get-CimInstance -Query 'SELECT ProcessId,ParentProcessId,Name,KernelModeTime,UserModeTime,WorkingSetSize,PrivatePageCount FROM Win32_Process' | ForEach-Object { "$($_.ProcessId)|$($_.ParentProcessId)|$($_.Name)|$($_.KernelModeTime + $_.UserModeTime)|$($_.WorkingSetSize)|$($_.PrivatePageCount)" }; [Console]::Out.WriteLine($l -join '?'); if(-not (Get-Process -Id ${process.pid} -ErrorAction SilentlyContinue)){ ${reaper} break }; Start-Sleep -Milliseconds 3800 }`;
  const c = start(POWERSHELL, ['-NoProfile', '-NonInteractive', '-Command', ps], { stdout: 'pipe', log: 'watch.log' });
  let buf = '';
  c.stdout.on('data', (d) => {
    buf += d.toString();
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line) onSnapshot(line);
    }
  });
  c.once('exit', () => { if (!G.finishing) abort('the process watch ended, so a live could not be seen'); });
  G.watch = c;
  setInterval(() => {
    if (G.snapAt && epoch() - G.snapAt > 20_000 && !G.finishing) abort('the process watch gave nothing for 20 s, so a live could not be seen');
  }, 5000).unref();
}
function onSnapshot(line) {
  const m = new Map();
  for (const rec of line.split('?')) {
    const [pid, ppid, name, t, ws, pb] = rec.split('|');
    if (name !== undefined) m.set(Number(pid), { pid: Number(pid), ppid: Number(ppid), name: name.toLowerCase(), cpuS: Number(t) / 1e7, ws: Number(ws), pb: Number(pb) });
  }
  if (!m.has(process.pid)) return;
  G.snap = m;
  G.snapAt = epoch();
  for (const [pid, at] of G.ownEver) if (!m.has(pid) && G.snapAt - at > 10_000) G.ownEver.delete(pid);
  const mine = (pid) => {
    const seen = new Set();
    for (let p = pid; p && !seen.has(p); p = m.get(p)?.ppid) {
      if (p === process.pid || G.ownEver.has(p)) return true;
      seen.add(p);
    }
    return false;
  };
  for (const p of m.values()) {
    if (p.name !== 'ffmpeg.exe') continue;
    if (mine(p.pid)) G.ownEver.set(p.pid, G.snapAt);
    else if (!G.finishing) abort('a live started');
  }
}
async function nextSnapshot() {
  const t0 = epoch();
  const was = G.snapAt;
  while (G.snapAt === was) {
    if (epoch() - t0 > 30_000) throw new Error('the process watch gives nothing');
    await sleep(100);
  }
  return { at: G.snapAt, m: G.snap };
}

/** Ends our own processes at once, writes why, exits. */
function abort(why) {
  if (G.aborting) return;
  G.aborting = true;
  G.finishing = true;
  killAll();
  R.log.push(`- run ${new Date().toISOString()}: aborted: ${why}`);
  R.aborted = why;
  writeResult();
  console.error(`aborted: ${why}`);
  process.exit(3);
}

/* ------------------------------------------------------------------ MediaMTX, sources, sound, join, frame clock */

const rtsp = (path) => `rtsp://box:${G.pass}@127.0.0.1:${RTSP_PORT}/${path}`;
async function pathReady(name) {
  try {
    const r = await fetch(`${API}/v3/paths/get/${name}`, { headers: { authorization: 'Basic ' + Buffer.from('box:' + G.pass).toString('base64') }, signal: AbortSignal.timeout(2000) });
    return r.status === 200 && (await r.json()).ready === true;
  } catch {
    return false;
  }
}
async function waitPath(name, ms) {
  const t0 = epoch();
  while (epoch() - t0 < ms) {
    if (await pathReady(name)) return epoch();
    await sleep(40);
  }
  throw new Error(`path ${name} never became ready`);
}
/** A film published by copy (no re-encoding). */
function publish(film, path) {
  return start(G.F, ['-hide_banner', '-loglevel', 'warning', '-nostdin', '-re', '-stream_loop', '-1', '-i', film, '-map', '0:v', '-map', '0:a', '-c', 'copy', '-bsf:v', 'h264_mp4toannexb', '-muxdelay', '0', '-muxpreload', '0', '-flush_packets', '1', '-f', 'rtsp', '-rtsp_transport', 'tcp', rtsp(path)], { log: `pub-${path}.log` });
}

const portBusy = (port) => new Promise((r) => {
  const s = connect({ host: '127.0.0.1', port });
  s.once('connect', () => { s.destroy(); r(true); });
  s.once('error', () => r(false));
  s.setTimeout(1500, () => { s.destroy(); r(false); });
});
async function rigUp() {
  if (await portBusy(RTSP_PORT)) throw new Error(`something already listens on the bench port ${RTSP_PORT} (another bench run?)`);
  if (await fetch(`${API}/v3/config/global/get`, { signal: AbortSignal.timeout(1500) }).then(() => true, () => false)) {
    throw new Error('something already listens on the bench port 29998 (another bench run?)');
  }
  const cfg = join(G.dir, 'bench-pip.yml');
  const hash = createHash('sha256').update(G.pass).digest('base64');
  writeFileSync(cfg, readFileSync(join(HERE, 'bench-pip.yml'), 'utf8').replace('BENCH_BOX_HASH', hash));
  G.mtx = start(G.mtxExe, [cfg], { log: 'mediamtx.log' });
  let up = false;
  for (let i = 0; i < 100 && !up; i++) {
    const r = await fetch(`${API}/v3/config/global/get`, { headers: { authorization: 'Basic ' + Buffer.from('box:' + G.pass).toString('base64') } }).catch(() => null);
    if (r?.status === 200) up = true;
    else await sleep(100);
  }
  if (!up) throw new Error('MediaMTX did not come up within 10 s (see mediamtx.log)');
  G.main = publish(G.films.main, 'surau-cam');
  G.small = publish(G.films.small, 'surau-cam2');
  const ma = micPublisherArgs({ wav: G.films.wav, url: rtsp('surau-mic') });
  ma.splice(ma.indexOf('-re'), 0, '-stream_loop', '-1');
  G.mic = start(G.F, ma, { log: 'mic.log' });
  await waitPath('surau-cam', 15_000);
  await waitPath('surau-cam2', 15_000);
  await waitPath('surau-mic', 15_000);
  const sa = G.SC.soundArgs({ input: { kind: 'rtsp', path: 'surau-mic' }, volume: 100, levelled: false, leveller: true, control: 'stdin', platform: 'windows', aac: false, rtspPort: RTSP_PORT, rtspUser: 'box', rtspPass: G.pass, logLevel: 'warning' });
  G.snd = start(G.F, sa, { stdin: 'pipe', log: 'sound.log', stdout: 'pipe' });
  G.snd.stdout.resume();
  await waitPath('surau-snd', 20_000);
}

/** The join of the product on surau-pip, started when both paths are ready, started again if it ends. */
class Join {
  constructor() {
    this.launches = 0;
    this.running = true;
    this.child = null;
    void this.loop();
  }
  async loop() {
    const args = G.SC.joinArgs({ unit: 'camera', delayMs: 400, yt: false, outputPath: 'surau-pj', rtspPort: RTSP_PORT, rtspUser: 'box', rtspPass: G.pass, logLevel: 'warning' });
    const i = args.lastIndexOf('-i');
    if (!args[i + 1].endsWith('/surau-cam')) throw new Error('join: unexpected picture input');
    args[i + 1] = args[i + 1].replace(/\/surau-cam$/, '/surau-pip');
    while (this.running) {
      if (!(await pathReady('surau-pip')) || !(await pathReady('surau-snd'))) {
        await sleep(100);
        continue;
      }
      if (!this.running) break;
      this.child = start(G.F, args, { log: 'join.log' });
      this.launches++;
      await waitExit(this.child, 1 << 30);
      if (this.running) await sleep(300);
    }
  }
  stop() {
    this.running = false;
    stop(this.child);
  }
}

class Pump {
  constructor() {
    this.events = [];
    this.status = null;
    this.child = start(process.execPath, ['--max-semi-space-size=1', '--max-old-space-size=48', join(HERE, 'pip-pump-proto.mjs'), '--ffmpeg', G.F, '--out-size', String(G.size), '--feeders', G.feeders], { stdin: 'pipe', stdout: 'pipe', log: 'pump.log', env: { ...process.env, PIP_RTSP_BASE: `rtsp://box:${G.pass}@127.0.0.1:${RTSP_PORT}` } });
    let buf = '';
    this.child.stdout.on('data', (d) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        let e = null;
        try { e = JSON.parse(buf.slice(0, i)); } catch { /* not a status line */ }
        buf = buf.slice(i + 1);
        if (!e) continue;
        if (e.ev === 'status') {
          this.status = e;
          for (const p of e.pids.all) G.ownEver.set(p, epoch());
        } else if (e.ev !== 'ack') this.events.push(e);
      }
    });
  }
  send(line) {
    this.child.stdin.write(`${line}\n`);
  }
  async waitFor(test, ms, what) {
    const t0 = epoch();
    while (epoch() - t0 < ms) {
      if (this.child.exited) throw new Error('the frame clock ended');
      const v = test();
      if (v) return v;
      await sleep(40);
    }
    if (what) throw new Error(`the frame clock: no ${what} within ${ms} ms`);
    return null;
  }
  async stop() {
    if (!this.child.exited) this.send('quit');
    if (!(await waitExit(this.child, 2000))) killTrees([this.child]);
  }
}

/* ------------------------------------------------------------------ readers and measures */

class OutReader {
  constructor(path) {
    this.path = path;
    this.frames = [];
    this.stopped = false;
    this.child = null;
    void this.loop();
  }
  async loop() {
    const size = 192 * 108;
    while (!this.stopped) {
      if (!(await pathReady(this.path))) {
        await sleep(40);
        continue;
      }
      if (this.stopped) break;
      const c = start(G.F, ['-hide_banner', '-loglevel', 'error', '-nostdin', '-fflags', 'nobuffer', '-flags', 'low_delay', '-probesize', '32768', '-analyzeduration', '0', '-rtsp_transport', 'tcp', '-i', rtsp(this.path), '-map', '0:v:0', '-vf', 'scale=192:108,format=gray', '-f', 'rawvideo', '-fps_mode', 'passthrough', '-flush_packets', '1', 'pipe:1'], { stdout: 'pipe' });
      this.child = c;
      let buf = Buffer.alloc(0);
      c.stdout.on('data', (d) => {
        const t = epoch();
        buf = buf.length === 0 ? d : Buffer.concat([buf, d]);
        while (buf.length >= size) {
          const px = Buffer.from(buf.subarray(0, size));
          buf = buf.subarray(size);
          let s = 0;
          for (let i = 0; i < size; i += 7) s += px[i];
          this.frames.push({ t, y: s / Math.ceil(size / 7), sig: CORNERS.map((k) => region(px, k)) });
        }
      });
      await new Promise((r) => { c.once('exit', r); c.once('error', r); });
      if (!this.stopped) await sleep(30);
    }
  }
  stop() {
    this.stopped = true;
    stop(this.child);
  }
}
/** The inside of a small-picture rectangle in the 192x108 analysis frame. */
function region(px, corner) {
  const r = pipRect(corner, 1920, 1080);
  const x0 = Math.ceil(r.x / 10) + 2;
  const x1 = Math.floor((r.x + r.w) / 10) - 2;
  const y0 = Math.ceil(r.y / 10) + 2;
  const y1 = Math.floor((r.y + r.h) / 10) - 2;
  const out = new Uint8Array((x1 - x0) * (y1 - y0));
  let k = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) out[k++] = px[y * 192 + x];
  return out;
}
class AudReader {
  constructor(path) {
    this.path = path;
    this.times = [];
    this.stopped = false;
    this.child = null;
    void this.loop();
  }
  async loop() {
    while (!this.stopped) {
      if (!(await pathReady(this.path))) {
        await sleep(40);
        continue;
      }
      if (this.stopped) break;
      const c = start(G.F, ['-hide_banner', '-loglevel', 'error', '-nostdin', '-fflags', 'nobuffer', '-flags', 'low_delay', '-rtsp_transport', 'tcp', '-i', rtsp(this.path), '-map', '0:a:0', '-ar', '8000', '-ac', '1', '-f', 's16le', '-flush_packets', '1', 'pipe:1'], { stdout: 'pipe' });
      this.child = c;
      c.stdout.on('data', () => this.times.push(epoch()));
      await new Promise((r) => { c.once('exit', r); c.once('error', r); });
      if (!this.stopped) await sleep(30);
    }
  }
  stop() {
    this.stopped = true;
    stop(this.child);
  }
}

/**
 * Longest gap between two arrivals from the last one before `from` to the first one after `to`, with no window cut. When
 * nothing has arrived after `from` (or after `to`), it is waited for up to 30 s and recorded as 30000.
 */
async function gapAround(times, from, to) {
  if (to > epoch()) await sleep(to - epoch());
  const t0 = epoch();
  while ((times().at(-1) ?? 0) <= to && epoch() - t0 < 30_000) await sleep(50);
  const all = times();
  let i = all.length - 1;
  while (i >= 0 && all[i] >= from) i--;
  if (i < 0) return 30_000;
  let max = 0;
  for (let j = i + 1; j < all.length; j++) {
    max = Math.max(max, all[j] - all[j - 1]);
    if (all[j] > to) return Math.round(max);
  }
  return 30_000;
}
const frameTimes = (rd) => () => rd.frames.map((f) => f.t);

const dist = (a, b) => {
  let d = 0;
  for (let i = 0; i < b.length; i++) d += Math.abs(a[i] - b[i]);
  return d / b.length;
};
/** Grey levels (0 to 255) from the main-alone reference above which a region is taken to hold the small picture. */
const PRESENT = 18;
/** Mean signature of each corner over frames with no flash. */
function meanRefs(rd, from, to) {
  const use = rd.frames.filter((f) => f.y < 200 && f.t >= from && f.t <= to);
  if (use.length < 10) return null;
  return CORNERS.map((_, c) => {
    const m = new Float64Array(use[0].sig[c].length);
    for (const f of use) for (let i = 0; i < m.length; i++) m[i] += f.sig[c][i];
    return m.map((v) => v / use.length);
  });
}
/** Which corners of a frame hold the small picture, e.g. "br" or "" for none. */
const where = (f, refs) => CORNERS.filter((_, c) => dist(f.sig[c], refs[c]) > PRESENT).join(',');
/** Arrival of the first of `need` frames in a row (flash frames skipped) showing `want`, from `t0`; null after 30 s. */
async function firstShowing(rd, refs, t0, want, need = 3) {
  const limit = epoch() + 30_000;
  for (;;) {
    let n = 0;
    let first = null;
    for (const f of rd.frames) {
      if (f.t < t0 || f.y >= 200) continue;
      if (where(f, refs) !== want) { n = 0; continue; }
      if (n === 0) first = f.t;
      if (++n >= need) return first;
    }
    if (epoch() > limit) return null;
    await sleep(50);
  }
}

function cpuSnap() {
  let idle = 0;
  let total = 0;
  for (const c of cpus()) {
    for (const v of Object.values(c.times)) total += v;
    idle += c.times.idle;
  }
  return { idle, total };
}
const cpuPct = (a, b) => Math.round((100 * (1 - (b.idle - a.idle) / Math.max(1, b.total - a.total))) * 10) / 10;
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const r1 = (x) => Math.round(x * 10) / 10;
const list = (a) => a.map((x) => (x === null || x === undefined ? 'n/a' : Math.round(x))).join(', ');

/* ------------------------------------------------------------------ results */

const R = { file: '', lines: new Map(), log: [], aborted: '' };
const IDS = ['V0', 'B1', 'B2', 'B3', 'B4', 'B5a', 'B5b', 'B6', 'B7', 'B8', 'B8b', 'B8c', 'B9', 'B10', 'B11'];
const NOT_IMPLEMENTED = ['B5b', 'B6', 'B7', 'B9', 'B10', 'B11'];
function loadResult() {
  if (!existsSync(R.file)) return;
  for (const l of readFileSync(R.file, 'utf8').split(/\r?\n/)) {
    const m = /^- (\w+(?: of [\w+]+)? \[\d+p\]), /.exec(l);
    if (m) R.lines.set(m[1], l);
    else if (l.startsWith('- run ')) R.log.push(l);
  }
}
const idKey = (id) => `${id} [${G.size}p]`;
function rec(id, status, text) {
  if (status === 'fail' || status === 'not measured') G.bad = true;
  R.lines.set(idKey(id), `- ${idKey(id)}, ${status}, ${text.replace(/\s*\n\s*/g, ' ')}`);
  console.log(`${idKey(id)} ${status.toUpperCase()}: ${text}`);
  writeResult();
}
function writeResult() {
  if (!R.file) return;
  const lines = [...R.lines.values()];
  const failed = (re) => lines.some((l) => re.test(l) && /^- [^,]+, fail,/.test(l));
  const stopWhy = [];
  for (const id of ['B1', 'B2', 'B3', 'B5a']) if (failed(new RegExp(`^- ${id} \\[`))) stopWhy.push(`${id} fails`);
  if (failed(/^- B8 \[1080p\]/) && failed(/^- B8 \[720p\]/)) stopWhy.push('B8 fails at 1080p and 720p');
  const bad = lines.filter((l) => /^- [^,]+, (fail|not measured),/.test(l)).map((l) => l.slice(2, l.indexOf(',')));
  const out = ['# Two-picture bench v2 result (design-pip-v2.md section 4)', '',
    `Verdict so far: ${stopWhy.length ? `STOP rule hit (${stopWhy.join('; ')})` : 'no STOP rule hit by the checks below'}${bad.length ? `; failed or not measured: ${bad.join(', ')}` : ''}. A laptop result alone is never a pass.`,
    ...(R.aborted ? ['', `**aborted: ${R.aborted}**`] : []), '', '## Checks', ''];
  const sizes = [...new Set(lines.map((l) => /\[(\d+)p\]/.exec(l)[1]))].sort((a, b) => b - a);
  if (sizes.length === 0) sizes.push(String(G.size));
  for (const s of sizes) {
    for (const id of IDS) {
      const mine = [...R.lines.entries()].filter(([k]) => (k === `${id} [${s}p]`) || (k.startsWith(`${id} of `) && k.endsWith(`[${s}p]`))).map(([, v]) => v);
      if (mine.length) out.push(...mine);
      else if (id !== 'V0') out.push(`- ${id} [${s}p], not run, ${NOT_IMPLEMENTED.includes(id) ? 'not implemented in this script yet' : 'not run in any invocation yet'}`);
    }
  }
  out.push('', '## Runs', '', ...R.log, '');
  try { writeFileSync(R.file, out.join('\n')); } catch (e) { console.error(`result not written: ${e.message}`); }
}

/* ------------------------------------------------------------------ V0: the control */

/** A chain (frame clock and join) with a reader on its output, steady with both pictures. */
async function chainUp(o = {}) {
  const x = { pump: new Pump(), join: new Join() };
  try {
    if (o.reader !== false) x.rd = new OutReader('surau-pip');
    await x.pump.waitFor(() => x.pump.status?.smallShown, 30_000, 'small picture');
    await waitPath('surau-pj', 30_000);
  } catch (e) {
    // the caller never gets x, so nobody else would end the restarting loops
    await chainDown(x);
    throw e;
  }
  return x;
}
async function chainDown(x) {
  x.rd?.stop();
  x.join.stop();
  await x.pump.stop();
}

/** Both pictures, nothing happens. Returns the control's numbers, or ok=false: the group is "not measured". */
async function control(group) {
  const x = await chainUp();
  const aSnd = new AudReader('surau-snd');
  const aJoin = new AudReader('surau-pj');
  let t0, t1, c0, cpu, s0, s1, frames, gap, snd, joinSnd;
  const secs = G.v0Seconds;
  try {
    await sleep(6000);
    t0 = epoch();
    c0 = cpuSnap();
    s0 = x.pump.status;
    await sleep(secs * 1000);
    t1 = epoch();
    s1 = x.pump.status;
    frames = x.rd.frames.filter((f) => f.t >= t0 && f.t < t1).length;
    gap = await gapAround(frameTimes(x.rd), t0, t1);
    snd = await gapAround(() => aSnd.times, t0, t1);
    joinSnd = await gapAround(() => aJoin.times, t0, t1);
    cpu = cpuPct(c0, cpuSnap());
  } finally {
    aSnd.stop();
    aJoin.stop();
    await chainDown(x);
  }
  const pct = r1((100 * frames) / (25 * secs));
  const ok = pct >= 99 && gap <= G.gapLimit;
  const text = `control before ${group}: both pictures, nothing happens, ${secs} s: ${frames} frames out of ${25 * secs} (${pct}%, limit 99%), longest output gap ${gap} ms (limit ${G.gapLimit}); sound chunk gap ${snd} ms on surau-snd, ${joinSnd} ms joined; frame clock wrote ${s1.written - s0.written}, repeated main ${s1.repeatedMain - s0.repeatedMain} (of these with main overdue ${s1.lateMain - s0.lateMain}), skipped main ${s1.skippedMain - s0.skippedMain}, late ticks ${s1.late - s0.late}; machine total ${cpu}%`;
  rec(`V0 of ${group}`, ok ? 'pass' : 'fail', text);
  return { ok, snd, joinSnd };
}
async function gate(group, ids) {
  const c = await control(group);
  if (!c.ok) for (const id of ids) rec(id, 'not measured', `the control before this group failed (see "V0 of ${group}"), run again on an idle machine`);
  return c;
}

/* ------------------------------------------------------------------ B1, B2 (with B3 and B4): small lost and back */

async function lossRuns(kind, x, refs, aSnd, aJoin, runs) {
  const res = [];
  for (let i = 0; i < runs; i++) {
    // at most 2 losses in 60 s, or the flap guard (3 in 60 s) would make the return 5 s by design; G.lastLoss is shared, so
    // it holds across B1 and B2 in one invocation
    const wait = 31_000 - (epoch() - G.lastLoss);
    if (wait > 0) await sleep(wait);
    await x.pump.waitFor(() => x.pump.status.smallShown, 30_000, 'small picture');
    await sleep(2000);
    const enc0 = x.pump.status.encoderLaunches;
    const join0 = x.join.launches;
    const nEv = x.pump.events.length;
    const cmdAt = epoch();
    if (kind === 'disconnect') stop(G.small);
    else await G.suspender.suspend(G.small.pid);
    G.lastLoss = epoch();
    const ev = await x.pump.waitFor(() => x.pump.events.slice(nEv).find((e) => e.ev === 'small_lost'), 30_000);
    const lastFrame = ev?.lastFrameAt ?? null;
    const alone = lastFrame === null ? null : await firstShowing(x.rd, refs, lastFrame, '');
    const c = { aloneMs: alone === null ? 30_000 : alone - lastFrame, cutMs: ev ? ev.at - lastFrame : null };
    await sleep(4000);
    c.gap = await gapAround(frameTimes(x.rd), cmdAt, epoch());
    // the small picture returns: a new publisher on the same path
    stop(G.small);
    await waitExit(G.small, 3000);
    const gone = epoch();
    while ((await pathReady('surau-cam2')) && epoch() - gone < 10_000) await sleep(40);
    const backAt = epoch();
    G.small = publish(G.films.small, 'surau-cam2');
    const ready = await waitPath('surau-cam2', 15_000);
    const both = await firstShowing(x.rd, refs, backAt, 'br');
    c.backMs = both === null ? 30_000 : both - ready;
    const firstFrame = x.pump.events.slice(nEv).find((e) => e.ev === 'small_first_frame' && e.at >= backAt);
    c.feederStartMs = firstFrame ? firstFrame.startedAt - ready : null;
    c.firstFrameMs = firstFrame ? firstFrame.at - ready : null;
    await sleep(1500);
    c.backGap = await gapAround(frameTimes(x.rd), backAt, epoch());
    c.snd = await gapAround(() => aSnd.times, cmdAt, epoch());
    c.joinSnd = await gapAround(() => aJoin.times, cmdAt, epoch());
    // where the longest sound gap fell, and whether this process itself was held up then
    const end = epoch();
    const where2 = (times) => {
      const g = worstGap(times, cmdAt, end);
      return { ms: Math.round(g.ms), after: g.at < backAt ? 'loss' : 'return', atMs: Math.round(g.at - (g.at < backAt ? cmdAt : backAt)), benchHeldMs: worstLag(g.at - g.ms - 20, g.at + 20) };
    };
    c.sndAt = where2(aSnd.times);
    c.joinSndAt = where2(aJoin.times);
    c.picAt = where2(x.rd.frames.map((f) => f.t));
    c.enc = x.pump.status.encoderLaunches - enc0;
    c.join = x.join.launches - join0;
    res.push(c);
    console.log(`  ${kind} run ${i + 1}: ${JSON.stringify(c, (k, v) => (typeof v === 'number' ? Math.round(v) : v))}`);
  }
  return res;
}

async function checkLoss(ids, runs) {
  // before the control, so that the control and the runs carry the same helpers
  if (ids.includes('B2')) G.suspender = await startSuspender();
  const base = await gate('B1+B2', [...ids, 'B3', 'B4']);
  if (!base.ok) return;
  const x = await chainUp();
  const aSnd = new AudReader('surau-snd');
  const aJoin = new AudReader('surau-pj');
  const all = [];
  try {
    await sleep(3000);
    x.pump.send('hide');
    await sleep(3000);
    const refs = meanRefs(x.rd, epoch() - 2000, epoch());
    x.pump.send('show');
    await sleep(2000);
    const both = refs && x.rd.frames.filter((f) => f.y < 200 && f.t > epoch() - 800);
    if (!refs || !both.length || both.filter((f) => where(f, refs) === 'br').length < both.length * 0.9) {
      for (const id of [...ids, 'B3', 'B4']) rec(id, 'not measured', 'the two pictures could not be told apart in the output (see the frame reader)');
      return;
    }
    for (const id of ids) {
      const kind = id === 'B1' ? 'disconnect' : 'stall';
      const res = await lossRuns(kind, x, refs, aSnd, aJoin, runs);
      all.push(...res);
      if (res.length === 0) { rec(id, 'not measured', 'no run was made'); continue; }
      const ok = res.every((c) => c.aloneMs <= 2000 && c.gap <= G.gapLimit && c.enc === 0 && c.join === 0);
      rec(id, ok ? 'pass' : 'fail', `${res.length} runs, small ${kind === 'stall' ? 'publisher suspended (silent stall)' : 'publisher ended (clean disconnect)'}: main alone after the last small frame at the frame clock, ms [${list(res.map((c) => c.aloneMs))}] (limit 2000); removed by the clock after [${list(res.map((c) => c.cutMs))}] ms; longest output gap [${list(res.map((c) => c.gap))}] ms (limit ${G.gapLimit}); encoder starts ${res.reduce((a, c) => a + c.enc, 0)}, join starts ${res.reduce((a, c) => a + c.join, 0)} (limit 0)`);
    }
  } finally {
    aSnd.stop();
    aJoin.stop();
    await chainDown(x);
  }
  if (all.length === 0) {
    for (const id of ['B3', 'B4']) rec(id, 'not measured', 'no loss and return run was made');
    return;
  }
  const sndMax = Math.max(...all.map((c) => c.snd));
  const joinMax = Math.max(...all.map((c) => c.joinSnd));
  const sndOk = sndMax <= 300 && joinMax <= 300 && sndMax <= base.snd + 100 && joinMax <= base.joinSnd + 100;
  rec('B3', sndOk ? 'pass' : 'fail', `during ${all.length} loss and return runs of ${ids.join('+')} (B5a not included): longest gap between sound chunks ${sndMax} ms on surau-snd, ${joinMax} ms joined (limit 300 and not more than 100 over the control's ${base.snd} and ${base.joinSnd} ms); worst per run, ms after the loss or return began and how long the bench process was held up then: surau-snd ${all.map((c) => `${c.sndAt.ms} at ${c.sndAt.after}+${c.sndAt.atMs} (bench ${c.sndAt.benchHeldMs})`).join('; ')}; joined ${all.map((c) => `${c.joinSndAt.ms} at ${c.joinSndAt.after}+${c.joinSndAt.atMs} (bench ${c.joinSndAt.benchHeldMs})`).join('; ')}; picture ${all.map((c) => `${c.picAt.ms} at ${c.picAt.after}+${c.picAt.atMs}`).join('; ')}`);
  const backOk = all.every((c) => c.backMs <= 3000 && c.backGap <= G.gapLimit && c.enc === 0 && c.join === 0);
  // a failure among fewer returns than the design asks for still fails; only a pass needs the full count
  const status = !backOk ? 'fail' : all.length < 20 ? 'not measured' : 'pass';
  rec('B4', status, `${all.length} returns${all.length < 20 && backOk ? ', fewer than the 20 the design asks for, so not a pass (run B1 and B2 with --runs 10 or more)' : ''} (design asks 20): both pictures after surau-cam2 ready, ms [${list(all.map((c) => c.backMs))}] (limit 3000; after ready, feeder B that delivered was started at [${list(all.map((c) => c.feederStartMs))}] ms and gave its first frame at [${list(all.map((c) => c.firstFrameMs))}] ms); longest output gap [${list(all.map((c) => c.backGap))}] ms (limit ${G.gapLimit}); encoder and join starts as in ${ids.join(' and ')}`);
}

/* ------------------------------------------------------------------ B5a: corner, hide, show */

async function checkB5a(runs) {
  if (!(await gate('B5a', ['B5a'])).ok) return;
  const x = await chainUp();
  try {
    await sleep(3000);
    x.pump.send('hide');
    await sleep(3000);
    const refs = meanRefs(x.rd, epoch() - 2000, epoch());
    x.pump.send('show');
    await sleep(2000);
    if (!refs || (await firstShowing(x.rd, refs, epoch() - 1000, 'br')) === null) {
      rec('B5a', 'not measured', 'the small picture could not be found in the output (see the frame reader)');
      return;
    }
    const corners = ['tl', 'tr', 'bl', 'br', 'tl', 'tr', 'bl', 'br'];
    const steps = corners.slice(0, Math.min(8, runs)).map((c) => ({ line: `corner ${c}`, want: c, kind: 'corner' }));
    let at = steps.at(-1).want;
    for (let i = 0; i < Math.min(4, runs); i++) steps.push({ line: 'hide', want: '', kind: 'hide' }, { line: 'show', want: at, kind: 'show' });
    const enc0 = x.pump.status.encoderLaunches;
    const join0 = x.join.launches;
    const res = [];
    for (const s of steps) {
      await sleep(2000);
      const t = epoch();
      x.pump.send(s.line);
      const seen = await firstShowing(x.rd, refs, t, s.want, 2);
      await sleep(1000);
      res.push({ ...s, ms: seen === null ? 30_000 : seen - t, gap: await gapAround(frameTimes(x.rd), t, t + 1000) });
      console.log(`  ${s.line}: visible ${Math.round(res.at(-1).ms)} ms, gap ${res.at(-1).gap} ms`);
    }
    const enc = x.pump.status.encoderLaunches - enc0;
    const jn = x.join.launches - join0;
    const ok = res.every((r) => r.ms <= 500 && r.gap <= G.gapLimit) && enc === 0 && jn === 0;
    const of = (k) => res.filter((r) => r.kind === k);
    rec('B5a', ok ? 'pass' : 'fail', `corner ${of('corner').length}, hide ${of('hide').length}, show ${of('show').length}: change visible at the output reader after the command, ms: corner [${list(of('corner').map((r) => r.ms))}], hide [${list(of('hide').map((r) => r.ms))}], show [${list(of('show').map((r) => r.ms))}] (limit 500, the reader's own delay included); longest output gap [${list(res.map((r) => r.gap))}] ms (limit ${G.gapLimit}); encoder starts ${enc}, join starts ${jn} (limit 0)`);
  } finally {
    await chainDown(x);
  }
}

/* ------------------------------------------------------------------ B8, B8b, B8c: load */

/** An ffmpeg that reads the joined output and reports its frame count (a stand-in viewer, or the relay's low step). */
function counting(args, log) {
  const c = start(G.F, ['-hide_banner', '-loglevel', 'warning', '-nostdin', '-progress', 'pipe:1', '-stats_period', '1', ...args, '-f', 'null', '-'], { stdout: 'pipe', log });
  c.count = 0;
  c.countAt = 0;
  c.flats = 0; // progress lines, since the last reset, whose count had not moved from the line before (about 1 s each)
  let buf = '';
  c.stdout.on('data', (d) => {
    buf += d.toString();
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const m = /^frame=\s*(\d+)/.exec(buf.slice(0, i));
      buf = buf.slice(i + 1);
      if (m) {
        const n = Number(m[1]);
        if (c.countAt && n === c.count) c.flats++;
        c.count = n;
        c.countAt = epoch();
      }
    }
  });
  return c;
}
const viewerArgs = () => [...(G.viewer === 'qsv' ? ['-hwaccel', 'qsv', '-c:v', 'h264_qsv'] : []), '-rtsp_transport', 'tcp', '-timeout', '5000000', '-i', rtsp('surau-pj'), '-map', '0:v:0', '-fps_mode', 'passthrough'];
/** The relay's own re-encode for quality low with h264_qsv (relay.ts), as in the version 1 bench. */
const lowArgs = () => ['-rtsp_transport', 'tcp', '-timeout', '5000000', '-i', rtsp('surau-pj'), '-vf', 'scale=-2:480', '-c:v', 'h264_qsv', '-b:v', '1000k', '-maxrate', '1000k', '-bufsize', '2000k', '-g', '50', '-pix_fmt', 'nv12', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2', '-fps_mode', 'passthrough'];

/** Busiest graphics-chip engine type in percent, every 10 s (as Task Manager adds it up). */
function gpuWatch() {
  const ps = `while($true){ try { $s = (Get-Counter '\\GPU Engine(*)\\Utilization Percentage' -ErrorAction Stop).CounterSamples; $m = ($s | Group-Object { ($_.InstanceName -split 'engtype_')[1] } | ForEach-Object { ($_.Group | Measure-Object CookedValue -Sum).Sum } | Measure-Object -Maximum).Maximum; [Console]::Out.WriteLine([int]$m) } catch {}; if(-not (Get-Process -Id ${process.pid} -ErrorAction SilentlyContinue)){break}; Start-Sleep -Seconds 9 }`;
  const c = start(POWERSHELL, ['-NoProfile', '-NonInteractive', '-Command', ps], { stdout: 'pipe', log: 'gpu.log' });
  const values = [];
  let buf = '';
  c.stdout.on('data', (d) => {
    buf += d.toString();
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const s = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (s && Number.isFinite(Number(s))) values.push(Number(s));
    }
  });
  return { values, stop: () => stop(c) };
}

/** Reads the installed Box's health (read only) once a second; ms per answer, a failure counts as 10000. */
function healthReader(url) {
  const times = [];
  let on = true;
  const done = (async () => {
    while (on) {
      const t = epoch();
      let ms;
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(10_000) });
        await r.arrayBuffer();
        ms = r.ok ? epoch() - t : 10_000;
      } catch {
        ms = 10_000;
      }
      times.push(ms);
      await sleep(Math.max(0, 1000 - (epoch() - t)));
    }
  })();
  return { times, stop: async () => { on = false; await done; } };
}
const p95 = (a) => [...a].sort((x, y) => x - y)[Math.max(0, Math.ceil(a.length * 0.95) - 1)] ?? NaN;

async function loadRun(id, secs, low) {
  const x = await chainUp({ reader: false });
  const viewer = counting(viewerArgs(), 'viewer.log');
  const lowLeg = low ? counting(lowArgs(), 'lowleg.log') : null;
  const gpu = gpuWatch();
  const totals = [];
  const mem = [];
  const each = [];
  let health = null;
  let sampler = null;
  let smallWatch = null;
  try {
    await sleep(Math.min(60_000, secs * 100) + 8000);
    if (!viewer.countAt || viewer.exited) throw new Error('the stand-in viewer counted no frame or ended (see viewer.log)');
    if (lowLeg && (!lowLeg.countAt || lowLeg.exited)) throw new Error('the low step counted no frame or ended (see lowleg.log)');
    const chainPids = () => { const p = x.pump.status.pids; return [p.pump, p.feederMain, p.feederSmall, p.encoder]; };
    const first = await nextSnapshot();
    const p0 = chainPids();
    const s0 = x.pump.status;
    const v0 = { n: viewer.count, at: viewer.countAt };
    const l0 = lowLeg && { n: lowLeg.count, at: lowLeg.countAt };
    const join0 = x.join.launches;
    gpu.values.length = 0;
    viewer.flats = 0;
    if (lowLeg) lowLeg.flats = 0;
    // seconds in which the small picture was not shown (it must stay in the output the whole run)
    let smallOff = 0;
    smallWatch = setInterval(() => { if (!x.pump.status?.smallShown) smallOff++; }, 1000);
    let prev = cpuSnap();
    sampler = setInterval(() => {
      const n = cpuSnap();
      totals.push(cpuPct(prev, n));
      prev = n;
      mem.push(chainPids().reduce((a, p) => a + (G.snap?.get(p)?.ws ?? 0), 0) / 1048576);
      each.push(chainPids().map((p) => [G.snap?.get(p)?.ws ?? 0, G.snap?.get(p)?.pb ?? 0]));
    }, 10_000);
    health = G.health ? healthReader(G.health) : null;
    const start0 = cpuSnap();
    await sleep(secs * 1000);
    clearInterval(sampler);
    clearInterval(smallWatch);
    const endAt = epoch();
    const totalMean = cpuPct(start0, cpuSnap());
    // The rate is taken to the END of the window, never to the counter's own last line: a counter that stopped (the
    // reader ended or hung) must not be read as a shorter, perfect run.
    const ended = [];
    const checkEnd = async (c, name) => {
      if (!c) return;
      if (c.exited) { ended.push(`${name} ended during the run`); return; }
      const t0 = epoch();
      while (c.countAt < endAt && !c.exited && epoch() - t0 < 3000) await sleep(50);
      if (c.exited) ended.push(`${name} ended during the run`);
      else if (c.countAt < endAt) ended.push(`${name} gave no count at the end of the run`);
    };
    await checkEnd(viewer, 'viewer');
    await checkEnd(lowLeg, 'low step');
    const last = await nextSnapshot();
    const s1 = x.pump.status;
    const wall = (last.at - first.at) / 1000;
    const cores = (pids) => pids.reduce((a, p) => a + Math.max(0, (last.m.get(p)?.cpuS ?? 0) - (first.m.get(p)?.cpuS ?? 0)), 0) / wall;
    const chain = cores(p0);
    const beside = cores([x.join.child?.pid, G.snd.pid]);
    // NaN (a fail) unless the counter was alive at the window end and the window is not empty
    const pctOf = (c, a) => (c.exited || c.countAt < endAt || c.countAt <= a.at ? NaN : r1((100 * (c.count - a.n)) / ((25 * (c.countAt - a.at)) / 1000)));
    const outPct = pctOf(viewer, v0);
    const lowPct = lowLeg ? pctOf(lowLeg, l0) : null;
    const perCent = (n) => r1((100 * n) / Math.max(1, s1.written - s0.written));
    const repPct = perCent(s1.repeatedMain - s0.repeatedMain);
    const latePct = perCent(s1.lateMain - s0.lateMain);
    const max = totals.length ? Math.max(...totals) : totalMean;
    const memFirst = mean(mem.slice(0, 3));
    const memLast = mean(mem.slice(-3));
    const growth = r1(memLast - memFirst);
    const memMax = mem.length ? Math.max(...mem) : NaN;
    const freeGB = r1(freemem() / 1073741824);
    // order of chainPids: frame clock, feeder main, feeder small, encoder
    const perProcess = ['frame clock', 'feeder main', 'feeder small', 'encoder'].map((n, i) => `${n} ${[0, 1].map((k) => Math.round(Math.max(0, ...each.map((e) => e[i][k])) / 1048576)).join('/')}`).join(', ');
    const gpuMean = gpu.values.length ? r1(mean(gpu.values)) : null;
    const enc = s1.encoderLaunches - s0.encoderLaunches;
    const jn = x.join.launches - join0;
    const samePids = chainPids().join() === p0.join();
    const box = G.machine === 'box3';
    const fails = [];
    for (const e of ended) fails.push(e);
    if (!(outPct >= 99)) fails.push('frames out');
    if (lowLeg && !(lowPct >= 99)) fails.push('low step frames');
    // a frozen output that later catches up still averages 99; a full progress second with no new frame does not
    if (viewer.flats > 0) fails.push(`output stalled (${viewer.flats} s at the stand-in viewer with no new frame)`);
    if (lowLeg && lowLeg.flats > 0) fails.push(`low step stalled (${lowLeg.flats} s with no new frame)`);
    if (smallOff > 3) fails.push(`small picture not shown for ${smallOff} s`);
    if (!(repPct <= 1)) fails.push('repeated main frames');
    if (!(totalMean <= (box ? 55 : 70))) fails.push('machine mean');
    if (!(max <= (box ? 75 : 85))) fails.push('machine 10 s sample');
    if (box && !(chain <= 1.2)) fails.push('chain cores');
    if (box && gpuMean !== null && !(gpuMean <= 80)) fails.push('graphics chip');
    if (!(memMax <= 500)) fails.push('chain memory');
    if (mem.length >= 6 && !(growth < 20)) fails.push('chain memory growth');
    if (box && !(freeGB >= 1.5)) fails.push('free memory');
    if (enc || jn || !samePids) fails.push('a process was started again');
    const unmeasured = box && gpuMean === null;
    rec(id, fails.length ? 'fail' : unmeasured ? 'not measured' : 'pass', `${secs} s, ${G.size}p, ${G.machine} limits${low ? ', with the relay low step' : ''}${fails.length ? `; FAILS: ${fails.join(', ')}` : ''}: frames out at the stand-in viewer (${G.viewer} decode) ${outPct}% (limit 99)${lowLeg ? `, at the low step ${lowPct}%` : ''}; repeated main frames ${repPct}% (limit 1, every repeat counts; for information, ${latePct}% with the main frame overdue by more than half a frame time), main frames skipped ${s1.skippedMain - s0.skippedMain}, late ticks ${s1.late - s0.late}, given up ${s1.givenUp - s0.givenUp}; machine total mean ${totalMean}% (limit ${box ? 55 : 70}), highest 10 s sample ${max}% (limit ${box ? 75 : 85}); chain (2 feeders, frame clock, encoder) ${Math.round(chain * 100) / 100} cores of ${cpus().length} (limit 1.2 on box3), join and sound ${Math.round(beside * 100) / 100}; chain memory ${Math.round(memMax)} MB max (limit 500; sum of working sets, shared pages counted in each process; per process working set/private bytes MB: ${perProcess}; feeders ${G.feeders}), change ${Number.isFinite(growth) ? growth : 'n/a'} MB (limit under 20); free memory ${freeGB} GB; graphics chip busiest engine mean ${gpuMean ?? 'not measured'}% (limit 80 on box3); encoder starts ${enc}, join starts ${jn}`);
    if (health) {
      await health.stop();
      const t = health.times;
      const during = { p95: Math.round(p95(t)), max: Math.round(Math.max(...t)) };
      const b = G.baseline;
      const ok = during.p95 < 300 && during.max <= 1000 && (!b || during.p95 <= b.p95 + 50);
      rec(id === 'B8' ? 'B8c' : `B8c of ${id}`, !b ? 'not measured' : ok ? 'pass' : 'fail', `GET health once a second during ${id}: ${t.length} answers, 95 in 100 under ${during.p95} ms (limit 300), slowest ${during.max} ms (limit 1000); before the bench started: ${b ? `95 in 100 under ${b.p95} ms, slowest ${b.max} ms (${b.n} answers)` : 'not read'}; "no worse" is taken as at most 50 ms over the earlier 95th value`);
    }
  } finally {
    clearInterval(sampler);
    clearInterval(smallWatch);
    await health?.stop();
    gpu.stop();
    stop(viewer);
    stop(lowLeg);
    await chainDown(x);
  }
}

/* ------------------------------------------------------------------ main */

function notAfter(v) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(v);
  if (!m) throw new Error('--not-after takes HH:MM');
  const d = new Date();
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  const ms = d.getTime() - Date.now();
  if (ms <= 0) throw new Error(`--not-after ${v} is already past, nothing started`);
  setTimeout(() => abort(`the time ${v} (--not-after) was reached`), ms).unref();
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  G.F = resolve(a.ffmpeg ?? join(BASE, 'tools', 'ffmpeg.exe'));
  G.mtxExe = resolve(a.mediamtx ?? join(BASE, 'tools', 'mediamtx.exe'));
  G.dir = resolve(a.scratch ?? join(BASE, 'scratch2'));
  G.size = Number(a['out-size'] ?? 1080);
  G.machine = a.machine ?? 'laptop';
  G.gapLimit = G.machine === 'box3' ? 300 : 200;
  G.v0Seconds = Number(a['v0-seconds'] ?? 60);
  G.viewer = a.viewer ?? 'qsv';
  G.feeders = a.feeders ?? 'lean';
  G.health = a.health ?? '';
  const only = (a.only ?? 'V0,B2,B5a,B8').split(',');
  const unknown = only.filter((id) => !IDS.includes(id));
  const runs = Number(a.runs ?? 10);
  const numbers = [['--runs', runs, 1], ['--v0-seconds', G.v0Seconds, 1], ['--b8-seconds', Number(a['b8-seconds'] ?? 1200), 1], ['--b8b-seconds', Number(a['b8b-seconds'] ?? 1200), 1], ['--health-baseline-seconds', Number(a['health-baseline-seconds'] ?? 300), 1]];
  const badNumber = numbers.find(([, v, min]) => !Number.isInteger(v) || v < min);
  // on the installed Box's machine a live can start at any time: the time limit is required there, and B8c needs the health url
  const need = (G.machine === 'box3' && !a['not-after'] ? '--not-after is required with --machine box3' : '') || (only.includes('B8c') && !a.health ? '--only B8c needs --health' : '') || (badNumber ? `${badNumber[0]} must be a whole number of at least ${badNumber[2]}` : '');
  if (need) {
    console.error(`usage: ${need}`);
    process.exit(2);
  }
  if (!existsSync(G.F) || !existsSync(G.mtxExe) || unknown.length || (G.size !== 1080 && G.size !== 720) || !['laptop', 'box3'].includes(G.machine) || !['qsv', 'sw'].includes(G.viewer) || !['lean', 'qsv'].includes(G.feeders)) {
    console.error(`usage: bench-pip2.mjs --ffmpeg <exe> --mediamtx <exe> [--only ${IDS.join(',')}] [--out-size 1080|720] [--machine laptop|box3]${unknown.length ? ` (unknown check: ${unknown.join(', ')})` : ''}`);
    process.exit(2);
  }
  mkdirSync(G.dir, { recursive: true });
  R.file = resolve(a.result ?? join(G.dir, 'bench-pip2-result.md'));
  loadResult();
  if (a['not-after']) notAfter(a['not-after']);
  G.pass = Array.from({ length: 24 }, () => ALNUM[randomInt(ALNUM.length)]).join('');
  process.on('exit', killAll);
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(s, () => abort('stopped by the operator'));
  process.on('uncaughtException', (e) => abort(`the bench failed: ${e.message}`));

  // before anything else: no live may be running
  startWatch();
  await nextSnapshot();

  const src = resolve(a.src ?? join(HERE, '..', '..', 'apps', 'box-server', 'src'));
  G.SC = await import(pathToFileURL(join(src, 'live', 'soloCombiner.ts')).href);
  if (G.health) {
    const secs = Number(a['health-baseline-seconds'] ?? 300);
    console.log(`reading the Box's health for ${secs} s before the bench starts`);
    const h = healthReader(G.health);
    await sleep(secs * 1000);
    await h.stop();
    G.baseline = h.times.length ? { n: h.times.length, p95: Math.round(p95(h.times)), max: Math.round(Math.max(...h.times)) } : null;
  }
  const idle = cpuSnap();
  await sleep(10_000);
  const idlePct = cpuPct(idle, cpuSnap());
  R.log.push(`- run ${new Date().toISOString()}: --only ${only.join(',')} --out-size ${G.size} --machine ${G.machine} --feeders ${G.feeders}${a.runs ? ` --runs ${a.runs}` : ''}; ${cpus().length} logical cores, ${cpus()[0]?.model?.trim()}; machine total before the bench ${idlePct}%`);
  G.films = await makeSources({ ffmpeg: G.F, dir: join(G.dir, 'films'), spawnFn: (exe, args) => start(exe, args, { log: 'films.log' }) });

  const asked = (id) => only.includes(id);
  const done = new Set();
  const guard = async (ids, fn) => {
    ids.forEach((id) => done.add(id));
    try {
      await fn();
    } catch (e) {
      for (const id of ids) rec(id, 'not measured', `the bench itself failed: ${String(e?.message ?? e).slice(0, 200)}`);
      // whatever the failed check left running; the rig and the watch stay. The small publisher goes too (a failed stall
      // check can leave it suspended) and is published again, so the next check starts from a live one.
      killTrees([...kids].filter((c) => ![G.watch, G.mtx, G.main, G.mic, G.snd].includes(c)));
      try {
        await waitExit(G.small, 3000);
        const gone = epoch();
        while ((await pathReady('surau-cam2')) && epoch() - gone < 10_000) await sleep(40);
        G.small = publish(G.films.small, 'surau-cam2');
        await waitPath('surau-cam2', 15_000);
      } catch (e2) {
        console.error(`the small publisher could not be started again: ${e2.message}`);
      }
    }
  };
  try {
    await rigUp();
    for (const id of only) if (NOT_IMPLEMENTED.includes(id)) rec(id, 'not run', 'not implemented in this script yet');
    const loss = ['B1', 'B2'].filter(asked);
    // B3 and B4 come out of the loss runs
    if (!loss.length && (asked('B3') || asked('B4'))) loss.push('B2');
    // B3 and B4 are recorded with the loss checks, so a failed one never leaves their old pass lines standing
    if (loss.length) await guard([...loss, 'B3', 'B4'], () => checkLoss(loss, runs));
    if (asked('B5a')) await guard(['B5a'], () => checkB5a(runs));
    for (const [id, secs, low] of [['B8', Number(a['b8-seconds'] ?? 1200), false], ['B8b', Number(a['b8b-seconds'] ?? 1200), true]]) {
      if (asked(id) || (id === 'B8' && asked('B8c'))) {
        await guard([id], async () => { if ((await gate(id, [id])).ok) await loadRun(id, secs, low); });
      }
    }
    if (done.size === 0 && asked('V0')) await guard(['V0'], () => control('alone'));
  } finally {
    G.finishing = true;
    killAll();
    writeResult();
  }
  console.log(`result: ${R.file}`);
  process.exit(G.bad ? 1 : 0);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
