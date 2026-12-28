import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:net';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './helpers/must.ts';

const doctorPath = fileURLToPath(new URL('../../../scripts/setup/doctor.ps1', import.meta.url));
const cmdPath = fileURLToPath(new URL('../../../scripts/setup/Semak MAXCOM.cmd', import.meta.url));
const src = readFileSync(doctorPath, 'utf8');
const cmd = readFileSync(cmdPath, 'utf8');
const isWin = process.platform === 'win32';

const CHECK_IDS = [
  'health_http', 'theme', 'mic_access', 'health_https', 'release', 'cert_days', 'fw_webrtc', 'fw_srt', 'fw_rtmp', 'fw_https', 'tools', 'task_box',
  'task_renew', 'task_firewall', 'task_kiosk', 'box_account', 'acl_data', 'acl_root', 'disk', 'log_warnings', 'box_id', 'capability',
];
const PFX_PASS = 'SECRET-PFX-PASS-9f3a1c7e-do-not-print';

const dirs: string[] = [];
const children: ChildProcess[] = [];
afterEach(() => {
  for (const c of children.splice(0)) c.kill();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('doctor.ps1 static checks', () => {
  it('doctor.ps1 and Semak MAXCOM.cmd are pure ASCII with CRLF line ends', () => {
    for (const text of [src, cmd]) {
      for (let i = 0; i < text.length; i++) expect(text.charCodeAt(i)).toBeLessThan(128);
      expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    }
  });

  it('only reads: no Set-, Remove-, Register-, icacls /grant or netsh add', () => {
    expect(src).not.toMatch(/\bSet-/);
    expect(src).not.toMatch(/\bRemove-/);
    expect(src).not.toMatch(/\bRegister-/);
    expect(src).not.toMatch(/icacls[^\r\n]*\/grant/i);
    expect(src).not.toMatch(/netsh[^\r\n]*\badd\b/i);
    expect(src).not.toMatch(/Unregister|Start-ScheduledTask|Stop-|Enable-|Disable-|New-Item|Out-File|Add-Content|WriteAllText/);
    expect(src).not.toContain('&&');
    expect(src).not.toMatch(/\?\?|\?\./);
  });

  it('box_account also looks at the IPv6 loopback, so a foreign owner of [::1]:<port> is reported (F15)', () => {
    const line = src.split('\n').find((l) => l.includes('Get-PortOwner $port | Where-Object')) ?? '';
    for (const a of ["'127.0.0.1'", "'0.0.0.0'", "'::'", "'::1'"]) expect(line, a).toContain(`$_.Address -eq ${a}`);
  });

  it('declares the documented parameters and every check id', () => {
    for (const p of ['$InstallRoot', '$Wait', '[switch]$Json', '$ExpectBoxId', '[switch]$SkipSystemChecks']) expect(src).toContain(p);
    for (const id of CHECK_IDS) expect(src, id).toContain(`'${id}'`);
  });

  it('reports an invalid theme in the same health answer, with the exact BM sentences', () => {
    // the Malay text is the first entry of its message in the table; the check names the key
    expect(src).toContain("'theme_bad'      = @('Tema tidak sah: TV memakai tema asas. Buka aplikasi MAX Admin Client, Tetapan, Templat paparan.',");
    expect(src).toContain("'theme_ok'       = @('tema paparan sah',");
    expect(src).toContain("'theme_none'     = @('tema paparan: tiada laporan',");
    expect(src).toContain("Add-Check 'theme' 'fail' (Get-Msg 'theme_bad')");
    expect(src).toContain("Add-Check 'theme' 'ok' (Get-Msg 'theme_ok')");
    expect(src).toContain("Add-Check 'theme' 'ok' (Get-Msg 'theme_none')");
    expect(src).toContain('themeOk');
    expect(src.indexOf("Test-Run 'theme'")).toBeGreaterThan(src.indexOf("Test-Run 'health_http'"));
    expect(src.indexOf("Test-Run 'theme'")).toBeLessThan(src.indexOf("Test-Run 'release'"));
  });

  it('uses the names the setup writes: tasks, firewall rules, accounts, data ACL', () => {
    for (const s of ['MAXCOM Box', 'MaxcomCertRenew', 'MAXCOM Live Firewall', 'MAXCOM Kiosk']) expect(src).toContain(s);
    for (const s of ['MAXCOM Live WebRTC', 'MAXCOM Live SRT', 'MAXCOM Box HTTPS']) expect(src).toContain(s);
    for (const s of ['S-1-5-18', 'S-1-5-32-544', 'S-1-5-19', 'Get-MaxcomDataAclProblem', 'box-leaf.cer']) expect(src).toContain(s);
    expect(src).toContain('perlukan Run as administrator');
  });

  it('checks the firewall with the NetSecurity cmdlets and filters, not netsh text (locale neutral)', () => {
    for (const s of ['Get-NetFirewallRule', 'Get-NetFirewallPortFilter', 'Get-NetFirewallApplicationFilter', 'Get-NetFirewallAddressFilter']) expect(src).toContain(s);
    expect(src).not.toMatch(/netsh/i);
  });

  it('does not override certificate validation and never reads pfx.pass', () => {
    expect(src).not.toMatch(/ServerCertificateValidationCallback|ServerCertificateCustomValidationCallback|CertificatePolicy|-SkipCertificateCheck/);
    expect(src).not.toContain('pfx.pass');
  });

  it('Semak MAXCOM.cmd runs doctor.ps1 on the folder above bin and pauses', () => {
    expect(cmd).toContain('@echo off');
    expect(cmd).toContain('powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0doctor.ps1" -InstallRoot "%~dp0.." %*');
    expect(cmd).toMatch(/ & if not errorlevel 100 pause\r\n$/); // 100 and up: the Arabic window already ran, no pause
  });
});

interface Env {
  base: string;
  root: string;
  data: string;
  port: number;
  boxKey: Buffer;
}

function tmp(): string {
  const d = mkdtempSync(join(tmpdir(), "maxcom uji & 'doctor' "));
  dirs.push(d);
  return d;
}

async function freePort(): Promise<number> {
  return await new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => resolve(p));
    });
  });
}

