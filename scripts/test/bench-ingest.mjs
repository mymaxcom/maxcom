#!/usr/bin/env node
// Ingest bench (plan 2026.12.1, Task 2): what MediaMTX does with the inbound sources of the new design, measured on this laptop
// with the shipped ffmpeg and MediaMTX. No product code runs; the product's pattern is copied (users added through the API with a
// SHA-256 form of the key, one user and one path per slot, the RTMP listener turned on and off through the API).
//
// CLI: node bench-ingest.mjs --mediamtx <exe> --ffmpeg <exe> [--scratch <dir>] [--result <file.md>] [--only I3]  (a run of some checks keeps the other lines of the result file)
// Everything it started is ended by its own PID on exit. All listeners are 127.0.0.1 on test ports (bench-ingest.yml).
// Result: one line per check `id, pass|fail|not run, measured value` (and notes), written to --result.

import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomInt } from 'node:crypto';
import { cpus, tmpdir } from 'node:os';
import net from 'node:net';
import { existsSync, mkdirSync, readFileSync, writeFileSync, openSync, closeSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const API = 'http://127.0.0.1:29997';
const RTSP_PORT = 28554;
const RTMP_PORT = 21935;
const SRT_PORT = 28890;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (n) => Array.from({ length: n }, () => ALNUM[randomInt(ALNUM.length)]).join('');
const sha = (p) => `sha256:${createHash('sha256').update(p).digest('base64')}`;

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) o[a.slice(2)] = argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
  }
  return o;
}

/* ------------------------------------------------------------------ process bookkeeping: every child is ended by its own PID */

const kids = new Set();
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
process.on('exit', killAll);
process.on('SIGINT', () => { killAll(); process.exit(130); });
process.on('SIGTERM', () => { killAll(); process.exit(143); });

function start(exe, args, logFile) {
  const fd = logFile ? openSync(logFile, 'w') : null;
  const c = spawn(exe, args, { stdio: ['ignore', fd ?? 'ignore', fd ?? 'ignore'], windowsHide: true });
  if (fd !== null) closeSync(fd);
  c.exited = false;
  c.once('exit', (code) => { c.exited = true; c.code = code; kids.delete(c); });
  c.once('error', () => { c.exited = true; kids.delete(c); });
  kids.add(c);
  return c;
}
function stop(c) {
  if (c && !c.exited) killTree(c.pid);
}

/* ------------------------------------------------------------------ CPU load (total, all cores) */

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

/* ------------------------------------------------------------------ MediaMTX API */

async function api(method, path, body) {
  const r = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json', authorization: 'Basic ' + Buffer.from('box:' + S.boxPass).toString('base64') },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  return { status: r.status, json, text };
}
const S = { boxPass: '', users: [] };

async function pathInfo(name) {
  const r = await api('GET', `/v3/paths/get/${name}`);
  if (r.status !== 200) return { ready: false, source: null, tracks: [] };
  const j = r.json ?? {};
  const tracks = (Array.isArray(j.tracks) ? j.tracks : Array.isArray(j.tracks2) ? j.tracks2.map((t) => t.codec) : []).map(String);
  return { ready: j.ready === true, source: j.source ?? null, tracks, raw: j };
}
async function waitReady(name, ms, every = 100) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if ((await pathInfo(name)).ready) return Date.now() - t0;
    await sleep(every);
  }
  return -1;
}
async function waitNotReady(name, ms, every = 100) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (!(await pathInfo(name)).ready) return Date.now() - t0;
    await sleep(every);
  }
  return -1;
}
async function setUsers(users) {
  S.users = users;
  const r = await api('PATCH', '/v3/config/global/patch', { authInternalUsers: [await boxUser(), ...users.map((u) => ({ user: u.user, pass: sha(u.pass), ips: [], permissions: [{ action: 'publish', path: u.path }] }))] });
  if (r.status !== 200) throw new Error(`users patch failed: ${r.status} ${r.text.slice(0, 200)}`);
}
async function boxUser() {
  return { user: 'box', pass: sha(S.boxPass), ips: ['127.0.0.1', '::1'], permissions: [{ action: 'publish' }, { action: 'read' }, { action: 'api' }] };
}
async function patchGlobal(o) {
  const r = await api('PATCH', '/v3/config/global/patch', o);
  if (r.status !== 200) throw new Error(`global patch failed: ${r.status} ${r.text.slice(0, 200)}`);
}
async function patchPath(name, o) {
  const r = await api('PATCH', `/v3/config/paths/patch/${name}`, o);
  if (r.status !== 200) throw new Error(`path patch failed: ${r.status} ${r.text.slice(0, 200)}`);
}
const listening = (port) => new Promise((res) => {
  const s = net.connect(port, '127.0.0.1');
  s.once('connect', () => { s.destroy(); res(true); });
  s.once('error', () => res(false));
});

