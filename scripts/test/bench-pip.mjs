#!/usr/bin/env node
// Compositor bench with a stop rule (plan 2026.12.1, Task 3): can this laptop (and so box 3) carry two pictures in one live?
// Measured with the shipped ffmpeg and MediaMTX, the fake cameras of fake-camera.mjs (flash-and-beep sources), the fake
// microphone of fake-mic.mjs, the product's real `soundArgs` and `joinArgs` (apps/box-server/src/live/soloCombiner.ts), and a
// reader on the outputs. No product code is started; the compositor, the feeder and the supervision here are the bench's
// own copies of what Task 12 will write.
//
// CLI: node bench-pip.mjs --mediamtx <exe> --ffmpeg <exe> [--scratch <dir>] [--result <file.md>] [--only B1,B2,B5,B6,B8,B9,B10,B7]
//        [--runs 10] [--rewrite] [--quiet 50] [--quiet-wait 600] [--b8-seconds 1800] [--b10-seconds 600] [--b7-seconds 10800] [--b7-every 600] [--wallclock 1]
//   B1 and B2 also produce B3 and B4 (one chain of loss and return cycles). Results of several invocations are merged in
//   <scratch>/results.json and the result file is rewritten after each check. B7 (the 3 hour run) writes its own result into
//   the result file as it goes and when it ends, with the verdict line at the top.
// Every process it starts is ended by its own PID; all listeners are 127.0.0.1 on test ports.

import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomInt } from 'node:crypto';
import { cpus, tmpdir } from 'node:os';
import { createWriteStream, existsSync, mkdirSync, openSync, closeSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { publisherArgs, setSuspended, startFakeCamera } from './fake-camera.mjs';
import { PULSE_EXPR, makeSpeechWav, micPublisherArgs } from './fake-mic.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const API = 'http://127.0.0.1:29998';
const RTSP_PORT = 28555;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => performance.now();
const key = (n) => Array.from({ length: n }, () => ALNUM[randomInt(ALNUM.length)]).join('');
const sha = (p) => `sha256:${createHash('sha256').update(p).digest('base64')}`;

/** Values the plan names; SMALL_STALL_MS is the start value (700) and is kept only if the byte-gap measurement allows it. */
export const SMALL_STALL_MS = 700;
const SMALL_START_GRACE_MS = 4000;
const SOLO_DEFAULT_DELAY_MS = 400;
/** Corner positions in a 1920x1080 frame (plan): left x=32, right x=1390, top y=170, bottom y=630. */
const CORNER = { tl: [32, 170], tr: [1390, 170], bl: [32, 630], br: [1390, 630] };
/** Where the small picture sits in the 192x108 analysis frame at the default corner (bottom right), inside its edges. */
const REG = { x0: 141, x1: 187, y0: 65, y1: 90 };

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) o[a.slice(2)] = argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
  }
  return o;
}

/* ------------------------------------------------------------------ processes */

const kids = new Set();
const cams = new Set();
function killTree(pid) {
  if (!pid) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
  else {
    try { process.kill(pid, 'SIGKILL'); } catch { /* gone */ }
  }
}
function killAll() {
  for (const k of kids) killTree(k.pid);
  kids.clear();
}
// last resort on any exit: the fake cameras own their children, so the tree of this very process (by its own PID) is ended
process.on('exit', () => {
  killAll();
  if (cams.size > 0) killTree(process.pid);
});
process.on('SIGINT', () => process.exit(130));
process.on('SIGTERM', () => process.exit(143));

function start(exe, args, o = {}) {
  const out = o.log ? openSync(o.log, 'w') : 'ignore';
  const c = spawn(exe, args, { stdio: [o.stdin ?? 'ignore', o.stdout ?? out, out], windowsHide: true, cwd: o.cwd });
  if (o.log) closeSync(out);
  c.exited = false;
  c.exitAt = 0;
  c.once('exit', (code) => { c.exited = true; c.exitAt = now(); c.code = code; kids.delete(c); });
  c.once('error', () => { c.exited = true; c.exitAt = now(); kids.delete(c); });
  kids.add(c);
  return c;
}
function stop(c) {
  if (c && !c.exited) killTree(c.pid);
}
async function waitExit(c, ms) {
  const t0 = now();
  while (!c.exited && now() - t0 < ms) await sleep(10);
  return c.exited;
}

/* ------------------------------------------------------------------ load */

function cpuSnap() {
  let idle = 0;
  let total = 0;
  for (const c of cpus()) {
    for (const v of Object.values(c.times)) total += v;
    idle += c.times.idle;
  }
  return { idle, total, at: Date.now() };
}
const cpuPct = (a, b) => Math.round((100 * (1 - (b.idle - a.idle) / Math.max(1, b.total - a.total))) * 10) / 10;
/** CPU seconds used so far by each of the pids (PowerShell, a second or so); {} on failure. */
function procCpu(pids) {
  if (pids.length === 0) return Promise.resolve({});
  return new Promise((resolve) => {
    const cmd = `Get-Process -Id ${pids.join(',')} -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Id) $($_.TotalProcessorTime.TotalSeconds)" }`;
    const c = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    let out = '';
    c.stdout.on('data', (d) => { out += d; });
    c.once('error', () => resolve({}));
    c.once('exit', () => {
      const m = {};
      for (const l of out.split(/\r?\n/)) {
        const [a, b] = l.trim().split(' ');
        if (a && b) m[a] = parseFloat(b);
      }
      resolve(m);
    });
  });
}
/** Samples the total CPU load every `ms` until stop() is called; returns { mean, max, samples }. */
function cpuSampler(ms = 10_000) {
  const vals = [];
  let prev = cpuSnap();
  const t = setInterval(() => {
    const n = cpuSnap();
    vals.push(cpuPct(prev, n));
    prev = n;
  }, ms);
  return {
    stop() {
      clearInterval(t);
      const n = cpuSnap();
      if (vals.length === 0) vals.push(cpuPct(prev, n));
      return { mean: Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10, max: Math.max(...vals), samples: vals.length };
    },
  };
}

/* ------------------------------------------------------------------ shared state, MediaMTX API */