/** A hand-made installed layout (what setup -LayoutOnly leaves) in a temp folder with a space, & and '. */
async function makeEnv(version = '2026.11.1'): Promise<Env> {
  const base = tmp();
  const root = join(base, 'Program Files', 'MAXCOM');
  const data = join(base, 'ProgramData', 'MAXCOM', 'data');
  const port = await freePort();
  const rel = join(root, 'releases', version);
  mkdirSync(rel, { recursive: true });
  writeFileSync(join(rel, 'release.json'), JSON.stringify({ v: 1, version, platform: 'windows', workspaceLinks: [] }));
  writeFileSync(join(rel, '.ok'), '');
  symlinkSync(rel, join(root, 'current'), 'junction');
  mkdirSync(join(root, 'state'), { recursive: true });
  mkdirSync(join(data, 'secret'), { recursive: true });
  mkdirSync(join(data, 'logs'), { recursive: true });
  const boxKey = Buffer.from('00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff', 'hex');
  writeFileSync(join(data, 'secret', 'box.key'), boxKey);
  writeFileSync(join(data, 'secret', 'pfx.pass'), PFX_PASS);
  writeFileSync(join(data, 'surau.db'), 'x');
  writeFileSync(join(root, 'box-config.json'), JSON.stringify({ v: 1, dataDir: data, env: { SURAU_PORT: String(port) } }));
  writeFileSync(
    join(root, 'state', 'install.json'),
    JSON.stringify({ v: 1, installRoot: root, dataDir: data, ip: '127.0.0.1', kiosk: 'tiada', port, httpsPort: 18443, version }),
  );
  return { base, root, data, port, boxKey };
}

