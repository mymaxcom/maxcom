#!/usr/bin/env node
// Load test of the Box during a live (investigation iphone-live-investigation.md, "Test plan without a surau", part (b)).
//
// Starts a REAL Box server of this checkout (apps/box-server/src/main.ts) on a throwaway data folder, with its own MediaMTX and
// ffmpeg unpacked from dist/release-cache, a fake RTSP camera (its own MediaMTX plus ffmpeg publisher of scripts/test/fake-camera.mjs),
// YouTube off, TVs on, no internet. Then N TVs and M phones with REAL sessions (enrolment, challenge, signature, unlock; kiosk
// pairing for the TVs), and every 60 s one phone "reopen". It measures from the client side and reads the Box's own
// data/logs/requests.log (the timing log), prints both side by side and judges the limits below.
//
// CLI: node scripts/test/load-live.mjs [--profile surau|medium|large] [--minutes 5] [--idle] [--cpu-limit <percent of one core>]
//        [--tools <folder with mediamtx/mediamtx.exe and ffmpeg/ffmpeg.exe, kept>] [--out <folder for the result files>]
//        [--tv-readers] [--keep]
//   --idle        the same clients, no live.
//   --cpu-limit   the Box process tree is held to that share of ONE core (one core only, a hard cap): Windows job object.
//   --tv-readers  one ffmpeg RTSP reader per TV on the live path of the box MediaMTX (a stand-in for the WHEP session of a TV).
//   --keep        keep the temp folder (data folder, logs) for a look afterwards.
// Exit code: 0 all limits pass, 1 a limit failed, 2 the run could not be made.
//
// What is NOT simulated: WebRTC (WHEP) for the TVs (no WebRTC stack in Node and no new dependency allowed), TLS (the Box serves
// plain HTTP on the loopback; every client has its own 127.x.y.z source address so the per-address limits behave as for LAN
// phones), the phone's own browser work (parsing 8 MB of script).

import { spawn, spawnSync } from 'node:child_process';
import { webcrypto } from 'node:crypto';
import dgram from 'node:dgram';
import http from 'node:http';
import net from 'node:net';
import { cpus, networkInterfaces, tmpdir } from 'node:os';
import { existsSync, mkdirSync, mkdtempSync, openSync, closeSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { VARIANTS, VIEW_PASS, VIEW_USER, cameraConfig, publisherArgs } from './fake-camera.mjs';
import { makeSpeechWav } from './fake-mic.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '..', '..');
const BOX = join(REPO, 'apps', 'box-server');

/* ------------------------------------------------------------------ fixed before the run (from the investigation) */

/** Limits, in ms except where said. Targets to argue with, not measured facts (investigation, part (b)). A laptop pass does not clear the Atom. */
export const LIMITS = { statusP95: 100, statusP99: 300, stopP99: 1000, healthP95: 300, loopMax: 200, reopenApi: 3000, timeouts: 0 };

export const PROFILES = { surau: { tvs: 2, phones: 3 }, medium: { tvs: 4, phones: 8 }, large: { tvs: 8, phones: 16 } };

/**
 * The intervals of the real code (checked 2026-12-10):
 *  phone status   apps/surau-app/lib/features/live/live_controller.dart:700 (livePollInterval, 2 s), Timer.periodic at :1089
 *  phone health   apps/surau-app/lib/app/deps.dart:59 (healthPollInterval, 15 s), Timer.periodic at app/shell.dart:139-141
 *  phone picture  apps/surau-app/lib/features/live/live_source_widgets.dart:513 (SharedPictureView.every, 10 s: GET /api/live/notice/frame.jpg)
 *  TV link        apps/kiosk-display/src/data/linkState.ts:121 (every 5 s)
 *  TV events      apps/kiosk-display/src/data/bundle.ts:218 (one EventSource on /api/kiosk/events; the box heartbeat is 25 s, app.ts:294)
 *  client timeout apps/surau-app/lib/box/box_client.dart:81 (read 10 s)
 * The reopen cadence (60 s) is the brief's.
 */
export const EVERY = { phoneStatus: 2000, phoneHealth: 15000, phoneFrame: 10000, tvLink: 5000, reopen: 60000 };
const CLIENT_TIMEOUT_MS = 10_000;
// outside the measured window (set-up, a Box that is still starting, one held to a slice of a core) a request may take long: it is not judged
const SETUP_TIMEOUT_MS = 90_000;
const PIN = '482916'; // a test value of this throwaway Box only
const MEDIA_PORTS = { tcp: [9997, 8554, 8889], udp: [8189, 8890] };

/* ------------------------------------------------------------------ pure parts (tested by load-live.test.mjs) */

export function parseArgs(argv) {
  const o = { profile: 'surau', minutes: 5, idle: false, cpuLimit: null, tools: null, out: null, tvReaders: false, keep: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`a value is needed for ${a}`);
      return v;
    };
    if (a === '--profile') o.profile = val();
    else if (a === '--minutes') o.minutes = Number(val());
    else if (a === '--idle') o.idle = true;
    else if (a === '--cpu-limit') o.cpuLimit = Number(val());
    else if (a === '--tools') o.tools = resolve(val());
    else if (a === '--out') o.out = resolve(val());
    else if (a === '--tv-readers') o.tvReaders = true;
    else if (a === '--keep') o.keep = true;
    else throw new Error(`unknown option ${a}`);
  }
  if (!(o.profile in PROFILES)) throw new Error(`profile must be one of ${Object.keys(PROFILES).join(', ')}`);
  if (!Number.isFinite(o.minutes) || o.minutes <= 0) throw new Error('minutes must be a number above 0');
  if (o.cpuLimit !== null && (!Number.isFinite(o.cpuLimit) || o.cpuLimit < 5 || o.cpuLimit > 100)) throw new Error('cpu-limit must be a percent of one core, 5 to 100');
  return o;
}

/** Nearest-rank percentile (p in 1..100); null for no samples. */
export function percentile(values, p) {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))];
}

const r1 = (x) => (x === null ? null : Math.round(x * 10) / 10);

export function summarise(st) {
  return {
    n: st.ms.length,
    p50: r1(percentile(st.ms, 50)),
    p95: r1(percentile(st.ms, 95)),
    p99: r1(percentile(st.ms, 99)),
    max: st.ms.length === 0 ? null : r1(Math.max(...st.ms)),
    errors: st.errors,
    timeouts: st.timeouts,
  };
}

/** Lines of data/logs/requests.log at or after `sinceIso`: { at, route: "METHOD pattern", status, ms, loop }. A line that does not parse is skipped. */
export function parseRequestsLog(text, sinceIso) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    const m = /^(\S+) (\S+) (\S+) (\d+) (-?[\d.]+)ms loop=(\S+)$/.exec(line);
    if (m === null) continue;
    if (sinceIso !== undefined && m[1] < sinceIso) continue;
    const loop = m[6] === '-' ? null : Number(m[6]);
    rows.push({ at: m[1], route: `${m[2]} ${m[3]}`, status: Number(m[4]), ms: Number(m[5]), loop: Number.isFinite(loop) ? loop : null });
  }
  return rows;
}