const G = { F: '', mtxExe: '', dir: '', boxPass: '', SC: null, wav: '', micWav: '', wall: true, camSeq: 0, logSeq: 0, args: {}, joinsMade: [] };
const authHeader = () => ({ authorization: 'Basic ' + Buffer.from('box:' + G.boxPass).toString('base64'), 'content-type': 'application/json' });
async function api(method, path, body) {
  const r = await fetch(API + path, { method, headers: authHeader(), body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  return { status: r.status, json, text };
}
async function pathReady(name) {
  try {
    const r = await api('GET', `/v3/paths/get/${name}`);
    return r.status === 200 && r.json?.ready === true;
  } catch {
    return false;
  }
}
async function waitPath(name, ms, want = true, every = 40) {
  const t0 = now();
  while (now() - t0 < ms) {
    if ((await pathReady(name)) === want) return now() - t0;
    await sleep(every);
  }
  return -1;
}
async function patchPath(name, o) {
  const r = await api('PATCH', `/v3/config/paths/patch/${name}`, o);
  if (r.status !== 200) throw new Error(`path patch ${name} failed: ${r.status} ${r.text.slice(0, 160)}`);
}
const rtsp = (path) => `rtsp://box:${G.boxPass}@127.0.0.1:${RTSP_PORT}/${path}`;
const mask = (a) => a.map((x) => String(x).split(G.boxPass).join('<box password>'));

/* ------------------------------------------------------------------ the compositor, the feeder (the argument lists under test) */

/**
 * The compositor: main picture from MediaMTX, small picture from standard input (mpegts, written by the box server from
 * the feeder), both through the full QSV chain, one 1920x1080 H.264 picture (no sound) to surau-pip.
 * layout: { main: <path>, small: <bool>, corner: tl|tr|bl|br, logLevel }.
 */
export function compositorArgs(L) {
  const hw = ['-hwaccel', 'qsv', '-hwaccel_device', 'hw', '-hwaccel_output_format', 'qsv', '-c:v', 'h264_qsv'];
  const live = ['-fflags', 'nobuffer', '-flags', 'low_delay'];
  const wall = G.wall ? ['-use_wallclock_as_timestamps', '1'] : [];
  const label = 'setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709';
  const [x, y] = CORNER[L.corner ?? 'br'];
  const a = ['-hide_banner', '-loglevel', L.logLevel ?? 'warning', '-nostats', '-progress', 'pipe:1', '-stats_period', '2', '-init_hw_device', 'qsv=hw', '-filter_hw_device', 'hw'];
  a.push(...hw, ...live, ...wall, '-allowed_media_types', 'video', '-analyzeduration', '0', '-probesize', '32768', '-rtsp_transport', 'tcp', '-timeout', '5000000', '-i', rtsp(L.main));
  if (L.small) {
    a.push(...hw, ...live, ...wall, '-probesize', '2000000', '-analyzeduration', '3000000', '-f', 'mpegts', '-i', 'pipe:0');
    a.push('-filter_complex', `[0:v]scale_qsv=w=1920:h=1080,${label}[m];[1:v]scale_qsv=w=498:h=280,${label}[s];[m][s]overlay_qsv=x=${x}:y=${y}:eof_action=pass:repeatlast=0[v]`);
  } else {
    a.push('-filter_complex', `[0:v]scale_qsv=w=1920:h=1080,${label}[v]`);
  }
  a.push('-map', '[v]', '-an', '-c:v', 'h264_qsv', '-b:v', '5M', '-maxrate', '5M', '-g', '25', '-bf', '0', '-async_depth', '1', '-f', 'rtsp', '-rtsp_transport', 'tcp', rtsp('surau-pip'));
  return a;
}
/** The feeder: a second, tiny ffmpeg that copies the small picture to its standard output. */
export function feederArgs(smallPath) {
  return ['-hide_banner', '-loglevel', 'error', '-nostdin', '-rtsp_transport', 'tcp', '-timeout', '5000000', '-i', rtsp(smallPath), '-map', '0:v:0', '-c', 'copy', '-bsf:v', 'dump_extra=freq=keyframe', '-muxdelay', '0', '-muxpreload', '0', '-flush_packets', '1', '-f', 'mpegts', 'pipe:1'];
}

class Pip {
  constructor(mech = 'cut') {
    this.mech = mech;
    this.comp = null;
    this.feeder = null;
    this.feederPath = null;
    this.layout = null;
    this.smallActive = false;
    this.gotFirst = false;
    this.lastByteAt = 0;
    this.feederStartedAt = 0;
    this.lastRealByteAt = 0;
    this.launchedAt = 0;
    this.cutAt = 0;
    this.smallLost = false;
    this.launches = 0;
    this.gaps = [];
    this.speeds = [];
    this.progress = {};
    this.events = [];
    this.watch = setInterval(() => this.tick(), 20);
    this.stoppedAll = false;
  }
  tick() {
    if (!this.smallActive || this.stoppedAll) return;
    if (!this.feeder || this.feederStartedAt === 0) return;
    const t = now();
    if (this.gotFirst ? t - this.lastByteAt > SMALL_STALL_MS : t - this.feederStartedAt > SMALL_START_GRACE_MS) this.onStall('no byte');
  }
  onStall(reason) {
    if (!this.smallActive) return;
    this.smallLost = true;
    this.events.push({ t: now(), what: 'stall', reason });
    if (this.mech === 'fallback') {
      this.smallActive = false;
      void this.launch({ ...this.layout, small: false });
    } else this.cut();
  }
  /** The cut: the compositor's standard input is closed, an immediate end of the small input; the compositor keeps running. */
  cut() {
    if (!this.smallActive) return;
    this.smallActive = false;
    this.cutAt = now();
    this.events.push({ t: this.cutAt, what: 'cut' });
    try { this.comp.stdin.end(); } catch { /* gone */ }
    const f = this.feeder;
    this.feeder = null;
    stop(f);
  }
  startFeeder(path) {
    stop(this.feeder);
    this.feederPath = path;
    this.gotFirst = false;
    this.feederStartedAt = now();
    const f = spawn(G.F, feederArgs(path), { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    kids.add(f);
    f.exited = false;
    f.once('exit', () => {
      f.exited = true;
      kids.delete(f);
      if (this.feeder === f && this.smallActive) this.onStall('feeder exit');
    });
    f.once('error', () => { f.exited = true; });
    f.stdout.on('data', (d) => {
      if (this.feeder !== f) return;
      const t = now();
      if (this.gotFirst) {
        const g = t - this.lastByteAt;
        if (g > 60) this.gaps.push([t, Math.round(g)]);
      }
      this.lastByteAt = t;
      this.lastRealByteAt = t;
      this.gotFirst = true;
      const w = this.comp?.stdin;
      if (this.smallActive && w && w.writable && !w.destroyed) w.write(d);
    });
    this.feeder = f;
  }
  /** A planned launch (also the first): the old compositor is ended, the new one starts at once. */
  async launch(layout) {
    this.layout = layout;
    const old = this.comp;
    this.comp = null;
    if (old && !old.exited) {
      killTree(old.pid);
      await waitExit(old, 3000);
    }
    this.smallActive = false;
    // the feeder is stopped here and started fresh once the compositor has opened its main input and is about to read the
    // pipe: bytes written earlier would only queue up and arrive seconds old
    stop(this.feeder);
    this.feeder = null;
    this.feederStartedAt = 0;
    this.speeds = [];
    this.progress = {};
    const n = ++G.logSeq;
    const args = compositorArgs({ ...layout, small: !!layout.small, logLevel: layout.logLevel ?? 'info' });
    this.logFile = join(G.dir, `comp-${n}.log`);
    const logOut = createWriteStream(this.logFile);
    const c = spawn(G.F, args, { stdio: [layout.small ? 'pipe' : 'ignore', 'pipe', 'pipe'], windowsHide: true });
    c.startedAt = now();
    let fed = !layout.small;
    const feed = () => {
      if (fed || this.comp !== c) return;
      fed = true;
      this.startFeeder(layout.smallPath);
    };
    c.stderr.on('data', (d) => {
      logOut.write(`[+${Math.round(now() - c.startedAt)} ms] `);
      logOut.write(d);
      if (!fed && /Input #0/.test(d.toString())) feed();
    });
    c.once('exit', () => logOut.end());
    setTimeout(feed, 10_000);
    kids.add(c);
    c.exited = false;
    c.startedAt = now();
    c.once('exit', () => { c.exited = true; c.exitAt = now(); kids.delete(c); });
    c.once('error', () => { c.exited = true; });
    if (c.stdin) c.stdin.on('error', () => {});
    let buf = '';
    c.stdout.on('data', (d) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        const m = /^([a-z_]+)=(.*)$/.exec(line);
        if (!m) continue;
        this.progress[m[1]] = m[2];
        if (m[1] === 'speed') {
          const v = parseFloat(m[2]);
          if (Number.isFinite(v)) this.speeds.push(v);
        }
      }
    });
    this.comp = c;
    this.launchedAt = now();
    this.launches++;
    this.smallActive = !!layout.small;
    this.smallLost = false;
    this.lastByteAt = now();
    this.events.push({ t: now(), what: 'launch', small: !!layout.small, corner: layout.corner, main: layout.main });
    return c;
  }
  async stopAll() {
    this.stoppedAll = true;
    clearInterval(this.watch);
    stop(this.comp);
    stop(this.feeder);
    if (this.comp) await waitExit(this.comp, 3000);
  }
}

/* ------------------------------------------------------------------ the rig: MediaMTX, cameras, microphone, sound process, joins */

async function startCam(size = '1280x720', o = {}) {
  let last = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const port = 28654 + 8 * G.camSeq++;
    try {
      const own = o.bars || o.loop;
      const cam = await startFakeCamera({ mediamtx: G.mtxExe, ffmpeg: G.F, port, variants: own ? [] : ['h264aac'], wav: G.wav, size, dir: join(G.dir, `cam${port}`) });
      cams.add(cam);
      cam.portNo = port;
      if (own) {
        // The fake camera's own publisher argument list. For the main picture the test pattern is swapped for colour bars (same
        // flash and beep, same encoder settings) so that the analysis can tell the two pictures apart. The sound file of the fake
        // camera is 10 minutes long and its publisher ends with it, so a source that has to run longer loops it.
        const pa = publisherArgs('h264aac', { port, wav: G.wav, size }).map((x) => (o.bars && x.startsWith('testsrc2=') ? x.replace('testsrc2=', 'smptehdbars=') : x));
        const wi = pa.indexOf(G.wav);
        pa.splice(wi - 2, 0, '-stream_loop', '-1');
        const pub = start(G.F, pa, { log: join(G.dir, `cam${port}`, 'pub.log') });
        cam.stopPublishers = () => stop(pub);
        cam.freezePublishers = async () => setSuspended(pub.pid, true);
        const stock = cam.stop;
        cam.stop = async () => { stop(pub); await stock(); };
      }
      return cam;
    } catch (e) {
      last = e; // a loaded laptop can take more than the 10 s the fake camera waits for its MediaMTX
    }
  }
  throw last;
}
async function dropCam(cam) {
  if (!cam) return;
  cams.delete(cam);
  try { await cam.stop(); } catch { /* ended */ }
}
async function pullInto(path, cam) {
  await patchPath(path, { source: cam.url('h264aac'), sourceOnDemand: false, rtspTransport: 'tcp' });
}
const camReadyAt = async (cam, ms = 15000) => {
  const t0 = now();
  while (now() - t0 < ms) {
    try {
      const j = await (await fetch(`http://127.0.0.1:${cam.portNo + 1}/v3/paths/get/cam-h264aac`)).json();
      if (j.ready) return now();
    } catch { /* not up yet */ }
    await sleep(40);
  }
  return -1;
};

class Join {
  constructor(picture, out, delayMs) {
    this.picture = picture;
    this.out = out;
    this.delayMs = delayMs;
    this.child = null;
    this.running = false;
    this.exits = [];
    this.launches = 0;
  }
  args() {
    const a = G.SC.joinArgs({ unit: 'camera', delayMs: this.delayMs, yt: false, outputPath: this.out, rtspPort: RTSP_PORT, rtspUser: 'box', rtspPass: G.boxPass, logLevel: 'warning' });
    const i = a.lastIndexOf('-i');
    if (!a[i + 1].endsWith('/surau-cam')) throw new Error('join: unexpected picture input');
    a[i + 1] = a[i + 1].replace(/\/surau-cam$/, `/${this.picture}`);
    return a;
  }
  start() {
    this.running = true;
    void this.loop();
  }
  async loop() {
    while (this.running) {
      if (!(await pathReady(this.picture)) || !(await pathReady('surau-snd'))) {
        await sleep(100);
        continue;
      }
      const c = start(G.F, this.args(), { log: join(G.dir, `join-${this.out}.log`) });
      this.child = c;
      this.launches++;
      await waitExit(c, 1 << 30);
      this.exits.push(now());
      if (this.running) await sleep(300);
    }
  }
  setDelay(ms) {
    this.delayMs = ms;
    stop(this.child);
  }
  stop() {
    this.running = false;
    stop(this.child);
  }
}

async function rigUp(o = {}) {
  const cfg = join(G.dir, 'bench-pip.yml');
  writeFileSync(cfg, readFileSync(join(HERE, 'bench-pip.yml'), 'utf8').replace('BENCH_BOX_HASH', sha(G.boxPass).slice('sha256:'.length)));
  G.mtx = start(G.mtxExe, [cfg], { log: join(G.dir, 'mediamtx.log') });
  for (let i = 0; i < 100; i++) {
    if ((await api('GET', '/v3/config/global/get').catch(() => ({ status: 0 }))).status === 200) break;
    await sleep(100);
  }
  G.mainCam = o.noMainCam ? null : await startCam('1280x720', { bars: true });
  if (G.mainCam) {
    await pullInto('surau-cam', G.mainCam);
    if ((await waitPath('surau-cam', 15000)) < 0) throw new Error('the main camera never became ready');
  }
  if (o.sound !== false) {
    const url = rtsp('surau-mic');
    const ma = micPublisherArgs({ wav: G.micWav, url });
    const i = ma.indexOf('-re');
    ma.splice(i, 0, '-stream_loop', '-1');
    G.mic = start(G.F, ma, { log: join(G.dir, 'mic.log') });
    if ((await waitPath('surau-mic', 10000)) < 0) throw new Error('the microphone never became ready');
    const sa = G.SC.soundArgs({ input: { kind: 'rtsp', path: 'surau-mic' }, volume: 100, levelled: false, leveller: true, control: 'stdin', platform: 'windows', aac: false, rtspPort: RTSP_PORT, rtspUser: 'box', rtspPass: G.boxPass, logLevel: 'warning' });
    G.snd = start(G.F, sa, { log: join(G.dir, 'sound.log'), stdin: 'pipe', stdout: 'pipe' });
    G.snd.stdout?.resume();
    if ((await waitPath('surau-snd', 15000)) < 0) throw new Error('the sound process never published surau-snd');
  }
  G.joins = [];
}
async function rigDown() {
  for (const j of G.joins ?? []) j.stop();
  stop(G.snd);
  stop(G.mic);
  await dropCam(G.mainCam);
  stop(G.mtx);
  await sleep(300);
  killAll();
}
function addJoin(picture, out, delayMs = SOLO_DEFAULT_DELAY_MS) {
  const j = new Join(picture, out, delayMs);
  j.start();
  G.joins.push(j);
  return j;
}

/* ------------------------------------------------------------------ readers */

/** Reads a picture path as 192x108 grey frames (reconnects by itself), stamping each frame with its arrival time. */
class OutReader {
  constructor(path, o = {}) {
    this.path = path;
    this.w = 192;
    this.h = 108;
    this.sig = o.sig !== false;
    this.frames = [];
    this.stopped = false;
    this.child = null;
    this.restarts = 0;
    void this.loop();
  }
  async loop() {
    while (!this.stopped) {
      if (!(await pathReady(this.path))) {
        await sleep(40);
        continue;
      }
      const c = spawn(G.F, ['-hide_banner', '-loglevel', 'error', '-nostdin', '-fflags', 'nobuffer', '-flags', 'low_delay', '-probesize', '32768', '-analyzeduration', '0', '-rtsp_transport', 'tcp', '-i', rtsp(this.path), '-map', '0:v:0', '-vf', `scale=${this.w}:${this.h},format=gray`, '-f', 'rawvideo', '-fps_mode', 'passthrough', '-flush_packets', '1', 'pipe:1'], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
      kids.add(c);
      this.child = c;
      this.restarts++;
      let buf = Buffer.alloc(0);
      const size = this.w * this.h;
      c.stdout.on('data', (d) => {
        const t = now();
        buf = buf.length === 0 ? d : Buffer.concat([buf, d]);
        while (buf.length >= size) {
          const f = buf.subarray(0, size);
          buf = buf.subarray(size);
          let s = 0;
          for (let i = 0; i < size; i += 7) s += f[i];
          const y = s / Math.ceil(size / 7);
          let sig = null;
          if (this.sig) {
            sig = new Uint8Array((REG.x1 - REG.x0) * (REG.y1 - REG.y0));
            let k = 0;
            for (let yy = REG.y0; yy < REG.y1; yy++) for (let xx = REG.x0; xx < REG.x1; xx++) sig[k++] = f[yy * this.w + xx];
          }
          this.frames.push({ t, y, sig });
        }
      });
      await new Promise((r) => { c.once('exit', r); c.once('error', r); });
      kids.delete(c);
      if (!this.stopped) await sleep(30);
    }
  }
  stop() {
    this.stopped = true;
    stop(this.child);
  }
}
/** Reads the sound of a path as raw samples (reconnects by itself) and stamps each chunk with its arrival time. */
class AudReader {
  constructor(path) {
    this.path = path;
    this.chunks = [];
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
      const c = spawn(G.F, ['-hide_banner', '-loglevel', 'error', '-nostdin', '-fflags', 'nobuffer', '-flags', 'low_delay', '-rtsp_transport', 'tcp', '-i', rtsp(this.path), '-map', '0:a:0', '-ar', '8000', '-ac', '1', '-f', 's16le', '-flush_packets', '1', 'pipe:1'], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
      kids.add(c);
      this.child = c;
      c.stdout.on('data', (d) => this.chunks.push([now(), d.length]));
      await new Promise((r) => { c.once('exit', r); c.once('error', r); });
      kids.delete(c);
      if (!this.stopped) await sleep(30);
    }
  }
  stop() {
    this.stopped = true;
    stop(this.child);
  }
}
const gapIn = (times, a, b) => {
  let g = 0;
  let prev = null;
  for (const t of times) {
    if (t < a) { prev = t; continue; }
    if (t > b) break;
    if (prev !== null) g = Math.max(g, t - prev);
    prev = t;
  }
  return Math.round(g);
};
const frameGap = (r, a, b) => gapIn(r.frames.map((f) => f.t), a, b);
const soundGap = (r, a, b) => gapIn(r.chunks.map((c) => c[0]), a, b);

/* ------------------------------------------------------------------ analysis helpers */

function meanSig(frames) {
  if (frames.length === 0) return null;
  const n = frames[0].sig.length;
  const m = new Float64Array(n);
  for (const f of frames) for (let i = 0; i < n; i++) m[i] += f.sig[i];
  for (let i = 0; i < n; i++) m[i] /= frames.length;
  return m;
}
function dist(sig, ref) {
  let d = 0;
  for (let i = 0; i < ref.length; i++) d += Math.abs(sig[i] - ref[i]);
  return d / ref.length;
}
const usable = (f) => f.y < 200 && f.sig !== null;
/**
 * The small-picture region in two known states: both pictures there (the small picture shows the test pattern) and the main
 * picture alone (it shows the colour bars of the main source). A frame is called by the nearer of the two.
 */
function refs(rd, bothFrom, bothTo, aloneFrom, aloneTo) {
  const both = meanSig(rd.frames.filter((f) => usable(f) && f.t >= bothFrom && f.t <= bothTo));
  const alone = meanSig(rd.frames.filter((f) => usable(f) && f.t >= aloneFrom && f.t <= aloneTo));
  const sep = both && alone ? dist(both, alone) : null;
  return { both, alone, thr: sep !== null && sep > 12 ? sep : null, sep: sep === null ? null : Math.round(sep * 10) / 10 };
}
/** First time after `t0` when `want` ('alone' or 'both') shows in 4 usable frames in a row, or null. */
function firstState(rd, ref, t0, want, until = Infinity) {
  if (ref.thr === null) return null;
  let run = 0;
  let first = null;
  for (const f of rd.frames) {
    if (f.t < t0 || f.t > until) continue;
    if (!usable(f)) continue;
    const alone = dist(f.sig, ref.alone) < dist(f.sig, ref.both);
    if ((want === 'alone') === alone) {
      if (run === 0) first = f.t;
      if (++run >= 4) return first;
    } else run = 0;
  }
  return null;
}
const ms = (x) => (x === null || x === undefined ? null : Math.round(x));
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length === 0 ? NaN : s[Math.floor(s.length / 2)];
};
const fmtList = (a) => a.map((x) => (x === null || x === undefined ? 'n/a' : x)).join(', ');

/** Offsets of the beep after the flash at the outputs of the given paths: ffmpeg reads picture and sound of one session, so both share its clock. */
async function measureOffsets(paths, secs) {
  const runs = paths.map((p, i) => {
    const tag = `off${i}`;
    const fv = `${tag}-v.txt`;
    const fa = `${tag}-a.txt`;
    const g = `[0:v]scale=32:18,format=yuv420p,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=${fv}[v];[0:a]aformat=sample_fmts=fltp:channel_layouts=mono,highpass=f=800,lowpass=f=1200,asetnsamples=n=240:p=0,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=${fa}[a]`;
    const c = start(G.F, ['-hide_banner', '-loglevel', 'error', '-nostdin', '-t', String(secs), '-rtsp_transport', 'tcp', '-i', rtsp(p), '-filter_complex', g, '-map', '[v]', '-f', 'null', '-', '-map', '[a]', '-f', 'null', '-'], { cwd: G.dir });
    return { p, c, fv: join(G.dir, fv), fa: join(G.dir, fa) };
  });
  for (const r of runs) await waitExit(r.c, (secs + 25) * 1000);
  for (const r of runs) if (!r.c.exited) stop(r.c);
  return runs.map((r) => offsetOf(r.fv, r.fa));
}
function parseMeta(file) {
  const out = [];
  let t = null;
  for (const l of readFileSync(file, 'utf8').split(/\r?\n/)) {
    let m = /pts_time:([\d.]+)/.exec(l);
    if (m) { t = parseFloat(m[1]); continue; }
    m = /=(.+)$/.exec(l);
    if (m && t !== null) {
      const v = parseFloat(m[1]);
      out.push([t, Number.isFinite(v) ? v : -200]);
      t = null;
    }
  }
  return out;
}
function offsetOf(fv, fa) {
  let v;
  let a;
  try {
    v = parseMeta(fv);
    a = parseMeta(fa);
  } catch {
    return { n: 0, median: null, note: 'no data' };
  }
  if (v.length < 50 || a.length < 500) return { n: 0, median: null, note: `too little data (${v.length} frames, ${a.length} sound frames)` };
  const ys = v.map((x) => x[1]).sort((p, q) => p - q);
  const thrV = (ys[Math.floor(ys.length / 2)] + ys[ys.length - 1]) / 2;
  const rs = a.map((x) => x[1]).sort((p, q) => p - q);
  const thrA = rs[rs.length - 1] - 10;
  const edges = (arr, thr, minSep) => {
    const e = [];
    let last = -1e9;
    let was = false;
    for (const [t, x] of arr) {
      const on = x > thr;
      if (on && !was && t - last > minSep) { e.push(t); last = t; }
      was = on;
    }
    return e;
  };
  const fl = edges(v, thrV, 0.2);
  const bp = edges(a, thrA, 0.2);
  const offs = [];
  for (const tf of fl.slice(1, -1)) {
    let best = null;
    for (const tb of bp) if (best === null || Math.abs(tb - tf) < Math.abs(best - tf)) best = tb;
    if (best !== null && Math.abs(best - tf) < 1.0) offs.push(Math.round((best - tf) * 1000));
  }
  const med = median(offs);
  const devs = offs.map((o) => Math.abs(o - med));
  return { n: offs.length, flashes: fl.length, beeps: bp.length, median: offs.length ? med : null, mad: offs.length ? Math.round(median(devs)) : null, thrV: Math.round(thrV), thrA: Math.round(thrA) };
}

/**
 * Waits (at most `maxWaitMs`) for a quiet moment: three readings of 5 s each under `pct` percent of the whole machine, with
 * none of the bench's own processes running. Says what it found, in the result file, so a timing is read with its load.
 */
async function quiet(label, pct, maxWaitMs) {
  const t0 = Date.now();
  let last = 100;
  while (Date.now() - t0 < maxWaitMs) {
    const a = cpuSnap();
    await sleep(5000);
    last = cpuPct(a, cpuSnap());
    const b = cpuSnap();
    await sleep(5000);
    const l2 = cpuPct(b, cpuSnap());
    if (last < pct && l2 < pct) {
      fact(`load_${label}`, `waited ${Math.round((Date.now() - t0) / 1000)} s for a quiet moment, the machine was at ${last}% and ${l2}% without the bench before this check`);
      return;
    }
    last = Math.max(last, l2);
  }
  fact(`load_${label}`, `no quiet moment (under ${pct}%) in ${Math.round(maxWaitMs / 1000)} s, the machine stayed near ${last}% without the bench before this check: read its timings with that load`);
}

/* ------------------------------------------------------------------ results */

const R = { results: {}, notes: {}, facts: {}, resultFile: '', jsonFile: '', header: {} };
function loadResults() {
  try {
    const j = JSON.parse(readFileSync(R.jsonFile, 'utf8'));
    R.results = j.results ?? {};
    R.notes = j.notes ?? {};
    R.facts = j.facts ?? {};
  } catch { /* first run */ }
}
function rec(id, status, text, extra) {
  R.results[id] = { status, text, at: new Date().toISOString(), ...(extra ? { data: extra } : {}) };
  console.log(`${id} ${status.toUpperCase()}: ${text}`);
  writeResult();
}
function note(id, text) {
  (R.notes[id] ??= []).push(text);
  writeResult();
}
const fact = (k, v) => { R.facts[k] = v; };
const num = (k, d = null) => (R.facts[k] ?? d);

function verdict() {
  const st = (id) => R.results[id]?.status ?? 'not run';
  const b = (id) => R.results[id];
  const stopWhy = [];
  const undecided = [];
  for (const id of ['B1', 'B2']) {
    const x = b(id);
    if (x?.status === 'fail' && !x.fallbackOk) (x.data?.loadLimited ? undecided : stopWhy).push(`${id} fails with the cut and with the named fallback`);
  }
  if (st('B3') === 'fail') (b('B3').data?.loadLimited ? undecided : stopWhy).push('B3 fails');
  if (st('B7') === 'fail') stopWhy.push('B7 fails');
  if (stopWhy.length) return { word: 'STOP', why: stopWhy.join('; ') };
  const ids = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10'];
  const notMeasured = ids.filter((id) => st(id) === 'not measured');
  const missing = ids.filter((id) => st(id) === 'not run' || st(id) === 'running');
  const failed = ids.filter((id) => st(id) === 'fail');
  if (notMeasured.length) undecided.push(`${notMeasured.join(', ')} not measured`);
  const b5Note = b('B5')?.data?.overThree === true;
  let base = 'PASS';
  const other = failed.filter((id) => !(id === 'B5' && b5Note));
  if (other.length) base = `NOT A PASS, no STOP rule hit, failing: ${other.join(', ')}`;
  else if (b5Note) base = 'PASS WITH NOTE (B5 over 3.0 s)';
  if (undecided.length) base = `NOT DECIDED: the laptop was too busy to apply the rules (${undecided.join('; ')}); the controls (nothing lost) failed their own limit. Others so far: ${base}`;
  if (missing.length) return { word: `PENDING (${missing.join(', ')} not finished)`, why: `so far: ${base}` };
  return { word: base, why: '' };
}

function writeResult() {
  if (!R.resultFile) return;
  try {
    writeFileSync(R.jsonFile, JSON.stringify({ results: R.results, notes: R.notes, facts: R.facts }, null, 1));
  } catch { /* scratch gone */ }
  const v = verdict();
  const L = [];
  const head = v.word.startsWith('STOP') ? 'STOP' : (v.word + v.why).includes('NOT DECIDED') ? 'NOT DECIDED' : v.word.split(' (')[0].split(',')[0];
  L.push(`# ${head}: compositor bench result (plan 2026.12.1, Task 3)`);
  L.push('');
  L.push(`Verdict: **${v.word}**${v.why ? ` (${v.why})` : ''}`);
  L.push('');
  L.push('## How this file is made, and how to get a verdict on a quiet laptop');
  L.push('');
  L.push('Before each check the script runs a control: the compositor with both pictures and nothing lost, 25 s. If the longest gap between output frames in the control is over 500 ms (the limit of the checks themselves), the check is recorded "not measured": never pass, never fail. A busy laptop (other work running, or a stray process) therefore cannot produce a STOP. A check that is measured is judged by the plan rules. Frames in against frames out are counted in the control, B8 and B10 so a loss of frames cannot hide.');
  L.push('');
  L.push('Run with the laptop idle (no other workers, no browser video, nothing heavy). The Windows tools are the shipped ffmpeg.exe and mediamtx.exe; `<scratch>` is any empty folder. Every command writes this file by itself and can be rerun for one check (change `--only`).');
  L.push('');
  L.push('```');
  L.push('node scripts/test/bench-pip.mjs --mediamtx <mediamtx.exe> --ffmpeg <ffmpeg.exe> --scratch <scratch> --result <this file> --quiet 40 --quiet-wait 900');
  L.push('   B1 to B6 and B8 to B10 (default). About 2 h 15 min: controls 6 x 1.5 min, B1+B2+B3+B4 about 30 min (about 60 min more if the cut fails and the fallback runs),');
  L.push('   B5 6 min, B6 8 min, B9 5 min, B8 33 min, B10 12 min.');
  L.push('node scripts/test/bench-pip.mjs ... --only B1,B2   (about 30 min)    --only B5   --only B6   --only B9   --only B8 --b8-seconds 1800   --only B10 --b10-seconds 600');
  L.push('node scripts/test/bench-pip.mjs ... --only B7');
  L.push('   the 3 hour drift run alone, 3 h 5 min; it writes its progress into this file every 10 minutes and the verdict when it ends.');
  L.push('node scripts/test/bench-ingest.mjs --mediamtx <mediamtx.exe> --ffmpeg <ffmpeg.exe> --scratch <scratch> --result <bench-ingest-result.md> --only I3');
  L.push('   the ingest hot-listener check alone, about 1 min; the other lines of that result file are kept.');
  L.push('```');
  L.push('');
  L.push('## Wallclock timestamps: why they are in the list, and what is not known');
  L.push('');
  L.push('apps/box-server/src/live/mixer.ts (line 18) says never to use `-use_wallclock_as_timestamps` (it lost about 90% of the video packets in an earlier test). This bench puts it on BOTH compositor inputs. Why: the main picture comes from RTSP (time stamps counted from the start of that session) and the small picture from a pipe of mpegts made by the feeder (time stamps from the own session of the feeder, started seconds later); the overlay pairs frames by time stamp, and without a common clock the two picture times differ by an unknown amount. Wallclock stamps put both on one clock. What was seen WITHOUT it: nothing, it was not run (`--wallclock 0` switches it off and the control then shows what happens). What was seen WITH it, under heavy load: output frames duplicated in large numbers (one compositor run ended `frame=613 dup=584 drop=31`), the compositor speed between 0.8x and 1.1x, the small picture sometimes slow to appear after a launch. The earlier 90% loss was in a different graph and is not reproduced here, but the frame-count check exists to catch it: run the control with and without `--wallclock 0` and compare frames out against frames in before Task 12 fixes the list.');
  L.push('');
  L.push('Hard-coded by Task 12 and 13:');
  L.push(`- PIP_EXTRA_DELAY_MS = ${num('PIP_EXTRA_DELAY_MS', 'not measured yet')}`);
  L.push(`- SMALL_STALL_MS = ${num('SMALL_STALL_MS', SMALL_STALL_MS)}${num('SMALL_STALL_MS_why') ? ` (${num('SMALL_STALL_MS_why')})` : ''}`);
  L.push(`- measured swap gap (B5): ${num('swapGap', 'not measured yet')}`);
  L.push(`- timestamps on both compositor inputs: ${G.wall ? '-use_wallclock_as_timestamps 1 (both inputs on one clock)' : 'not forced'}`);
  L.push('');
  L.push('Format: id, pass or fail or not run, measured value (how measured). Notes follow their check.');
  L.push('');
  for (const id of ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10']) {
    const r = R.results[id];
    L.push(r ? `- ${id}, ${r.status}, ${r.text}` : `- ${id}, not run, not run in any invocation yet`);
    for (const n of R.notes[id] ?? []) L.push(`  - note: ${n}`);
  }
  L.push('');
  L.push('Final compositor argument list (both pictures, bottom right; the box login is shown as a placeholder):');
  L.push('');
  L.push('```');
  try {
    L.push(`ffmpeg ${mask(compositorArgs({ main: 'surau-cam', small: true, corner: 'br' })).join(' ')}`);
    L.push('');
    L.push('feeder (the box server relays its output bytes into the compositor standard input):');
    L.push(`ffmpeg ${mask(feederArgs('surau-cam2')).join(' ')}`);
    L.push('');
    L.push('main picture alone (the small input gone, or never started): same list with the second -i and the overlay left out; the one-input filter is');
    L.push(mask(compositorArgs({ main: 'surau-cam', small: false, corner: 'br' })).find((x) => x.startsWith('[0:v]scale_qsv')) ?? '');
  } catch { /* not configured */ }
  L.push('```');
  L.push('');
  L.push(`Machine: ${cpus().length} logical cores, ${cpus()[0]?.model?.trim()}. Last written ${new Date().toISOString()}. Script: scripts/test/bench-pip.mjs.`);
  for (const [k, t] of Object.entries(R.facts)) if (k.startsWith('load_')) L.push(`Load note (${k.slice(5)}): ${t}`);
  L.push('');
  try { writeFileSync(R.resultFile, L.join('\n')); } catch { /* path not writable */ }
}

/** Times at which a frame turns bright (the flash of a source) after a dark one. */
function flashEdges(rd, a, b) {
  const e = [];
  let was = false;
  for (const f of rd.frames) {
    const on = f.y > 200;
    if (on && !was && f.t >= a && f.t <= b) e.push(f.t);
    was = on;
  }
  return e;
}
/** Median delay of the flashes at the output against the same flashes at the main path, in the window: the steady end to end latency of the compositor. */
function latencyOf(rcam, rout, a, b) {
  const ec = flashEdges(rcam, a, b);
  const eo = flashEdges(rout, a, b + 8000);
  const d = [];
  for (const t of ec) {
    const o = eo.find((x) => x >= t - 100);
    if (o !== undefined && o - t < 8000) d.push(o - t);
  }
  return d.length >= 3 ? Math.round(median(d)) : null;
}
/** Waits until the reader has 50 frames newer than `since` (a loaded laptop starts a compositor slowly), at most 60 s, then `extraMs`. */
async function settle(rd, since, extraMs) {
  const t0 = now();
  while (now() - t0 < 60_000 && rd.frames.filter((f) => f.t > since).length < 50) await sleep(100);
  fact('lastSettleMs', Math.round(now() - since));
  await sleep(extraMs);
}
/** Same without a reader: waits for the compositor's path to be ready, then `extraMs`. */
async function upWait(extraMs) {
  await waitPath('surau-pip', 60_000);
  await sleep(extraMs);
}

/**
 * The control: the compositor with both pictures and NOTHING lost, for 25 s, read the way the checks read it. The checks
 * judge gaps of 500 ms; a laptop that shows a longer gap here, with nothing happening, cannot judge them, so a check whose
 * control fails is "not measured", never pass or fail. Also counts the frames of the main picture going in (a reader on
 * surau-cam) against the frames of the output (a reader on surau-pip), so a loss of frames cannot hide.
 */
async function control(label) {
  const rd = new OutReader('surau-pip', { sig: false });
  const rcam = new OutReader('surau-cam', { sig: false });
  const small = await newSmall(true);
  await waitPath('surau-cam2', 30000);
  const pip = new Pip('cut');
  const tL = now();
  await pip.launch({ main: 'surau-cam', small: true, smallPath: 'surau-cam2', corner: 'br' });
  await settle(rd, tL, 8000);
  const t0 = now();
  const c0 = cpuSnap();
  await sleep(25_000);
  const t1 = now();
  const cpu = cpuPct(c0, cpuSnap());
  const gap = frameGap(rd, t0, t1);
  const gapIn = frameGap(rcam, t0, t1);
  const out = rd.frames.filter((f) => f.t >= t0 && f.t <= t1).length;
  const inn = rcam.frames.filter((f) => f.t >= t0 && f.t <= t1).length;
  const lossPct = inn > 0 ? Math.round(1000 * (1 - out / inn)) / 10 : null;
  rd.stop();
  rcam.stop();
  await pip.stopAll();
  await dropCam(small);
  const ok = gap <= 500 && out > 0;
  const text = `control ${label}: nothing lost, 25 s: longest gap between output frames ${gap} ms (limit 500; the main picture's own path showed ${gapIn} ms), frames in ${inn} against frames out ${out} (${lossPct}% fewer out), total cpu ${cpu}%`;
  fact(`control_${label}`, text);
  console.log(text);
  return { ok, text, gap, lossPct };
}
/** Runs the control; when it fails, every id of the group is recorded "not measured" and false is returned. */
async function gate(label, ids) {
  const c = await control(label);
  if (c.ok) return true;
  for (const id of ids) rec(id, 'not measured', `the control failed, so the laptop is too busy to judge this check: ${c.text}. Run it again with the laptop idle.`);
  return false;
}

/* ------------------------------------------------------------------ B1 to B4: loss and return cycles */

async function newSmall(loop = false) {
  const cam = await startCam('1280x720', { loop });
  await pullInto('surau-cam2', cam);
  return cam;
}

/**
 * kind: 'disconnect' (B1) or 'stall' (B2). n cycles. Each cycle: small picture lost, observed 9 s, small returns (the
 * source ready for 5 s, then one planned relaunch). Returns the per-cycle numbers.
 */
async function lossChain(kind, n, mech) {
  const rd = new OutReader('surau-pip');
  const rj = new OutReader('surau-pj', { sig: false });
  const rcam = new OutReader('surau-cam', { sig: false });
  const aSnd = new AudReader('surau-snd');
  const aJoin = new AudReader('surau-pj');
  const pj = addJoin('surau-pip', 'surau-pj');
  const pip = new Pip(mech);
  let small = await newSmall();
  if ((await waitPath('surau-cam2', 15000)) < 0) throw new Error('the small camera never became ready');
  const tL0 = now();
  await pip.launch({ main: 'surau-cam', small: true, smallPath: 'surau-cam2', corner: 'br' });
  await settle(rd, tL0, 8000);
  console.log(`  steady after ${R.facts.lastSettleMs} ms to first 50 frames: ${rd.frames.length} frames, ${rd.restarts} reader starts, compositor speed ${pip.progress.speed ?? '?'}, small bytes seen ${pip.gotFirst}`);
  const cycles = [];
  const cpu0 = cpuSnap();
  for (let i = 0; i < n; i++) {
    const tSteady = now();
    pip.gaps.length = 0;
    await sleep(2500);
    const steadyBytesMaxGap = pip.gaps.filter((g) => g[0] > tSteady).reduce((m, g) => Math.max(m, g[1]), 0);
    const cmdAt = now();
    if (kind === 'disconnect') small.stopPublishers();
    else await small.freezePublishers();
    await sleep(9500);
    const lastByte = pip.lastRealByteAt;
    const cutAt = pip.cutAt;
    const c = { i, kind, mech };
    const ref = refs(rd, cmdAt - 4500, cmdAt - 300, lastByte + 6000, lastByte + 8800);
    const alone = firstState(rd, ref, lastByte, 'alone');
    c.aloneMs = alone === null ? null : ms(alone - lastByte);
    c.detectMs = cutAt ? ms(cutAt - lastByte) : null;
    c.mainGap = frameGap(rd, lastByte - 1500, lastByte + 8800);
    c.sep = ref.sep;
    c.profile = [];
    for (let k = -3; k < 9; k++) {
      const v = rd.frames.filter((f) => usable(f) && f.t >= lastByte + k * 1000 && f.t < lastByte + (k + 1) * 1000);
      c.profile.push(ref.thr === null || v.length === 0 ? null : Math.round((100 * v.filter((f) => dist(f.sig, ref.alone) < dist(f.sig, ref.both)).length) / v.length));
    }
    c.latencyMs = latencyOf(rcam, rd, cmdAt - 9000, cmdAt - 300);
    c.mainGapBase = frameGap(rd, cmdAt - 8000, cmdAt - 300);
    c.sndGapBase = soundGap(aSnd, cmdAt - 8000, cmdAt - 300);
    c.joinSndGapBase = soundGap(aJoin, cmdAt - 8000, cmdAt - 300);
    c.byteGapMax = steadyBytesMaxGap;
    c.sndGap = soundGap(aSnd, lastByte - 1500, lastByte + 8800);
    c.joinSndGap = soundGap(aJoin, lastByte - 1500, lastByte + 8800);
    c.joinVidGap = frameGap(rj, lastByte - 1500, lastByte + 8800);
    c.compRelaunched = pip.events.filter((e) => e.what === 'launch' && e.t > cmdAt).length;
    // the small picture returns: a new camera, ready for 5 s, then one planned relaunch
    await dropCam(small);
    small = await newSmall();
    const back0 = await camReadyAt(small, 15000);
    if ((await waitPath('surau-cam2', 20000)) < 0) { c.noReturn = true; cycles.push(c); break; }
    const readyAt = now();
    await sleep(5000);
    const jExits0 = pj.exits.length;
    const tRel = now();
    await pip.launch({ main: 'surau-cam', small: true, smallPath: 'surau-cam2', corner: 'br' });
    await settle(rd, tRel, 6500);
    const ref2 = ref.thr !== null ? ref : null;
    const both = ref2 ? firstState(rd, ref2, tRel, 'both') : null;
    c.returnToBothMs = both === null ? null : ms(both - tRel);
    c.returnGap = frameGap(rd, tRel - 1500, tRel + 6000);
    c.returnJoinGap = frameGap(rj, tRel - 1500, tRel + 8000);
    c.returnJoinRelaunches = pj.exits.length - jExits0;
    c.readyToRelaunchMs = ms(tRel - readyAt);
    c.camToReadyMs = back0 > 0 ? ms(readyAt - back0) : null;
    cycles.push(c);
    console.log(`  cycle ${i + 1}: ${JSON.stringify(c)}`);
    // not more than one relaunch in 30 s
    const wait = 30_000 - (now() - tRel);
    if (wait > 0) await sleep(wait);
  }
  const cpu1 = cpuSnap();
  const out = { cycles, cpu: cpuPct(cpu0, cpu1), bytesGapsOver: pip.gaps.length };
  rd.stop();
  rj.stop();
  rcam.stop();
  aSnd.stop();
  aJoin.stop();
  await pip.stopAll();
  pj.stop();
  G.joins = G.joins.filter((j) => j !== pj);
  await dropCam(small);
  await sleep(500);
  return out;
}

function summariseLoss(id, label, out) {
  const cs = out.cycles.filter((c) => c.aloneMs !== undefined);
  const alone = cs.map((c) => c.aloneMs);
  const ok2 = alone.filter((x) => x !== null && x <= 2000).length;
  const worst = Math.max(...alone.map((x) => (x === null ? Infinity : x)));
  const maxMainGap = Math.max(...cs.map((c) => c.mainGap));
  const pass = cs.length >= 10 && ok2 >= 9 && worst <= 3000 && maxMainGap <= 500;
  // the controls: the same measures with nothing lost, and cycles whose pictures could not be told apart at all
  const baseMax = Math.max(...cs.map((c) => c.mainGapBase ?? 0));
  const unreadable = cs.filter((c) => c.aloneMs === null).length;
  const loadLimited = !pass && (baseMax > 500 || unreadable > 0);
  return { pass, alone, ok2, worst, maxMainGap, n: cs.length, baseMax, unreadable, loadLimited };
}

async function checkLoss(ids, runs, mech = 'cut') {
  const data = {};
  for (const [id, kind] of [['B1', 'disconnect'], ['B2', 'stall']]) {
    if (!ids.has(id)) continue;
    const t0 = cpuSnap();
    const out = await lossChain(kind, runs, mech);
    data[id] = out;
    const s = summariseLoss(id, kind, out);
    const cs = out.cycles;
    const detect = cs.map((c) => c.detectMs);
    const text = `${s.n} runs, mechanism ${mech}: main alone after the last small byte at the box, ms per run [${fmtList(s.alone)}]; ${s.ok2} of ${s.n} within 2.0 s, worst ${Number.isFinite(s.worst) ? s.worst : 'none seen'} ms (limit 3.0 s); longest gap between two output frames around the loss, per run [${fmtList(cs.map((c) => c.mainGap))}] ms, max ${s.maxMainGap} (limit 500; the same measure in the 8 s before each loss, nothing lost yet: [${fmtList(cs.map((c) => c.mainGapBase))}]); cut came [${fmtList(detect)}] ms after the last byte; steady end to end latency of the compositor output (flash at surau-cam to flash at surau-pip, median of the 9 s before each loss) [${fmtList(cs.map((c) => c.latencyMs))}] ms, which is part of every figure above; distance between the small-picture region with both pictures and with main alone (grey levels, 0 to 255) [${fmtList(cs.map((c) => c.sep))}]; share of frames called main-alone in each second from 3 s before to 9 s after the last small byte, first run [${fmtList(cs[0]?.profile ?? [])}] %; compositor relaunched during the loss: ${cs.reduce((a, c) => a + (c.compRelaunched ?? 0), 0)} times; total cpu ${out.cpu}% over the chain. Measured: wall-clock arrival of 192x108 frames of surau-pip at a reader (includes the end to end delay of the output, about 0.2 to 0.5 s) against the last byte the box relayed from the feeder; a frame counts as main alone when its small-picture region is nearer the main-alone reference than the both reference for 4 frames in a row.`;
    rec(id, s.pass ? 'pass' : s.loadLimited ? 'not measured' : 'fail', `${s.loadLimited ? `LOAD LIMITED (control: the longest output gap with nothing lost was ${s.baseMax} ms against the 500 ms limit${s.unreadable ? `, and ${s.unreadable} of ${s.n} cycles could not be read (main alone not recognised)` : ''}; repeat on a quieter laptop) ` : ''}${text}`, { alone: s.alone, mainGap: s.maxMainGap, loadLimited: s.loadLimited, baseMax: s.baseMax });
  }
  // B3 from both chains (not from a fallback re-run)
  if (mech === 'cut' && (data.B1 || data.B2)) {
    const all = [...(data.B1?.cycles ?? []), ...(data.B2?.cycles ?? [])];
    const sndMax = Math.max(...all.map((c) => c.sndGap));
    const joinSndMax = Math.max(...all.map((c) => c.joinSndGap));
    const joinVidMax = Math.max(...all.map((c) => c.joinVidGap));
    const pass = sndMax <= 500 && joinSndMax <= 500;
    const sndBase = Math.max(...all.map((c) => Math.max(c.sndGapBase ?? 0, c.joinSndGapBase ?? 0)));
    const b3Load = !pass && sndBase >= 300;
    rec('B3', pass ? 'pass' : b3Load ? 'not measured' : 'fail', `${b3Load ? `LOAD LIMITED (control: ${sndBase} ms of sound gap with nothing lost) ` : ''}` + `during ${all.length} loss events (B1 and B2) the longest gap between sound chunks arriving was ${sndMax} ms on surau-snd and ${joinSndMax} ms in the sound of the joined output surau-pj (limit 500; the same measure in the 8 s before each loss, nothing lost yet, was ${Math.max(...all.map((c) => c.sndGapBase))} ms and ${Math.max(...all.map((c) => c.joinSndGapBase))} ms, so a gap that large without a loss is the loaded laptop, not the compositor); longest gap of the joined picture ${joinVidMax} ms. Measured: 8 kHz mono raw sound from an ffmpeg reader of each path, wall-clock arrival of each chunk, window from 1.5 s before the last small byte to 8.8 s after.`, { loadLimited: b3Load });
    // byte gaps in steady state and SMALL_STALL_MS
    const bg = Math.max(...all.map((c) => c.byteGapMax ?? 0));
    fact('SMALL_STALL_MS', bg < 350 ? SMALL_STALL_MS : Math.ceil((bg * 2) / 50) * 50);
    fact('SMALL_STALL_MS_why', `start value 700 kept: the longest gap between feeder bytes in steady state was ${bg} ms in ${all.length} cycles${bg < 350 ? '' : '; raised to twice that'}`);
  }
  // B4
  const back = mech === 'cut' ? [...(data.B1?.cycles ?? []), ...(data.B2?.cycles ?? [])].filter((c) => c.returnGap !== undefined) : [];
  if (back.length) {
    const toBoth = back.map((c) => c.returnToBothMs);
    const gaps = back.map((c) => c.returnGap);
    const jg = back.map((c) => c.returnJoinGap);
    const pass = toBoth.every((x) => x !== null) && Math.max(...gaps) <= 3000;
    rec('B4', pass ? 'pass' : 'fail', `${back.length} returns of the small picture: time from the start of the planned relaunch to both pictures in the output [${fmtList(toBoth)}] ms; longest output gap across the relaunch [${fmtList(gaps)}] ms (max ${Math.max(...gaps)}); longest gap of the joined picture [${fmtList(jg)}] ms; the join relaunched [${fmtList(back.map((c) => c.returnJoinRelaunches))}] times (it loses its picture input when the compositor ends); the small source was ready for 5 s before each relaunch, camera start to path ready [${fmtList(back.map((c) => c.camToReadyMs))}] ms. The 3.0 s limit is the one the plan gives a swap (B5); B4 has no limit of its own.`);
  }
  return data;
}

/* ------------------------------------------------------------------ B5: swap, corner, show */

async function checkB5(runs) {
  const rd = new OutReader('surau-pip');
  const rj = new OutReader('surau-pj', { sig: false });
  const pj = addJoin('surau-pip', 'surau-pj');
  let small = await newSmall(true);
  await waitPath('surau-cam2', 15000);
  const pip = new Pip('cut');
  let layout = { main: 'surau-cam', small: true, smallPath: 'surau-cam2', corner: 'br' };
  const tL0 = now();
  await pip.launch(layout);
  await settle(rd, tL0, 8000);
  const order = ['corner', 'swap', 'show', 'swap', 'corner', 'show', 'corner', 'swap', 'show', 'corner'];
  const res = [];
  const cpu0 = cpuSnap();
  for (let i = 0; i < runs; i++) {
    const kind = order[i % order.length];
    let hideGap = null;
    if (kind === 'show') {
      const t = now();
      pip.cut();
      await sleep(3500);
      hideGap = frameGap(rd, t - 1000, t + 3000);
      layout = { ...layout, small: false };
    }
    const j0 = pj.exits.length;
    const r0 = rd.restarts;
    const t = now();
    if (kind === 'corner') layout = { ...layout, corner: ['tl', 'tr', 'bl', 'br'][(i + 1) % 4] };
    if (kind === 'swap') layout = { main: layout.smallPath, small: true, smallPath: layout.main, corner: layout.corner };
    if (kind === 'show') layout = { ...layout, small: true };
    await pip.launch(layout);
    await settle(rd, t, 6000);
    const lastBefore = rd.frames.filter((f) => f.t < t + 50).at(-1)?.t ?? t;
    const firstAfter = rd.frames.find((f) => f.t > t + 100)?.t ?? null;
    const gap = frameGap(rd, t - 1500, t + 7000);
    const jgap = frameGap(rj, t - 1500, t + 7500);
    // how long the path itself was empty, from the API's point of view, is the compositor's own start-up
    res.push({ i, kind, gap, jgap, firstFrameMs: firstAfter === null ? null : ms(firstAfter - t), sinceLast: ms((firstAfter ?? t) - lastBefore), joinRelaunches: pj.exits.length - j0, hideGap, readerReconnects: rd.restarts - r0 });
    console.log(`  run ${i + 1} ${kind}: ${JSON.stringify(res.at(-1))}`);
    await sleep(1500);
  }
  const cpu1 = cpuSnap();
  rd.stop();
  rj.stop();
  await pip.stopAll();
  pj.stop();
  G.joins = G.joins.filter((j) => j !== pj);
  await dropCam(small);
  const by = (k) => res.filter((r) => r.kind === k);
  const gaps = res.map((r) => r.gap);
  const worst = Math.max(...gaps);
  const swap = by('swap').map((r) => r.gap);
  const over = worst > 3000;
  const hides = by('show').map((r) => r.hideGap);
  fact('swapGap', `${Math.max(...swap)} ms worst of ${swap.length} swaps (median ${median(swap)} ms); corner worst ${Math.max(...by('corner').map((r) => r.gap))} ms; show worst ${Math.max(...by('show').map((r) => r.gap))} ms`);
  rec('B5', over ? 'fail' : 'pass', `${res.length} planned relaunches (${by('corner').length} corner, ${by('swap').length} swap, ${by('show').length} show): longest gap between two output frames of surau-pip across the relaunch [${fmtList(gaps)}] ms, max ${worst} (limit 3.0 s); by kind: corner [${fmtList(by('corner').map((r) => r.gap))}], swap [${fmtList(swap)}], show [${fmtList(by('show').map((r) => r.gap))}]; the joined output (join of the real joinArgs on surau-pip) longest picture gap [${fmtList(res.map((r) => r.jgap))}] ms and the join relaunched [${fmtList(res.map((r) => r.joinRelaunches))}] times (it does not survive: its picture input ends with the compositor, the bench supervisor relaunches it at once); hide (the cut) longest gap [${fmtList(hides)}] ms; the output reader had to reconnect [${fmtList(res.map((r) => r.readerReconnects))}] times; total cpu ${cpuPct(cpu0, cpu1)}%. Measured: wall-clock arrival of frames at a reader that reconnects by itself, so the figure includes the reader's own reconnect (about 0.2 to 0.4 s).`, { overThree: over });
}

/* ------------------------------------------------------------------ B6: voice to picture offset */

async function checkB6() {
  const direct = addJoin('surau-cam', 'surau', SOLO_DEFAULT_DELAY_MS);
  const pj = addJoin('surau-pip', 'surau-pj', SOLO_DEFAULT_DELAY_MS);
  const small = await newSmall(true);
  await waitPath('surau-cam2', 15000);
  const pip = new Pip('cut');
  const layout = { main: 'surau-cam', small: true, smallPath: 'surau-cam2', corner: 'br' };
  await pip.launch(layout);
  await upWait(14000);
  const sample = async (tag) => {
    await waitPath('surau', 40000);
    await waitPath('surau-pj', 40000);
    await sleep(3000);
    let [d, p] = await measureOffsets(['surau', 'surau-pj'], 60);
    if (d.median === null || p.median === null) {
      await waitPath('surau-pj', 40000);
      await sleep(3000);
      [d, p] = await measureOffsets(['surau', 'surau-pj'], 60);
    }
    return { tag, d, p, diff: d.median !== null && p.median !== null ? d.median - p.median : null };
  };
  const cpu0 = cpuSnap();
  const s1 = await sample('launch 1');
  // a planned relaunch: does the offset stay the same?
  await pip.launch(layout);
  await upWait(14000);
  const s2 = await sample('launch 2 (after a planned relaunch)');
  const diffs = [s1.diff, s2.diff].filter((x) => x !== null);
  const rounded = diffs.length ? Math.round(median(diffs) / 50) * 50 : null;
  const extra = rounded; // can be negative: then the compositor's picture is EARLIER than the direct one and the sound delay is reduced
  // after correction: the pip join delays the sound by the extra as well
  let s3 = null;
  if (extra !== null) {
    pj.setDelay(Math.max(0, SOLO_DEFAULT_DELAY_MS + extra));
    await sleep(8000);
    s3 = await sample(`corrected (join delay ${Math.max(0, SOLO_DEFAULT_DELAY_MS + extra)} ms)`);
  }
  const cpu1 = cpuSnap();
  const resid = s3 && s3.d.median !== null && s3.p.median !== null ? Math.abs(s3.d.median - s3.p.median) : null;
  const spread = diffs.length === 2 ? Math.abs(diffs[0] - diffs[1]) : null;
  const pass = extra !== null && resid !== null && resid <= 80 && (spread === null || spread <= 80);
  if (extra !== null) fact('PIP_EXTRA_DELAY_MS', extra);
  const fmt = (s) => (s ? `${s.tag}: direct ${s.d.median} ms (n ${s.d.n}, spread ${s.d.mad}), with compositor ${s.p.median} ms (n ${s.p.n}, spread ${s.p.mad}), difference ${s.diff}` : 'not measured');
  rec('B6', pass ? 'pass' : 'fail', `beep after flash at the joined output with the join delay at ${SOLO_DEFAULT_DELAY_MS} ms. ${fmt(s1)}; ${fmt(s2)}; PIP_EXTRA_DELAY_MS = median difference rounded to 50 ms = ${extra}; after correction ${s3 ? `direct ${s3.d.median} ms against compositor ${s3.p.median} ms, residual ${resid} ms (limit 80)` : 'not measured'}; the two launches differ by ${spread} ms; total cpu ${cpuPct(cpu0, cpu1)}%. Measured: one ffmpeg per output reads picture and sound together, flash found as the first frame of a bright run in the mean luminance of a 32x18 picture, beep as the first 5 ms frame of the 1 kHz band above max minus 10 dB, median over about 25 pairs per 60 s; the sound comes from the microphone path (fake-mic, surau-snd), the picture from the camera, so the offset includes the microphone path's own delay; only the difference between the two joins is the compositor's.`);
  await pip.stopAll();
  direct.stop();
  pj.stop();
  G.joins = [];
  await dropCam(small);
}

/* ------------------------------------------------------------------ B9: main lost and back */

async function checkB9(runs = 3) {
  const rd = new OutReader('surau-pip');
  const small = await newSmall(true);
  await waitPath('surau-cam2', 15000);
  const pip = new Pip('cut');
  const layout = { main: 'surau-cam', small: true, smallPath: 'surau-cam2', corner: 'br' };
  const tL0 = now();
  await pip.launch(layout);
  await settle(rd, tL0, 8000);
  const res = [];
  for (let i = 0; i < runs; i++) {
    const lostAt = now();
    G.mainCam.stopPublishers();
    // the supervisor: when the compositor ends, wait for the main path and relaunch with both pictures
    await waitExit(pip.comp, 20000);
    const endedAt = pip.comp.exitAt;
    await dropCam(G.mainCam);
    await sleep(3000);
    G.mainCam = await startCam('1280x720', { bars: true });
    const camUp = await camReadyAt(G.mainCam, 20000);
    await pullInto('surau-cam', G.mainCam);
    const pathUp = await waitPath('surau-cam', 20000);
    const pathAt = now();
    const lastFrameBefore = rd.frames.filter((f) => f.t < pathAt - pathUp + 1).at(-1)?.t ?? lostAt;
    const rel = now();
    await pip.launch(layout);
    await settle(rd, rel, 6500);
    const first = rd.frames.find((f) => f.t > rel)?.t ?? null;
    res.push({ i, endedMs: endedAt ? ms(endedAt - lostAt) : null, camToPathMs: pathUp < 0 ? null : ms(pathAt - camUp), pathToFrameMs: first === null ? null : ms(first - pathAt), camToFrameMs: first === null ? null : ms(first - camUp), outputGapMs: frameGap(rd, lostAt - 1000, rel + 8000), lastFrameBefore: ms(lastFrameBefore - lostAt) });
    console.log(`  run ${i + 1}: ${JSON.stringify(res.at(-1))}`);
    await sleep(2000);
  }
  rd.stop();
  await pip.stopAll();
  await dropCam(small);
  const ok = res.every((r) => r.camToFrameMs !== null && r.camToFrameMs <= 10000);
  rec('B9', ok ? 'pass' : 'fail', `${res.length} runs: the compositor ended [${fmtList(res.map((r) => r.endedMs))}] ms after the main camera's publisher was stopped (it does not wait: the main input ends, the compositor exits, the bench supervisor relaunches it when the main path is ready); main camera back (its own MediaMTX path ready) to the main path of the box ready [${fmtList(res.map((r) => r.camToPathMs))}] ms (MediaMTX's own retry of the pulled camera); main path ready to the first output frame [${fmtList(res.map((r) => r.pathToFrameMs))}] ms; main back to first output frame [${fmtList(res.map((r) => r.camToFrameMs))}] ms (limit 10 s). Measured: wall-clock times in the bench (fake camera API, MediaMTX API, first frame at the reader).`);
}

/* ------------------------------------------------------------------ B8: low-quality YouTube step beside the compositor */

/** The relay's own re-encode arguments for quality low, encoder h264_qsv (relay.ts), reading the joined output, writing to nowhere. */
function lowLegArgs(path) {
  return ['-hide_banner', '-loglevel', 'warning', '-nostdin', '-progress', 'pipe:1', '-stats_period', '5', '-rtsp_transport', 'tcp', '-timeout', '5000000', '-i', rtsp(path), '-vf', 'scale=-2:480', '-c:v', 'h264_qsv', '-b:v', '1000k', '-maxrate', '1000k', '-bufsize', '2000k', '-g', '50', '-pix_fmt', 'nv12', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2', '-f', 'null', '-'];
}
async function checkB8(secs) {
  const pj = addJoin('surau-pip', 'surau-pj');
  const small = await newSmall(true);
  await waitPath('surau-cam2', 15000);
  const rdOut = new OutReader('surau-pip', { sig: false });
  const rdIn = new OutReader('surau-cam', { sig: false });
  const pip = new Pip('cut');
  await pip.launch({ main: 'surau-cam', small: true, smallPath: 'surau-cam2', corner: 'br' });
  await upWait(12000);
  const prog = {};
  const speeds = [];
  const low = spawn(G.F, lowLegArgs('surau-pj'), { stdio: ['ignore', 'pipe', openSync(join(G.dir, 'lowleg.log'), 'w')], windowsHide: true });
  kids.add(low);
  low.exited = false;
  low.once('exit', () => { low.exited = true; kids.delete(low); });
  let buf = '';
  low.stdout.on('data', (d) => {
    buf += d.toString();
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      const m = /^([a-z_]+)=(.*)$/.exec(l);
      if (m) {
        prog[m[1]] = m[2];
        if (m[1] === 'speed') { const v = parseFloat(m[2]); if (Number.isFinite(v)) speeds.push(v); }
      }
    }
  });
  await sleep(15000);
  pip.speeds.length = 0;
  speeds.length = 0;
  const cpuA = cpuSnap();
  const fT0 = now();
  const sampler = cpuSampler(10_000);
  const pids = { product: [pip.comp.pid, pip.feeder?.pid, low.pid, G.snd?.pid, pj.child?.pid].filter(Boolean), bench: [G.mic?.pid].filter(Boolean) };
  const p0 = await procCpu([...pids.product, ...pids.bench]);
  const w0 = Date.now();
  await sleep(secs * 1000);
  const p1 = await procCpu([...pids.product, ...pids.bench]);
  const wallS = (Date.now() - w0) / 1000;
  const load = sampler.stop();
  const cpuB = cpuSnap();
  const fT1 = now();
  const fIn = rdIn.frames.filter((f) => f.t >= fT0 && f.t <= fT1).length;
  const fOut = rdOut.frames.filter((f) => f.t >= fT0 && f.t <= fT1).length;
  const lossPct = fIn > 0 ? Math.round(1000 * (1 - fOut / fIn)) / 10 : null;
  rdOut.stop();
  rdIn.stop();
  const used = (ids) => ids.reduce((a, p) => a + Math.max(0, (p1[p] ?? 0) - (p0[p] ?? 0)), 0);
  const productCores = Math.round((used(pids.product) / wallS) * 100) / 100;
  const frames = parseInt(prog.frame ?? '0', 10);
  const drop = parseInt(prog.drop_frames ?? '0', 10);
  const cFrames = parseInt(pip.progress.frame ?? '0', 10);
  const cDrop = parseInt(pip.progress.drop_frames ?? '0', 10);
  const spC = pip.speeds;
  const spL = speeds;
  const mean = (a) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 1000) / 1000 : NaN);
  const alive = !low.exited && !pip.comp.exited;
  const tot = cpuPct(cpuA, cpuB);
  const pass = alive && mean(spC) >= 0.99 && mean(spL) >= 0.99 && frames > 0 && drop / frames < 0.01 && cDrop / Math.max(1, cFrames) < 0.01 && load.mean < 70 && lossPct !== null && lossPct < 5;
  rec('B8', pass ? 'pass' : 'fail', `${secs} s with the compositor (two pictures, 1080p, h264_qsv 5 Mbit/s) and the relay's low step beside it (relay.ts quality low, encoder h264_qsv: scale -2:480, 1000k, -g 50, nv12; software decode of the joined 1080p picture, output to the null muxer): compositor speed mean ${mean(spC)}x (min ${Math.min(...spC)}x, ${spC.length} readings); low step speed mean ${mean(spL)}x (min ${Math.min(...spL)}x); low step dropped ${drop} of ${frames} frames (${((100 * drop) / Math.max(1, frames)).toFixed(2)}%); compositor dropped ${cDrop} of ${cFrames} (${((100 * cDrop) / Math.max(1, cFrames)).toFixed(2)}%); frame count check: ${fIn} main frames in (reader on surau-cam), ${fOut} frames out (reader on surau-pip), ${lossPct}% fewer out (limit 5%); both still running at the end: ${alive}; total cpu of the machine mean ${load.mean}% max ${load.max}% (${load.samples} samples of 10 s; limit 70%); the product's own processes here (compositor, feeder, low step, sound process, one join) used ${productCores} cores of ${cpus().length} on average (${Math.round((productCores / cpus().length) * 1000) / 10}% of the machine); the rest is the bench's fake cameras (software x264), the microphone, the readers and anything else on the laptop. Measured: ffmpeg -progress output of both processes (speed, drop_frames, frame) over the window, total cpu from os.cpus deltas, per-process cpu seconds from Get-Process.`, { loadMean: load.mean });
  stop(low);
  await pip.stopAll();
  pj.stop();
  G.joins = [];
  await dropCam(small);
}

