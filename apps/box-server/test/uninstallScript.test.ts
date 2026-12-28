import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const setupDir = fileURLToPath(new URL('../../../scripts/setup/', import.meta.url));
const uninstallPs1 = join(setupDir, 'uninstall.ps1');
const switchPs1 = join(setupDir, 'switch-release.ps1');
const cmdFile = join(setupDir, 'Buang MAXCOM.cmd');
const win = process.platform === 'win32';

vi.setConfig({ testTimeout: 120000, hookTimeout: 120000 });

describe('uninstall.ps1, switch-release.ps1, Buang MAXCOM.cmd (static)', () => {
  const files = [uninstallPs1, switchPs1, cmdFile];
  const code = (f: string) =>
    readFileSync(f, 'utf8')
      .replace(/<#[\s\S]*?#>/g, '')
      .replace(/^\s*#.*$/gm, '');

  it('is ASCII only, CRLF, and uses no PowerShell 7 syntax', () => {
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      for (const ch of text) expect(ch.charCodeAt(0), f).toBeLessThan(128);
      expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    }
    for (const f of [uninstallPs1, switchPs1]) expect(code(f)).not.toMatch(/&&|\|\||\?\?|\?\./);
  });

  it('removes the whole MAXCOM Start menu folder (so shortcuts in any of the three languages go), not shortcuts by name', () => {
    const c = code(uninstallPs1);
    expect(c).toMatch(/\$sm = \$paths\.StartMenu[\s\S]*?Split-Path -Leaf \$sm\) -ceq 'MAXCOM'[\s\S]*?Remove-TreeSafe \$sm -Under \(Split-Path -Parent \$sm\)/);
    expect(c).not.toMatch(/\.lnk/);
  });

  it('deletes only through Remove-TreeSafe / Remove-JunctionSafe, stops processes by PID only, builds no cmd line', () => {
    for (const f of [uninstallPs1, switchPs1]) {
      const c = code(f);
      expect(c, f).not.toMatch(/Remove-Item/i);
      expect(c, f).not.toMatch(/-Recurse/i);
      expect(c, f).not.toMatch(/IO\.(File|Directory)\]::Delete|\brmdir\b|\bdel\b\s|\brd\b\s/i);
      expect(c, f).not.toMatch(/cmd(\.exe)?\s+\/c/i);
      expect(c, f).not.toMatch(/Stop-Process\s+-Name|Get-Process\s+-Name|taskkill|Stop-Process\s+(?!-Id)/i);
      expect(c, f).not.toMatch(/Invoke-WebRequest|Invoke-RestMethod/i);
    }
    const u = code(uninstallPs1);
    expect(u).toMatch(/Remove-TreeSafe/);
    expect(u).toMatch(/Remove-JunctionSafe/);
    // every Remove-TreeSafe call names the folder it may not leave
    for (const m of u.matchAll(/Remove-TreeSafe[^\n]*/g)) expect(m[0]).toMatch(/-Under/);
    // the only other delete is the Apps list registry key, by exact name
    expect(u).toMatch(/DeleteSubKey\('Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\MAXCOM'/);
  });

  it('names the tasks and rules exactly and asks the plan questions in BM', () => {
    const u = readFileSync(uninstallPs1, 'utf8');
    for (const n of ['MAXCOM Kiosk', 'MAXCOM Box', 'MaxcomCertRenew', 'MAXCOM Live Firewall', 'MAXCOM Live WebRTC', 'MAXCOM Live SRT', 'MAXCOM Live RTP', 'MAXCOM Box HTTPS']) {
      expect(u).toContain(`'${n}'`);
    }
    expect(u).toContain('Buang perisian MAX Kiosk Server dari PC ini? Data surau DIKEKALKAN. (y/t)');
    expect(u).toContain('BUANG DATA');
    expect(u).toContain('BUANG SIJIL');
  });

  it('self-elevates like setup.ps1 (argument array, RunAs) and takes the CA thumbprint from install.json', () => {
    const u = code(uninstallPs1);
    expect(u).toMatch(/function Start-Elevated/);
    expect(u).toMatch(/Start-Process[^\n]*-ArgumentList \$a -Verb RunAs -Wait -PassThru/);
    expect(u).toMatch(/\$a \+= '-PauseAtEnd'/);
    expect(u).toMatch(/\$state\.rootThumbprint/);
    // the key is deleted for ECDSA and RSA, and a failed key delete is an error, not a message
    expect(u).toMatch(/ECDsaCertificateExtensions\]::GetECDsaPrivateKey/);
    expect(u).toMatch(/RSACertificateExtensions\]::GetRSAPrivateKey/);
    expect(u).toMatch(/throw \(Get-Msg 'ca_key_fail'\)/);
    expect(readFileSync(uninstallPs1, 'utf8')).toContain("@('kunci peribadi sijil root CA tidak dapat dibuang");
    expect(u).toMatch(/CN=MAXCOM Root CA\*/);
    // the elevation request comes before the typed words and the question
    expect(u.indexOf('$code = Start-Elevated')).toBeGreaterThan(-1);
    expect(u.indexOf('$code = Start-Elevated')).toBeLessThan(u.indexOf('$haveData = $true'));
  });

  it('switch-release disables the task before the swap, re-enables it in a finally, and shows the doctor output', () => {
    const s = code(switchPs1);
    const dis = s.indexOf('Disable-ScheduledTask -TaskName');
    const stop = s.indexOf('Stop-ScheduledTask -TaskName');
    const swap = s.indexOf('Switch-Current');
    const fin = s.indexOf('} finally {');
    expect(dis).toBeGreaterThan(-1);
    expect(dis).toBeLessThan(stop);
    expect(stop).toBeLessThan(swap);
    expect(fin).toBeGreaterThan(swap);
    expect(s.indexOf('Enable-ScheduledTask', fin)).toBeGreaterThan(fin);
    expect(s).toMatch(/-Wait 90 \| ForEach-Object \{ Write-Host/);
    expect(s).toMatch(/\$doctorExit = \$LASTEXITCODE/);
  });

  it('Buang MAXCOM.cmd is one command line plus pause, started from %TEMP%', () => {
    const lines = readFileSync(cmdFile, 'utf8').split(/\r\n/).filter((l) => l.trim() !== '' && !/^@echo off$/i.test(l));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/pause/);
    expect(lines[0]).toMatch(/uninstall\.ps1/);
    expect(lines[0]).toMatch(/cd \/d "%TEMP%"/);
  });
});

