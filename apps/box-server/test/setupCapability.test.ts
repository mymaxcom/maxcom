import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

/*
 * MAXCOM capability levels, part 2: the installer measures once at the end, the doctor reads (doctorScript.test.ts), the
 * uninstaller treats the files like the other data (uninstallScript.test.ts). The operator's rule for all of it: the
 * winget silent install never prompts, never waits for input, and its exit code never depends on the trial or the level.
 */

const setupDir = fileURLToPath(new URL('../../../scripts/setup/', import.meta.url));
const psm1 = join(setupDir, 'MaxcomSetup.psm1');
const setupPath = join(setupDir, 'setup.ps1');
const androidInstall = fileURLToPath(new URL('../../../scripts/android/install-android-box.ps1', import.meta.url));
const iss = readFileSync(join(setupDir, 'maxcom-setup.iss'), 'utf8');
const moduleText = readFileSync(psm1, 'utf8');
const setupText = readFileSync(setupPath, 'utf8');
const win = process.platform === 'win32';

vi.setConfig({ testTimeout: 150_000, hookTimeout: 150_000 });

const q = (p: string): string => `'${p.replaceAll("'", "''")}'`;
const fnBody = (text: string, name: string): string => {
  const m = new RegExp(`^function ${name}\\b[\\s\\S]*?^}\\r?$`, 'm').exec(text);
  if (!m) throw new Error(`function ${name} not found`);
  return m[0];
};