/* ------------------------------------------------------------------ sources and readers */

let F = '';
let SIG = null;
let WAV = '';

/** A publisher with a flashing picture and a beep, as the fake camera makes it (640x360, H.264 + AAC). */
function publisher(kind, url, name) {
  const flash = `drawbox=enable='${SIG.PULSE_EXPR}':color=white:t=fill`;
  const args = [
    '-hide_banner', '-loglevel', 'warning', '-nostdin', '-re', '-f', 'lavfi', '-i', `testsrc2=s=640x360:r=25,${flash}`, '-re', '-i', WAV,
    '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency', '-b:v', '1M', '-g', '25', '-keyint_min', '25', '-sc_threshold', '0', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '96k', '-ar', '48000',
    ...(kind === 'rtmp' ? ['-f', 'flv', url] : ['-f', 'mpegts', '-pkt_size', '1316', url]),
  ];
  return start(F, args, join(S.dir, `pub-${name}.log`));
}
const rtmpUrl = (path, user, pass) => `rtmp://127.0.0.1:${RTMP_PORT}/${path}${user === undefined ? '' : `?user=${user}&pass=${pass}`}`;
const srtUrl = (path, user, pass, passphrase) => `srt://127.0.0.1:${SRT_PORT}?streamid=publish:${path}:${user}:${pass}${passphrase ? `&passphrase=${passphrase}` : ''}`;

/** A reader of a path as the box (loopback login). Frames are 32x18 grey; each frame is stamped with its arrival time. */
function reader(path, name) {
  const w = 32;
  const h = 18;
  const args = ['-hide_banner', '-loglevel', 'error', '-nostdin', '-fflags', 'nobuffer', '-flags', 'low_delay', '-rtsp_transport', 'tcp', '-i', `rtsp://box:${S.boxPass}@127.0.0.1:${RTSP_PORT}/${path}`,
    '-map', '0:v:0', '-vf', `scale=${w}:${h},format=gray`, '-f', 'rawvideo', '-fps_mode', 'passthrough', '-flush_packets', '1', 'pipe:1'];
  const c = spawn(F, args, { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  kids.add(c);
  c.exited = false;
  c.once('exit', () => { c.exited = true; kids.delete(c); });
  const r = { c, times: [], flash: [], name };
  let buf = Buffer.alloc(0);
  let prevBright = false;
  c.stdout.on('data', (d) => {
    const now = performance.now();
    buf = Buffer.concat([buf, d]);
    while (buf.length >= w * h) {
      const f = buf.subarray(0, w * h);
      buf = buf.subarray(w * h);
      let sum = 0;
      for (let i = 0; i < f.length; i++) sum += f[i];
      const bright = sum / f.length > 225;
      r.times.push(now);
      if (bright && !prevBright) r.flash.push(now);
      prevBright = bright;
    }
  });
  r.stop = () => stop(c);
  return r;
}
/** Waits until the reader has delivered 50 frames (a loaded laptop starts an ffmpeg slowly: that start must not count as a gap), then `extraMs` more. */
async function framesFlowing(r, extraMs) {
  const t0 = Date.now();
  while (r.times.length < 50 && Date.now() - t0 < 30_000) await sleep(100);
  await sleep(extraMs);
}
/** The longest gap between two frames that arrived between times a and b (performance.now). */
function maxGap(r, a, b) {
  let g = 0;
  let prev = null;
  for (const t of r.times) {
    if (t < a) { prev = t; continue; }
    if (t > b) break;
    if (prev !== null) g = Math.max(g, t - prev);
    prev = t;
  }
  return Math.round(g);
}

/* ------------------------------------------------------------------ a minimal RTMP client for the flood (handshake, connect, createStream, publish) */

function amfStr(s) { const b = Buffer.from(s, 'utf8'); const h = Buffer.alloc(2); h.writeUInt16BE(b.length); return Buffer.concat([Buffer.from([2]), h, b]); }
function amfNum(n) { const b = Buffer.alloc(9); b[0] = 0; b.writeDoubleBE(n, 1); return b; }
function amfObj(o) {
  const parts = [Buffer.from([3])];
  for (const [k, v] of Object.entries(o)) {
    const kb = Buffer.from(k, 'utf8');
    const h = Buffer.alloc(2);
    h.writeUInt16BE(kb.length);
    parts.push(h, kb, typeof v === 'number' ? amfNum(v) : amfStr(v));
  }
  parts.push(Buffer.from([0, 0, 9]));
  return Buffer.concat(parts);
}
const amfNull = () => Buffer.from([5]);
function rtmpMessage(csid, type, streamId, payload) {
  const head = Buffer.alloc(12);
  head[0] = csid;
  head.writeUIntBE(payload.length, 4, 3);
  head[7] = type;
  head.writeUInt32LE(streamId, 8);
  const out = [head];
  for (let i = 0; i < payload.length; i += 128) {
    if (i > 0) out.push(Buffer.from([0xc0 | csid]));
    out.push(payload.subarray(i, i + 128));
  }
  return Buffer.concat(out);
}
/** One RTMP publish attempt with the given url parts. Resolves { closedAfterMs } when the server closes, or { open: true } after `holdMs`. */
function rtmpAttempt(path, user, pass, holdMs) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const s = net.connect(RTMP_PORT, '127.0.0.1');
    let done = false;
    let stage = 0;
    let got = 0;
    const end = (o) => { if (!done) { done = true; s.destroy(); resolve(o); } };
    const timer = setTimeout(() => end({ open: true }), holdMs);
    s.once('connect', () => {
      s.write(Buffer.concat([Buffer.from([3]), Buffer.alloc(1536, 7)]));
    });
    s.on('data', (d) => {
      got += d.length;
      if (stage === 0 && got >= 1 + 1536 + 1536) {
        stage = 1;
        s.write(Buffer.alloc(1536, 7)); // C2
        const app = `${path}${user === undefined ? '' : `?user=${user}&pass=${pass}`}`;
        const tc = `rtmp://127.0.0.1:${RTMP_PORT}/${app}`;
        s.write(rtmpMessage(3, 20, 0, Buffer.concat([amfStr('connect'), amfNum(1), amfObj({ app, type: 'nonprivate', flashVer: 'FMLE/3.0 (compatible; bench)', tcUrl: tc })])));
        s.write(rtmpMessage(3, 20, 0, Buffer.concat([amfStr('createStream'), amfNum(2), amfNull()])));
        s.write(rtmpMessage(8, 20, 1, Buffer.concat([amfStr('publish'), amfNum(3), amfNull(), amfStr(''), amfStr('live')])));
      }
    });
    s.once('error', () => { clearTimeout(timer); end({ closedAfterMs: Date.now() - t0, error: true }); });
    s.once('close', () => { clearTimeout(timer); end({ closedAfterMs: Date.now() - t0 }); });
  });
}