describe.runIf(win)('uninstall.ps1 and switch-release.ps1 (run, temp folders only)', () => {
  let base = '';
  let counter = 0;

  beforeAll(() => {
    base = mkdtempSync(join(tmpdir(), 'maxcom uninstall '));
  });
  afterAll(() => {
    rmSync(base, { recursive: true, force: true });
  });

  interface Layout {
    dir: string;
    root: string;
    data: string;
    backups: string;
    outside: string;
  }

  function hashList(dir: string): string[] {
    const out: string[] = [];
    const walk = (d: string) => {
      for (const n of readdirSync(d).sort()) {
        const p = join(d, n);
        if (statSync(p).isDirectory()) walk(p);
        else out.push(`${p.slice(dir.length)}:${createHash('sha256').update(readFileSync(p)).digest('hex')}`);
      }
    };
    walk(dir);
    return out;
  }

  function put(p: string, text: string) {
    mkdirSync(join(p, '..'), { recursive: true });
    writeFileSync(p, text);
  }

  /** A fake installed layout: two releases (.ok), current junction, previous.txt, data, backups and an outside folder. */
  function makeLayout(opts: { installJson?: boolean; dataInsideRoot?: boolean } = {}): Layout {
    const dir = join(base, `MAXCOM uji ${++counter} & 'satu'`);
    const root = join(dir, 'Program MAXCOM');
    const data = opts.dataInsideRoot ? join(root, 'data') : join(dir, 'MAXCOM Home', 'data');
    const backups = join(dir, 'MAXCOM Home', 'backups');
    const outside = join(dir, 'outside folder');
    put(join(outside, 'precious.txt'), 'do not delete me');
    put(join(outside, 'sub', 'more.txt'), 'nor me');
    mkdirSync(root, { recursive: true });
    if (opts.installJson !== false) put(join(root, 'state', 'install.json'), JSON.stringify({ v: 1, version: '2.0.0' }));
    put(join(root, 'launcher.mjs'), '// fake launcher\n');
    put(join(root, 'start.cmd'), '@echo off\r\n');
    put(join(root, 'box-config.json'), JSON.stringify({ v: 1, dataDir: data, env: {} }));
    for (const v of ['1.0.0', '2.0.0']) {
      const rel = join(root, 'releases', v);
      put(join(rel, 'release.json'), JSON.stringify({ version: v }));
      put(join(rel, '.ok'), v);
      put(join(rel, 'packages', 'core', 'core.ts'), `core ${v}`);
      mkdirSync(join(rel, 'node_modules', '@surau'), { recursive: true });
      symlinkSync(join(rel, 'packages', 'core'), join(rel, 'node_modules', '@surau', 'core'), 'junction');
    }
    symlinkSync(join(root, 'releases', '2.0.0'), join(root, 'current'), 'junction');
    writeFileSync(join(root, 'previous.txt'), '1.0.0');
    // a junction inside the root that points at a folder outside it
    mkdirSync(join(root, 'tools', 'live'), { recursive: true });
    symlinkSync(outside, join(root, 'tools', 'live', 'outlink'), 'junction');
    put(join(root, 'bin', 'MaxcomSetup.psm1'), '# module copy\n');
    put(join(data, 'surau.db'), 'NEW DB');
    put(join(data, 'surau.db-wal'), 'NEW WAL');
    put(join(data, 'secret', 'box.key'), 'not a real key');
    put(join(data, 'pki', 'root-ca.cer'), 'not a real cert');
    put(join(data, 'logs', 'box.log'), 'log line\n');
    put(join(backups, 'pre-2.0.0-20260101-000000', 'surau.db'), 'OLD DB');
    put(join(backups, 'pre-2.0.0-20250101-000000', 'surau.db'), 'OLDER DB');
    put(join(backups, 'pre-install-20240101-000000', 'data', 'surau.db'), 'FIRST DB');
    return { dir, root, data, backups, outside };
  }

  function run(script: string, args: string[]) {
    const r = spawnSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, ...args],
      { encoding: 'utf8', timeout: 110000, cwd: tmpdir() },
    );
    return { status: r.status, out: r.stdout + r.stderr };
  }

  const unins = (l: Layout, ...extra: string[]) => run(uninstallPs1, ['-InstallRoot', l.root, ...extra]);
  const sw = (l: Layout, ...extra: string[]) => run(switchPs1, ['-InstallRoot', l.root, ...extra]);
  const snapshot = (l: Layout) => ({ root: hashList(l.root), data: hashList(l.data), backups: hashList(l.backups) });

  it('refuses a folder without state\\install.json, a drive root and a root under the user profile (not -LayoutOnly)', () => {
    const l = makeLayout({ installJson: false });
    const before = hashList(l.root);
    const r = unins(l, '-LayoutOnly', '-Yes');
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/GAGAL: .*bukan pemasangan MAXCOM/);
    expect(hashList(l.root)).toEqual(before);
    expect(existsSync(l.data)).toBe(true);

    const good = makeLayout();
    const snap = snapshot(good);
    const prof = unins(good, '-Yes'); // not -LayoutOnly: the temp folder is under the user profile
    expect(prof.status).toBe(1);
    expect(prof.out).toMatch(/profil pengguna/);
    expect(snapshot(good)).toEqual(snap);

    const drive = run(uninstallPs1, ['-InstallRoot', 'C:\\', '-LayoutOnly', '-Yes']);
    expect(drive.status).toBe(1);
    expect(drive.out).toMatch(/akar pemacu/);
    const rel = run(uninstallPs1, ['-InstallRoot', 'relative\\path', '-LayoutOnly', '-Yes']);
    expect(rel.status).toBe(1);
  });

  it('refuses a data folder inside the install root', () => {
    const l = makeLayout({ dataInsideRoot: true });
    const before = hashList(l.root);
    const r = unins(l, '-LayoutOnly', '-Yes');
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/tidak boleh berada di dalam/);
    expect(hashList(l.root)).toEqual(before);
  });

  it('-DryRun lists what would go and what stays and changes nothing (layout only and full list)', () => {
    const l = makeLayout();
    const snap = snapshot(l);
    const junctionTarget = readdirSync(l.outside);
    const lay = unins(l, '-LayoutOnly', '-DryRun');
    expect(lay.status).toBe(0);
    expect(lay.out).toMatch(/DRYRUN pautan/);
    expect(lay.out).toMatch(/DRYRUN folder pemasangan/);
    expect(lay.out).toContain(`KEKAL: data surau di ${l.data}`);
    expect(lay.out).toContain(`KEKAL: sandaran di ${l.backups}`);
    expect(snapshot(l)).toEqual(snap);

    // the full list needs no elevation with -DryRun
    const full = unins(l, '-DryRun', '-RemoveData');
    expect(full.status).toBe(0);
    for (const n of ['MAXCOM Kiosk', 'MAXCOM Box', 'MaxcomCertRenew', 'MAXCOM Live Firewall', 'MAXCOM Live WebRTC', 'MAXCOM Box HTTPS']) {
      expect(full.out).toContain(n);
    }
    expect(full.out).toMatch(/DRYRUN data surau/);
    expect(full.out).toMatch(/BELUM diberi/);
    expect(full.out).toMatch(/KEKAL: sijil root CA/);
    expect(snapshot(l)).toEqual(snap);
    expect(readdirSync(l.outside)).toEqual(junctionTarget);
    expect(existsSync(join(l.root, 'current'))).toBe(true);
  });

  it('-LayoutOnly -Yes removes the root and leaves the data folder, backups and a junction target untouched', () => {
    const l = makeLayout();
    const dataBefore = hashList(l.data);
    const backupsBefore = hashList(l.backups);
    const outsideBefore = hashList(l.outside);
    const r = unins(l, '-LayoutOnly', '-Yes');
    expect(r.out).toMatch(/Perisian MAX Kiosk Server telah dibuang/);
    expect(r.status).toBe(0);
    expect(existsSync(l.root)).toBe(false);
    expect(hashList(l.data)).toEqual(dataBefore);
    expect(hashList(l.backups)).toEqual(backupsBefore);
    expect(hashList(l.outside)).toEqual(outsideBefore);
    expect(r.out).toContain(`KEKAL: data surau di ${l.data}`);
  });

  it('-RemoveData -Yes without the typed word removes nothing; a wrong word too; the right word removes data and pre-* backups only', () => {
    const l = makeLayout();
    const snap = snapshot(l);
    const none = unins(l, '-LayoutOnly', '-Yes', '-RemoveData');
    expect(none.status).toBe(1);
    expect(none.out).toMatch(/BUANG DATA/);
    expect(snapshot(l)).toEqual(snap);
    const wrong = unins(l, '-LayoutOnly', '-Yes', '-RemoveData', '-ConfirmText', 'buang data');
    expect(wrong.status).toBe(1);
    expect(snapshot(l)).toEqual(snap);
    const other = unins(l, '-LayoutOnly', '-Yes', '-RemoveData', '-ConfirmText', 'BUANG SIJIL');
    expect(other.status).toBe(1);
    expect(snapshot(l)).toEqual(snap);

    const outsideBefore = hashList(l.outside);
    const ok = unins(l, '-LayoutOnly', '-Yes', '-RemoveData', '-ConfirmText', 'BUANG DATA');
    expect(ok.out).toMatch(/DIBUANG: data surau/);
    expect(ok.status).toBe(0);
    expect(existsSync(l.root)).toBe(false);
    expect(existsSync(l.data)).toBe(false);
    expect(existsSync(l.backups)).toBe(false);
    expect(hashList(l.outside)).toEqual(outsideBefore);
    expect(existsSync(join(l.dir, 'MAXCOM Home'))).toBe(true); // only data\ and backups\ went
  });

  it('the capability result, its lock and the request timing log are data like the rest of data\\state and data\\logs: kept without -RemoveData, gone with it, nothing of them anywhere else', () => {
    const files = [
      ['state', 'capability.json', '{"v":1,"level":"basic"}'],
      ['state', 'capability.lock', '1234 2026-12-09T10:00:00.000Z'],
      ['logs', 'requests.log', '2026-12-09T10:00:00.000Z GET /api/health 200 3ms loop=1\n'],
      ['logs', 'requests.log.1', 'older\n'],
    ] as const;
    const withFiles = (): Layout => {
      const l = makeLayout();
      for (const [d, n, text] of files) put(join(l.data, d, n), text);
      return l;
    };
    const all = (dir: string, out: string[] = []): string[] => {
      for (const n of readdirSync(dir)) {
        const p = join(dir, n);
        if (statSync(p).isDirectory()) all(p, out);
        else out.push(p);
      }
      return out;
    };
    // without -RemoveData: the software goes, every one of the files stays byte for byte
    const kept = withFiles();
    const before = hashList(kept.data);
    const r1 = unins(kept, '-LayoutOnly', '-Yes');
    expect(r1.status, r1.out).toBe(0);
    expect(existsSync(kept.root)).toBe(false);
    expect(hashList(kept.data)).toEqual(before);
    for (const [d, n] of files) expect(existsSync(join(kept.data, d, n)), n).toBe(true);
    // with -RemoveData: the whole data folder goes, and no copy of them is left anywhere in the layout
    const gone = withFiles();
    const r2 = unins(gone, '-LayoutOnly', '-Yes', '-RemoveData', '-ConfirmText', 'BUANG DATA');
    expect(r2.status, r2.out).toBe(0);
    expect(existsSync(gone.data)).toBe(false);
    const left = all(gone.dir).filter((p) => /capability|requests\.log/i.test(p));
    expect(left).toEqual([]);
  });

  it('-RemoveData keeps a backups folder that holds anything but pre-* copies, and refuses a folder that is not a data folder', () => {
    const l = makeLayout();
    put(join(l.backups, 'somebody-elses', 'file.txt'), 'x');
    const r = unins(l, '-LayoutOnly', '-Yes', '-RemoveData', '-ConfirmText', 'BUANG DATA');
    expect(r.status).toBe(0);
    expect(existsSync(l.data)).toBe(false);
    expect(readFileSync(join(l.backups, 'somebody-elses', 'file.txt'), 'utf8')).toBe('x');
    expect(r.out).toMatch(/LANGKAU sandaran/);

    const m = makeLayout();
    // point box-config at a real folder that holds nothing of MAXCOM
    const strange = join(m.dir, 'strange', 'data');
    put(join(strange, 'holiday-photos', 'a.jpg'), 'jpg');
    writeFileSync(join(m.root, 'box-config.json'), JSON.stringify({ v: 1, dataDir: strange, env: {} }));
    const before = hashList(strange);
    const s = unins(m, '-LayoutOnly', '-Yes', '-RemoveData', '-ConfirmText', 'BUANG DATA');
    expect(s.status).toBe(1);
    expect(s.out).toMatch(/tidak kelihatan seperti folder data MAXCOM/);
    expect(hashList(strange)).toEqual(before);
    expect(existsSync(m.root)).toBe(true);
  });

  it('a link as data folder is refused and its target is not touched', () => {
    const l = makeLayout();
    const real = join(l.dir, 'realdata');
    put(join(real, 'surau.db'), 'REAL');
    const link = join(l.dir, 'linkdata', 'data');
    mkdirSync(join(l.dir, 'linkdata'), { recursive: true });
    symlinkSync(real, link, 'junction');
    writeFileSync(join(l.root, 'box-config.json'), JSON.stringify({ v: 1, dataDir: link, env: {} }));
    const r = unins(l, '-LayoutOnly', '-Yes', '-RemoveData', '-ConfirmText', 'BUANG DATA');
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/ialah pautan/);
    expect(readFileSync(join(real, 'surau.db'), 'utf8')).toBe('REAL');
    expect(existsSync(l.root)).toBe(true);
  });

  it('without -Yes and without a terminal it asks once and then removes nothing', () => {
    const l = makeLayout();
    const snap = snapshot(l);
    const r = unins(l, '-LayoutOnly');
    expect(r.status).toBe(2);
    expect(r.out).toContain('Buang perisian MAX Kiosk Server dari PC ini? Data surau DIKEKALKAN. (y/t)');
    expect(snapshot(l)).toEqual(snap);
  });

  it('Remove-MaxcomRootCa deletes the certificate AND its key (ECDSA and RSA) and refuses a foreign subject', () => {
    const probe = join(base, 'rootca-probe.ps1');
    writeFileSync(
      probe,
      [
        "$ErrorActionPreference = 'Stop'",
        '$ast = [System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$null, [ref]$null)',
        "foreach ($n in 'Remove-CertPrivateKey', 'Remove-MaxcomRootCa') {",
        '  $f = $ast.Find({ param($x) $x -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $x.Name -eq $n }, $true)',
        '  . ([scriptblock]::Create($f.Extent.Text))',
        '}',
        '$made = @()',
        'try {',
        "  foreach ($alg in 'ECDSA_nistP256', 'RSA') {",
        "    $c = New-SelfSignedCertificate -Subject 'CN=MAXCOM Root CA Uji' -KeyAlgorithm $alg -CertStoreLocation Cert:\\CurrentUser\\My -KeyExportPolicy NonExportable",
        '    $made += $c.Thumbprint',
        '    if ($alg -eq "RSA") { $k = [System.Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($c) }',
        '    else { $k = [System.Security.Cryptography.X509Certificates.ECDsaCertificateExtensions]::GetECDsaPrivateKey($c) }',
        '    $kn = $k.Key.KeyName; $k.Dispose()',
        '    $before = [System.Security.Cryptography.CngKey]::Exists($kn, [System.Security.Cryptography.CngProvider]::MicrosoftSoftwareKeyStorageProvider, [System.Security.Cryptography.CngKeyOpenOptions]::UserKey)',
        "    $r = Remove-MaxcomRootCa -Thumbprint $c.Thumbprint -Location 'CurrentUser'",
        '    $after = [System.Security.Cryptography.CngKey]::Exists($kn, [System.Security.Cryptography.CngProvider]::MicrosoftSoftwareKeyStorageProvider, [System.Security.Cryptography.CngKeyOpenOptions]::UserKey)',
        '    $left = @(Get-ChildItem Cert:\\CurrentUser\\My | Where-Object { $_.Thumbprint -eq $c.Thumbprint }).Count',
        '    "RESULT $alg removed=$($r.Removed) keys=$($r.KeysDeleted) keyBefore=$before keyAfter=$after certLeft=$left"',
        '  }',
        "  $d = New-SelfSignedCertificate -Subject 'CN=Someone Else' -CertStoreLocation Cert:\\CurrentUser\\My",
        '  $made += $d.Thumbprint',
        "  try { [void](Remove-MaxcomRootCa -Thumbprint $d.Thumbprint -Location 'CurrentUser'); 'RESULT foreign=removed' }",
        '  catch { "RESULT foreign=refused" }',
        '  $stillThere = @(Get-ChildItem Cert:\\CurrentUser\\My | Where-Object { $_.Thumbprint -eq $d.Thumbprint }).Count',
        '  "RESULT foreignLeft=$stillThere"',
        '} finally {',
        '  foreach ($t in $made) { $p = "Cert:\\CurrentUser\\My\\$t"; if (Test-Path $p) { Remove-Item -LiteralPath $p -DeleteKey -Force }; Remove-Item -LiteralPath "Cert:\\CurrentUser\\CA\\$t" -Force -ErrorAction SilentlyContinue }',
        '}',
        '',
      ].join('\r\n'),
    );
    const r = run(probe, [uninstallPs1]);
    const lines = r.out.split(/\r?\n/).filter((l) => l.startsWith('RESULT'));
    expect(lines, r.out).toEqual([
      'RESULT ECDSA_nistP256 removed=1 keys=1 keyBefore=True keyAfter=False certLeft=0',
      'RESULT RSA removed=1 keys=1 keyBefore=True keyAfter=False certLeft=0',
      'RESULT foreign=refused',
      'RESULT foreignLeft=1',
    ]);
  });

  it('switch-release -Previous flips current and swaps previous.txt; a release without .ok is refused', () => {
    const l = makeLayout();
    const dry = sw(l, '-Previous', '-LayoutOnly', '-DryRun');
    expect(dry.status).toBe(0);
    expect(dry.out).toMatch(/DRYRUN keluaran/);
    expect(readFileSync(join(l.root, 'previous.txt'), 'utf8')).toBe('1.0.0');
    expect(readFileSync(join(l.root, 'current', 'release.json'), 'utf8')).toContain('2.0.0');

    const r = sw(l, '-Previous', '-LayoutOnly', '-Yes');
    expect(r.out).toMatch(/Keluaran semasa: 1\.0\.0/);
    expect(r.status).toBe(0);
    expect(readFileSync(join(l.root, 'current', 'release.json'), 'utf8')).toContain('1.0.0');
    expect(readFileSync(join(l.root, 'previous.txt'), 'utf8')).toBe('2.0.0');
    expect(existsSync(join(l.root, 'releases', '2.0.0', '.ok'))).toBe(true);
    expect(readFileSync(join(l.data, 'surau.db'), 'utf8')).toBe('NEW DB'); // no -RestoreDb: the database stays

    // forward again by version
    const f = sw(l, '-Version', '2.0.0', '-LayoutOnly', '-Yes');
    expect(f.status).toBe(0);
    expect(readFileSync(join(l.root, 'previous.txt'), 'utf8')).toBe('1.0.0');

    // already current: nothing changes
    const same = sw(l, '-Version', '2.0.0', '-LayoutOnly', '-Yes');
    expect(same.status).toBe(0);
    expect(readFileSync(join(l.root, 'previous.txt'), 'utf8')).toBe('1.0.0');

    // no .ok, missing release, bad version, bad previous.txt, no choice, both choices
    const rel3 = join(l.root, 'releases', '3.0.0');
    put(join(rel3, 'release.json'), '{}');
    const before = hashList(l.root);
    const noOk = sw(l, '-Version', '3.0.0', '-LayoutOnly', '-Yes');
    expect(noOk.status).toBe(1);
    expect(noOk.out).toMatch(/\.ok tiada/);
    writeFileSync(join(l.root, 'previous.txt'), '3.0.0');
    const prevNoOk = sw(l, '-Previous', '-LayoutOnly', '-Yes');
    expect(prevNoOk.status).toBe(1);
    expect(prevNoOk.out).toMatch(/\.ok tiada/);
    writeFileSync(join(l.root, 'previous.txt'), '1.0.0');
    for (const bad of [['-Version', '9.9.9'], ['-Version', '..\\x'], ['-Version', '1.0'], [], ['-Previous', '-Version', '1.0.0']]) {
      const x = sw(l, ...bad, '-LayoutOnly', '-Yes');
      expect(x.status, bad.join(' ')).toBe(1);
    }
    expect(hashList(l.root)).toEqual(before);

    const noInstall = makeLayout({ installJson: false });
    expect(sw(noInstall, '-Previous', '-LayoutOnly', '-Yes').status).toBe(1);
  });

  it('switch-release -RestoreDb puts the newest saved database back and keeps the replaced one beside it', () => {
    const l = makeLayout();
    const r = sw(l, '-Previous', '-RestoreDb', '-LayoutOnly', '-Yes');
    expect(r.out).toMatch(/Keluaran semasa: 1\.0\.0/);
    expect(r.status).toBe(0);
    expect(readFileSync(join(l.data, 'surau.db'), 'utf8')).toBe('OLD DB'); // newest pre-2.0.0-*
    expect(existsSync(join(l.data, 'surau.db-wal'))).toBe(false); // the old WAL must not meet the restored database
    const kept = readdirSync(l.data).filter((n) => n.startsWith('surau.db.replaced-'));
    expect(kept).toHaveLength(2); // database and -wal
    const dbKept = kept.find((n) => !n.endsWith('-wal') && !n.endsWith('-shm'))!;
    expect(readFileSync(join(l.data, dbKept), 'utf8')).toBe('NEW DB');
    expect(readFileSync(join(l.data, kept.find((n) => n.endsWith('-wal'))!), 'utf8')).toBe('NEW WAL');
    expect(readFileSync(join(l.backups, 'pre-2.0.0-20260101-000000', 'surau.db'), 'utf8')).toBe('OLD DB'); // backup intact
    expect(readFileSync(join(l.root, 'previous.txt'), 'utf8')).toBe('2.0.0');
  });

  it('switch-release -RestoreDb without a saved database changes nothing', () => {
    const l = makeLayout();
    rmSync(join(l.backups, 'pre-2.0.0-20260101-000000'), { recursive: true });
    rmSync(join(l.backups, 'pre-2.0.0-20250101-000000'), { recursive: true });
    const snap = snapshot(l);
    const r = sw(l, '-Previous', '-RestoreDb', '-LayoutOnly', '-Yes');
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/tiada salinan pangkalan data/);
    expect(snapshot(l)).toEqual(snap);
    expect(readFileSync(join(l.root, 'current', 'release.json'), 'utf8')).toContain('2.0.0');
  });
});