describe('capability at install: static', () => {
  it('the module exports the new functions and keeps the limits (60 s to measure, 15 s to show) in one place', () => {
    for (const n of ['Invoke-MaxcomCapability', 'Get-MaxcomCapabilityText', 'Get-MaxcomCapabilityLimitSec']) {
      expect(moduleText, n).toMatch(new RegExp(`^function ${n}\\b`, 'm'));
      expect(moduleText.slice(moduleText.indexOf('Export-ModuleMember'))).toContain(`'${n}'`);
    }
  });

  it('the timed-out line says MAXCOM measures when it is not busy, as the app does ("terluang" is said of time)', () => {
    const body = fnBody(setupText, 'Step-Capability');
    expect(body).toContain('MAXCOM mengukur sendiri apabila tidak sibuk');
    expect(body).not.toContain('terluang');
  });

  it('no input, no window and no elevation anywhere in the new code (the silent install must never wait)', () => {
    const parts = [fnBody(moduleText, 'Invoke-MaxcomCapability'), fnBody(setupText, 'Step-Capability'), fnBody(setupText, 'Write-CapabilityResult')];
    for (const code of parts) {
      expect(code).not.toMatch(/Read-Host|ReadKey|ReadLine\(|\bpause\b|Out-GridView|MessageBox|ShowDialog|Start-Process|-Verb\b|Show-MaxcomArWindow|Get-Credential/i);
      expect(code).not.toMatch(/&&|\|\||\?\?|\?\./);
    }
  });

  it('Step-Capability cannot change the exit code: it has no throw and no exit, and the call is guarded', () => {
    const body = fnBody(setupText, 'Step-Capability');
    expect(body).not.toMatch(/\bthrow\b|\bexit\b|\breturn \$false\b/);
    expect(body).toMatch(/try \{[\s\S]*\} catch \{/);
    const start = fnBody(setupText, 'Step-StartCheck');
    expect(start).toMatch(/try \{ Step-Capability [^}]*\} catch \{/);
  });

  it('the measurement runs in step 11, after the stop and before the box is started again', () => {
    const start = fnBody(setupText, 'Step-StartCheck');
    const iCap = start.indexOf('Step-Capability');
    const iStop = start.indexOf('Stop-Box');
    const iStart = start.indexOf("Start-ScheduledTask -TaskName 'MAXCOM Box'");
    expect(iStop).toBeGreaterThan(0);
    expect(iCap).toBeGreaterThan(iStop);
    expect(iStart).toBeGreaterThan(iCap);
    expect(start.indexOf('doctor.ps1')).toBeGreaterThan(iStart);
  });

  it('the wizard learns the level from one marker line and shows it in the result, in all three languages', () => {
    expect(fnBody(setupText, 'Write-CapabilityResult')).toContain('info capability=');
    expect(iss).toContain("Copy(Arg, 1, 11) = 'capability='");
    for (const key of ['CapLine', 'CapBasic', 'CapReencode', 'CapPip', 'CapNone']) {
      expect(iss, key).toContain(`CustomMessage('${key}')`);
      for (const l of ['ms', 'en', 'ar']) expect(readFileSync(join(setupDir, 'lang', `${l}.isl`), 'utf8'), `${l} ${key}`).toMatch(new RegExp(`^${key}=.+`, 'm'));
    }
  });

  it('the Android installer says why nothing is measured there', () => {
    const t = readFileSync(androidInstall, 'utf8');
    expect(t).toMatch(/Say 'LANGKAU' 10 '[^']*keupayaan[^']*'/);
    for (const ch of t) expect(ch.charCodeAt(0)).toBeLessThan(128);
  });

  it('every changed script stays ASCII with CRLF line ends', () => {
    for (const f of [psm1, setupPath, join(setupDir, 'doctor.ps1'), androidInstall]) {
      const t = readFileSync(f, 'utf8');
      for (const ch of t) expect(ch.charCodeAt(0), f).toBeLessThan(128);
      expect(t.replace(/\r\n/g, ''), f).not.toMatch(/[\r\n]/);
    }
  });
});

describe.runIf(win)('Invoke-MaxcomCapability and its texts (the module, run with a fake node and a fake command)', () => {
  let base = '';
  let n = 0;
  beforeAll(() => {
    base = mkdtempSync(join(tmpdir(), "maxcom kap & 'uji' "));
  });
  afterAll(() => {
    rmSync(base, { recursive: true, force: true });
  });

  const prelude = [
    "$ErrorActionPreference = 'Stop'",
    '[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)',
    `Import-Module -Name ${q(psm1)} -Force -DisableNameChecking`,
    "function J($o) { Write-Output ('@@' + (ConvertTo-Json -InputObject $o -Compress -Depth 8)) }",
    '',
  ].join('\n');

  function ps(body: string, env: Record<string, string> = {}): { status: number | null; out: string; json: unknown } {
    const d = join(base, `case ${++n}`);
    mkdirSync(d, { recursive: true });
    const f = join(d, 'case.ps1');
    writeFileSync(f, prelude + body + '\n');
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f], {
      encoding: 'utf8',
      timeout: 140_000,
      env: { ...process.env, ...env },
    });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    const line = out.split(/\r?\n/).find((l) => l.startsWith('@@'));
    return { status: r.status, out, json: line === undefined ? null : JSON.parse(line.slice(2)) };
  }

  interface Result {
    Ran: boolean;
    Why: string;
    Level: string;
    Measured: boolean;
    ExitCode: number;
    TimedOut: boolean;
    Lines: string[] | string | null;
    Seconds: number;
  }
  const lines = (r: Result): string[] => (Array.isArray(r.Lines) ? r.Lines : r.Lines === '' || r.Lines === null ? [] : [r.Lines]);

  /** A layout with real paths; the fake command lives in the case folder. */
  function layout(): { root: string; data: string; cli: string; dir: string } {
    const dir = join(base, `layout ${++n}`);
    const root = join(dir, 'Program MAXCOM');
    const data = join(dir, 'Home MAXCOM', 'data');
    mkdirSync(join(root, 'current'), { recursive: true });
    mkdirSync(data, { recursive: true });
    return { root, data, cli: join(dir, 'fake-cli.mjs'), dir };
  }

  const paths = (l: { root: string; data: string }): string => `$P = Get-MaxcomPaths -InstallRoot ${q(l.root)} -DataDir ${q(l.data)}`;
  const call = (l: { cli: string }, extra = ''): string =>
    `$r = Invoke-MaxcomCapability -Mode measure -Paths $P -Port 18787 -NodeExe ${q(process.execPath)} -CliScript ${q(l.cli)} ${extra}`;

  const okCli = [
    'for (const a of process.argv.slice(2)) console.log("arg " + a);',
    'console.log("cwd " + process.cwd());',
    "for (const k of ['SURAU_DB', 'SURAU_DATA_DIR', 'SURAU_LIVE_TOOLS', 'SURAU_PORT', 'SURAU_INSTALL_ROOT', 'MAXCOM_TEST_LEAK', 'SystemRoot']) console.log('env ' + k + '=' + (process.env[k] ?? '<none>'));",
    'let ended = false;',
    "process.stdin.on('data', () => {});",
    "process.stdin.on('end', () => { ended = true; });",
    'await new Promise((r) => setTimeout(r, 500));',
    "console.log('stdin-ended ' + ended);",
    "console.log('level: pip');",
    "console.log('refused: none');",
    "console.log('measured: 2026-12-09T10:00:00.000Z');",
    "console.log('@@MAXCOM end fail');",
    "console.log('x'.repeat(5000));",
    "console.log('caf\\u00e9 ok');",
  ].join('\n');

  it('calls the command like the installed product runs its own: the installed node, the release folder as the working folder, the data and tools folders and the port, a clean environment, stdin closed', () => {
    const l = layout();
    writeFileSync(l.cli, okCli);
    const r = ps(`${paths(l)}\n${call(l)}\nJ $r`, { MAXCOM_TEST_LEAK: 'secret-from-the-caller' });
    const res = r.json as Result;
    expect(res, r.out).not.toBeNull();
    expect(res.Ran, r.out).toBe(true);
    expect(res.Why).toBe('');
    expect(res.Level).toBe('pip');
    expect(res.Measured).toBe(true);
    expect(res.TimedOut).toBe(false);
    const ls = lines(res);
    const arg = ls.filter((x) => x.startsWith('arg ')).map((x) => x.slice(4));
    expect(arg).toEqual(['--measure', '--data', l.data, '--tools', join(l.root, 'tools', 'live'), '--port', '18787']);
    const env = (k: string): string | undefined => ls.find((x) => x.startsWith(`env ${k}=`))?.slice(5 + k.length);
    expect((ls.find((x) => x.startsWith('cwd ')) ?? '').slice(4).toLowerCase()).toBe(join(l.root, 'current').toLowerCase());
    expect(env('SURAU_DATA_DIR')).toBe(l.data);
    expect(env('SURAU_DB')).toBe(join(l.data, 'surau.db'));
    expect(env('SURAU_LIVE_TOOLS')).toBe(join(l.root, 'tools', 'live'));
    expect(env('SURAU_PORT')).toBe('18787');
    expect(env('SURAU_INSTALL_ROOT')).toBe(l.root);
    expect(env('MAXCOM_TEST_LEAK')).toBe('<none>');
    expect(env('SystemRoot')).not.toBe('<none>');
    expect(ls).toContain('stdin-ended true');
  });

  it('the log lines are one line each: cut to 200 characters, ASCII only, and a line that looks like a wizard marker cannot start a marker', () => {
    const l = layout();
    writeFileSync(l.cli, okCli);
    const res = ps(`${paths(l)}\n${call(l)}\nJ $r`).json as Result;
    const ls = lines(res);
    expect(ls.length).toBeGreaterThan(3);
    for (const x of ls) {
      expect(x.length).toBeLessThanOrEqual(200);
      expect(x).toMatch(/^[\x20-\x7e]*$/);
      expect(x.startsWith('@@')).toBe(false);
    }
    expect(ls.some((x) => x.includes('MAXCOM end fail'))).toBe(true);
    expect(ls.some((x) => x.includes('caf? ok'))).toBe(true);
  });

  it('a hanging command (and the process it started) is killed at the limit, its trial working folder is removed, and the call comes back without throwing', () => {
    const l = layout();
    const pids = join(l.dir, 'pids.json');
    const mine = join(tmpdir(), `maxcom-trial-hangtest-${process.pid}-${n}`);
    const old = join(tmpdir(), `maxcom-trial-oldtest-${process.pid}-${n}`);
    mkdirSync(old, { recursive: true });
    writeFileSync(
      l.cli,
      [
        "import { spawn } from 'node:child_process';",
        "import { mkdirSync, writeFileSync } from 'node:fs';",
        `mkdirSync(${JSON.stringify(mine)}, { recursive: true });`,
        `writeFileSync(${JSON.stringify(join(mine, 'x.txt'))}, 'x');`,
        "const kid = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });",
        `writeFileSync(${JSON.stringify(pids)}, JSON.stringify({ me: process.pid, kid: kid.pid }));`,
        "console.log('level: basic');",
        'setInterval(() => {}, 1000);',
      ].join('\n'),
    );
    const t0 = Date.now();
    // a folder with the same name pattern that is older than the run is somebody else's: it must stay
    const r = ps(`(Get-Item -LiteralPath ${q(old)}).CreationTimeUtc = [DateTime]::UtcNow.AddHours(-1)\n${paths(l)}\n${call(l, '-TimeoutSec 3')}\nJ $r`);
    const res = r.json as Result;
    expect(res, r.out).not.toBeNull();
    expect(existsSync(mine)).toBe(false);
    expect(existsSync(old)).toBe(true);
    rmSync(old, { recursive: true, force: true });
    expect(res.TimedOut).toBe(true);
    expect(res.Why).toBe('timeout');
    expect(res.Measured).toBe(false);
    expect(Date.now() - t0).toBeLessThan(60_000);
    const { me, kid } = JSON.parse(readFileSync(pids, 'utf8')) as { me: number; kid: number };
    const alive = (pid: number): boolean => {
      try {
        process.kill(pid, 0);
        return true;
      } catch {
        return false;
      }
    };
    expect(alive(me)).toBe(false);
    expect(alive(kid)).toBe(false);
  });

  it('a failing command, a missing node, a missing command, a bad port and an Android box all come back as an answer, never an exception', () => {
    const l = layout();
    writeFileSync(l.cli, "console.log('level: pip');\nprocess.exit(3);");
    const bad = ps(`${paths(l)}\n${call(l)}\nJ $r`).json as Result;
    expect(bad).toMatchObject({ Ran: true, Why: 'exit_3', ExitCode: 3, TimedOut: false, Measured: false, Level: '' });
    const noNode = ps(`${paths(l)}\n$r = Invoke-MaxcomCapability -Mode measure -Paths $P -Port 8787 -NodeExe ${q(join(l.dir, 'no-node.exe'))} -CliScript ${q(l.cli)}\nJ $r`).json as Result;
    expect(noNode).toMatchObject({ Ran: false, Why: 'no_node' });
    const noCli = ps(`${paths(l)}\n$r = Invoke-MaxcomCapability -Mode measure -Paths $P -Port 8787 -NodeExe ${q(process.execPath)} -CliScript ${q(join(l.dir, 'no-cli.mjs'))}\nJ $r`).json as Result;
    expect(noCli).toMatchObject({ Ran: false, Why: 'no_cli' });
    const noPort = ps(`${paths(l)}\n$r = Invoke-MaxcomCapability -Mode measure -Paths $P -Port 0 -NodeExe ${q(process.execPath)} -CliScript ${q(l.cli)}\nJ $r`).json as Result;
    expect(noPort).toMatchObject({ Ran: false, Why: 'bad_port' });
    const android = ps(`${paths(l)}\n$r = Invoke-MaxcomCapability -Mode measure -Paths $P -Port 8787 -Android -NodeExe ${q(process.execPath)} -CliScript ${q(l.cli)}\nJ $r`).json as Result;
    expect(android).toMatchObject({ Ran: false, Why: 'android' });
    expect(lines(android).join(' ')).toMatch(/Android/);
  });

  it('a level word that is not one of the three, and a trial that did not finish, are not shown as a level', () => {
    const l = layout();
    writeFileSync(l.cli, "console.log('level: not_measured');\nconsole.log('trial: not_measured (time_limit)');");
    const none = ps(`${paths(l)}\n${call(l)}\nJ $r`).json as Result;
    expect(none).toMatchObject({ Ran: true, Level: '', Measured: false });
    writeFileSync(l.cli, "console.log('level: pip');\nconsole.log('trial: not_measured (time_limit)');");
    const stale = ps(`${paths(l)}\n${call(l)}\nJ $r`).json as Result;
    expect(stale).toMatchObject({ Ran: true, Level: 'pip', Measured: false });
    writeFileSync(l.cli, "console.log('level: gigantic');");
    const odd = ps(`${paths(l)}\n${call(l)}\nJ $r`).json as Result;
    expect(odd.Level).toBe('');
  });

  it('show mode passes --show only, with the 15 s limit; measure has 60 s', () => {
    const l = layout();
    writeFileSync(l.cli, "console.log('level: reencode');\nfor (const a of process.argv.slice(2)) console.log('arg ' + a);");
    const r = ps(
      `${paths(l)}\n$r = Invoke-MaxcomCapability -Mode show -Paths $P -Port 8787 -NodeExe ${q(process.execPath)} -CliScript ${q(l.cli)}\n$o = [ordered]@{ r = $r; show = (Get-MaxcomCapabilityLimitSec 'show'); measure = (Get-MaxcomCapabilityLimitSec 'measure') }\nJ $o`,
    );
    const o = r.json as { r: Result; show: number; measure: number };
    expect(o.show).toBe(15);
    expect(o.measure).toBe(60);
    expect(o.r.Level).toBe('reencode');
    const a = lines(o.r).filter((x) => x.startsWith('arg ')).map((x) => x.slice(4));
    expect(a.slice(0, 2)).toEqual(['--show', '--data']);
    expect(a).toContain(l.data);
    expect(a).not.toContain('--measure');
  });

  it('the line for each level in each language (and "not measured" in each)', () => {
    const r = ps(`
$ar = Import-MaxcomArData @(${q(setupDir.replace(/[\\/]$/, ''))})
$o = [ordered]@{}
foreach ($lang in 'ms', 'en', 'ar') {
  foreach ($lv in 'basic', 'reencode', 'pip', '') {
    $o[$lang + '/' + $lv] = (Get-MaxcomCapabilityText -Lang $lang -Level $lv -Ar $ar)
  }
}
$o['ar-no-data'] = (Get-MaxcomCapabilityText -Lang 'ar' -Level 'pip' -Ar $null)
J $o`);
    const o = r.json as Record<string, string>;
    expect(o, r.out).not.toBeNull();
    expect(o['ms/basic']).toBe('Tahap keupayaan MAXCOM: Asas.');
    expect(o['ms/reencode']).toBe('Tahap keupayaan MAXCOM: Kod semula.');
    expect(o['ms/pip']).toBe('Tahap keupayaan MAXCOM: Dua gambar.');
    expect(o['ms/']).toBe('Tahap keupayaan MAXCOM: belum diukur.');
    expect(o['en/basic']).toBe('MAXCOM capability level: Basic.');
    expect(o['en/reencode']).toBe('MAXCOM capability level: Re-encode.');
    expect(o['en/pip']).toBe('MAXCOM capability level: Two pictures.');
    expect(o['en/']).toBe('MAXCOM capability level: not measured yet.');
    // Arabic: the installer says MAXCOM, never Box (the wizard wording rule); the level words are the app's own (capLevelBasic,
    // capLevelReencode, capLevelPip, capNotMeasured in app_ar.arb)
    expect(o['ar/basic']).toBe('مستوى قدرة MAXCOM: أساسي.');
    expect(o['ar/reencode']).toBe('مستوى قدرة MAXCOM: إعادة ترميز.');
    expect(o['ar/pip']).toBe('مستوى قدرة MAXCOM: صورتان.');
    expect(o['ar/']).toBe('مستوى قدرة MAXCOM: لم يُقَس بعد.');
    // no Arabic file: English, never an error
    expect(o['ar-no-data']).toBe('MAXCOM capability level: Two pictures.');
    for (const v of Object.values(o)) expect(v).not.toMatch(/[‒-―←-⇿≈]/);
  });
});