/** Judges the measured values against the limits. A value that is null (not measured) is N/A, not a pass. */
export function evaluateLimits(limits, v) {
  const lt = (value, limit) => (value === null || value === undefined ? 'N/A' : value < limit ? 'PASS' : 'FAIL');
  return [
    { id: 'statusP95', text: `status p95 < ${limits.statusP95} ms`, value: v.statusP95, verdict: lt(v.statusP95, limits.statusP95) },
    { id: 'statusP99', text: `status p99 < ${limits.statusP99} ms`, value: v.statusP99, verdict: lt(v.statusP99, limits.statusP99) },
    { id: 'stopP99', text: `stop answered p99 < ${limits.stopP99} ms`, value: v.stopP99, verdict: lt(v.stopP99, limits.stopP99) },
    { id: 'healthP95', text: `health p95 < ${limits.healthP95} ms`, value: v.healthP95, verdict: lt(v.healthP95, limits.healthP95) },
    { id: 'loopMax', text: `event-loop delay max < ${limits.loopMax} ms`, value: v.loopMax, verdict: lt(v.loopMax, limits.loopMax) },
    { id: 'reopenApi', text: `reopen API part (all but the two big files) < ${limits.reopenApi} ms`, value: v.reopenApiMax, verdict: lt(v.reopenApiMax, limits.reopenApi) },
    { id: 'timeouts', text: `client timeouts = ${limits.timeouts}`, value: v.timeouts, verdict: v.timeouts === null || v.timeouts === undefined ? 'N/A' : v.timeouts <= limits.timeouts ? 'PASS' : 'FAIL' },
  ];
}

/* ------------------------------------------------------------------ processes and clean-up */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const kids = new Set();
let workDir = null;
let keepWork = false;
let cleaned = false;

function killTree(pid) {
  if (!pid) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  else {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      /* gone */
    }
  }
}

/** Ends every process this run started (whole trees, by PID) and removes the temp folder. Safe to call twice. */
function cleanup() {
  if (cleaned) return;
  cleaned = true;
  for (const k of kids) killTree(k.pid);
  kids.clear();
  if (workDir !== null && !keepWork) {
    try {
      rmSync(workDir, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
    } catch (e) {
      console.error(`could not remove ${workDir}: ${e.message}`);
    }
  }
}

function start(exe, args, o = {}) {
  const out = o.log ? openSync(o.log, 'a') : 'ignore';
  const c = spawn(exe, args, { stdio: ['ignore', out, out], windowsHide: true, cwd: o.cwd, env: o.env ?? process.env });
  if (o.log) closeSync(out);
  c.exited = false;
  c.once('exit', (code) => {
    c.exited = true;
    c.code = code;
    kids.delete(c);
  });
  c.once('error', () => {
    c.exited = true;
    kids.delete(c);
  });
  kids.add(c);
  return c;
}

/* ------------------------------------------------------------------ preflight, tools, machine facts */

function tcpBusy(port) {
  return new Promise((r) => {
    const s = net.connect(port, '127.0.0.1');
    s.once('connect', () => {
      s.destroy();
      r(true);
    });
    s.once('error', () => r(false));
  });
}

function udpBusy(port) {
  return new Promise((r) => {
    const s = dgram.createSocket('udp4');
    s.once('error', () => r(true));
    s.bind(port, () => s.close(() => r(false)));
  });
}

function freePort() {
  return new Promise((res, rej) => {
    const s = net.createServer();
    s.once('error', rej);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
  });
}

/** The Box refuses a camera on its own address, so the fake camera needs a private IPv4 of this machine the Box would also see: the first one is used for the camera address. */
function privateLanIp() {
  const ok = (ip) => /^10\./.test(ip) || /^10\.168\./.test(ip) || /^172\.(1[6-9]|2\d|3[01])\./.test(ip);
  for (const list of Object.values(networkInterfaces())) for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal && ok(a.address)) return a.address;
  return null;
}