/* ------------------------------------------------------------------ MediaMTX log */

function logText() {
  try { return readFileSync(S.mtxLog, 'utf8'); } catch { return ''; }
}
function logSize() {
  try { return statSync(S.mtxLog).size; } catch { return 0; }
}

/* ------------------------------------------------------------------ checks */

const results = [];
const secretsSeen = new Set();
const note = (id, text) => results.push({ id, kind: 'note', text });
function rec(id, ok, text) {
  results.push({ id, kind: ok === null ? 'not measured' : ok ? 'pass' : 'fail', text });
  console.log(`${id} ${ok === null ? 'NOT MEASURED' : ok ? 'PASS' : 'FAIL'}: ${text}`);
}

/** Ends every RTMP and SRT connection on a path through the API and waits until the path is empty (a killed SRT publisher
 *  leaves its connection standing until the SRT timeout, which would make the next test look accepted). */
async function cleanPath(path) {
  for (const kind of ['rtmpconns', 'srtconns']) {
    const items = (await api('GET', `/v3/${kind}/list`)).json?.items ?? [];
    for (const c of items) if (c.path === path) await api('POST', `/v3/${kind}/kick/${c.id}`);
  }
  await waitNotReady(path, 6000, 50);
  await sleep(200);
}

/** Starts a publisher and says whether it was accepted (the path became ready and the process still runs) within `ms`. */
async function tryPublish(kind, url, path, ms = 7000) {
  await cleanPath(path);
  const c = publisher(kind, url, `${path}-${Date.now() % 100000}`);
  const t = await waitReady(path, ms, 150);
  const exitedEarly = c.exited;
  await sleep(300);
  const readyAfter = (await pathInfo(path)).ready;
  stop(c);
  await cleanPath(path);
  return { accepted: t >= 0 && readyAfter && !exitedEarly, readyMs: t };
}

async function checkI1() {
  const k1 = key(24);
  secretsSeen.add(k1);
  await setUsers([{ user: 'src1', pass: k1, path: 'surau-src-1' }, { user: 'src2', pass: S.k2, path: 'surau-src-2' }]);
  const cpuA = cpuSnap();
  const bad = key(24);
  secretsSeen.add(bad);
  const good = await tryPublish('rtmp', rtmpUrl('surau-src-1', 'src1', k1), 'surau-src-1');
  const wrong = await tryPublish('rtmp', rtmpUrl('surau-src-1', 'src1', bad), 'surau-src-1', 5000);
  const nokey = await tryPublish('rtmp', rtmpUrl('surau-src-1'), 'surau-src-1', 5000);
  const cross = await tryPublish('rtmp', rtmpUrl('surau-src-2', 'src1', k1), 'surau-src-2', 5000);
  const ok = good.accepted && !wrong.accepted && !nokey.accepted && !cross.accepted;
  rec('I1', ok, `good key accepted=${good.accepted} (ready after ${good.readyMs} ms); wrong key accepted=${wrong.accepted}; no key accepted=${nokey.accepted}; slot 2 with slot 1's key accepted=${cross.accepted}; user stored as sha256:<base64>; total cpu ${cpuPct(cpuA, cpuSnap())}%`);
}