describe.runIf(win)('setup.ps1 Step-Capability and Write-CapabilityResult (cut out of setup.ps1, real module, fake command)', () => {
  let base = '';
  let n = 0;
  let nodeCopy = '';
  beforeAll(() => {
    base = mkdtempSync(join(tmpdir(), "maxcom kap & 'setup' "));
    nodeCopy = join(base, 'Program MAXCOM', 'runtime', 'node', 'node.exe');
    mkdirSync(dirname(nodeCopy), { recursive: true });
    copyFileSync(process.execPath, nodeCopy);
  });
  afterAll(() => {
    rmSync(base, { recursive: true, force: true });
  });

  const root = (): string => join(base, 'Program MAXCOM');
  const data = (): string => join(base, 'Home MAXCOM', 'data');

  function writeCli(text: string): void {
    const dir = join(root(), 'current', 'apps', 'box-server', 'src', 'cli');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(root(), 'current', 'package.json'), '{"type":"module"}');
    writeFileSync(join(dir, 'capability.ts'), text);
  }

  const fns = ['Write-Marker', 'ConvertTo-OneLine', 'Write-End', 'Complete-Wizard', 'Step-Capability', 'Write-CapabilityResult'];
  function run(body: string, opts: { lang?: string; extraFns?: string } = {}): { status: number | null; out: string; lines: string[]; markers: string[] } {
    const d = join(base, `case ${++n}`);
    mkdirSync(d, { recursive: true });
    const f = join(d, 'case.ps1');
    const lang = opts.lang ?? 'ms';
    writeFileSync(
      f,
      [
        "$ErrorActionPreference = 'Stop'",
        `Import-Module -Name ${q(psm1)} -Force -Global -DisableNameChecking`,
        '$Wizard = $true',
        "$script:EndDone = $false; $script:CurStep = 0; $script:FailReason = ''; $script:PreflightFirst = ''; $script:FailMsg = ''; $script:MicFailed = $false",
        "$script:CapLevel = ''; $script:CapText = ''; $script:CapTimeoutSec = 3",
        `$P = Get-MaxcomPaths -InstallRoot ${q(root())} -DataDir ${q(data())}`,
        `$script:S = @{ Lang = '${lang}'; Port = 18787; P = $P; Dry = $false }`,
        ...fns.map((x) => fnBody(setupText, x)),
        opts.extraFns ?? '',
        body,
      ].join('\n'),
    );
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f], { encoding: 'utf8', timeout: 140_000 });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    const ls = out.split(/\r?\n/);
    return { status: r.status, out, lines: ls, markers: ls.filter((x) => x.startsWith('@@MAXCOM ')).map((x) => x.slice(9)) };
  }

  const cliOk = (level: string): string => `console.log('level: ${level}');\nconsole.log('measured: 2026-12-09T10:00:00.000Z');\nfor (const a of process.argv.slice(2)) console.log('arg ' + a);`;
  const noOwner = 'function Get-PortOwner { param($Port) @() }';

  it('box stopped: measures with the installed node and layout, logs the lines, shows the level in Malay and tells the wizard', () => {
    writeCli(cliOk('pip'));
    const r = run(`Step-Capability $false\nWrite-CapabilityResult\nComplete-Wizard 0`, { extraFns: noOwner });
    expect(r.status, r.out).toBe(0);
    expect(r.out).toContain('  keupayaan: level: pip');
    for (const a of ['--measure', '--data', data(), '--tools', join(root(), 'tools', 'live'), '--port', '18787']) expect(r.lines, a).toContain(`  keupayaan: arg ${a}`);
    expect(r.lines).toContain('Tahap keupayaan MAXCOM: Dua gambar.');
    expect(r.markers).toEqual(['info capability=pip', 'end ok']);
  });

  it('English and Arabic: English console line for both (the console cannot draw Arabic), the wizard gets the same marker', () => {
    writeCli(cliOk('reencode'));
    const en = run(`Step-Capability $false\nWrite-CapabilityResult\nComplete-Wizard 0`, { lang: 'en', extraFns: noOwner });
    expect(en.lines).toContain('MAXCOM capability level: Re-encode.');
    expect(en.markers).toContain('info capability=reencode');
    const ar = run(`Step-Capability $false\nWrite-CapabilityResult\nComplete-Wizard 0`, { lang: 'ar', extraFns: noOwner });
    expect(ar.lines).toContain('MAXCOM capability level: Re-encode.');
    expect(ar.out).toMatch(/^[\x00-\x7f\r\n]*$/);
    expect(ar.markers).toContain('info capability=reencode');
  });

  it('box running (unchanged repair): only reads what is stored (--show) and never measures; a node of this install on the port counts as running too', () => {
    writeCli(cliOk('basic'));
    const a = run(`Step-Capability $true\nWrite-CapabilityResult\nComplete-Wizard 0`, { extraFns: noOwner });
    expect(a.lines).toContain('  keupayaan: arg --show');
    expect(a.out).not.toContain('arg --measure');
    expect(a.lines).toContain('Tahap keupayaan MAXCOM: Asas.');
    const b = run(`Step-Capability $false\nComplete-Wizard 0`, {
      extraFns: `function Get-PortOwner { param($Port) @([pscustomobject]@{ Pid = 4; Name = 'node.exe'; CommandLine = ('"' + ${q(nodeCopy)} + '" launcher.mjs') }) }`,
    });
    expect(b.lines).toContain('  keupayaan: arg --show');
    expect(b.out).not.toContain('arg --measure');
  });

  it('a failing command, a hanging command (killed at the limit), a missing node and a missing command: the step finishes, the result says not measured, the wizard ends ok', () => {
    writeCli("console.log('level: pip');\nprocess.exit(4);");
    const failing = run(`Step-Capability $false\nWrite-CapabilityResult\nComplete-Wizard 0`, { extraFns: noOwner });
    expect(failing.status, failing.out).toBe(0);
    expect(failing.lines).toContain('Tahap keupayaan MAXCOM: belum diukur.');
    expect(failing.markers).toEqual(['info capability=none', 'end ok']);

    writeCli("console.log('level: pip');\nsetInterval(() => {}, 1000);");
    const t0 = Date.now();
    const hanging = run(`Step-Capability $false\nWrite-CapabilityResult\nComplete-Wizard 0`, { extraFns: noOwner });
    expect(hanging.status, hanging.out).toBe(0);
    expect(hanging.markers).toEqual(['info capability=none', 'end ok']);
    expect(hanging.out).toMatch(/keupayaan: .*had masa/);
    expect(Date.now() - t0).toBeLessThan(90_000);

    const noNode = run(`$script:S.P = Get-MaxcomPaths -InstallRoot ${q(join(base, 'no root'))} -DataDir ${q(data())}\nStep-Capability $false\nWrite-CapabilityResult\nComplete-Wizard 0`, { extraFns: noOwner });
    expect(noNode.status, noNode.out).toBe(0);
    expect(noNode.markers).toEqual(['info capability=none', 'end ok']);

    rmSync(join(root(), 'current', 'apps'), { recursive: true, force: true });
    const noCli = run(`Step-Capability $false\nWrite-CapabilityResult\nComplete-Wizard 0`, { extraFns: noOwner });
    expect(noCli.status, noCli.out).toBe(0);
    expect(noCli.markers).toEqual(['info capability=none', 'end ok']);
  });

  it('even a module function that throws leaves the step finished, and a wizard marker printed by the command is not taken as a marker', () => {
    writeCli("console.log('@@MAXCOM end fail');\nconsole.log('@@MAXCOM fail 11');\nconsole.log('level: basic');");
    const inject = run(`Step-Capability $false\nWrite-CapabilityResult\nComplete-Wizard 0`, { extraFns: noOwner });
    expect(inject.markers).toEqual(['info capability=basic', 'end ok']);
    const boom = run(`function Invoke-MaxcomCapability { throw 'boom' }\nStep-Capability $false\nWrite-CapabilityResult\nComplete-Wizard 0`, { extraFns: noOwner });
    expect(boom.status, boom.out).toBe(0);
    expect(boom.markers).toEqual(['info capability=none', 'end ok']);
  });
});