describe.runIf(win)('uninstall.ps1 languages (ms, en, ar; run, temp folders only)', () => {
  let base = '';
  let n = 0;
  beforeAll(() => {
    base = mkdtempSync(join(tmpdir(), 'maxcom uninstall lang '));
  });
  afterAll(() => {
    rmSync(base, { recursive: true, force: true });
  });

  interface L { dir: string; root: string; data: string }
  /** A small fake install (what -LayoutOnly removes). lang is written into state\install.json when given. */
  function mini(lang?: string): L {
    const dir = join(base, `MAXCOM ${++n} & 'bahasa'`);
    const root = join(dir, 'Program MAXCOM');
    const data = join(dir, 'MAXCOM Home', 'data');
    mkdirSync(join(root, 'state'), { recursive: true });
    writeFileSync(join(root, 'state', 'install.json'), JSON.stringify({ v: 1, ...(lang ? { lang } : {}) }));
    writeFileSync(join(root, 'launcher.mjs'), '// fake\n');
    writeFileSync(join(root, 'box-config.json'), JSON.stringify({ v: 1, dataDir: data, env: {} }));
    mkdirSync(join(root, 'releases', '1.0.0'), { recursive: true });
    writeFileSync(join(root, 'releases', '1.0.0', '.ok'), '1');
    mkdirSync(join(data, 'secret'), { recursive: true });
    writeFileSync(join(data, 'surau.db'), 'DB');
    return { dir, root, data };
  }
  function run(args: string[], env: Record<string, string> = {}) {
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', uninstallPs1, ...args], {
      encoding: 'utf8',
      timeout: 110000,
      cwd: tmpdir(),
      env: { ...process.env, ...env },
    });
    return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`, stdout: r.stdout ?? '' };
  }
  const WIN = { MAXCOM_UI_FORCE: '1', MAXCOM_UI_AUTOCLOSE_MS: '1500' };

  it('-Lang en: a dry run and a real removal print English lines with the same leading tokens', () => {
    const l = mini();
    const dry = run(['-InstallRoot', l.root, '-LayoutOnly', '-DryRun', '-Lang', 'en']);
    expect(dry.status).toBe(0);
    expect(dry.out).toMatch(/^DRYRUN links: remove the links current and node_modules/m);
    expect(dry.out).toMatch(/^DRYRUN installation folder: remove /m);
    expect(dry.out).toContain('DRYRUN finished: nothing was changed.');
    expect(dry.out).toContain(`KEPT: the surau data stays in ${l.data}`);
    expect(existsSync(l.root)).toBe(true);
    const real = run(['-InstallRoot', l.root, '-LayoutOnly', '-Yes', '-Lang', 'en']);
    expect(real.status, real.out).toBe(0);
    expect(real.out).toMatch(/^OK links already in place$/m);
    expect(real.out).toMatch(/^SET installation folder: done$/m);
    expect(real.out).toContain('The MAX Kiosk Server software has been removed.');
    expect(existsSync(l.root)).toBe(false);
    expect(existsSync(join(l.data, 'surau.db'))).toBe(true);
    for (const ch of real.out) expect(ch.charCodeAt(0)).toBeLessThan(128);
  });

  it('-Lang ms is unchanged (the Malay words), also when ms is the saved language', () => {
    const l = mini('ms');
    const r = run(['-InstallRoot', l.root, '-LayoutOnly', '-Yes']);
    expect(r.status).toBe(0);
    expect(r.out).toMatch(/^OK pautan sudah siap$/m);
    expect(r.out).toMatch(/^SET folder pemasangan: selesai$/m);
    expect(r.out).toContain('Perisian MAX Kiosk Server telah dibuang.');
    expect(r.out).toContain(`KEKAL: data surau di ${l.data}`);
  });

  it('without -Lang the saved language is used; -Lang wins over it; a bad saved value means ms; a bad -Lang is refused', () => {
    const saved = mini('en');
    expect(run(['-InstallRoot', saved.root, '-LayoutOnly', '-DryRun']).out).toContain('DRYRUN finished: nothing was changed.');
    expect(run(['-InstallRoot', saved.root, '-LayoutOnly', '-DryRun', '-Lang', 'ms']).out).toContain('DRYRUN selesai: tiada apa yang diubah.');
    const bad = mini('xx');
    expect(run(['-InstallRoot', bad.root, '-LayoutOnly', '-DryRun']).out).toContain('DRYRUN selesai: tiada apa yang diubah.');
    const r = run(['-InstallRoot', saved.root, '-LayoutOnly', '-DryRun', '-Lang', 'fr']);
    expect(r.status).not.toBe(0);
    expect(existsSync(saved.root)).toBe(true);
  });

  it('-Lang ar with a captured run (or -Plain) prints the English lines, pure ASCII, and opens no window', () => {
    const a = mini('ar');
    const saved = run(['-InstallRoot', a.root, '-LayoutOnly', '-Yes']); // the saved language is ar; output is redirected
    expect(saved.status, saved.out).toBe(0);
    expect(saved.out).toContain('The MAX Kiosk Server software has been removed.');
    for (const ch of saved.out) expect(ch.charCodeAt(0)).toBeLessThan(128);
    const b = mini();
    const plain = run(['-InstallRoot', b.root, '-LayoutOnly', '-Yes', '-Lang', 'ar', '-Plain'], WIN); // even when a window is forced
    expect(plain.status, plain.out).toBe(0);
    expect(plain.out).toContain('The MAX Kiosk Server software has been removed.');
    expect(existsSync(b.root)).toBe(false);
  });

  it('English wording: the question, the typed-word refusal and a refusal of a folder that is not an installation', () => {
    const l = mini();
    const q = run(['-InstallRoot', l.root, '-LayoutOnly', '-Lang', 'en']);
    expect(q.status).toBe(2);
    expect(q.out).toContain('Remove the MAX Kiosk Server software from this computer? The surau data will be KEPT. (y/n)');
    expect(q.out).toContain('Cancelled. Nothing was removed.');
    const w = run(['-InstallRoot', l.root, '-LayoutOnly', '-Yes', '-RemoveData', '-Lang', 'en']);
    expect(w.status).toBe(1);
    expect(w.out).toMatch(/GAGAL: -RemoveData needs the word BUANG DATA/);
    const empty = join(base, 'not an install');
    mkdirSync(empty, { recursive: true });
    const no = run(['-InstallRoot', empty, '-LayoutOnly', '-Yes', '-Lang', 'en']);
    expect(no.status).toBe(1);
    expect(no.out).toMatch(/GAGAL: .* is not a MAXCOM installation/);
    expect(existsSync(l.root)).toBe(true);
  });

  it('Arabic window run: the confirmation defaults to No (closing it removes nothing), also for the typed word; the result window prints nothing to the console', () => {
    const l = mini();
    const no = run(['-InstallRoot', l.root, '-LayoutOnly', '-Lang', 'ar'], WIN);
    expect(no.status, no.out).toBe(102); // 2 + 100: cancelled
    expect(no.stdout).toBe('');
    expect(existsSync(l.root)).toBe(true);
    expect(existsSync(join(l.root, 'releases', '1.0.0', '.ok'))).toBe(true);
    const word = run(['-InstallRoot', l.root, '-LayoutOnly', '-RemoveData', '-Lang', 'ar'], WIN);
    expect(word.status, word.out).toBe(101); // the word window closed without the word, then the result window
    expect(word.stdout).toBe('');
    expect(existsSync(l.data)).toBe(true);
    expect(existsSync(l.root)).toBe(true);
    const dry = run(['-InstallRoot', l.root, '-LayoutOnly', '-DryRun', '-Lang', 'ar'], WIN);
    expect(dry.status, dry.out).toBe(100);
    expect(dry.stdout).toBe('');
    expect(existsSync(l.root)).toBe(true);
    const done = run(['-InstallRoot', l.root, '-LayoutOnly', '-Yes', '-Lang', 'ar'], WIN);
    expect(done.status, done.out).toBe(0); // -Yes is a scripted removal: console lines, no window, no shifted code (the removal result window itself is only reachable after a real Yes click)
    expect(done.stdout).toContain('The MAX Kiosk Server software has been removed.');
    expect(existsSync(l.root)).toBe(false);
    expect(existsSync(join(l.data, 'surau.db'))).toBe(true);
  });

  it('-Yes (a scripted removal) never opens a window, even at an interactive console with -Lang ar; exit codes stay un-shifted', () => {
    const l = mini();
    const r = run(['-InstallRoot', l.root, '-LayoutOnly', '-Yes', '-Lang', 'ar'], WIN);
    expect(r.status, r.out).toBe(0); // not 100
    expect(r.out).toContain('The MAX Kiosk Server software has been removed.');
    expect(existsSync(l.root)).toBe(false);
    const bad = mini();
    const w = run(['-InstallRoot', bad.root, '-LayoutOnly', '-Yes', '-RemoveData', '-Lang', 'ar'], WIN);
    expect(w.status).toBe(1); // not 101: refused for the missing word, on the console
    expect(w.out).toMatch(/GAGAL: -RemoveData needs the word BUANG DATA/);
    expect(existsSync(bad.root)).toBe(true);
  });

  it('-PreviewWindow shows the sample windows and changes nothing', () => {
    const l = mini();
    const r = run(['-InstallRoot', l.root, '-PreviewWindow'], { MAXCOM_UI_AUTOCLOSE_MS: '800' });
    expect(r.status, r.out).toBe(0);
    expect(r.stdout).toBe('');
    expect(existsSync(join(l.root, 'releases', '1.0.0', '.ok'))).toBe(true);
    expect(existsSync(join(l.data, 'surau.db'))).toBe(true);
  });

  it('a missing or broken lang-ar.json falls back to English; the module reads a good one', () => {
    const copy = join(base, 'copy of scripts');
    mkdirSync(copy, { recursive: true });
    for (const f of ['uninstall.ps1', 'MaxcomSetup.psm1']) copyFileSync(join(setupDir, f), join(copy, f));
    const l = mini();
    for (const body of [null, '{ this is not json', '']) {
      if (body !== null) writeFileSync(join(copy, 'lang-ar.json'), body);
      const r = spawnSync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', join(copy, 'uninstall.ps1'), '-InstallRoot', l.root, '-PreviewWindow'],
        { encoding: 'utf8', timeout: 110000, cwd: tmpdir(), env: { ...process.env, MAXCOM_UI_AUTOCLOSE_MS: '600' } },
      );
      expect(r.status, `${body}: ${r.stdout}${r.stderr}`).toBe(0);
    }
    const probe = spawnSync(
      'powershell.exe',
      [
        '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command',
        `Import-Module '${join(setupDir, 'MaxcomSetup.psm1').replaceAll("'", "''")}' -Force; ` +
          `$good = Import-MaxcomArData @('${setupDir.replaceAll("'", "''")}'); $none = Import-MaxcomArData @('${copy.replaceAll("'", "''")}'); ` +
          `$t = @{ k = @('ms text', 'en text {0}') }; ` +
          `Write-Output ('good=' + ($null -ne $good)); Write-Output ('broken=' + ($null -eq $none)); ` +
          `Write-Output ('ar-null=' + (Get-MaxcomMessage -Table $t -Ar $null -Lang 'ar' -Key 'k' -Values @('v'))); ` +
          `Write-Output ('ms=' + (Get-MaxcomMessage -Table $t -Ar $null -Lang 'ms' -Key 'k')); ` +
          `Write-Output ('missing-key=' + (Get-MaxcomMessage -Table $t -Ar $good -Lang 'ar' -Key 'k' -Values @('v')))`,
      ],
      { encoding: 'utf8', timeout: 60000 },
    );
    expect(probe.stdout).toContain('good=True');
    expect(probe.stdout).toContain('broken=True');
    expect(probe.stdout).toContain('ar-null=en text v');
    expect(probe.stdout).toContain('ms=ms text');
    expect(probe.stdout).toContain('missing-key=en text v');
  });
});