async function startFakeBox(e: Env, version = '2026.11.1', extra: Record<string, unknown> = {}): Promise<ChildProcess> {
  const code = [
    "const http = require('node:http');",
    "http.createServer((q, s) => {",
    "  if (q.url.split('?')[0] === '/api/health') { s.setHeader('content-type', 'application/json'); s.end(JSON.stringify({ ok: true, version: process.env.FAKE_VERSION, ...JSON.parse(process.env.FAKE_EXTRA || '{}') })); return; }",
    "  s.statusCode = 404; s.end('x');",
    "}).listen(Number(process.env.FAKE_PORT), '127.0.0.1');",
  ].join('\n');
  const child = spawn(process.execPath, ['-e', code], {
    env: { ...process.env, FAKE_PORT: String(e.port), FAKE_VERSION: version, FAKE_EXTRA: JSON.stringify(extra) },
    stdio: 'ignore',
  });
  children.push(child);
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${e.port}/api/health`);
      if (r.ok) return child;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('fake box did not start');
}

interface Check { id: string; state: 'ok' | 'fail' | 'skip'; text: string }
interface Report { ok: boolean; checks: Check[] }

function runDoctor(args: string[], timeout = 120_000, env: Record<string, string> = {}) {
  const t0 = Date.now();
  const r = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', doctorPath, ...args],
    { encoding: 'utf8', timeout, env: { ...process.env, ...env } },
  );
  return { status: r.status, out: `${r.stdout ?? ''}`, err: `${r.stderr ?? ''}`, ms: Date.now() - t0 };
}

function parse(out: string): Report {
  return JSON.parse(out.trim()) as Report;
}

function byId(rep: Report, id: string): Check {
  const c = rep.checks.find((x) => x.id === id);
  if (!c) throw new Error(`check ${id} missing`);
  return c;
}

function listAll(dir: string, out: Map<string, number> = new Map()): Map<string, number> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    out.set(p, st.mtimeMs);
    if (st.isDirectory()) listAll(p, out);
  }
  return out;
}

describe.runIf(isWin)('doctor.ps1 runs', () => {
  it('-Json -SkipSystemChecks with the box up: health_http and release ok, system checks skip, exit 0', async () => {
    const e = await makeEnv();
    await startFakeBox(e);
    const r = runDoctor(['-InstallRoot', e.root, '-Json', '-SkipSystemChecks']);
    expect(r.status, r.out + r.err).toBe(0);
    const rep = parse(r.out);
    expect(rep.ok).toBe(true);
    expect(rep.checks.map((c) => c.id)).toEqual(CHECK_IDS);
    expect(byId(rep, 'health_http').state).toBe('ok');
    expect(byId(rep, 'release').state).toBe('ok');
    expect(byId(rep, 'release').text).toContain('2026.11.1');
    for (const id of ['health_https', 'cert_days', 'fw_webrtc', 'fw_srt', 'fw_rtmp', 'fw_https', 'tools', 'task_box', 'task_renew', 'task_firewall', 'task_kiosk', 'box_account', 'acl_data', 'acl_root', 'disk', 'log_warnings']) {
      expect(byId(rep, id).state, id).toBe('skip');
    }
    expect(byId(rep, 'box_id').state).toBe('skip');
    // an older box sends no themeOk: nothing to report, and that is not a failure
    expect(byId(rep, 'theme')).toMatchObject({ state: 'ok', text: 'tema paparan: tiada laporan' });
  }, 120_000);

  it('the theme check: themeOk true is ok, themeOk false fails with the instruction and exit 1', async () => {
    const good = await makeEnv();
    await startFakeBox(good, '2026.11.1', { themeOk: true });
    const ok = parse(runDoctor(['-InstallRoot', good.root, '-Json', '-SkipSystemChecks']).out);
    expect(byId(ok, 'theme')).toMatchObject({ state: 'ok', text: 'tema paparan sah' });
    const bad = await makeEnv();
    await startFakeBox(bad, '2026.11.1', { themeOk: false });
    const r = runDoctor(['-InstallRoot', bad.root, '-Json', '-SkipSystemChecks']);
    expect(r.status).toBe(1);
    expect(byId(parse(r.out), 'theme')).toMatchObject({ state: 'fail', text: 'Tema tidak sah: TV memakai tema asas. Buka aplikasi MAX Admin Client, Tetapan, Templat paparan.' });
    const text = runDoctor(['-InstallRoot', bad.root, '-SkipSystemChecks']);
    expect(text.out).toContain('GAGAL: theme: Tema tidak sah: TV memakai tema asas. Buka aplikasi MAX Admin Client, Tetapan, Templat paparan.');
  }, 120_000);

  it('the mic_access check: sound arrives is ok; denied fails with the fix; no devices seen while Windows lists one fails; none anywhere is ok', async () => {
    const run = async (mic: unknown, endpoints: string) => {
      const e = await makeEnv();
      await startFakeBox(e, '2026.11.1', mic === undefined ? {} : { mic });
      const r = runDoctor(['-InstallRoot', e.root, '-Json', '-SkipSystemChecks'], 120_000, { MAXCOM_DOCTOR_CAPTURE_ENDPOINTS: endpoints });
      return { status: r.status, check: byId(parse(r.out), 'mic_access'), out: r.out };
    };
    const ok = await run({ devices: 1, code: 'ok' }, '1');
    expect(ok.check.state).toBe('ok');
    expect(ok.check.text).toContain('bunyi sampai');
    const denied = await run({ devices: 1, code: 'access_denied' }, '1');
    expect(denied.status).toBe(1);
    expect(denied.check.state).toBe('fail');
    expect(denied.check.text).toContain('Windows tidak membenarkan MAXCOM menggunakan Mic-in.');
    const hidden = await run({ devices: 0, code: 'no_device' }, '2');
    expect(hidden.check.state).toBe('fail');
    expect(hidden.check.text).toContain('Windows menyenaraikan 2 peranti rakaman tetapi MAXCOM tidak melihat satu pun');
    const none = await run({ devices: 0, code: 'no_device' }, '0');
    expect(none.check).toMatchObject({ state: 'ok', text: 'Mic-in: tiada peranti rakaman pada PC ini' });
    const untested = await run({ devices: 1, code: 'untested' }, '1');
    expect(untested.check.state).toBe('ok');
    const old = await run(undefined, '1'); // an older box reports nothing: not a failure
    expect(old.check.state).toBe('skip');
  }, 240_000);

  it('the mic_access check gives each answer its own advice: no_tool, list_failed, device_unavailable, silent, and a machine-wide Deny is named', async () => {
    const run = async (mic: unknown, endpoints: string, machine = 'Allow') => {
      const e = await makeEnv();
      await startFakeBox(e, '2026.11.1', { mic });
      const r = runDoctor(['-InstallRoot', e.root, '-Json', '-SkipSystemChecks'], 120_000, { MAXCOM_DOCTOR_CAPTURE_ENDPOINTS: endpoints, MAXCOM_DOCTOR_MIC_MACHINE: machine });
      return byId(parse(r.out), 'mic_access');
    };
    const noTool = await run({ devices: 0, code: 'no_tool' }, '1');
    expect(noTool.state).toBe('fail');
    expect(noTool.text).toContain('alat siaran (ffmpeg) tiada');
    expect(noTool.text).not.toContain('Windows tidak membenarkan');
    const listFailed = await run({ devices: 0, code: 'list_failed' }, '1');
    expect(listFailed.state).toBe('fail');
    expect(listFailed.text).toContain('senarai peranti rakaman MAXCOM tidak dapat dibaca');
    expect(listFailed.text).not.toContain('Windows tidak membenarkan');
    const busy = await run({ devices: 1, code: 'device_unavailable' }, '1');
    expect(busy.state).toBe('fail');
    expect(busy.text).toContain('tidak dapat membukanya');
    expect(busy.text).toContain('tidak sedang digunakan');
    expect(busy.text).not.toContain('Windows tidak membenarkan');
    const silent = await run({ devices: 1, code: 'silent' }, '1');
    expect(silent.state).toBe('fail');
    expect(silent.text).toContain('disambung dan tidak dibisukan');
    expect(silent.text).not.toContain('Windows tidak membenarkan');
    // access denied while the whole PC blocks microphones: the advice names the machine-wide setting
    const denyAll = await run({ devices: 1, code: 'access_denied' }, '1', 'Deny');
    expect(denyAll.state).toBe('fail');
    expect(denyAll.text).toContain('Windows menyekat mikrofon untuk seluruh PC ini');
    expect(denyAll.text).toContain('Let desktop apps access your microphone');
    const denyOne = await run({ devices: 1, code: 'access_denied' }, '1', 'Allow');
    expect(denyOne.text).toContain('Windows tidak membenarkan MAXCOM menggunakan Mic-in.');
    expect(denyOne.text).not.toContain('seluruh PC');
  }, 400_000);

  it('text mode prints OK / LANGKAU lines in BM and never the pfx.pass content', async () => {
    const e = await makeEnv();
    await startFakeBox(e);
    const r = runDoctor(['-InstallRoot', e.root, '-SkipSystemChecks']);
    expect(r.status, r.out + r.err).toBe(0);
    expect(r.out).toMatch(/^OK health_http /m);
    expect(r.out).toMatch(/^OK release /m);
    expect(r.out).toMatch(/^LANGKAU health_https: /m);
    expect(r.out).toContain('Semak MAXCOM: semua semakan yang dijalankan lulus.');
    expect(r.out + r.err).not.toContain(PFX_PASS);
    expect(r.out + r.err).not.toContain(e.boxKey.toString('hex'));
  }, 120_000);

  it('with the box stopped: health_http fails, exit 1, and -Wait 3 returns in about 3 s', async () => {
    const e = await makeEnv();
    const r = runDoctor(['-InstallRoot', e.root, '-Json', '-SkipSystemChecks', '-Wait', '3']);
    expect(r.status, r.out + r.err).toBe(1);
    const rep = parse(r.out);
    expect(rep.ok).toBe(false);
    expect(byId(rep, 'health_http').state).toBe('fail');
    expect(byId(rep, 'release').state).toBe('ok');
    expect(r.ms).toBeGreaterThan(2500);
    expect(r.ms).toBeLessThan(25_000);
    const r0 = runDoctor(['-InstallRoot', e.root, '-Json', '-SkipSystemChecks']);
    expect(r0.status).toBe(1);
    expect(r0.ms).toBeLessThan(r.ms);
  }, 120_000);

  it('-Wait picks the box up when it starts during the wait', async () => {
    const e = await makeEnv();
    const p = new Promise<ReturnType<typeof runDoctor>>((resolve) => {
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', doctorPath, '-InstallRoot', e.root, '-Json', '-SkipSystemChecks', '-Wait', '30'],
        { stdio: ['ignore', 'pipe', 'pipe'] },
      );
      let out = '';
      child.stdout.on('data', (d) => (out += String(d)));
      child.on('close', (code) => resolve({ status: code, out, err: '', ms: 0 }));
    });
    await new Promise((r) => setTimeout(r, 2500));
    await startFakeBox(e);
    const r = await p;
    expect(r.status, r.out).toBe(0);
    expect(byId(parse(r.out), 'health_http').state).toBe('ok');
  }, 120_000);

  it('-ExpectBoxId: the right id passes, a wrong id fails box_id, a malformed id is refused', async () => {
    const e = await makeEnv();
    await startFakeBox(e);
    const id = createHash('sha256').update(e.boxKey).digest('hex').slice(0, 16);
    const good = runDoctor(['-InstallRoot', e.root, '-Json', '-SkipSystemChecks', '-ExpectBoxId', id]);
    expect(good.status, good.out + good.err).toBe(0);
    expect(byId(parse(good.out), 'box_id').state).toBe('ok');
    const bad = runDoctor(['-InstallRoot', e.root, '-Json', '-SkipSystemChecks', '-ExpectBoxId', '0123456789abcdef']);
    expect(bad.status).toBe(1);
    const c = byId(parse(bad.out), 'box_id');
    expect(c.state).toBe('fail');
    expect(c.text).toContain(id);
    expect(bad.out).not.toContain(e.boxKey.toString('hex'));
    const junk = runDoctor(['-InstallRoot', e.root, '-Json', '-ExpectBoxId', 'not-hex']);
    expect(junk.status).not.toBe(0);
  }, 180_000);

  it('without -SkipSystemChecks a bare layout fails the install checks and the elevated checks skip or fail, never ok', async () => {
    const e = await makeEnv();
    await startFakeBox(e);
    const r = runDoctor(['-InstallRoot', e.root, '-Json']);
    expect(r.status, r.out + r.err).toBe(1);
    const rep = parse(r.out);
    expect(byId(rep, 'health_http').state).toBe('ok');
    expect(byId(rep, 'health_https').state).toBe('fail');
    expect(byId(rep, 'cert_days').state).toBe('fail');
    expect(byId(rep, 'tools').state).toBe('fail');
    for (const id of ['task_box', 'task_renew', 'task_firewall', 'acl_data', 'acl_root', 'box_account']) {
      const c = byId(rep, id);
      expect(c.state, id).not.toBe('ok');
      if (c.state === 'skip') expect(c.text).toBe('perlukan Run as administrator');
    }
    expect(byId(rep, 'task_kiosk').state).not.toBe('ok');
  }, 120_000);

  it('cert_days reads pki\\box-leaf.cer: ok with a warning under 60 days, fail when expired', () => {
    const e = { base: tmp() };
    const mk = (name: string, notBefore: string, notAfter: string) =>
      `$c = New-SelfSignedCertificate -Subject 'CN=maxcom-doctor-test-${name}' -CertStoreLocation Cert:\\CurrentUser\\My -NotBefore ${notBefore} -NotAfter ${notAfter}; ` +
      `try { Export-Certificate -Cert $c -FilePath '${join(e.base, name + '.cer').replaceAll("'", "''")}' -Type CERT | Out-Null } finally { foreach ($s in 'My', 'CA') { Remove-Item -LiteralPath "Cert:\\CurrentUser\\$s\\$($c.Thumbprint)" -Force -ErrorAction SilentlyContinue } }`;
    const script = [
      mk('soon', '(Get-Date).AddDays(-10)', '(Get-Date).AddDays(20)'),
      mk('past', '(Get-Date).AddDays(-30)', '(Get-Date).AddDays(-5)'),
      mk('far', '(Get-Date).AddDays(-1)', '(Get-Date).AddDays(400)'),
    ].join('; ');
    const mkc = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8', timeout: 120_000 });
    expect(mkc.status, `${mkc.stdout}${mkc.stderr}`).toBe(0);
    const results: Record<string, Check> = {};
    const result = (name: string): Check => must(results[name], `cert_days result for ${name}`);
    for (const name of ['soon', 'past', 'far']) {
      const root = join(e.base, name, 'MAXCOM');
      const data = join(e.base, name, 'data');
      mkdirSync(join(root, 'state'), { recursive: true });
      mkdirSync(join(data, 'pki'), { recursive: true });
      writeFileSync(join(root, 'box-config.json'), JSON.stringify({ v: 1, dataDir: data, env: { SURAU_PORT: '1' } }));
      writeFileSync(join(data, 'pki', 'box-leaf.cer'), readFileSync(join(e.base, name + '.cer')));
      const r = runDoctor(['-InstallRoot', root, '-Json']);
      results[name] = byId(parse(r.out), 'cert_days');
    }
    expect(result('soon').state).toBe('ok');
    expect(result('soon').text).toMatch(/AMARAN.*(19|20) hari/);
    expect(result('past').state).toBe('fail');
    expect(result('far').state).toBe('ok');
    expect(result('far').text).not.toContain('AMARAN');
    expect(result('far').text).toMatch(/\b(39[89]|400) hari/);
  }, 240_000);

  describe('renewal task when the root key is on another PC', () => {
    const fn = (name: string): string => {
      const m = new RegExp(`function ${name}[\\s\\S]*?\\r?\\n\\}\\r?\\n`).exec(src);
      return must(m, `function ${name} in doctor.ps1`)[0];
    };
    const runPs = (script: string, env: Record<string, string> = {}) =>
      spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8', timeout: 120_000, env: { ...process.env, ...env } });

    it('a turned-off SYSTEM task with the root key elsewhere and a valid leaf is a warning; any other state is judged as before', () => {
      const r = runPs([
        fn('Get-RenewTaskVerdict'),
        "'A=' + (Get-RenewTaskVerdict 'off' $true $true $true $true)",
        "'B=' + (Get-RenewTaskVerdict 'off' $true $true $false $true)",
        "'C=' + (Get-RenewTaskVerdict '' $false $true $false $true)",
        "'D=' + (Get-RenewTaskVerdict 'user' $false $true $true $true)",
        "'E=' + (Get-RenewTaskVerdict 'none' $false $false $true $true)",
        "'F=' + (Get-RenewTaskVerdict 'off' $true $false $true $true)",
        "'G=' + (Get-RenewTaskVerdict 'off' $true $true $true $false)",
      ].join('\n'));
      expect(r.status, `${r.stdout}${r.stderr}`).toBe(0);
      const out = r.stdout;
      expect(out).toContain('A=elsewhere');
      expect(out).toContain('B=fail');
      expect(out).toContain('C=ok');
      expect(out).toContain('D=fail');
      expect(out).toContain('E=fail');
      expect(out).toContain('F=fail');
      expect(out).toContain('G=fail');
    });

    it('Test-RootKeyElsewhere: true when the key is not in the store list, false when it is (fake list, no store writes) or there is no root file', () => {
      const base = tmp();
      mkdirSync(join(base, 'pki'));
      const script = [
        fn('Test-RootKeyElsewhere'),
        "$k = [System.Security.Cryptography.RSA]::Create(2048)",
        "$r = New-Object System.Security.Cryptography.X509Certificates.CertificateRequest('CN=Uji Root', $k, [System.Security.Cryptography.HashAlgorithmName]::SHA256, [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)",
        "$c = $r.CreateSelfSigned((Get-Date).AddDays(-1), (Get-Date).AddDays(30))",
        "'NOFILE=' + (Test-RootKeyElsewhere $env:UJI_PKI @())",
        "[System.IO.File]::WriteAllBytes((Join-Path $env:UJI_PKI 'root-ca.cer'), $c.Export('Cert'))",
        "'EMPTY=' + (Test-RootKeyElsewhere $env:UJI_PKI @())",
        "$other = [pscustomobject]@{ Thumbprint = 'AB' * 20; HasPrivateKey = $true }",
        "'OTHER=' + (Test-RootKeyElsewhere $env:UJI_PKI @($other))",
        "$noKey = [pscustomobject]@{ Thumbprint = $c.Thumbprint; HasPrivateKey = $false }",
        "'NOKEY=' + (Test-RootKeyElsewhere $env:UJI_PKI @($noKey))",
        "$here = [pscustomobject]@{ Thumbprint = $c.Thumbprint; HasPrivateKey = $true }",
        "'PRESENT=' + (Test-RootKeyElsewhere $env:UJI_PKI @($other, $here))",
      ].join('\n');
      const r = runPs(script, { UJI_PKI: join(base, 'pki') });
      expect(r.status, `${r.stdout}${r.stderr}`).toBe(0);
      expect(r.stdout).toContain('NOFILE=False');
      expect(r.stdout).toContain('EMPTY=True');
      expect(r.stdout).toContain('OTHER=True');
      expect(r.stdout).toContain('NOKEY=True');
      expect(r.stdout).toContain('PRESENT=False');
    });

    it('a dedicated PC with no screen account recorded is a warning in every language, so an unattended setup does not fail', () => {
      expect(src).toContain("'kiosk_noaccount' = @('AMARAN: ");
      expect(src).toMatch(/'kiosk_noaccount' = @\('AMARAN: [^\r\n]*-KioskUser[^\r\n]*, 'WARNING: [^\r\n]*-KioskUser/);
      const ar = JSON.parse(readFileSync(fileURLToPath(new URL('../../../scripts/setup/lang-ar.json', import.meta.url)), 'utf8')) as Record<string, string>;
      expect(ar['kiosk_noaccount']).toMatch(/[\u0600-\u06ff]/);
      expect(ar['kiosk_noaccount']).toContain('-KioskUser');
      const i = src.indexOf("Test-Run 'task_kiosk'");
      const block = src.slice(i, src.indexOf("Test-Run 'box_account'"));
      expect(block).toContain("if ([string]$state.kioskUser -eq '') { Add-Check 'task_kiosk' 'ok' (Get-KioskNoAccountText (Get-ScheduledTask -TaskName 'MAXCOM Kiosk' -ErrorAction SilentlyContinue)); return }");
      expect(block).toContain("Add-Check 'task_kiosk' 'fail' (Get-Msg 'kiosk_nouser')");
    });

    it('no account recorded but a MAXCOM Kiosk task is there: the warning names the account of the task, in every language', () => {
      const r = runPs([
        'function Get-Msg($k, $v) { "$k|$v" }',
        fn('Get-KioskNoAccountText'),
        "'A=' + (Get-KioskNoAccountText $null)",
        "'B=' + (Get-KioskNoAccountText ([pscustomobject]@{ Principal = [pscustomobject]@{ UserId = 'PC\\Skrin' } }))",
        "'C=' + (Get-KioskNoAccountText ([pscustomobject]@{ Principal = [pscustomobject]@{ UserId = '' } }))",
      ].join('\n'));
      expect(r.status, `${r.stdout}${r.stderr}`).toBe(0);
      expect(r.stdout).toMatch(/A=kiosk_noaccount\|\r?\n/);
      expect(r.stdout).toContain('B=kiosk_noaccount_task|PC\\Skrin');
      expect(r.stdout).toMatch(/C=kiosk_noaccount\|\r?\n/);
      expect(src).toMatch(/'kiosk_noaccount_task' = @\('AMARAN: [^\r\n]*\{0\}[^\r\n]*-KioskUser[^\r\n]*, 'WARNING: [^\r\n]*\{0\}[^\r\n]*-KioskUser/);
      const ar = JSON.parse(readFileSync(fileURLToPath(new URL('../../../scripts/setup/lang-ar.json', import.meta.url)), 'utf8')) as Record<string, string>;
      expect(ar['kiosk_noaccount_task']).toMatch(/[\u0600-\u06ff]/);
      expect(ar['kiosk_noaccount_task']).toContain('{0}');
      expect(ar['kiosk_noaccount_task']).toContain('-KioskUser');
    });

    it('the warning has a message in every language, wires into task_renew and keeps GAGAL for the other states', () => {
      expect(src).toContain("'task_renew_elsewhere' = @('AMARAN: kunci sijil akar ada di PC lain; sijil MAXCOM tidak boleh diperbaharui di PC ini. Sijil sah hingga {0}: buat sijil akar baharu sebelum tarikh itu.', 'WARNING: the root certificate key is on another PC, so this PC cannot renew the MAXCOM certificate. It is valid until {0}: make a new root before then.')");
      const ar = JSON.parse(readFileSync(fileURLToPath(new URL('../../../scripts/setup/lang-ar.json', import.meta.url)), 'utf8')) as Record<string, string>;
      expect(ar['task_renew_elsewhere']).toContain('{0}');
      expect(ar['task_renew_elsewhere']).toMatch(/[\u0600-\u06ff]/);
      const i = src.indexOf("Test-Run 'task_renew'");
      const block = src.slice(i, src.indexOf("Test-Run 'task_firewall'"));
      expect(block).toContain("Get-RenewTaskVerdict $m $off $principalOk $elsewhere $leafValid");
      expect(block).toContain("Add-Check 'task_renew' 'fail' $m");
      expect(block).toContain("Add-Check 'task_renew' 'ok' (Get-Msg 'task_renew_elsewhere' $until)");
      // one read of the task, and a normal spacing of the t_missing key
      expect((block.match(/Get-ScheduledTask /g) ?? []).length).toBe(1);
      expect(src).toContain("'t_missing'      = @(");
    });
  });

  it('changes nothing: the install and data trees are identical before and after', async () => {
    const e = await makeEnv();
    await startFakeBox(e);
    const before = listAll(e.base);
    const stateBefore = readFileSync(join(e.root, 'state', 'install.json'), 'utf8');
    const r = runDoctor(['-InstallRoot', e.root, '-Json']);
    expect(r.status === 0 || r.status === 1).toBe(true);
    const after = listAll(e.base);
    expect([...after.keys()].sort()).toEqual([...before.keys()].sort());
    for (const [p, m] of before) expect(after.get(p), p).toBe(m);
    expect(readFileSync(join(e.root, 'state', 'install.json'), 'utf8')).toBe(stateBefore);
    expect(existsSync(join(e.data, 'surau.db'))).toBe(true);
  }, 120_000);

  it('a missing install root fails cleanly with exit 1 and valid JSON', () => {
    const base = tmp();
    const r = runDoctor(['-InstallRoot', join(base, 'tiada', 'MAXCOM'), '-Json', '-SkipSystemChecks']);
    expect(r.status, r.out + r.err).toBe(1);
    const rep = parse(r.out);
    expect(byId(rep, 'release').state).toBe('fail');
  }, 120_000);
});