async function checkI2() {
  const pass2 = S.p2; // srtPublishPassphrase of the slot was set at the start (a path patch drops the running publisher of that path)
  const cpuA = cpuSnap();
  const bad = key(24);
  const badPass = key(16);
  secretsSeen.add(bad);
  secretsSeen.add(badPass);
  const good = await tryPublish('srt', srtUrl('surau-src-2', 'src2', S.k2, pass2), 'surau-src-2');
  const wrongPass = await tryPublish('srt', srtUrl('surau-src-2', 'src2', S.k2, badPass), 'surau-src-2', 5000);
  const wrongKey = await tryPublish('srt', srtUrl('surau-src-2', 'src2', bad, pass2), 'surau-src-2', 5000);
  const rtmpNoKey = await tryPublish('rtmp', rtmpUrl('surau-src-2'), 'surau-src-2', 5000);
  const rtmpWithKey = await tryPublish('rtmp', rtmpUrl('surau-src-2', 'src2', S.k2), 'surau-src-2', 5000);
  const ok = good.accepted && !wrongPass.accepted && !wrongKey.accepted && !rtmpNoKey.accepted;
  rec('I2', ok, `SRT good accepted=${good.accepted} (ready after ${good.readyMs} ms); wrong passphrase accepted=${wrongPass.accepted}; wrong key accepted=${wrongKey.accepted}; RTMP to the SRT slot without key accepted=${rtmpNoKey.accepted}; total cpu ${cpuPct(cpuA, cpuSnap())}%`);
  note('I2', `information, not part of the pass rule: RTMP publish to the SRT slot with its user and key (no passphrase) accepted=${rtmpWithKey.accepted}. RTMP is not encrypted, so the SRT passphrase does not protect the slot while the RTMP listener is on; the key does.`);
}

async function checkI3() {
  await patchGlobal({ rtmp: false });
  const sPub = publisher('srt', srtUrl('surau-src-2', 'src2', S.k2, S.p2), 'i3');
  if ((await waitReady('surau-src-2', 8000)) < 0) { stop(sPub); rec('I3', false, 'the SRT publisher never became ready'); return; }
  const idOf = async () => ((await api('GET', '/v3/srtconns/list')).json?.items ?? []).find((c) => c.path === 'surau-src-2' && c.state === 'publish')?.id ?? null;
  const id0 = await idOf();
  const rd = reader('surau-src-2', 'i3');
  await framesFlowing(rd, 6000);
  // the control: the same reader over 6 s with nothing toggled. A laptop that cannot keep a 500 ms gap here cannot judge the toggle.
  const control = maxGap(rd, performance.now() - 6000, performance.now());
  if (control > 500) {
    rd.stop();
    stop(sPub);
    await waitNotReady('surau-src-2', 8000, 200);
    rec('I3', null, `control failed: with nothing toggled the reader's longest gap was ${control} ms (limit 500); the laptop is too busy to judge this check, run it again when the laptop is idle`);
    return;
  }
  const t0 = performance.now();
  const cpuA = cpuSnap();
  const off0 = await listening(RTMP_PORT);
  await patchGlobal({ rtmp: true, rtmpAddress: `127.0.0.1:${RTMP_PORT}` });
  await sleep(250);
  const on = await listening(RTMP_PORT);
  await sleep(3000);
  const idOn = await idOf();
  await patchGlobal({ rtmp: false });
  await sleep(250);
  const off1 = await listening(RTMP_PORT);
  await sleep(3000);
  const idOff = await idOf();
  const t1 = performance.now();
  const gapAfter = maxGap(rd, t0, t1);
  const alive = !rd.c.exited && !sPub.exited;
  const gapBefore = maxGap(rd, t0 - 4000, t0);
  const frames = rd.times.filter((t) => t >= t0 && t <= t1).length;
  const cpuB = cpuSnap();
  rd.stop();
  stop(sPub);
  await waitNotReady('surau-src-2', 8000, 200);
  const sameConn = id0 !== null && idOn === id0 && idOff === id0;
  const ok = alive && sameConn && gapAfter <= 500 && !off0 && on && !off1;
  rec('I3', ok, `RTMP port closed before=${!off0}, open after patch true=${on}, closed after patch false=${!off1}; SRT connection id unchanged=${sameConn}; reader and publisher alive=${alive}; longest reader gap during the toggles ${gapAfter} ms (${gapBefore} ms in the 4 s before), ${frames} frames in ${Math.round(t1 - t0)} ms; total cpu ${cpuPct(cpuA, cpuB)}%`);
  await patchGlobal({ rtmp: true, rtmpAddress: `127.0.0.1:${RTMP_PORT}` });
}