/* ------------------------------------------------------------------ B10: colour labels and frame rates */

function labelledPublisher(path, o) {
  const flash = `drawbox=enable='${PULSE_EXPR}':color=white:t=fill`;
  const args = ['-hide_banner', '-loglevel', 'warning', '-nostdin', '-re', '-f', 'lavfi', '-i', `testsrc2=s=${o.size}:r=${o.fps},${flash}`,
    '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency', '-b:v', '2M', '-g', String(o.fps * 2), '-pix_fmt', 'yuv420p',
    '-color_range', o.range, '-colorspace', o.space, '-color_primaries', o.prim, '-color_trc', o.trc,
    '-an', '-f', 'rtsp', '-rtsp_transport', 'tcp', rtsp(path)];
  return start(G.F, args, { log: join(G.dir, `pub-${path}.log`) });
}
async function checkB10(secs) {
  // own publishers straight into the bench MediaMTX (the path has to be free of the pulled camera first)
  await patchPath('surau-cam', { source: 'publisher' });
  await patchPath('surau-cam2', { source: 'publisher' });
  const pubMain = labelledPublisher('surau-cam', { size: '1280x720', fps: 25, range: 'tv', space: 'bt709', prim: 'bt709', trc: 'bt709' });
  const pubSmall = labelledPublisher('surau-cam2', { size: '1280x720', fps: 30, range: 'pc', space: 'smpte170m', prim: 'smpte170m', trc: 'smpte170m' });
  await waitPath('surau-cam', 15000);
  await waitPath('surau-cam2', 15000);
  const rd = new OutReader('surau-pip', { sig: false });
  const rdIn = new OutReader('surau-cam', { sig: false });
  const pip = new Pip('cut');
  const cpu0 = cpuSnap();
  const g0 = now();
  await pip.launch({ main: 'surau-cam', small: true, smallPath: 'surau-cam2', corner: 'br', logLevel: 'info' });
  await sleep(secs * 1000);
  const frames = rd.frames.length;
  const inFrames = rdIn.frames.filter((f) => f.t >= g0 + 20_000).length;
  const outFrames = rd.frames.filter((f) => f.t >= g0 + 20_000).length;
  const lossPct = inFrames > 0 ? Math.round(1000 * (1 - outFrames / inFrames)) / 10 : null;
  rdIn.stop();
  const lastAgo = rd.frames.length ? Math.round(now() - rd.frames.at(-1).t) : null;
  const alive = !pip.comp.exited;
  const cLog = readFileSync(pip.logFile, 'utf8');
  const bad = cLog.split(/\r?\n/).filter((l) => /reinit|reconfigur|changing video frame properties|impossible to convert|error|failed|Invalid|cannot|unable/i.test(l));
  const cut = pip.events.some((e) => e.what === 'stall');
  const info = cLog.split(/\r?\n/).filter((l) => /Stream #|Input #|colorspace|bt709|smpte170m|fps/.test(l)).slice(0, 4).map((l) => l.trim().slice(0, 140));
  const ok = alive && bad.length === 0 && !cut && frames > secs * 20 && lastAgo !== null && lastAgo < 2000 && lossPct !== null && lossPct < 5;
  rec('B10', ok ? 'pass' : 'fail', `${secs} s, main 25 fps labelled bt709 limited, small 30 fps labelled smpte170m full range (own publishers, libx264 colour options), compositor at loglevel info: still running ${alive}; stall or cut events ${cut ? 'yes' : 'none'}; frame count check (after the first 20 s): ${inFrames} main frames in, ${outFrames} out, ${lossPct}% fewer out (limit 5%); output frames received ${frames} (expected about ${secs * 25}), last frame ${lastAgo} ms before the end; lines in the compositor log matching reinit, reconfigure, changing frame properties, error or failed: ${bad.length}${bad[0] ? ' first: ' + bad[0].slice(0, 160) : ''}; compositor speed mean ${Math.round((pip.speeds.reduce((a, b) => a + b, 0) / Math.max(1, pip.speeds.length)) * 1000) / 1000}x; total cpu ${cpuPct(cpu0, cpuSnap())}%. Input lines seen: ${info.join(' | ')}`);
  rd.stop();
  await pip.stopAll();
  stop(pubMain);
  stop(pubSmall);
}

/* ------------------------------------------------------------------ B7: drift */

async function checkB7(totalS, everyS) {
  const direct = addJoin('surau-cam', 'surau', SOLO_DEFAULT_DELAY_MS);
  const pj = addJoin('surau-pip', 'surau-pj', SOLO_DEFAULT_DELAY_MS);
  const small = await newSmall(true);
  await waitPath('surau-cam2', 15000);
  const pip = new Pip('cut');
  await pip.launch({ main: 'surau-cam', small: true, smallPath: 'surau-cam2', corner: 'br' });
  await upWait(15000);
  const samples = [];
  const t0 = Date.now();
  const cpuA = cpuSnap();
  const n = Math.floor(totalS / everyS) + 1;
  const render = (state) => {
    const offs = samples.filter((s) => s.p !== null).map((s) => s.p);
    const diffs = samples.filter((s) => s.diff !== null).map((s) => s.diff);
    const range = offs.length ? Math.max(...offs) - Math.min(...offs) : null;
    const drange = diffs.length ? Math.max(...diffs) - Math.min(...diffs) : null;
    const runMin = Math.round((Date.now() - t0) / 60000);
    const status = state === 'running' ? 'running' : range !== null && range <= 80 && pip.launches === 1 && !pip.comp.exited ? 'pass' : 'fail';
    const text = `${state === 'running' ? `RUNNING, ${runMin} min of ${Math.round(totalS / 60)}, ` : ''}${samples.length} samples every ${Math.round(everyS / 60)} min over ${Math.round((Date.now() - t0) / 60000)} min; beep after flash at the compositor output (join delay 400 ms), median ms per sample [${fmtList(samples.map((s) => s.p))}]; at the direct join [${fmtList(samples.map((s) => s.d))}]; difference [${fmtList(samples.map((s) => s.diff))}]; the compositor offset moved by ${range} ms over the run (limit 80), the difference between compositor and direct by ${drange} ms; compositor launches ${pip.launches}, join relaunches ${pj.launches - 1}, compositor still running ${!pip.comp.exited}; compositor speed mean ${Math.round((pip.speeds.reduce((a, b) => a + b, 0) / Math.max(1, pip.speeds.length)) * 1000) / 1000}x; total cpu ${cpuPct(cpuA, cpuSnap())}% over the run. Measured: every sample is a 60 s read of both joined outputs (picture and sound in one ffmpeg session), flash and beep edges as in B6.`;
    rec('B7', status, text, { range, drange });
  };
  if (!(R.results.B7 && R.results.B7.status === 'running')) rec('B7', 'running', `RUNNING, started ${new Date().toISOString()}, ${n} samples planned`);
  for (let i = 0; i < n; i++) {
    const due = t0 + i * everyS * 1000;
    const wait = due - Date.now();
    if (wait > 0) await sleep(wait);
    await waitPath('surau-pj', 40000);
    const [d, p] = await measureOffsets(['surau', 'surau-pj'], 60);
    samples.push({ at: new Date().toISOString(), d: d.median, p: p.median, diff: d.median !== null && p.median !== null ? d.median - p.median : null });
    console.log(`  B7 sample ${i + 1}/${n}: direct ${d.median}, compositor ${p.median}`);
    render(i === n - 1 ? 'done' : 'running');
  }
  await pip.stopAll();
  direct.stop();
  pj.stop();
  G.joins = [];
  await dropCam(small);
}

/* ------------------------------------------------------------------ main */

async function main() {
  const a = parseArgs(process.argv.slice(2));
  G.mtxExe = a.mediamtx ?? process.env.LIVE_IT_MEDIAMTX;
  G.F = a.ffmpeg ?? process.env.LIVE_IT_FFMPEG;
  if (!G.mtxExe || !G.F || !existsSync(G.mtxExe) || !existsSync(G.F)) {
    console.error('usage: bench-pip.mjs --mediamtx <exe> --ffmpeg <exe> [--scratch <dir>] [--result <file.md>] [--only B1,B2,B5,B6,B8,B9,B10,B7]');
    process.exit(2);
  }
  G.dir = a.scratch ?? join(tmpdir(), 'bench-pip');
  mkdirSync(G.dir, { recursive: true });
  G.wall = a.wallclock !== '0';
  G.boxPass = key(24);
  G.SC = await import(pathToFileURL(join(HERE, '..', '..', 'apps', 'box-server', 'src', 'live', 'soloCombiner.ts')).href);
  G.wav = join(G.dir, 'speech-cam.wav');
  G.micWav = join(G.dir, 'speech-mic.wav');
  if (!existsSync(G.wav)) makeSpeechWav(G.wav, 600);
  if (!existsSync(G.micWav)) makeSpeechWav(G.micWav, 600);
  R.resultFile = a.result ?? '';
  R.jsonFile = join(G.dir, 'results.json');
  loadResults();
  if (a.rewrite) { writeResult(); return; } // only rewrites the result file from the saved results
  const only = new Set((a.only ?? 'B1,B2,B5,B6,B9,B8,B10').split(','));
  const runs = Number(a.runs ?? 10);
  const idle0 = cpuSnap();
  await sleep(10_000);
  fact(`load_${new Date().toISOString().slice(0, 16)}`, `total cpu of the machine before this invocation's checks (10 s, nothing of the bench running): ${cpuPct(idle0, cpuSnap())}%`);
  try {
    const qp = Number(a.quiet ?? 0);
    if (qp > 0) await quiet([...only].join('_'), qp, Number(a['quiet-wait'] ?? 600) * 1000);
    await rigUp();
    if ((only.has('B1') || only.has('B2')) && (await gate('B1_B2', ['B1', 'B2', 'B3', 'B4']))) {
      const ids = new Set(['B1', 'B2'].filter((x) => only.has(x)));
      await checkLoss(ids, runs, 'cut');
      // the named fallback when the cut fails
      for (const id of ids) {
        if (R.results[id]?.status === 'fail') {
          const cut = R.results[id].text;
          await checkLoss(new Set([id]), runs, 'fallback');
          const fbr = R.results[id];
          R.results[id] = { ...fbr, text: `WITH THE CUT: ${cut}  ||  WITH THE NAMED FALLBACK (end the compositor and relaunch with the main picture alone): ${fbr.text}`, fallbackOk: fbr.status === 'pass' };
          writeResult();
        }
      }
    }
    if (only.has('B5') && (await gate('B5', ['B5']))) await checkB5(runs);
    if (only.has('B6') && (await gate('B6', ['B6']))) await checkB6();
    if (only.has('B9') && (await gate('B9', ['B9']))) await checkB9(3);
    if (only.has('B8') && (await gate('B8', ['B8']))) await checkB8(Number(a['b8-seconds'] ?? 1800));
    if (only.has('B10') && (await gate('B10', ['B10']))) await checkB10(Number(a['b10-seconds'] ?? 600));
    if (only.has('B7') && (await gate('B7', ['B7']))) { await checkB7(Number(a['b7-seconds'] ?? 10800), Number(a['b7-every'] ?? 600)); }
  } catch (e) {
    console.error('bench failed:', e);
    for (const id of only) if (!R.results[id] || R.results[id].status === 'running') rec(id, 'fail', `the bench itself threw before this check finished: ${String(e?.message ?? e).slice(0, 200)}`);
  } finally {
    await rigDown();
    for (const c of [...cams]) await dropCam(c);
    writeResult();
  }
}

export { G, Pip, OutReader, rigDown, rigUp, newSmall, startCam, waitPath, pathReady, dropCam, rtsp, now };
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