describe('doctor.ps1 acl_data covers the parent folder (static)', () => {
  it('checks %ProgramData%\\MAXCOM, data\\ and backups\\ for links and the parent for untrusted writers', () => {
    const i = src.indexOf("Test-Run 'acl_data'");
    expect(i).toBeGreaterThan(0);
    const body = src.slice(i, src.indexOf("Test-Run 'acl_root'"));
    expect(body).toContain('$P.MaxcomHome');
    expect(body).toContain('$P.Backups');
    expect(body).toContain('Test-IsReparsePoint');
    expect(body).toContain('Get-UntrustedWriters $P.MaxcomHome');
  });
});

describe.runIf(process.platform === 'win32')('doctor.ps1 tools check on an installed copy', () => {
  it('compares tools\\live\\VERSIONS.md with bin\\release-pins.json when setup put it there', async () => {
    const e = await makeEnv();
    const shaM = 'a'.repeat(64);
    const shaF = 'b'.repeat(64);
    const live = join(e.root, 'tools', 'live');
    mkdirSync(join(live, 'mediamtx'), { recursive: true });
    mkdirSync(join(live, 'ffmpeg'), { recursive: true });
    writeFileSync(join(live, 'mediamtx', 'mediamtx.exe'), 'x');
    writeFileSync(join(live, 'ffmpeg', 'ffmpeg.exe'), 'x');
    writeFileSync(join(live, 'VERSIONS.md'), `mediamtx ${shaM}\nffmpeg ${shaF}\n`);
    mkdirSync(join(e.root, 'runtime', 'node'), { recursive: true });
    writeFileSync(join(e.root, 'runtime', 'node', 'node.exe'), 'x');
    const bin = join(e.root, 'bin');
    mkdirSync(bin, { recursive: true });
    for (const n of ['doctor.ps1', 'MaxcomSetup.psm1']) copyFileSync(join(dirname(doctorPath), n), join(bin, n));
    const runBin = () => {
      const r = spawnSync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', join(bin, 'doctor.ps1'), '-InstallRoot', e.root, '-Json'],
        { encoding: 'utf8', timeout: 120_000 },
      );
      return parse(String(r.stdout ?? ''));
    };
    // setup before this fix did not copy the pins: versions are not compared
    expect(byId(runBin(), 'tools').text).toContain('release-pins.json tiada');
    const pins = { mediamtx: { sha256: shaM }, ffmpeg: { sha256: shaF } };
    writeFileSync(join(bin, 'release-pins.json'), JSON.stringify(pins));
    const ok = byId(runBin(), 'tools');
    expect(ok.state, ok.text).toBe('ok');
    expect(ok.text).toContain('versi sama dengan pin');
    writeFileSync(join(live, 'VERSIONS.md'), `mediamtx ${shaM}\nffmpeg ${'c'.repeat(64)}\n`);
    const bad = byId(runBin(), 'tools');
    expect(bad.state).toBe('fail');
    expect(bad.text).toContain('ffmpeg tidak sama dengan versi pin');
  }, 180_000);
});