function median(a) {
  const s = [...a].sort((x, y) => x - y);
  return s.length === 0 ? NaN : s[Math.floor(s.length / 2)];
}

async function checkI4() {
  const k1 = S.users.find((u) => u.user === 'src1').pass;
  let pub = publisher('rtmp', rtmpUrl('surau-src-1', 'src1', k1), 'i4');
  if ((await waitReady('surau-src-1', 8000)) < 0) { stop(pub); rec('I4', false, 'the RTMP publisher never became ready'); return; }
  const direct = await pathInfo('surau-src-1');
  await patchPath('surau-cam', { source: `rtsp://box:${S.boxPass}@127.0.0.1:${RTSP_PORT}/surau-src-1`, sourceOnDemand: false });
  const readyMs = await waitReady('surau-cam', 15000);
  const cam = await pathInfo('surau-cam');
  const sameTracks = JSON.stringify([...direct.tracks].sort()) === JSON.stringify([...cam.tracks].sort());
  const rA = reader('surau-src-1', 'i4-direct');
  const rB = reader('surau-cam', 'i4-pull');
  await framesFlowing(rA, 1000);
  await framesFlowing(rB, 1000);
  const cpuA = cpuSnap();
  await sleep(32000);
  const cpuB = cpuSnap();
  const delays = [];
  for (const tb of rB.flash) {
    // the matching flash of the direct reader is the nearest one, and only if it is within 500 ms (flashes are 2 s apart,
    // 0.5 s apart in the pair of every 10 s, so a miss of one reader must not be matched to a neighbour)
    let best = null;
    for (const ta of rA.flash) if (best === null || Math.abs(tb - ta) < Math.abs(tb - best)) best = ta;
    if (best !== null && Math.abs(tb - best) < 400) delays.push(Math.round(tb - best));
  }
  rA.stop();
  rB.stop();
  // kill and restart: the pull must be ready again without a new patch
  const ret = [];
  for (let i = 0; i < 3; i++) {
    stop(pub);
    await waitNotReady('surau-src-1', 8000, 100);
    await waitNotReady('surau-cam', 8000, 100);
    await sleep(1000);
    const tRestart = Date.now();
    pub = publisher('rtmp', rtmpUrl('surau-src-1', 'src1', k1), `i4-r${i}`);
    const slot = await waitReady('surau-src-1', 10000, 50);
    const camBack = await waitReady('surau-cam', 15000, 50);
    ret.push({ slotMs: slot < 0 ? -1 : Date.now() - tRestart - (camBack < 0 ? 0 : 0) - 0, camMs: camBack < 0 ? -1 : Date.now() - tRestart });
    await sleep(1500);
  }
  stop(pub);
  await waitNotReady('surau-src-1', 8000, 200);
  const med = median(delays);
  const camRet = ret.map((r) => r.camMs);
  const worst = Math.max(...camRet);
  const ok = readyMs >= 0 && sameTracks && delays.length >= 5 && med < 150 && worst >= 0 && worst <= 5000;
  rec('I4', ok, `surau-cam pulled from surau-src-1 ready after ${readyMs} ms with tracks [${cam.tracks.join('+')}] vs direct [${direct.tracks.join('+')}] (same=${sameTracks}); added delay flash to flash: median ${med} ms, max ${Math.max(...delays)} ms over ${delays.length} flashes (target under 150); publisher restarted 3 times: pull ready again after ${camRet.join(', ')} ms from the restart of the publisher (slot ready after ${ret.map((r) => r.slotMs).join(', ')} ms), no new patch; total cpu ${cpuPct(cpuA, cpuB)}% during the 32 s delay measurement`);
  await patchPath('surau-cam', { source: 'publisher' });
}