function unpackTools(dir) {
  const cache = join(REPO, 'dist', 'release-cache');
  const find = (re) => readdirSync(cache).find((f) => re.test(f));
  const mz = find(/^mediamtx_.*windows_amd64\.zip$/);
  const fz = find(/^ffmpeg-.*win64.*\.zip$/);
  if (mz === undefined || fz === undefined) throw new Error(`mediamtx and ffmpeg zips not found in ${cache}`);
  const tar = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
  mkdirSync(join(dir, 'mediamtx'), { recursive: true });
  mkdirSync(join(dir, 'ffmpeg'), { recursive: true });
  let r = spawnSync(tar, ['-xf', join(cache, mz), '-C', join(dir, 'mediamtx'), 'mediamtx.exe'], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('could not unpack mediamtx');
  const list = spawnSync(tar, ['-tf', join(cache, fz)], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const member = (list.stdout ?? '').split(/\r?\n/).find((l) => /\/bin\/ffmpeg\.exe$/.test(l));
  if (member === undefined) throw new Error('ffmpeg.exe not found in the zip');
  r = spawnSync(tar, ['-xf', join(cache, fz), '-C', join(dir, 'ffmpeg'), '--strip-components=2', member], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('could not unpack ffmpeg');
}

const MEDIAMTX = (t) => join(t, 'mediamtx', 'mediamtx.exe');
const FFMPEG = (t) => join(t, 'ffmpeg', 'ffmpeg.exe');

/** A hard CPU cap for the Box and every process it starts afterwards, on one core: a Windows job object (no install). Needs no admin. */
const CAP_PS1 = `param([int]$TargetPid, [double]$PercentOfOneCore)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class MxJob {
  [StructLayout(LayoutKind.Sequential)] public struct RateInfo { public uint ControlFlags; public uint Rate; }
  [DllImport("kernel32.dll", SetLastError=true)] public static extern IntPtr CreateJobObject(IntPtr a, string n);
  [DllImport("kernel32.dll", SetLastError=true)] public static extern bool SetInformationJobObject(IntPtr j, int c, ref RateInfo i, int l);
  [DllImport("kernel32.dll", SetLastError=true)] public static extern bool AssignProcessToJobObject(IntPtr j, IntPtr p);
}
"@
$cores = [Environment]::ProcessorCount
$p = [System.Diagnostics.Process]::GetProcessById($TargetPid)
$p.ProcessorAffinity = [IntPtr]([int64]1 -shl ($cores - 1))
$job = [MxJob]::CreateJobObject([IntPtr]::Zero, $null)
if ($job -eq [IntPtr]::Zero) { throw 'CreateJobObject failed' }
$info = New-Object MxJob+RateInfo
$info.ControlFlags = 5
$info.Rate = [uint32][Math]::Max(1, [Math]::Round($PercentOfOneCore * 100.0 / $cores))
if (-not [MxJob]::SetInformationJobObject($job, 15, [ref]$info, 8)) { throw ('SetInformationJobObject failed ' + [Runtime.InteropServices.Marshal]::GetLastWin32Error()) }
if (-not [MxJob]::AssignProcessToJobObject($job, $p.Handle)) { throw ('AssignProcessToJobObject failed ' + [Runtime.InteropServices.Marshal]::GetLastWin32Error()) }
Write-Output ('capped ' + $TargetPid + ' to ' + $PercentOfOneCore + ' percent of one core (job rate ' + $info.Rate + ' of 10000 over ' + $cores + ' cores, one core only)')
`;

function capCpu(pid, percent) {
  if (process.platform !== 'win32') throw new Error('--cpu-limit is made for Windows (job object); not available here');
  const file = join(workDir, 'cap-cpu.ps1');
  writeFileSync(file, CAP_PS1, 'ascii');
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file, '-TargetPid', String(pid), '-PercentOfOneCore', String(percent)], { encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) throw new Error(`the CPU cap could not be set: ${(r.stderr || r.stdout || '').trim().slice(0, 300)}`);
  return (r.stdout || '').trim();
}

/** CPU seconds used so far by a process and all its descendants (PowerShell, about a second). {} on failure. */
function treeCpu(pid) {
  if (process.platform !== 'win32') return Promise.resolve({});
  const ps = `$all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId; $ids = @(${pid}); $i = 0; while ($i -lt $ids.Count) { $cur = $ids[$i]; $all | Where-Object { $_.ParentProcessId -eq $cur } | ForEach-Object { $ids += $_.ProcessId }; $i++ }; Get-Process -Id $ids -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Id) $($_.ProcessName) $($_.TotalProcessorTime.TotalSeconds)" }`;
  return new Promise((resolveP) => {
    const c = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    let out = '';
    c.stdout.on('data', (d) => {
      out += d;
    });
    c.once('error', () => resolveP({}));
    c.once('exit', () => {
      const m = {};
      for (const l of out.split(/\r?\n/)) {
        const [id, name, sec] = l.trim().split(' ');
        if (id && sec) m[`${name}:${id}`] = parseFloat(sec);
      }
      resolveP(m);
    });
  });
}

/* ------------------------------------------------------------------ the HTTP client of one phone or TV */

const G = { port: 0, measuring: false, stats: new Map(), reopens: [], notes: [] };

function stat(id) {
  let s = G.stats.get(id);
  if (s === undefined) {
    s = { ms: [], errors: 0, timeouts: 0, statuses: {}, bytes: 0 };
    G.stats.set(id, s);
  }
  return s;
}

class Client {
  constructor(name, addr) {
    this.name = name;
    this.addr = addr;
    this.agent = new http.Agent({ keepAlive: true, maxSockets: 6, localAddress: addr });
    this.cookie = null;
    this.token = null;
    this.deviceId = null;
    this.keys = null;
  }

  /** One request, timed from the call to the last body byte. Never throws. */
  req(method, path, o = {}) {
    const t0 = performance.now();
    const agent = o.agent ?? this.agent;
    return new Promise((res) => {
      let done = false;
      let timer = null;
      const fin = (r) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        r.ms = performance.now() - t0;
        if (o.stat !== undefined && G.measuring) {
          const s = stat(o.stat);
          if (r.timeout) s.timeouts++;
          else s.ms.push(r.ms);
          if (r.error !== undefined && !r.timeout) s.errors++;
          else if (r.status >= 400 && !(o.okStatus ?? []).includes(r.status)) s.errors++;
          s.statuses[r.timeout ? 'timeout' : r.error !== undefined ? 'error' : r.status] = (s.statuses[r.timeout ? 'timeout' : r.error !== undefined ? 'error' : r.status] ?? 0) + 1;
          s.bytes += r.bytes ?? 0;
        }
        res(r);
      };
      const headers = { ...(o.headers ?? {}) };
      if (this.token !== null && o.noAuth !== true) headers.authorization = `Bearer ${o.token ?? this.token}`;
      if (this.cookie !== null && o.noAuth !== true) headers.cookie = this.cookie;
      let payload = null;
      if (o.json !== undefined) {
        payload = Buffer.from(JSON.stringify(o.json));
        headers['content-type'] = 'application/json';
        headers['content-length'] = payload.length;
      }
      const r = http.request({ host: '127.0.0.1', port: G.port, method, path, agent, headers }, (resp) => {
        const chunks = [];
        let bytes = 0;
        resp.on('data', (d) => {
          bytes += d.length;
          if (o.keep) chunks.push(d);
        });
        resp.on('end', () => fin({ status: resp.statusCode, headers: resp.headers, bytes, body: o.keep ? Buffer.concat(chunks) : null }));
        resp.on('error', (e) => fin({ error: e.code ?? e.message, status: 0, bytes }));
      });
      timer = setTimeout(() => {
        r.destroy();
        fin({ timeout: true, error: 'timeout', status: 0, bytes: 0 });
      }, o.timeoutMs ?? (G.measuring ? CLIENT_TIMEOUT_MS : SETUP_TIMEOUT_MS));
      r.on('error', (e) => fin({ error: e.code ?? e.message, status: 0, bytes: 0 }));
      if (payload !== null) r.write(payload);
      r.end();
    });
  }

  async json(method, path, o = {}) {
    const r = await this.req(method, path, { ...o, keep: true });
    let j = null;
    try {
      j = r.body && r.body.length > 0 ? JSON.parse(r.body.toString('utf8')) : null;
    } catch {
      j = null;
    }
    return { ...r, j };
  }

  /** Enrols a fresh device key with a one-time code, over HTTP, the way the app does. */
  async enrol(code) {
    this.keys = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = await webcrypto.subtle.exportKey('jwk', this.keys.publicKey);
    const r = await this.json('POST', '/api/enrol/complete', { noAuth: true, json: { code, publicJwk: { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, platform: 'web', pin: PIN } });
    if (r.status !== 200) throw new Error(`enrol failed for ${this.name}: ${r.status} ${r.error ?? ''}`);
    this.deviceId = String(r.j.deviceId);
  }

  /** Challenge, signature, unlock: returns { token, steps } with the time of each step. */
  async unlock(boxId, o = {}) {
    const steps = {};
    const ch = await this.json('POST', '/api/auth/challenge', { noAuth: true, json: { deviceId: this.deviceId }, agent: o.agent, stat: o.statPrefix && `${o.statPrefix}challenge` });
    steps.challenge = ch.ms;
    if (ch.status !== 200) return { token: null, steps, status: ch.status };
    const nonce = String(ch.j.nonce);
    const msg = new TextEncoder().encode(`surau-unlock\n${boxId}\n${this.deviceId}\n${nonce}`);
    const sig = await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, this.keys.privateKey, msg);
    const un = await this.json('POST', '/api/auth/unlock', { noAuth: true, json: { deviceId: this.deviceId, nonce, signature: Buffer.from(sig).toString('base64url'), pin: PIN }, agent: o.agent, stat: o.statPrefix && `${o.statPrefix}unlock` });
    steps.unlock = un.ms;
    return { token: un.status === 200 ? String(un.j.token) : null, steps, status: un.status };
  }

  close() {
    this.agent.destroy();
  }
}

/* ------------------------------------------------------------------ the simulated people */

/** Runs `fn` every `ms`, first call after a random part of the interval; a call still in flight is not doubled (counted as skipped). */
function every(ms, fn, skipStat) {
  let busy = false;
  let stopped = false;
  const tick = async () => {
    if (stopped) return;
    if (busy) {
      if (G.measuring) G.skipped[skipStat] = (G.skipped[skipStat] ?? 0) + 1;
      return;
    }
    busy = true;
    try {
      await fn();
    } finally {
      busy = false;
    }
  };
  let iv = null;
  const first = setTimeout(() => {
    void tick();
    iv = setInterval(() => void tick(), ms);
  }, Math.random() * ms);
  return () => {
    stopped = true;
    clearTimeout(first);
    if (iv !== null) clearInterval(iv);
  };
}
G.skipped = {};

function startTv(tv) {
  const stops = [];
  let sse = null;
  let closing = false;
  const connect = () => {
    if (closing) return;
    const t0 = performance.now();
    const headers = { accept: 'text/event-stream', cookie: tv.cookie };
    const r = http.request({ host: '127.0.0.1', port: G.port, path: '/api/kiosk/events', method: 'GET', headers, agent: false, localAddress: tv.addr }, (resp) => {
      if (G.measuring) {
        const s = stat('tv SSE connect');
        s.ms.push(performance.now() - t0);
        s.statuses[resp.statusCode] = (s.statuses[resp.statusCode] ?? 0) + 1;
        if (resp.statusCode >= 400) s.errors++;
      }
      resp.on('data', (d) => {
        tv.sseBytes = (tv.sseBytes ?? 0) + d.length;
        tv.sseEvents = (tv.sseEvents ?? 0) + (d.toString().match(/\n\n/g) ?? []).length;
      });
      const again = () => {
        if (closing) return;
        tv.sseReconnects = (tv.sseReconnects ?? 0) + 1;
        setTimeout(connect, 2000);
      };
      resp.on('end', again);
      resp.on('error', again);
    });
    r.on('error', () => {
      if (!closing) setTimeout(connect, 2000);
    });
    r.end();
    sse = r;
  };
  connect();
  // what a TV page asks once at start, then every 5 s the link state
  void tv.req('GET', '/api/kiosk/bundle', { stat: 'tv bundle (start)' });
  void tv.req('GET', '/api/kiosk/content', { stat: 'tv content (start)' });
  void tv.req('GET', '/api/kiosk/live', { stat: 'tv live (start)' });
  stops.push(every(EVERY.tvLink, () => tv.req('GET', '/api/kiosk/link', { stat: 'tv link' }), 'tv link'));
  return () => {
    closing = true;
    for (const s of stops) s();
    sse?.destroy();
  };
}

function startPhone(p, live) {
  const stops = [];
  stops.push(every(EVERY.phoneStatus, () => p.req('GET', '/api/live/status', { stat: 'phone status' }), 'phone status'));
  stops.push(every(EVERY.phoneHealth, () => p.req('GET', '/api/health', { stat: 'phone health (signed in)' }), 'phone health'));
  if (live) stops.push(every(EVERY.phoneFrame, () => p.req('GET', '/api/live/notice/frame.jpg', { stat: 'phone frame.jpg', okStatus: [404] }), 'phone frame'));
  return () => {
    for (const s of stops) s();
  };
}

/**
 * The reopen of a page by one phone (a fresh connection each step set): the shell, the two big files with and without
 * `Accept-Encoding: br`, box info, health, challenge, unlock, health, status. API part = everything but the big files and the shell files.
 */
async function reopen(phone, boxId, haveApp) {
  const agent = new http.Agent({ keepAlive: true, maxSockets: 4, localAddress: phone.addr });
  const out = { at: new Date().toISOString(), steps: {}, big: {}, apiMs: 0, ok: true };
  const note = (name, r, big = false) => {
    (big ? out.big : out.steps)[name] = Math.round(r.ms * 10) / 10;
    if (r.timeout || r.status >= 400 || r.error !== undefined) out.ok = false;
    if (!big) out.apiMs += r.ms;
    if (G.measuring) {
      const s = stat(`reopen ${name}`);
      if (r.timeout) s.timeouts++;
      else s.ms.push(r.ms);
      if (r.status >= 400 || (r.error !== undefined && !r.timeout)) s.errors++;
      s.statuses[r.timeout ? 'timeout' : (r.error ?? r.status)] = (s.statuses[r.timeout ? 'timeout' : (r.error ?? r.status)] ?? 0) + 1;
    }
  };
  const opt = { agent, noAuth: true };
  try {
    if (haveApp) {
      note('shell: GET /app/', await phone.req('GET', '/app/', { ...opt, headers: { 'accept-encoding': 'br' } }));
      note('shell: bootstrap', await phone.req('GET', '/app/flutter_bootstrap.js', { ...opt, headers: { 'accept-encoding': 'br' } }));
      for (const [label, path] of [['main.dart.js', '/app/main.dart.js'], ['canvaskit.wasm', '/app/canvaskit/canvaskit.wasm']]) {
        note(`${label} (br)`, await phone.req('GET', path, { ...opt, headers: { 'accept-encoding': 'br' }, timeoutMs: 60_000 }), true);
        note(`${label} (no br)`, await phone.req('GET', path, { ...opt, timeoutMs: 60_000 }), true);
      }
      out.apiMs -= out.steps['shell: GET /app/'] + out.steps['shell: bootstrap'];
    }
    note('box info', await phone.req('GET', '/api/box/info', opt));
    note('health (anonymous)', await phone.req('GET', '/api/health', opt));
    const u = await phone.unlock(boxId, { agent });
    if (u.steps.challenge !== undefined) note('challenge', { ms: u.steps.challenge, status: u.token === null && u.steps.unlock === undefined ? u.status : 200 });
    if (u.steps.unlock !== undefined) note('unlock', { ms: u.steps.unlock, status: u.token === null ? u.status : 200 });
    if (u.token === null) out.ok = false;
    else {
      const withToken = { agent, token: u.token };
      note('health (signed in)', await phone.req('GET', '/api/health', withToken));
      note('status', await phone.req('GET', '/api/live/status', withToken));
    }
  } finally {
    agent.destroy();
  }
  out.apiMs = Math.round(out.apiMs * 10) / 10;
  return out;
}

/* ------------------------------------------------------------------ report */

const ROUTE_OF = {
  'phone status': 'GET /api/live/status',
  'phone health (signed in)': 'GET /api/health',
  'phone frame.jpg': 'GET /api/live/notice/frame.jpg',
  'tv link': 'GET /api/kiosk/link',
  'tv bundle (start)': 'GET /api/kiosk/bundle',
  'tv content (start)': 'GET /api/kiosk/content',
  'tv live (start)': 'GET /api/kiosk/live',
  'reopen shell: GET /app/': 'GET /app/',
  'reopen box info': 'GET /api/box/info',
  'reopen challenge': 'POST /api/auth/challenge',
  'reopen unlock': 'POST /api/auth/unlock',
  'live stop': 'POST /api/live/stop',
  'live start': 'POST /api/live/start',
};

const cell = (x) => (x === null || x === undefined ? '-' : String(x));

function table(rows, head) {
  const w = head.map((h, i) => Math.max(h.length, ...rows.map((r) => cell(r[i]).length)));
  const line = (r) => r.map((c, i) => (i === 0 ? cell(c).padEnd(w[i]) : cell(c).padStart(w[i]))).join('  ');
  return [line(head), line(w.map((n) => '-'.repeat(n))), ...rows.map(line)].join('\n');
}

function serverByRoute(rows) {
  const m = new Map();
  for (const r of rows) {
    let s = m.get(r.route);
    if (s === undefined) m.set(r.route, (s = { ms: [], errors: 0, timeouts: 0 }));
    s.ms.push(r.ms);
    if (r.status >= 400) s.errors++;
  }
  return m;
}

function buildReport(o, ctx) {
  const clientRows = [];
  const clientSum = {};
  for (const [id, st] of [...G.stats.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const s = summarise(st);
    clientSum[id] = { ...s, statuses: st.statuses, bytes: st.bytes };
    clientRows.push([id, s.n, s.p50, s.p95, s.p99, s.max, s.errors, s.timeouts]);
  }
  const srv = serverByRoute(ctx.serverRows);
  const serverRows = [];
  const serverSum = {};
  for (const [route, st] of [...srv.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const s = summarise(st);
    serverSum[route] = s;
    serverRows.push([route, s.n, s.p50, s.p95, s.p99, s.max, s.errors]);
  }
  const loops = ctx.serverRows.map((r) => r.loop).filter((x) => x !== null);
  const loopMax = loops.length === 0 ? null : Math.max(...loops);
  const sideRows = [];
  for (const [id, route] of Object.entries(ROUTE_OF)) {
    const c = clientSum[id];
    const sv = serverSum[route];
    if (c === undefined && sv === undefined) continue;
    sideRows.push([id, c?.n, c?.p50, c?.p95, c?.p99, c?.max, sv?.n, sv?.p50, sv?.p95, sv?.p99, sv?.max]);
  }
  const reopens = G.reopens;
  const reopenApiMax = reopens.length === 0 ? null : Math.max(...reopens.map((r) => r.apiMs));
  const allTimeouts = [...G.stats.values()].reduce((a, s) => a + s.timeouts, 0);
  const stopStat = G.stats.get('live stop');
  const values = {
    statusP95: clientSum['phone status']?.p95 ?? null,
    statusP99: clientSum['phone status']?.p99 ?? null,
    stopP99: stopStat === undefined ? null : r1(percentile(stopStat.ms, 99)),
    healthP95: clientSum['phone health (signed in)']?.p95 ?? null,
    loopMax,
    reopenApiMax,
    timeouts: allTimeouts,
  };
  const limits = evaluateLimits(LIMITS, values);
  return { clientRows, sideRows, serverRows, clientSum, serverSum, values, limits, reopens, loopMax, loopSamples: loops.length };
}

const HEAD_CLIENT = ['route (client side)', 'n', 'p50', 'p95', 'p99', 'max', 'err', 'timeout'];
const HEAD_SERVER = ['route (Box log)', 'n', 'p50', 'p95', 'p99', 'max', 'err'];
const HEAD_SIDE = ['route', 'c n', 'c p50', 'c p95', 'c p99', 'c max', 's n', 's p50', 's p95', 's p99', 's max'];

function printReport(o, rep, ctx) {
  const out = [];
  out.push(`\nLoad test: profile ${o.profile} (${PROFILES[o.profile].tvs} TVs + ${PROFILES[o.profile].phones} phones), ${o.minutes} min, ${o.idle ? 'IDLE (no live)' : 'LIVE (box-pulled camera, YouTube off, TVs on)'}${o.cpuLimit !== null ? `, Box held to ${o.cpuLimit}% of one core` : ''}`);
  out.push(`Laptop: ${cpus().length} logical cores, ${cpus()[0]?.model ?? '?'}; times in ms.`);
  out.push('\nClient side (what a phone or TV sees)\n' + table(rep.clientRows, HEAD_CLIENT));
  out.push('\nServer side (data/logs/requests.log of the Box, same window)\n' + table(rep.serverRows, HEAD_SERVER));
  out.push('\nSide by side (c = client, s = Box log)\n' + table(rep.sideRows, HEAD_SIDE));
  out.push(`\nEvent-loop delay in the Box log: max of the per-second p99 over ${rep.loopSamples} lines = ${cell(rep.loopMax)} ms`);
  if (ctx.cpu) out.push(`Box tree CPU in the window: ${ctx.cpu.seconds.toFixed(1)} s over ${ctx.cpu.wall.toFixed(0)} s wall = ${ctx.cpu.cores.toFixed(2)} cores on average (${Object.entries(ctx.cpu.byProc).map(([k, v]) => `${k} ${v.toFixed(1)} s`).join(', ')})`);
  out.push(`Requests skipped because the last one of the same client was still running: ${JSON.stringify(G.skipped)}`);
  if (ctx.tvInfo.length > 0) out.push(`TV event streams: ${ctx.tvInfo.map((t) => `${t.name} ${t.events} events, ${t.reconnects} reconnects`).join('; ')}`);
  if (rep.reopens.length > 0) {
    out.push('\nReopens (ms)');
    out.push(table(rep.reopens.map((r, i) => [i + 1, r.at.slice(11, 19), r.ok ? 'ok' : 'FAILED', r.apiMs, ...Object.entries(r.big).map(([k, v]) => `${k} ${v}`)]), ['#', 'at', 'result', 'API part', 'big files...']));
  }
  out.push('\nLimits (fixed in the script before the run; judged on the client side)');
  for (const l of rep.limits) out.push(`  ${l.verdict.padEnd(4)} ${l.text}   measured: ${cell(l.value)}`);
  for (const n of G.notes) out.push(`NOTE: ${n}`);
  console.log(out.join('\n'));
}

function markdown(o, rep, ctx) {
  const m = [];
  m.push(`# Load test ${ctx.startedAt}`);
  m.push(`Profile ${o.profile} (${PROFILES[o.profile].tvs} TVs, ${PROFILES[o.profile].phones} phones), ${o.minutes} min, ${o.idle ? 'idle' : 'live'}${o.cpuLimit !== null ? `, Box held to ${o.cpuLimit}% of one core` : ''}. Laptop: ${cpus().length} cores. Times in ms.`);
  m.push('\n| limit | measured | verdict |\n|---|---|---|');
  for (const l of rep.limits) m.push(`| ${l.text} | ${cell(l.value)} | ${l.verdict} |`);
  const md = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');
  m.push('\n## Client side\n' + md(HEAD_CLIENT, rep.clientRows));
  m.push('\n## Server side (Box requests.log)\n' + md(HEAD_SERVER, rep.serverRows));
  m.push(`\nEvent-loop delay max in the Box log: ${cell(rep.loopMax)} ms.`);
  if (G.notes.length > 0) m.push('\n' + G.notes.map((n) => `- ${n}`).join('\n'));
  return m.join('\n') + '\n';
}

/* ------------------------------------------------------------------ the run */

async function waitFor(fn, ms, what) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`timeout waiting for ${what}`);
    await sleep(250);
  }
}