describe.runIf(process.platform === 'win32')('doctor.ps1 capability check (reads the stored Box level with the command --show)', () => {
  /** The installed command: a copy of node as the installed node.exe, and a fake cli\capability.ts in the current release. */
  function addCapability(e: Env, cliBody: string | null, withNode = true): void {
    if (withNode) {
      const nodeExe = join(e.root, 'runtime', 'node', 'node.exe');
      mkdirSync(dirname(nodeExe), { recursive: true });
      copyFileSync(process.execPath, nodeExe);
    }
    const cur = join(e.root, 'current');
    writeFileSync(join(cur, 'package.json'), '{"type":"module"}');
    if (cliBody !== null) {
      const dir = join(cur, 'apps', 'box-server', 'src', 'cli');
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'capability.ts'), cliBody);
    }
  }
  const showLines = (argvFile: string): string =>
    [
      "import { appendFileSync } from 'node:fs';",
      `appendFileSync(${JSON.stringify(argvFile)}, process.argv.slice(2).join(' ') + '\\n');`,
      "console.log('level: reencode');",
      "console.log('refused: pip box_slow');",
      "console.log('measured: 2026-12-09T10:00:00.000Z');",
      "console.log('facts: processors 2 memory 3800 MB hardware encoder none');",
      "console.log('reencode trial: done libx264 frames 250/250 gap 56 ms loop p99 22 ms health - ms free 1800 MB');",
      "console.log('pip trial: not_measured');",
    ].join('\n');

  it('prints the level in words, then the reasons, the time and the trial numbers, and only ever asks for --show', async () => {
    const e = await makeEnv();
    await startFakeBox(e);
    const argvFile = join(e.base, 'argv.txt');
    addCapability(e, showLines(argvFile));
    const r = runDoctor(['-InstallRoot', e.root, '-Json', '-SkipSystemChecks']);
    expect(r.status, r.out + r.err).toBe(0);
    const c = byId(parse(r.out), 'capability');
    expect(c.state).toBe('ok');
    expect(c.text.startsWith('Tahap keupayaan MAXCOM: Kod semula. | ')).toBe(true);
    for (const s of [
      'refused: pip box_slow',
      'measured: 2026-12-09T10:00:00.000Z',
      'facts: processors 2 memory 3800 MB hardware encoder none',
      'reencode trial: done libx264 frames 250/250 gap 56 ms loop p99 22 ms health - ms free 1800 MB',
      'pip trial: not_measured',
    ]) {
      expect(c.text, s).toContain(s);
    }
    expect(c.text).not.toContain('level: reencode');
    const asked = readFileSync(argvFile, 'utf8').trim().split(/\r?\n/);
    expect(asked.length).toBe(1);
    expect(asked[0]).toContain('--show');
    expect(asked[0]).not.toContain('--measure');
    // English and Arabic: the same lines; a captured Arabic run prints the English text (the console cannot draw Arabic)
    const en = byId(parse(runDoctor(['-InstallRoot', e.root, '-Json', '-SkipSystemChecks', '-Lang', 'en']).out), 'capability');
    expect(en.text.startsWith('MAXCOM capability level: Re-encode. | ')).toBe(true);
    const ar = byId(parse(runDoctor(['-InstallRoot', e.root, '-Json', '-SkipSystemChecks', '-Lang', 'ar']).out), 'capability');
    expect(ar.text.startsWith('MAXCOM capability level: Re-encode. | ')).toBe(true);
    const plain = runDoctor(['-InstallRoot', e.root, '-SkipSystemChecks', '-Lang', 'ms']);
    expect(plain.out).toMatch(/^OK capability Tahap keupayaan MAXCOM: Kod semula\. \| refused: pip box_slow \| /m);
  }, 180_000);

  it('a Box that was never measured is said so (ok, not a failure)', async () => {
    const e = await makeEnv();
    await startFakeBox(e);
    addCapability(e, "console.log('level: not_measured');");
    const r = runDoctor(['-InstallRoot', e.root, '-Json', '-SkipSystemChecks']);
    expect(r.status, r.out + r.err).toBe(0);
    expect(byId(parse(r.out), 'capability')).toMatchObject({ state: 'ok', text: 'Tahap keupayaan MAXCOM: belum diukur.' });
  }, 180_000);

  it('a missing node, a missing command or a failing command is one line (LANGKAU) and never a failed check or a changed exit code', async () => {
    const noNode = await makeEnv();
    await startFakeBox(noNode);
    addCapability(noNode, "console.log('level: pip');", false);
    const a = runDoctor(['-InstallRoot', noNode.root, '-Json', '-SkipSystemChecks']);
    expect(a.status, a.out + a.err).toBe(0);
    expect(byId(parse(a.out), 'capability')).toMatchObject({ state: 'skip', text: 'tahap keupayaan MAXCOM tidak dapat dibaca (no_node)' });

    const noCli = await makeEnv();
    await startFakeBox(noCli);
    addCapability(noCli, null);
    const b = runDoctor(['-InstallRoot', noCli.root, '-Json', '-SkipSystemChecks']);
    expect(b.status, b.out + b.err).toBe(0);
    expect(byId(parse(b.out), 'capability')).toMatchObject({ state: 'skip', text: 'tahap keupayaan MAXCOM tidak dapat dibaca (no_cli)' });

    const failing = await makeEnv();
    await startFakeBox(failing);
    addCapability(failing, "console.log('level: pip');\nprocess.exit(5);");
    const c = runDoctor(['-InstallRoot', failing.root, '-Json', '-SkipSystemChecks', '-Lang', 'en']);
    expect(c.status, c.out + c.err).toBe(0);
    expect(byId(parse(c.out), 'capability')).toMatchObject({ state: 'skip', text: 'The capability level of MAXCOM cannot be read (exit_5).' });
    const text = runDoctor(['-InstallRoot', failing.root, '-SkipSystemChecks']);
    expect(text.out).toMatch(/^LANGKAU capability: tahap keupayaan MAXCOM tidak dapat dibaca \(exit_5\)$/m);
  }, 240_000);
});