async function checkI5() {
  const mark = logSize();
  const variants = [
    ['with the slot passphrase in the pull url, read passphrase set', `srt://127.0.0.1:${SRT_PORT}?streamid=read:surau-src-2:box:${S.boxPass}&passphrase=${S.p2}`, S.p2],
    ['without a passphrase in the pull url, read passphrase empty', `srt://127.0.0.1:${SRT_PORT}?streamid=read:surau-src-2:box:${S.boxPass}`, ''],
  ];
  const out = [];
  let firstOk = null;
  for (const [label, url, readPass] of variants) {
    // the slot is changed BEFORE its publisher starts: a path patch ends the publisher of that path
    await patchPath('surau-src-2', { srtReadPassphrase: readPass });
    await cleanPath('surau-src-2');
    const pub = publisher('srt', srtUrl('surau-src-2', 'src2', S.k2, S.p2), 'i5');
    if ((await waitReady('surau-src-2', 8000)) < 0) { stop(pub); out.push(`${label}: the SRT publisher never became ready`); continue; }
    await sleep(500);
    await patchPath('surau-pull-srt', { source: url, sourceOnDemand: false });
    const t = await waitReady('surau-pull-srt', 12000, 100);
    const info = await pathInfo('surau-pull-srt');
    out.push(`${label}: ready=${t >= 0}${t >= 0 ? ` after ${t} ms, source.type=${info.source?.type}, tracks [${info.tracks.join('+')}]` : ''}`);
    if (t >= 0 && firstOk === null) firstOk = { type: info.source?.type, tracks: info.tracks };
    await patchPath('surau-pull-srt', { source: 'publisher' });
    await waitNotReady('surau-pull-srt', 5000, 100);
    stop(pub);
    await cleanPath('surau-src-2');
  }
  await patchPath('surau-src-2', { srtReadPassphrase: '' });
  const lines = logText().slice(mark).split(/\r?\n/).filter((l) => /surau-pull-srt/.test(l));
  const prefixes = [...new Set(lines.map((l) => (l.match(/\[[^\]]+\]/g) ?? []).slice(0, 2).join('')))];
  rec('I5', firstOk !== null, `${out.join('; ')}; log line prefixes of the pull path: ${prefixes.join(' | ') || 'none'}; sample line: ${(lines[0] ?? '').replace(/^\S+\s+\S+\s+/, '').slice(0, 140)}`);
}

async function checkI6() {
  const k1 = S.users.find((u) => u.user === 'src1').pass;
  const res = {};
  // RTMP kick
  let pub = publisher('rtmp', rtmpUrl('surau-src-1', 'src1', k1), 'i6a');
  await waitReady('surau-src-1', 8000);
  let conns = (await api('GET', '/v3/rtmpconns/list')).json?.items ?? [];
  let c = conns.find((x) => x.path === 'surau-src-1' && x.state === 'publish');
  if (c) {
    const t0 = Date.now();
    const r = await api('POST', `/v3/rtmpconns/kick/${c.id}`);
    const gone = await waitNotReady('surau-src-1', 5000, 50);
    res.rtmp = { status: r.status, goneMs: gone, ms: Date.now() - t0, pubExited: await waitFor(() => pub.exited, 5000) };
  } else res.rtmp = { status: 'no connection found' };
  stop(pub);
  await sleep(500);
  // SRT kick
  pub = publisher('srt', srtUrl('surau-src-2', 'src2', S.k2, S.p2), 'i6b');
  await waitReady('surau-src-2', 8000);
  conns = (await api('GET', '/v3/srtconns/list')).json?.items ?? [];
  c = conns.find((x) => x.path === 'surau-src-2' && x.state === 'publish');
  if (c) {
    const t0 = Date.now();
    const r = await api('POST', `/v3/srtconns/kick/${c.id}`);
    const gone = await waitNotReady('surau-src-2', 5000, 50);
    res.srt = { status: r.status, goneMs: gone, ms: Date.now() - t0, pubExited: await waitFor(() => pub.exited, 5000) };
  } else res.srt = { status: 'no connection found' };
  stop(pub);
  await sleep(500);
  // rotation: old key keeps working until the kick (the check happens at connect only), then it is refused
  pub = publisher('rtmp', rtmpUrl('surau-src-1', 'src1', k1), 'i6c');
  await waitReady('surau-src-1', 8000);
  const k1b = key(24);
  secretsSeen.add(k1b);
  await setUsers([{ user: 'src1', pass: k1b, path: 'surau-src-1' }, S.users.find((u) => u.user === 'src2')]);
  await sleep(3000);
  const stillRunning = !pub.exited && (await pathInfo('surau-src-1')).ready;
  conns = (await api('GET', '/v3/rtmpconns/list')).json?.items ?? [];
  c = conns.find((x) => x.path === 'surau-src-1' && x.state === 'publish');
  if (c) await api('POST', `/v3/rtmpconns/kick/${c.id}`);
  await waitNotReady('surau-src-1', 5000, 50);
  stop(pub);
  await sleep(500);
  const oldKey = await tryPublish('rtmp', rtmpUrl('surau-src-1', 'src1', k1), 'surau-src-1', 5000);
  const newKey = await tryPublish('rtmp', rtmpUrl('surau-src-1', 'src1', k1b), 'surau-src-1', 7000);
  const ok = res.rtmp.status === 200 && res.rtmp.goneMs >= 0 && res.srt.status === 200 && res.srt.goneMs >= 0 && !oldKey.accepted && newKey.accepted;
  rec('I6', ok, `RTMP kick status ${res.rtmp.status}, path empty after ${res.rtmp.goneMs} ms, publisher process ended=${res.rtmp.pubExited}; SRT kick status ${res.srt.status}, path empty after ${res.srt.goneMs} ms, publisher ended=${res.srt.pubExited}; after a key rotation the running old-key publisher stayed connected for 3 s without a kick=${stillRunning} (so the kick is needed), after the kick the old key accepted=${oldKey.accepted}, the new key accepted=${newKey.accepted}`);
}
async function waitFor(fn, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (fn()) return true;
    await sleep(50);
  }
  return false;
}