describe('uninstall.ps1 languages (static)', () => {
  it('keeps the Arabic out of the script, and the .cmd skips its pause after an Arabic window run', () => {
    const t = readFileSync(uninstallPs1, 'utf8');
    for (const ch of t) expect(ch.charCodeAt(0)).toBeLessThan(128);
    expect(t).toContain('-Plain');
    // the Arabic text file is read from the script's own folder only, never from a folder named by the caller
    expect(t).toContain('Import-MaxcomArData @($PSScriptRoot)');
    expect(t).not.toMatch(/Import-MaxcomArData.*InstallRoot/);
    expect(readFileSync(join(setupDir, 'doctor.ps1'), 'utf8')).toContain('Import-MaxcomArData @($PSScriptRoot)');
    expect(readFileSync(join(setupDir, 'doctor.ps1'), 'utf8')).not.toMatch(/Import-MaxcomArData.*(root|InstallRoot)/);
    const m = readFileSync(join(setupDir, 'MaxcomSetup.psm1'), 'utf8');
    expect(m).not.toMatch(/Add-Type.*-MemberDefinition/);
    expect(m).not.toMatch(/\$lre|\$pdf/);
    expect(readFileSync(cmdFile, 'utf8')).toMatch(/ & if not errorlevel 100 pause\r\n$/);
  });
});