describe.runIf(process.platform === 'win32')('doctor.ps1 languages (ms, en, ar)', () => {
  const setupDir = dirname(doctorPath);
  const WIN = { MAXCOM_UI_FORCE: '1', MAXCOM_UI_AUTOCLOSE_MS: '1500' };

  function setLang(e: Env, lang: string | null) {
    const p = join(e.root, 'state', 'install.json');
    const j = JSON.parse(readFileSync(p, 'utf8')) as Record<string, unknown>;
    if (lang === null) delete j.lang;
    else j.lang = lang;
    writeFileSync(p, JSON.stringify(j));
  }
  const ascii = (t: string) => {
    for (const ch of t) expect(ch.charCodeAt(0)).toBeLessThan(128);
  };

  it('-Lang en: English lines, the same leading tokens and ids, exit 0 on the success path', async () => {
    const e = await makeEnv();
    await startFakeBox(e, '2026.11.1', { themeOk: true });
    const r = runDoctor(['-InstallRoot', e.root, '-SkipSystemChecks', '-Lang', 'en']);
    expect(r.status, r.out + r.err).toBe(0);
    expect(r.out).toMatch(/^OK health_http MAXCOM answers at http:\/\/127\.0\.0\.1:\d+\/ \(version 2026\.11\.1\)\.\r?$/m);
    expect(r.out).toMatch(/^OK theme The display theme is valid\.\r?$/m);
    expect(r.out).toMatch(/^OK release The release 2026\.11\.1 is installed and complete\.\r?$/m);
    expect(r.out).toMatch(/^LANGKAU health_https: skipped \(-SkipSystemChecks\)\r?$/m);
    expect(r.out).toContain('MAXCOM health check: every check that ran passed.');
    ascii(r.out);
    expect(r.out).not.toMatch(/\b(box|kotak)\b/i);
  }, 120_000);

  it('-Lang en: a failed check prints GAGAL: <id>: <English text>, the summary and exit 1; -Json carries the English text', async () => {
    const e = await makeEnv();
    await startFakeBox(e, '2026.11.1', { themeOk: false });
    const r = runDoctor(['-InstallRoot', e.root, '-SkipSystemChecks', '-Lang', 'en']);
    expect(r.status).toBe(1);
    expect(r.out).toContain('GAGAL: theme: The theme is not valid, so the TV uses the basic theme. Open the MAX Admin Client app, then Settings, then Display templates.');
    expect(r.out).toContain('MAXCOM health check: failed checks: 1. Read the lines that start with GAGAL (failed) above.');
    const j = parse(runDoctor(['-InstallRoot', e.root, '-SkipSystemChecks', '-Json', '-Lang', 'en']).out);
    expect(byId(j, 'theme').state).toBe('fail');
    expect(byId(j, 'theme').text).toMatch(/^The theme is not valid/);
  }, 120_000);

  it('-Lang ar -Plain prints the same English lines (pure ASCII) and opens no window, even when a window is forced', async () => {
    const e = await makeEnv();
    await startFakeBox(e, '2026.11.1', { themeOk: true });
    const en = runDoctor(['-InstallRoot', e.root, '-SkipSystemChecks', '-Lang', 'en']);
    const ar = runDoctor(['-InstallRoot', e.root, '-SkipSystemChecks', '-Lang', 'ar', '-Plain'], 120_000, WIN);
    expect(ar.status, ar.out + ar.err).toBe(0);
    expect(ar.out).toBe(en.out);
    ascii(ar.out);
    // a captured run without -Plain is also plain: no window, English, the usual exit code
    const cap = runDoctor(['-InstallRoot', e.root, '-SkipSystemChecks', '-Lang', 'ar']);
    expect(cap.status).toBe(0);
    expect(cap.out).toBe(en.out);
    const js = runDoctor(['-InstallRoot', e.root, '-SkipSystemChecks', '-Lang', 'ar', '-Json'], 120_000, WIN);
    expect(js.status).toBe(0);
    expect(parse(js.out).ok).toBe(true);
  }, 120_000);

  it('without -Lang the saved language is used; -Lang wins; a bad saved value means ms; a bad -Lang is refused', async () => {
    const e = await makeEnv();
    await startFakeBox(e, '2026.11.1', { themeOk: true });
    const a = ['-InstallRoot', e.root, '-SkipSystemChecks'];
    expect(runDoctor(a).out).toContain('Semak MAXCOM: semua semakan yang dijalankan lulus.');
    setLang(e, 'en');
    expect(runDoctor(a).out).toContain('MAXCOM health check: every check that ran passed.');
    expect(runDoctor([...a, '-Lang', 'ms']).out).toContain('Semak MAXCOM: semua semakan yang dijalankan lulus.');
    setLang(e, 'ar');
    const ar = runDoctor(a);
    expect(ar.out).toContain('MAXCOM health check: every check that ran passed.');
    ascii(ar.out);
    setLang(e, 'zz');
    expect(runDoctor(a).out).toContain('Semak MAXCOM: semua semakan yang dijalankan lulus.');
    const bad = runDoctor([...a, '-Lang', 'fr']);
    expect(bad.status).not.toBe(0);
  }, 180_000);

  it('Arabic window run (a person at a console): prints nothing, exits 100 when well and 101 when a check failed', async () => {
    const e = await makeEnv();
    await startFakeBox(e, '2026.11.1', { themeOk: true });
    const ok = runDoctor(['-InstallRoot', e.root, '-SkipSystemChecks', '-Lang', 'ar'], 120_000, WIN);
    expect(ok.status, ok.out + ok.err).toBe(100);
    expect(ok.out).toBe('');
    const bad = await makeEnv();
    await startFakeBox(bad, '2026.11.1', { themeOk: false });
    setLang(bad, 'ar');
    const r = runDoctor(['-InstallRoot', bad.root, '-SkipSystemChecks'], 120_000, WIN);
    expect(r.status, r.out + r.err).toBe(101);
    expect(r.out).toBe('');
  }, 180_000);

  it('-PreviewWindow shows sample lines and runs no check (no box needed); a missing or broken lang-ar.json falls back to English', async () => {
    const e = await makeEnv();
    const pv = runDoctor(['-InstallRoot', e.root, '-PreviewWindow'], 120_000, { MAXCOM_UI_AUTOCLOSE_MS: '800' });
    expect(pv.status, pv.out + pv.err).toBe(0);
    expect(pv.out).toBe('');
    const copy = tmp();
    for (const f of ['doctor.ps1', 'MaxcomSetup.psm1']) copyFileSync(join(setupDir, f), join(copy, f));
    for (const body of [null, '{ not json', '']) {
      if (body !== null) writeFileSync(join(copy, 'lang-ar.json'), body);
      const r = spawnSync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', join(copy, 'doctor.ps1'), '-InstallRoot', e.root, '-PreviewWindow'],
        { encoding: 'utf8', timeout: 120_000, env: { ...process.env, MAXCOM_UI_AUTOCLOSE_MS: '600' } },
      );
      expect(r.status, `${body}: ${r.stdout}${r.stderr}`).toBe(0);
    }
  }, 180_000);
});