function checkI7() {
  const text = logText().slice(0, S.i7End ?? undefined);
  const secrets = [...secretsSeen, S.boxPass, S.k2, S.p2];
  const hits = [];
  for (const s of secrets) if (s && text.includes(s)) hits.push(`${s.slice(0, 4)}... (${s.length} chars)`);
  const refusal = text.split(/\r?\n/).find((l) => /failed to authenticate/.test(l));
  const userLines = text.split(/\r?\n/).filter((l) => /\b(src1|src2)\b/.test(l));
  const hashLines = text.split(/\r?\n/).filter((l) => /sha256:/.test(l));
  const wholeLog = logText();
  const hitsAll = secrets.filter((s) => s && wholeLog.includes(s)).length;
  rec('I7', hits.length === 0, `scanned ${text.split(/\r?\n/).length} lines of the MediaMTX output (logLevel info) from the start to the end of I6 for ${secrets.length} values (every good key, wrong key, rotated key, the passphrase, the wrong passphrase, the box password): hits ${hits.length}${hits.length ? ' ' + hits.join(', ') : ''}; sha256 form printed in ${hashLines.length} lines; whole log to the end of the run: ${hitsAll} values found; lines that name the user: ${userLines.length}; a wrong-key refusal line reads: ${(refusal ?? 'none seen').replace(/^\S+\s+\S+\s+/, '')} (it names the connection address only: no path, no user, so the box cannot tell which source row a refusal belongs to from the log line alone)${userLines[0] ? ', first: ' + userLines[0].replace(/^\S+\s+/, '').slice(0, 160) : ''}`);
}

async function checkI8() {
  const k1 = S.users.find((u) => u.user === 'src1').pass;
  const pub = publisher('rtmp', rtmpUrl('surau-src-1', 'src1', k1), 'i8');
  if ((await waitReady('surau-src-1', 8000)) < 0) { stop(pub); rec('I8', false, 'the good RTMP publisher never became ready'); return; }
  const rd = reader('surau-src-1', 'i8');
  await framesFlowing(rd, 6000);
  const mark = logSize();
  // sanity of the client: a right-key attempt must be let through to the publish stage (the server keeps the connection open)
  const t0 = performance.now();
  const cpuA = cpuSnap();
  const wrong = key(24);
  secretsSeen.add(wrong);
  const attempts = [];
  const N = 200;
  const SPAN = 10_000;
  const base = performance.now();
  for (let i = 0; i < N; i++) {
    attempts.push(rtmpAttempt('surau-src-1', 'src1', wrong, 4000));
    const wait = base + ((i + 1) * SPAN) / N - performance.now();
    if (wait > 0) await sleep(wait);
  }
  const tSent = performance.now();
  const outcome = await Promise.all(attempts);
  const t1 = performance.now();
  await sleep(3000);
  const cpuB = cpuSnap();
  const gapDuring = maxGap(rd, t0, t1 + 3000);
  const gapBefore = maxGap(rd, t0 - 6000, t0);
  const stillOk = !pub.exited && !rd.c.exited && (await pathInfo('surau-src-1')).ready;
  const closed = outcome.filter((o) => o.closedAfterMs !== undefined).length;
  const heldOpen = outcome.filter((o) => o.open).length;
  const med = median(outcome.filter((o) => o.closedAfterMs !== undefined).map((o) => o.closedAfterMs));
  const newLog = logText().slice(mark);
  const refusals = newLog.split(/\r?\n/).filter((l) => /\bWAR\b.*failed to authenticate/.test(l)).length;
  const frames = rd.times.filter((t) => t >= t0 && t <= t1 + 3000).length;
  rd.stop();
  stop(pub);
  await waitNotReady('surau-src-1', 8000, 200);
  const ok = stillOk && gapDuring <= 500 && refusals >= N * 0.5 && closed + heldOpen === N;
  rec('I8', ok, `${N} wrong-key RTMP attempts (own minimal client: handshake, connect, createStream, publish) sent over ${Math.round((tSent - t0) / 100) / 10} s beside one good publisher; good stream longest gap ${gapDuring} ms during the flood and 3 s after (${gapBefore} ms in the 6 s before), ${frames} frames; good publisher and reader alive=${stillOk}; server closed ${closed} attempts (median ${med} ms after the attempt began), ${heldOpen} still open after 4 s (held by the failed-login pause); MediaMTX logged ${refusals} 'failed to authenticate' warnings; total cpu ${cpuPct(cpuA, cpuB)}% during the flood`);
}