describe.runIf(win)('uninstall.ps1 power step (cut out of the script, run in-process)', () => {
  it('a power restore that fails is a LANGKAU line, never a stop: the removal goes on to the Start menu and files', () => {
    const t = readFileSync(uninstallPs1, 'utf8');
    const step = /^ {2}Invoke-UStep -Name \(Get-Msg 'st_power'\)[\s\S]*?^ {2}\} \| Out-Null\r?$/m.exec(t);
    const fn = /^function Invoke-UStep\b[\s\S]*?^}\r?$/m.exec(t);
    expect(step, 'the power step').not.toBeNull();
    expect(fn, 'Invoke-UStep').not.toBeNull();
    const d = mkdtempSync(join(tmpdir(), 'maxcom uninstall power '));
    try {
      const root = join(d, 'root');
      mkdirSync(join(root, 'bin'), { recursive: true });
      mkdirSync(join(root, 'state'), { recursive: true });
      // a restore that fails the way a deleted plan or a damaged power-before.json makes it fail
      writeFileSync(join(root, 'bin', 'set-box-power.ps1'), "Write-Output 'GAGAL: fail keadaan kuasa rosak'\r\nexit 1\r\n");
      writeFileSync(join(root, 'state', 'power-before.json'), '{ damaged');
      const f = join(d, 'case.ps1');
      writeFileSync(
        f,
        [
          "$ErrorActionPreference = 'Stop'",
          '$DryRun = $false',
          "function Get-Msg { param([string]$Key) return ((@($Key) + @($args)) -join ' ') }",
          "function Write-UStep { param([string]$Status, [string]$Name, [string]$Text = '') Write-Host \"STEP $Status $Name $Text\" }",
          (fn as RegExpExecArray)[0],
          `$root = '${root.replaceAll("'", "''")}'`,
          "$paths = @{ PowerBefore = (Join-Path $root 'state\\power-before.json') }",
          'try {',
          (step as RegExpExecArray)[0],
          "  Write-Host 'NEXT reached'",
          "} catch { Write-Host ('STOPPED ' + $_.Exception.Message) }",
        ].join('\r\n'),
      );
      const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f], { encoding: 'utf8', timeout: 60_000 });
      const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
      expect(out, out).toContain('NEXT reached');
      expect(out).not.toContain('STOPPED');
      expect(out).toMatch(/STEP LANGKAU st_power power_fail 1/);
      expect(out).not.toMatch(/STEP GAGAL/);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });
});