describe('doctor.ps1 and Buang/Semak: the Arabic data file and the setup that carries it (static)', () => {
  const dataPath = join(dirname(doctorPath), 'lang-ar.json');
  const raw = readFileSync(dataPath, 'utf8');
  const data = JSON.parse(raw) as Record<string, string>;
  const uninstallSrc = readFileSync(join(dirname(doctorPath), 'uninstall.ps1'), 'utf8');
  const keysOf = (t: string) => [...t.matchAll(/^ {2}'([a-z_0-9]+)'\s+= @\(/gm)].map((m) => m[1]);
  const consoleOnly = new Set(['waiting', 'sum_ok', 'sum_fail', 'pause', 'q_quote', 'elev_note', 'q_data', 'q_keep', 'cancelled']);

  it('lang-ar.json is pure ASCII (JSON escapes), a flat object of non-empty strings that really holds Arabic', () => {
    for (let i = 0; i < raw.length; i++) expect(raw.charCodeAt(i)).toBeLessThan(128);
    expect(Object.keys(data).length).toBeGreaterThan(100);
    for (const [k, v] of Object.entries(data)) {
      expect(typeof v, k).toBe('string');
      expect(v.trim().length, k).toBeGreaterThan(0);
    }
    expect(data.d_ok).toMatch(/[؀-ۿ]/);
    for (const v of Object.values(data)) expect(v).not.toMatch(/[‒-―←-⇿]/); // no dash, no arrow
  });

  it('has an Arabic text for every message a window can show, with the same placeholders as the English text', () => {
    for (const src of [src_(), uninstallSrc]) {
      for (const m of src.matchAll(/^ {2}'([a-z_0-9]+)'\s+= @\((?:\$null|'(?:[^']|'')*'), '((?:[^']|'')*)'\)/gm)) {
        const key = m[1]!;
        if (consoleOnly.has(key)) continue;
        expect(data[key], key).toBeDefined();
        const ph = (t: string) => [...t.matchAll(/\{(\d+)[:}]/g)].map((x) => x[1]).sort().join(',');
        expect(ph(data[key] as string), key).toBe(ph(m[2]!));
      }
    }
    for (const k of ['sc_check', 'sc_remove', 'sc_display', 'sc_stop']) expect(data[k], k).toBeDefined();
    expect(keysOf(src_()).length).toBeGreaterThan(80);
  });

  it('the message tables carry no Arabic and use the product words: this computer and MAXCOM, no box or kotak in English, no dashes or arrows', () => {
    for (const t of [src_(), uninstallSrc]) {
      for (const m of t.matchAll(/^ {2}'[a-z_0-9]+'\s+= @\((?:\$null|'(?:[^']|'')*'), '((?:[^']|'')*)'\)/gm)) {
        const en = m[1] as string;
        expect(en.replace(/\S*[\\.]\S*/g, ''), 'file names such as box-leaf.cer may keep the word').not.toMatch(/\b(box|kotak)\b/i);
        expect(en).not.toMatch(/[‒-―←-⇿]|->|=>/);
      }
    }
  });

  it('travels: copied to <root>\\bin by setup, carried by the bundle build, and shipped with the scripts', () => {
    const setup = readFileSync(join(dirname(doctorPath), 'setup.ps1'), 'utf8');
    expect(setup).toContain("'Semak MAXCOM.cmd', 'Buang MAXCOM.cmd', 'maxcom.ico', 'lang-ar.json'");
    expect(setup).toContain("'-Wait', '90', '-Lang', $S.Lang, '-Plain'");
    const build = readFileSync(join(dirname(doctorPath), 'build-setup.ps1'), 'utf8');
    expect(build).toContain("Add-Plan 'setup/lang-ar.json' (Join-Path $setupSrc 'lang-ar.json')");
    expect(existsSync(dataPath)).toBe(true);
    // Semak MAXCOM and Buang MAXCOM stay thin: one line, and they skip the pause after an Arabic window run
    expect(cmd).toMatch(/%\*/);
  });
});

function src_(): string {
  return src;
}