/* ------------------------------------------------------------------ main */

async function main() {
  const a = parseArgs(process.argv.slice(2));
  const mtx = a.mediamtx ?? process.env.LIVE_IT_MEDIAMTX;
  F = a.ffmpeg ?? process.env.LIVE_IT_FFMPEG;
  if (!mtx || !F || !existsSync(mtx) || !existsSync(F)) {
    console.error('usage: bench-ingest.mjs --mediamtx <exe> --ffmpeg <exe> [--scratch <dir>] [--result <file.md>] [--only I3]  (a run of some checks keeps the other lines of the result file)');
    process.exit(2);
  }
  S.dir = a.scratch ?? join(tmpdir(), 'bench-ingest');
  mkdirSync(S.dir, { recursive: true });
  SIG = await import(pathToFileURL(join(HERE, 'fake-mic.mjs')).href);
  WAV = join(S.dir, 'speech.wav');
  SIG.makeSpeechWav(WAV, 300);
  S.boxPass = key(24);
  S.k2 = key(24);
  S.p2 = key(16);
  const cfg = join(S.dir, 'bench-ingest.yml');
  writeFileSync(cfg, readFileSync(join(HERE, 'bench-ingest.yml'), 'utf8').replace('BENCH_BOX_HASH', sha(S.boxPass).slice('sha256:'.length)));
  S.mtxLog = join(S.dir, 'mediamtx.log');
  const t0 = Date.now();
  const mtxProc = start(mtx, [cfg], S.mtxLog);
  const up = await waitFor(() => true, 10); // yield
  void up;
  for (let i = 0; i < 100; i++) {
    if ((await api('GET', '/v3/config/global/get').catch(() => ({ status: 0 }))).status === 200) break;
    await sleep(100);
  }
  const ver = spawnSync(mtx, ['--version'], { encoding: 'utf8', windowsHide: true }).stdout?.trim();
  const ffv = spawnSync(F, ['-version'], { encoding: 'utf8', windowsHide: true }).stdout?.split('\n')[0];
  const cpuStart = cpuSnap();
  const only = a.only ? new Set(a.only.split(',')) : null;
  const run = async (id, fn) => {
    if (only && !only.has(id)) return;
    try { await fn(); } catch (e) { rec(id, false, `the check threw: ${String(e?.message ?? e).slice(0, 200)}`); }
  };
  try {
    await setUsers([{ user: 'src2', pass: S.k2, path: 'surau-src-2' }]);
    await patchPath('surau-src-2', { srtPublishPassphrase: S.p2 });
    await run('I3', checkI3); // first: the listener starts off
    await patchGlobal({ rtmp: true, rtmpAddress: `127.0.0.1:${RTMP_PORT}` });
    await run('I1', checkI1);
    await run('I2', checkI2);
    await run('I4', checkI4);
    await run('I5', checkI5);
    await run('I6', checkI6);
    S.i7End = logSize();
    await run('I8', checkI8);
    if (!only || only.has('I7')) checkI7();
  } finally {
    stop(mtxProc);
    killAll();
  }
  const order = ['I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7', 'I8'];
  // a run of some checks keeps the lines of the others from the result file already there
  const kept = {};
  if (only && a.result && existsSync(a.result)) {
    for (const l of readFileSync(a.result, 'utf8').split(/\r?\n/)) {
      const m = /^- (I[1-8])[ ,]/.exec(l);
      if (m && !only.has(m[1])) (kept[m[1]] ??= []).push(l);
    }
  }
  const lines = [
    '# Ingest bench result (plan 2026.12.1, Task 2)',
    '',
    `Run: ${new Date().toISOString()}. Laptop: ${cpus().length} logical cores, ${cpus()[0]?.model?.trim()}. ${ver ? 'MediaMTX ' + ver + '. ' : ''}${ffv ?? ''}.`,
    `Run took ${Math.round((Date.now() - t0) / 1000)} s; total cpu load over the whole run ${cpuPct(cpuStart, cpuSnap())}%. All listeners 127.0.0.1 on test ports. Script: scripts/test/bench-ingest.mjs.`,
    '',
    'Format: id, pass or fail or not measured, measured value. Notes follow their check.',
    '',
  ];
  for (const id of order) {
    if (kept[id]) { lines.push(...kept[id]); continue; }
    for (const r of results.filter((x) => x.id === id)) lines.push(r.kind === 'note' ? `- ${r.id} note: ${r.text}` : `- ${r.id}, ${r.kind}, ${r.text}`);
    if (!results.some((x) => x.id === id && x.kind !== 'note')) lines.push(`- ${id}, not run, not run in this invocation`);
  }
  lines.push('');
  const out = a.result;
  if (out) {
    writeFileSync(out, lines.join('\n'));
    console.log('result written to', out);
  } else console.log(lines.join('\n'));
}

await main();