/** Waits until the process tree has used under 5 percent of a core over a 4 s look; returns the ms waited, or null at the limit. */
async function waitQuiet(pid, maxMs) {
  const t0 = Date.now();
  let prev = await treeCpu(pid);
  let prevAt = Date.now();
  while (Date.now() - t0 < maxMs) {
    await sleep(4000);
    const cur = await treeCpu(pid);
    const now = Date.now();
    const used = Object.values(cur).reduce((a, b) => a + b, 0) - Object.values(prev).reduce((a, b) => a + b, 0);
    if (Object.keys(cur).length > 0 && used / ((now - prevAt) / 1000) < 0.05) return now - t0;
    prev = cur;
    prevAt = now;
  }
  return null;
}

async function main() {
  let o;
  try {
    o = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`${e.message}\nusage: node scripts/test/load-live.mjs [--profile surau|medium|large] [--minutes N] [--idle] [--cpu-limit PERCENT_OF_ONE_CORE] [--tools DIR] [--out DIR] [--tv-readers] [--keep]`);
    return 2;
  }
  keepWork = o.keep;
  const prof = PROFILES[o.profile];
  const startedAt = new Date().toISOString().replace(/[:.]/g, '-');
  const outDir = o.out ?? join(tmpdir(), 'maxcom-loadtest-results');
  // node:sqlite prints an experimental warning when the product's database module is loaded here
  process.removeAllListeners('warning');

  for (const p of MEDIA_PORTS.tcp) if (await tcpBusy(p)) throw new Error(`TCP port ${p} is in use (a Box or MediaMTX of this laptop is running); the load test needs the media ports free`);
  for (const p of MEDIA_PORTS.udp) if (await udpBusy(p)) throw new Error(`UDP port ${p} is in use (a Box or MediaMTX of this laptop is running); the load test needs the media ports free`);
  const lanIp = o.idle ? null : privateLanIp();
  if (!o.idle && lanIp === null) throw new Error('no private IPv4 address (10.x, 172.16-31.x, 10.168.x) on this machine: the Box accepts a camera only on such an address. Connect to a network (it needs no internet) or use --idle.');

  workDir = mkdtempSync(join(tmpdir(), 'maxcom-loadtest-'));
  const data = join(workDir, 'data');
  mkdirSync(data, { recursive: true });
  const tools = o.tools ?? join(workDir, 'tools');
  if (o.tools === null) {
    console.log('Unpacking MediaMTX and ffmpeg from dist/release-cache ...');
    unpackTools(tools);
  }
  if (!existsSync(MEDIAMTX(tools)) || !existsSync(FFMPEG(tools))) throw new Error(`tools missing in ${tools} (need mediamtx/mediamtx.exe and ffmpeg/ffmpeg.exe)`);

  // ---- seed the throwaway data folder with the product's own modules, before the Box starts (the way the tests do)
  const P = (rel) => import(pathToFileURL(join(BOX, 'src', rel)).href);
  const { openDb } = await P('db.ts');
  const { setupFromCli } = await P('setup/complete.ts');
  const { boxId: boxIdOf } = await P('auth/secrets.ts');
  const { createUser } = await P('auth/users.ts');
  const { beginEnrolment } = await P('auth/devices.ts');
  const { CameraStore } = await P('live/camera.ts');
  const { LOCAL_SURAU_ID } = await P('tenant.ts');
  const db = openDb(join(data, 'surau.db'));
  const boxId = boxIdOf(data);
  const setup = setupFromCli(db, data, boxId, { adminName: 'Penguji Beban', surauName: 'Surau Ujian Beban' });
  const code = (user, name) => beginEnrolment(db, { userId: user.id, deviceName: name }, 'local', { canManageSuperadmin: true }).code;
  const adminCode = code(setup.user, 'Admin');
  const phoneCodes = [];
  for (let i = 1; i <= prof.phones; i++) {
    const u = createUser(db, { name: `Telefon ${i}`, roles: ['live'] }, 'local', LOCAL_SURAU_ID);
    phoneCodes.push(code(u, `Telefon ${i}`));
  }
  let camUrl = null;
  let camPort = null;
  if (!o.idle) {
    camPort = await freePort();
    camUrl = `rtsp://${VIEW_USER}:${VIEW_PASS}@${lanIp}:${camPort}/${VARIANTS.h264aac}`;
    // saved with the product's own store and rules; its "this is the box itself" check cannot be met with a camera on this
    // same laptop, so it is given no list of the box's own addresses (a real camera is another device)
    new CameraStore(data, { boxIps: [] }).save({ url: camUrl });
  }
  db.close();

  // ---- the fake camera: its own MediaMTX on the LAN address (the Box must reach it by a private address) and one publisher
  if (!o.idle) {
    const camDir = join(workDir, 'camera');
    mkdirSync(camDir, { recursive: true });
    const wav = join(camDir, 'speech.wav');
    // 30 s of the signal, played in a loop below: a long file would be synthesised sample by sample in JS (slow, a gigabyte of memory)
    makeSpeechWav(wav, 30);
    const cfg = cameraConfig(camPort).replace(`rtspAddress: 127.0.0.1:${camPort}`, `rtspAddress: ${lanIp}:${camPort}`).replace('rtspTransports: [tcp, udp]', 'rtspTransports: [tcp]').replace(`    ips: ['127.0.0.1', '::1']`, `    ips: ['127.0.0.1', '::1', '${lanIp}']`);
    writeFileSync(join(camDir, 'camera-mediamtx.yml'), cfg);
    start(MEDIAMTX(tools), [join(camDir, 'camera-mediamtx.yml')], { log: join(camDir, 'mediamtx.log') });
    await waitFor(() => tcpBusyOn(lanIp, camPort), 45_000, 'the fake camera MediaMTX');
    const args = publisherArgs('h264aac', { port: camPort, wav, size: '1280x720' }).map((a) => (a.startsWith('rtsp://127.0.0.1') ? a.replace('127.0.0.1', lanIp) : a));
    // the speech file is played in a loop: `-stream_loop -1` goes before the `-i` of the wav
    args.splice(args.indexOf(wav) - 1, 0, '-stream_loop', '-1');
    start(FFMPEG(tools), args, { log: join(camDir, 'publisher.log') });
  }

  // ---- the Box
  G.port = await freePort();
  const env = { ...process.env, SURAU_DB: join(data, 'surau.db'), SURAU_DATA_DIR: data, SURAU_PORT: String(G.port), SURAU_ROLE: 'box', SURAU_LIVE_TOOLS: tools, SURAU_MDNS: '0', NODE_NO_WARNINGS: '1',
    // the product's own safety net (sync/register.ts isBlockedUnderTest): a Box with this set never contacts the MAXCOM production cloud, so the
    // throwaway Box does not register itself there; nothing else in the product reads it
    VITEST: '1' };
  delete env.SURAU_KIOSK_TOKEN;
  delete env.SURAU_HTTPS_PORT;
  const boxLog = join(workDir, 'box.log');
  const boxStartedAt = Date.now();
  const box = start(process.execPath, [join(BOX, 'src', 'main.ts')], { env, cwd: BOX, log: boxLog });
  if (o.cpuLimit !== null) console.log(capCpu(box.pid, o.cpuLimit));
  const probe = new Client('probe', '127.0.0.1');
  await waitFor(async () => {
    if (box.exited) throw new Error(`the Box exited at start (code ${box.code}); see ${boxLog}${keepWork ? '' : ' (use --keep)'}\n${readFileSync(boxLog, 'utf8').slice(-1500)}`);
    const r = await probe.req('GET', '/api/health', { noAuth: true, timeoutMs: 2000 });
    return r.status === 200;
  }, o.cpuLimit !== null ? 300_000 : 60_000, 'the Box to answer');
  console.log(`Box up on port ${G.port} (pid ${box.pid}) after ${Math.round((Date.now() - boxStartedAt) / 1000)} s.`);
  if (/registered with the MAXCOM cloud/.test(readFileSync(boxLog, 'utf8'))) throw new Error('the throwaway Box registered itself with the MAXCOM cloud; stopped');
  const haveApp = (await probe.req('GET', '/app/', { noAuth: true })).status === 200;
  if (!haveApp) G.notes.push('/app/ is not served by this checkout (apps/box-server/public/app missing): the reopen ran without the shell and the two big files.');

  // ---- clients with real sessions
  const admin = new Client('admin', '127.0.3.1');
  await admin.enrol(adminCode);
  admin.token = (await admin.unlock(boxId)).token;
  if (admin.token === null) throw new Error('the admin could not unlock');
  const phones = [];
  for (let i = 0; i < prof.phones; i++) {
    const p = new Client(`phone ${i + 1}`, `127.0.2.${i + 1}`);
    await p.enrol(phoneCodes[i]);
    p.token = (await p.unlock(boxId)).token;
    if (p.token === null) throw new Error(`${p.name} could not unlock`);
    phones.push(p);
  }
  // the Box does its own start-up work (and, when idle, a real ffmpeg capability trial) after it answers: the run waits until the Box tree
  // is quiet, so that work is not in the window
  const quiet = await waitQuiet(box.pid, o.cpuLimit !== null ? 300_000 : 120_000);
  if (quiet === null) G.notes.push('the Box tree was still busy after the wait for quiet: its start-up work may be inside the window');
  else console.log(`Box quiet after ${Math.round(quiet / 1000)} s.`);
  const tvs = [];
  for (let i = 0; i < prof.tvs; i++) {
    const tv = new Client(`tv ${i + 1}`, `127.0.1.${i + 1}`);
    const begin = await tv.json('POST', '/api/kiosk/pair/begin', { noAuth: true });
    if (begin.status !== 200) throw new Error(`TV pairing began with ${begin.status}`);
    const ap = await admin.json('POST', '/api/kiosk/pair/approve', { json: { code: begin.j.code, deviceName: `TV ${i + 1}` } });
    if (ap.status !== 200) throw new Error(`TV pairing approve ${ap.status}`);
    const poll = await tv.json('POST', '/api/kiosk/pair/poll', { noAuth: true, json: { pollToken: begin.j.pollToken } });
    const sc = poll.headers['set-cookie'];
    if (poll.status !== 200 || !sc) throw new Error(`TV pairing poll ${poll.status}`);
    tv.cookie = String(Array.isArray(sc) ? sc[0] : sc).split(';')[0];
    tvs.push(tv);
  }
  console.log(`${tvs.length} TVs paired, ${phones.length} phones signed in.`);

  // ---- the live
  G.measuring = true; // the live start is timed too
  if (!o.idle) {
    const en = await admin.json('PUT', '/api/settings/liveCamera', { json: { enabled: true } });
    if (en.status !== 200) throw new Error(`could not switch the camera on: ${en.status}`);
  }
  G.measuring = false;

  const stopClients = [];
  for (const tv of tvs) stopClients.push(startTv(tv));
  for (const p of phones) stopClients.push(startPhone(p, !o.idle));
  let readers = [];
  const cleanClients = () => {
    for (const s of stopClients) s();
    for (const c of readers) killTree(c.pid);
  };

  let liveInfo = null;
  if (!o.idle) {
    G.measuring = true;
    // the camera's own sound only: the Box must not open this laptop's microphone for a test
    const audio = { camera: { enabled: true, volume: 100 }, deviceMic: { enabled: false, volume: 0 }, boxInput: { enabled: false, volume: 0 } };
    const body = { kuliahId: null, source: 'android', outputs: { kiosk: true, youtube: false }, youtubeVia: 'device', video: 'external', videoPath: 'box', audio };
    const st = await phones[0].json('POST', '/api/live/start', { json: body, stat: 'live start', timeoutMs: 60_000 });
    G.measuring = false;
    if (st.status !== 200) throw new Error(`the live did not start: ${st.status} ${st.body ? st.body.toString('utf8').slice(0, 300) : st.error}`);
    await sleep(10_000); // the pull, the first picture and the first notice frame
    const s2 = await phones[0].json('GET', '/api/live/status');
    liveInfo = { session: !!s2.j?.session, boxPulled: s2.j?.session?.boxPulled ?? null, warnings: s2.j?.warnings ?? [], mediamtxRunning: s2.j?.mediamtx?.running ?? null };
    console.log(`Live started: ${JSON.stringify(liveInfo)}`);
    if (!liveInfo.session) throw new Error('the live is not on after the start');
    if (liveInfo.warnings.length > 0) G.notes.push(`the live showed warnings after 10 s: ${liveInfo.warnings.join(', ')}`);
    G.notes.push('YouTube is off, so the live has no broadcast id: GET /api/live/notice/frame.jpg answers 404 at once and the frame grab (an ffmpeg spawn and two MediaMTX edits every 30 s, investigation F4) is NOT exercised.');
    if (o.tvReaders) {
      const pass = readFileSync(join(data, 'secret', 'mediamtx.pass'), 'utf8').trim();
      for (let i = 0; i < tvs.length; i++) readers.push(start(FFMPEG(tools), ['-hide_banner', '-loglevel', 'error', '-nostdin', '-rtsp_transport', 'tcp', '-i', `rtsp://box:${pass}@127.0.0.1:8554/surau`, '-c', 'copy', '-f', 'null', '-'], { log: join(workDir, `tvreader${i}.log`) }));
      G.notes.push('--tv-readers: each TV has an ffmpeg RTSP reader on the box MediaMTX (plain RTP, no WebRTC encryption): a lower bound of the cost of a WHEP session.');
    }
  }

  // ---- measure
  if (o.idle) G.notes.push('Idle run: the Box starts its own capability trial (a real ffmpeg encode) when idle and 120 s old; in a run that long it lands inside the window, as it would on a real idle Box.');
  await sleep(2000);
  const sinceIso = new Date().toISOString();
  const cpu0 = await treeCpu(box.pid);
  const t0 = Date.now();
  G.measuring = true;
  const durMs = o.minutes * 60_000;
  const reopenPhone = phones[phones.length - 1];
  let reopenTimer = null;
  let reopening = false;
  const doReopen = async () => {
    if (reopening) return;
    reopening = true;
    try {
      G.reopens.push(await reopen(reopenPhone, boxId, haveApp));
    } finally {
      reopening = false;
    }
  };
  const firstReopen = Math.min(20_000, durMs / 3);
  const reopenFirst = setTimeout(() => {
    void doReopen();
    reopenTimer = setInterval(() => void doReopen(), EVERY.reopen);
  }, firstReopen);
  const tick = setInterval(() => process.stdout.write(`\r  ${Math.round((Date.now() - t0) / 1000)} s of ${Math.round(durMs / 1000)} s`), 5000);
  for (const end = Date.now() + durMs; Date.now() < end; ) {
    if (box.exited) {
      clearInterval(tick);
      cleanClients();
      throw new Error(`the Box exited during the run (code ${box.code}); see ${boxLog}${keepWork ? '' : ' (use --keep)'}`);
    }
    await sleep(Math.min(1000, end - Date.now()));
  }
  clearTimeout(reopenFirst);
  if (reopenTimer !== null) clearInterval(reopenTimer);
  while (reopening) await sleep(200);
  clearInterval(tick);

  if (!o.idle) {
    const sp = await phones[0].json('POST', '/api/live/stop', { json: {}, stat: 'live stop', timeoutMs: 30_000 });
    if (sp.status !== 200) G.notes.push(`POST /api/live/stop answered ${sp.status}`);
    await sleep(3000);
  }
  G.measuring = false;
  const cpu1 = await treeCpu(box.pid);
  const wall = (Date.now() - t0) / 1000;
  const tvInfo = tvs.map((t) => ({ name: t.name, events: t.sseEvents ?? 0, reconnects: t.sseReconnects ?? 0 }));
  cleanClients();
  process.stdout.write('\n');

  // ---- the Box's own log (flushed every 2 s)
  await sleep(2500);
  const logDir = join(data, 'logs');
  let text = '';
  for (const f of ['requests.log.1', 'requests.log']) if (existsSync(join(logDir, f))) text += readFileSync(join(logDir, f), 'utf8');
  if (text === '') G.notes.push('the Box wrote no requests.log in the window');
  const serverRows = parseRequestsLog(text, sinceIso);
  let cpuInfo = null;
  const sum = (m) => Object.values(m).reduce((a, b) => a + b, 0);
  if (Object.keys(cpu0).length > 0 && Object.keys(cpu1).length > 0) {
    const byProc = {};
    for (const [k, v] of Object.entries(cpu1)) {
      const name = k.split(':')[0];
      byProc[name] = (byProc[name] ?? 0) + v - (cpu0[k] ?? 0);
    }
    const seconds = sum(cpu1) - sum(cpu0);
    cpuInfo = { seconds, wall, cores: seconds / wall, byProc };
  }
  const ctx = { serverRows, tvInfo, cpu: cpuInfo, startedAt, liveInfo };
  const rep = buildReport(o, ctx);
  printReport(o, rep, ctx);

  mkdirSync(outDir, { recursive: true });
  const base = join(outDir, `load-${o.profile}-${o.idle ? 'idle' : 'live'}${o.cpuLimit !== null ? `-cpu${o.cpuLimit}` : ''}-${startedAt}`);
  writeFileSync(`${base}.json`, JSON.stringify({ args: o, limits: LIMITS, intervals: EVERY, machine: { cores: cpus().length, model: cpus()[0]?.model }, liveInfo, cpu: cpuInfo, skipped: G.skipped, tvInfo, notes: G.notes, ...rep }, null, 2));
  writeFileSync(`${base}.md`, markdown(o, rep, ctx));
  console.log(`\nResults: ${base}.json and ${base}.md`);
  if (keepWork) console.log(`Kept: ${workDir}`);
  return rep.limits.some((l) => l.verdict === 'FAIL') ? 1 : 0;
}

function tcpBusyOn(host, port) {
  return new Promise((r) => {
    const s = net.connect(port, host);
    s.once('connect', () => {
      s.destroy();
      r(true);
    });
    s.once('error', () => r(false));
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  process.on('exit', cleanup);
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGBREAK']) {
    process.on(sig, () => {
      console.error(`\n${sig}: cleaning up`);
      cleanup();
      process.exit(130);
    });
  }
  main().then(
    (code) => {
      cleanup();
      process.exit(code);
    },
    (e) => {
      console.error(`\nFAILED: ${e.message}`);
      cleanup();
      process.exit(2);
    },
  );
}
