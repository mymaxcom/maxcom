import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, rmdirSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { makeFakeBundle, type FakeBundle } from './helpers/fakeBundle.ts';
import { must } from './helpers/must.ts';

const setupPath = fileURLToPath(new URL('../../../scripts/setup/setup.ps1', import.meta.url));
const cmdPath = fileURLToPath(new URL('../../../scripts/setup/Pasang MAXCOM.cmd', import.meta.url));
const src = readFileSync(setupPath, 'utf8');
const cmd = readFileSync(cmdPath, 'utf8');
const isWin = process.platform === 'win32';

const dirs: string[] = [];
function tmp(): string {
  const d = mkdtempSync(join(tmpdir(), "maxcom uji & 'setup' "));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

// Every case in the two PowerShell-spawning groups below starts powershell.exe one or more times (about 2 to 13 s each
// alone, several times that when other test files load the machine). Only those groups get the longer limit.
const PS_CASE_TIMEOUT_MS = 120_000;

describe('setup.ps1 static checks', () => {
  it('setup.ps1 and Pasang MAXCOM.cmd are pure ASCII with CRLF line ends', () => {
    for (const text of [src, cmd]) {
      for (let i = 0; i < text.length; i++) expect(text.charCodeAt(i)).toBeLessThan(128);
      expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    }
  });

  it('prints the required Bahasa Malaysia lines', () => {
    expect(src).toContain('Pemasangan MAX Kiosk Server selesai.');
    expect(src).toContain('GAGAL:');
    expect(src).toContain('Imbas kod QR pada skrin dengan aplikasi MAX Admin Client');
    expect(src).toContain('Telefon yang sudah didaftar terus boleh digunakan');
  });

  it('asks nothing with -Wizard: Read-Host only in Read-Line (which returns the default) and the final pause (skipped), no surau name question', () => {
    const uses = src.split('\n').filter((l) => l.includes('Read-Host'));
    expect(uses.length).toBe(2);
    expect(src).toMatch(/function Read-Line[\s\S]*?if \(\$Wizard\) \{ return \$Default \}[\s\S]*?Read-Host/);
    expect(src).toContain('if ($PauseAtEnd -and -not $Wizard)');
    expect(src).not.toContain('Nama pendek surau');
    expect(src).toContain("$S.Yes = ($Yes.IsPresent -or $Wizard.IsPresent)");
  });

  it('a kept box certificate (root key on another PC) skips the root-key throw and step 9 follows Get-RenewTaskAction', () => {
    expect(src).toContain('function Get-KeepableBoxCertificate');
    expect(src).toContain('$script:RootKeyElsewhere = $true');
    expect(src).toMatch(/\$inMy\.Count -eq 0 -and -not \$script:RootKeyElsewhere\) \{ throw/);
    const i = src.indexOf('function Step-Tasks');
    const body = src.slice(i, src.indexOf('# Start menu folder for all users', i));
    expect(body).toContain('Get-RenewTaskAction $script:RootKeyElsewhere');
    expect(body).toContain("Enable-ScheduledTask -TaskName 'MaxcomCertRenew'");
    expect(body).toContain("Disable-ScheduledTask -TaskName 'MaxcomCertRenew'");
    // the registration (which enables the task again) comes first
    expect(body.indexOf("install-cert-renew-task.ps1' @(")).toBeLessThan(body.indexOf('Get-RenewTaskAction'));
  });

  it('the closing lines for mode tiada say how to open the display to see the QR code', () => {
    expect(src).toContain('Buka skrin MAXCOM dari menu Start sekali untuk melihat kod QR');
  });

  it('does not download anything and does not use PowerShell 7 syntax', () => {
    expect(src).not.toMatch(/Invoke-WebRequest|Invoke-RestMethod|DownloadFile|DownloadString/);
    expect(src).not.toContain('&&');
    expect(src).not.toMatch(/\?\?|\?\./);
  });

  it('self-elevates with Start-Process -Verb RunAs and an argument array of quoted values', () => {
    expect(src).toMatch(/Start-Process[^\n]*-ArgumentList \$a -Verb RunAs/);
    expect(src).toContain('$a = @(');
    expect(src).toContain('ConvertTo-QuotedArg');
    expect(src).not.toMatch(/-ArgumentList\s+["'$(][^$\n]*-join/);
  });

  it('calls its sibling scripts through Resolve-SetupScript and applies the data ACL after box-ca.ps1', () => {
    expect(src).toContain('Resolve-SetupScript $Name');
    const i = src.indexOf("Invoke-SetupScript 'box-ca.ps1' $a)");
    expect(i).toBeGreaterThan(0);
    const after = src.slice(i, i + 400);
    expect(after).toContain('Set-MaxcomDataAcl');
    expect(src).toContain('-AsSystem');
    expect(src).toContain("'-ScriptDir', $P.Bin");
    expect(src).toContain('$LASTEXITCODE');
  });

  it('has no private Test-PathInside copy, applies the one data ACL contract, restores the task in a finally, keeps 3 backups, records the root thumbprint', () => {
    expect(src).not.toMatch(/function Test-PathInside/);
    expect(src).not.toContain("TrimEnd('')");
    expect(src).toContain('Test-MaxcomDataAcl');
    expect(src).toContain('Get-MaxcomHomeProblem');
    expect(src).toMatch(/\} finally \{\s+Restore-AfterFailure/);
    expect(src).toMatch(/function Restore-AfterFailure[\s\S]*Enable-ScheduledTask -TaskName 'MAXCOM Box'/);
    expect(src).toContain('$script:TaskDisabled = $true');
    expect(src).toContain('Remove-OldBackups $P.Backups -Keep 3 -Except $dir');
    expect(src).toContain("'-LogDir', $P.HomeLogs");
    expect(src).toContain('rootThumbprint');
    expect(src).toContain('ToUpperInvariant()');
    // the old hand-run box: the command line migrate-data printed is shown again after a failure
    expect(src).toContain('Untuk menghidupkannya semula');
    expect(src).toContain('Folder datanya TIDAK diubah');
    // the migration certificate check happens in the preflight, before anything is stopped
    const pre = src.slice(src.indexOf('function Invoke-Preflight'), src.indexOf('function Start-Elevated'));
    expect(pre).toContain('box-ca.json');
    expect(pre).toContain('-NewRoot');
  });

  it('Pasang MAXCOM.cmd runs setup\\setup.ps1 with the arguments and pauses', () => {
    expect(cmd).toContain('@echo off');
    expect(cmd).toContain('powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup\\setup.ps1" %*');
    expect(cmd).toMatch(/\r\npause\r\n/);
  });
});

interface Env {
  base: string;
  root: string;
  data: string;
  bundle: FakeBundle;
  pins: string;
}

function writePins(file: string, fb: FakeBundle): void {
  const pins = {
    node: { version: '24.0.0', url: `https://nodejs.org/dist/v24.0.0/${fb.nodeZipName}`, sha256: fb.sha256.nodeZip, licence: 'MIT' },
    mediamtx: { version: 'v1.0.0', url: 'https://example.invalid/mediamtx_v1.0.0_windows_amd64.zip', sha256: fb.sha256.mediamtxZip, licence: 'MIT' },
    ffmpeg: { version: 'fake', url: 'https://example.invalid/ffmpeg-fake-win64.zip', sha256: fb.sha256.ffmpegZip, licence: 'GPL-3.0' },
  };
  writeFileSync(file, JSON.stringify(pins, null, 2));
}

function makeEnv(version = '2026.11.1', nodeStub = true): Env {
  const base = tmp();
  const bundle = makeFakeBundle(join(base, 'bundle'), { version, nodeStub });
  const pins = join(base, 'release-pins.json');
  writePins(pins, bundle);
  return { base, root: join(base, 'Program Files', 'MAXCOM'), data: join(base, 'data'), bundle, pins };
}

function runSetup(args: string[], env: Record<string, string> = {}) {
  const r = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', setupPath, ...args],
    { encoding: 'utf8', timeout: 150_000, env: { ...process.env, ...env } },
  );
  return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}

function layoutArgs(e: Env, extra: string[] = []): string[] {
  return [
    '-LayoutOnly', '-Yes', '-InstallRoot', e.root, '-DataDir', e.data, '-BundleDir', e.bundle.dir,
    '-PinsFile', e.pins, '-Ip', '127.0.0.1', '-Surau', 'Uji', '-Kiosk', 'tiada', '-Port', '18787', ...extra,
  ];
}

function listFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) listFiles(p, out);
    else out.push(p);
  }
  return out;
}

describe.runIf(isWin)('setup.ps1 runs', { timeout: PS_CASE_TIMEOUT_MS }, () => {
  it('-DryRun prints the eleven steps in order and creates nothing', () => {
    const e = makeEnv();
    const suffix = Math.random().toString(36).slice(2, 8);
    const root = `C:\\MAXCOM-uji-${suffix}`;
    const data = `C:\\ProgramData\\MAXCOM-uji-${suffix}\\data`;
    const r = runSetup([
      '-DryRun', '-Yes', '-InstallRoot', root, '-DataDir', data, '-BundleDir', e.bundle.dir, '-PinsFile', e.pins,
      '-Ip', '127.0.0.1', '-Surau', 'Uji', '-Kiosk', 'tiada',
    ]);
    expect(r.status, r.out).toBe(0);
    const lines = r.out.split(/\r?\n/).filter((l) => /^DRYRUN [0-9]+ /.test(l));
    expect(lines.length).toBe(11);
    lines.forEach((l, i) => expect(l.startsWith(`DRYRUN ${i + 1} `), l).toBe(true));
    expect(existsSync(root)).toBe(false);
    expect(existsSync(`C:\\ProgramData\\MAXCOM-uji-${suffix}`)).toBe(false);
  });

  it('-DryRun refuses a data folder whose parent is %ProgramData% or another shared folder (setup would lock all of it)', () => {
    const e = makeEnv();
    const suffix = Math.random().toString(36).slice(2, 8);
    const common = ['-DryRun', '-Yes', '-InstallRoot', `C:\\MAXCOM-uji-${suffix}`, '-BundleDir', e.bundle.dir, '-PinsFile', e.pins, '-Ip', '127.0.0.1', '-Surau', 'Uji', '-Kiosk', 'tiada'];
    let r = runSetup([...common, '-DataDir', `C:\\ProgramData\\uji-${suffix}`]);
    expect(r.status, r.out).toBe(1);
    expect(r.out).toMatch(/GAGAL: pra-semak: folder induk bagi folder data/);
    expect(r.out).not.toMatch(/^DRYRUN [0-9]+ /m);
    // a folder with other things in it, standing in for a drive root (D:\surau style)
    r = runSetup([...common, '-DataDir', join(e.base, 'surau')], { MAXCOM_EXTRA_PROTECTED_DIRS: e.base });
    expect(r.status, r.out).toBe(1);
    expect(r.out).toMatch(/bukan folder khas MAXCOM/);
    expect(existsSync(join(e.base, 'surau'))).toBe(false);
  });

  it('-DryRun -MigrateFrom: an old root certificate that cannot be used here is refused BEFORE anything is stopped, unless -NewRoot', () => {
    const e = makeEnv();
    const from = join(e.base, 'old data');
    mkdirSync(join(from, 'secret'), { recursive: true });
    mkdirSync(join(from, 'pki'), { recursive: true });
    writeFileSync(join(from, 'surau.db'), 'db');
    writeFileSync(join(from, 'secret', 'box.key'), Buffer.alloc(32, 1));
    writeFileSync(join(from, 'pki', 'box-ca.json'), JSON.stringify({ ip: '10.168.1.5', store: 'CurrentUser', surau: 'X', days: 730, noTrust: false }));
    const suffix = Math.random().toString(36).slice(2, 8);
    const args = [
      '-DryRun', '-Yes', '-InstallRoot', `C:\\MAXCOM-uji-${suffix}`, '-DataDir', `C:\\ProgramData\\MAXCOM-uji-${suffix}\\data`,
      '-BundleDir', e.bundle.dir, '-PinsFile', e.pins, '-Ip', '127.0.0.1', '-Surau', 'Uji', '-Kiosk', 'tiada', '-MigrateFrom', from,
    ];
    let r = runSetup(args);
    expect(r.status, r.out).toBe(1);
    expect(r.out).toMatch(/AMARAN: kunci sijil akar MAXCOM lama tiada/);
    expect(r.out).toMatch(/GAGAL: pra-semak: sijil akar MAXCOM lama/);
    expect(r.out).not.toMatch(/^DRYRUN [0-9]+ /m);
    r = runSetup([...args, '-NewRoot']);
    expect(r.out).toMatch(/AMARAN: kunci sijil akar/);
    expect(r.out).not.toMatch(/GAGAL: pra-semak: sijil akar/);
    expect(r.status, r.out).toBe(0);
    // the old data folder is never touched
    expect(readFileSync(join(from, 'surau.db'), 'utf8')).toBe('db');
  });

  describe('-DryRun over a data folder made on another PC (root key not in LocalMachine\My)', () => {
    // Test certificates are built in memory with CertificateRequest: nothing is written to any Windows certificate store.
    interface PairOpts {
      ip?: string; sanIp?: string; leafFromDays?: number; leafToDays?: number; otherRoot?: boolean; rootNotCa?: boolean;
      pfxOther?: boolean; noPfx?: boolean; noAccount?: boolean; noSan?: boolean;
    }
    // Returns the thumbprint of the saved root (the anchor an operator would confirm).
    function writePair(data: string, o: PairOpts = {}): string {
      mkdirSync(join(data, 'pki'), { recursive: true });
      mkdirSync(join(data, 'secret'), { recursive: true });
      writeFileSync(join(data, 'secret', 'box.key'), Buffer.alloc(32, 1));
      writeFileSync(join(data, 'surau.db'), 'db');
      const meta: Record<string, unknown> = { ip: o.ip ?? '127.0.0.1', store: 'LocalMachine', surau: 'X', days: 730, noTrust: false };
      if (!o.noAccount) meta['serviceAccount'] = 'S-1-5-19';
      writeFileSync(join(data, 'pki', 'box-ca.json'), JSON.stringify(meta));
      const script = [
        "$ErrorActionPreference = 'Stop'",
        "$h = [System.Security.Cryptography.HashAlgorithmName]::SHA256; $pad = [System.Security.Cryptography.RSASignaturePadding]::Pkcs1",
        "function New-Root([string]$cn, [bool]$ca) { $k = [System.Security.Cryptography.RSA]::Create(2048); $r = New-Object System.Security.Cryptography.X509Certificates.CertificateRequest(('CN=' + $cn), $k, $h, $pad); $r.CertificateExtensions.Add((New-Object System.Security.Cryptography.X509Certificates.X509BasicConstraintsExtension($ca, $false, 0, $true))); return $r.CreateSelfSigned((Get-Date).AddDays(-60), (Get-Date).AddDays(1000)) }",
        "$root = New-Root 'Uji Root' $true",
        "$signer = $root; if ($env:UJI_OTHER_ROOT -eq '1') { $signer = New-Root 'Uji Other Root' $true }",
        // a root that is not a CA cannot sign anything, so the saved file is a look-alike and the leaf is signed by a real CA
        "if ($env:UJI_ROOT_NOT_CA -eq '1') { $root = New-Root 'Uji Root' $false }",
        "$k2 = [System.Security.Cryptography.RSA]::Create(2048)",
        "$lr = New-Object System.Security.Cryptography.X509Certificates.CertificateRequest('CN=Uji Box', $k2, $h, $pad)",
        "if ($env:UJI_NO_SAN -ne '1') { $sb = New-Object System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder; $sb.AddIpAddress([System.Net.IPAddress]::Parse($env:UJI_SAN_IP)); $sb.AddDnsName('localhost'); $lr.CertificateExtensions.Add($sb.Build()) }",
        "$oc = New-Object System.Security.Cryptography.OidCollection; [void]$oc.Add((New-Object System.Security.Cryptography.Oid('1.3.6.1.5.5.7.3.1')))",
        "$lr.CertificateExtensions.Add((New-Object System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension($oc, $false)))",
        "$leafPub = $lr.Create($signer, (Get-Date).AddDays([int]$env:UJI_FROM), (Get-Date).AddDays([int]$env:UJI_TO), [byte[]](1, 2, 3, 4))",
        "$leaf = [System.Security.Cryptography.X509Certificates.RSACertificateExtensions]::CopyWithPrivateKey($leafPub, $k2)",
        "$pfxCert = $leaf; if ($env:UJI_PFX_OTHER -eq '1') { $pfxCert = New-Root 'Uji Other Box' $false }",
        "$phrase = 'Uji-Phrase-0123456789abcdef'",
        "[System.IO.File]::WriteAllText((Join-Path $env:UJI_SECRET 'pfx.pass'), $phrase, (New-Object System.Text.ASCIIEncoding))",
        "if ($env:UJI_NO_PFX -ne '1') { [System.IO.File]::WriteAllBytes((Join-Path $env:UJI_SECRET 'box.pfx'), $pfxCert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Pfx, $phrase)) }",
        "[System.IO.File]::WriteAllBytes((Join-Path $env:UJI_PKI 'root-ca.cer'), $root.Export('Cert'))",
        "[System.IO.File]::WriteAllBytes((Join-Path $env:UJI_PKI 'box-leaf.cer'), $leaf.Export('Cert'))",
        "'ROOTTP=' + $root.Thumbprint",
      ].join('; ');
      const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
        encoding: 'utf8', timeout: 120_000,
        env: {
          ...process.env, UJI_PKI: join(data, 'pki'), UJI_SECRET: join(data, 'secret'), UJI_FROM: String(o.leafFromDays ?? -10), UJI_TO: String(o.leafToDays ?? 300),
          UJI_OTHER_ROOT: o.otherRoot ? '1' : '0', UJI_ROOT_NOT_CA: o.rootNotCa ? '1' : '0', UJI_PFX_OTHER: o.pfxOther ? '1' : '0',
          UJI_NO_PFX: o.noPfx ? '1' : '0', UJI_NO_SAN: o.noSan ? '1' : '0', UJI_SAN_IP: o.sanIp ?? '127.0.0.1',
        },
      });
      expect(r.status, `${r.stdout}${r.stderr}`).toBe(0);
      return String(must(/ROOTTP=([0-9A-F]{40})/.exec(r.stdout), 'root thumbprint')[1]);
    }
    function dryArgs(e: Env, suffix: string, data: string, extra: string[] = [], installRoot?: string): string[] {
      return [
        '-DryRun', '-Yes', '-InstallRoot', installRoot ?? `C:\\MAXCOM-uji-${suffix}`, '-DataDir', data, '-BundleDir', e.bundle.dir, '-PinsFile', e.pins,
        '-Ip', '127.0.0.1', '-Surau', 'Uji', '-Kiosk', 'tiada', ...extra,
      ];
    }
    function withHome(fn: (e: Env, suffix: string, home: string, data: string) => void): void {
      const e = makeEnv();
      const suffix = Math.random().toString(36).slice(2, 8);
      const home = `C:\\ProgramData\\MAXCOM-uji-${suffix}`;
      try {
        fn(e, suffix, home, join(home, 'data'));
      } finally {
        rmSync(home, { recursive: true, force: true });
        rmSync(`C:\\ProgramData\\MAXCOM-uji-${suffix}-inst`, { recursive: true, force: true });
      }
    }
    const KEPT = /NOTA: kunci sijil akar tiada di PC ini \(data dari PC lain\)\. Sijil kotak masih sah untuk 127\.0\.0\.1 hingga \d{4}-\d{2}-\d{2}: dikekalkan/;
    const REFUSED = /GAGAL: pra-semak: sijil akar MAXCOM/;
    function expectRefused(e: Env, suffix: string, data: string, reasonText: RegExp, extra: string[] = []): void {
      let r = runSetup(dryArgs(e, suffix, data, extra));
      expect(r.status, r.out).toBe(1);
      expect(r.out).toMatch(REFUSED);
      expect(r.out).toMatch(reasonText);
      expect(r.out).not.toMatch(KEPT);
      expect(r.out).not.toMatch(/^DRYRUN [0-9]+ /m);
      r = runSetup(dryArgs(e, suffix, data, [...extra, '-NewRoot']));
      expect(r.out).not.toMatch(REFUSED);
      expect(r.status, r.out).toBe(0);
    }

    it('a still-valid saved pair confirmed with -KeepRoot is kept: exit 0, the keep NOTA, no refusal', () => {
      withHome((e, suffix, _home, data) => {
        const tp = writePair(data);
        const r = runSetup(dryArgs(e, suffix, data, ['-KeepRoot', tp]));
        expect(r.out).toMatch(KEPT);
        expect(r.out).not.toMatch(REFUSED);
        expect(r.out).not.toMatch(/AMARAN: sijil kotak tamat dalam/);
        expect(r.status, r.out).toBe(0);
      });
    });

    it('a root nobody confirmed is refused with its thumbprint and the -KeepRoot hint; the thumbprint then keeps it', () => {
      withHome((e, suffix, _home, data) => {
        const tp = writePair(data);
        let r = runSetup(dryArgs(e, suffix, data));
        expect(r.status, r.out).toBe(1);
        expect(r.out).toMatch(REFUSED);
        expect(r.out).toContain(`Sijil akar dalam data (cap jari ${tp}) tidak sama dengan yang direkodkan di PC ini.`);
        expect(r.out).toContain(`jalankan sekali dengan -KeepRoot ${tp} (atau /KEEPROOT=${tp} pada fail pemasangan)`);
        expect(r.out).not.toMatch(KEPT);
        // a wrong thumbprint does not help
        r = runSetup(dryArgs(e, suffix, data, ['-KeepRoot', 'A'.repeat(40)]));
        expect(r.status, r.out).toBe(1);
        r = runSetup(dryArgs(e, suffix, data, ['-KeepRoot', tp.toLowerCase()]));
        expect(r.out).toMatch(KEPT);
        expect(r.status, r.out).toBe(0);
        r = runSetup(dryArgs(e, suffix, data, ['-NewRoot']));
        expect(r.out).not.toMatch(REFUSED);
        expect(r.status, r.out).toBe(0);
      });
    });

    it('a malformed -KeepRoot stops at the start', () => {
      withHome((e, suffix, _home, data) => {
        const r = runSetup(dryArgs(e, suffix, data, ['-KeepRoot', 'xyz']));
        expect(r.status, r.out).not.toBe(0);
        expect(r.out).toMatch(/GAGAL: -KeepRoot/);
      });
    });

    it('the thumbprint recorded in the install state keeps it without -KeepRoot (a later silent upgrade)', () => {
      withHome((e, suffix, _home, data) => {
        const tp = writePair(data);
        const inst = `C:\\ProgramData\\MAXCOM-uji-${suffix}-inst`;
        mkdirSync(join(inst, 'state'), { recursive: true });
        writeFileSync(join(inst, 'state', 'install.json'), JSON.stringify({ v: 1, rootThumbprint: tp }));
        const r = runSetup(dryArgs(e, suffix, data, [], inst));
        expect(r.out).toMatch(KEPT);
        expect(r.out).not.toMatch(REFUSED);
        expect(r.status, r.out).toBe(0);
      });
    });

    it('a leaf for another address is refused before anything stops, unless -NewRoot', () => {
      withHome((e, suffix, _home, data) => {
        const tp = writePair(data, { ip: '10.168.9.9' });
        expectRefused(e, suffix, data, /alamat IP lain/, ['-KeepRoot', tp]);
      });
    });

    it('an expired leaf and a leaf not yet valid are refused (time)', () => {
      withHome((e, suffix, _home, data) => {
        let tp = writePair(data, { leafFromDays: -40, leafToDays: -1 });
        expectRefused(e, suffix, data, /belum sah atau sudah tamat tempoh/, ['-KeepRoot', tp]);
        rmSync(join(data, 'pki'), { recursive: true, force: true });
        tp = writePair(data, { leafFromDays: 5, leafToDays: 300 });
        expectRefused(e, suffix, data, /belum sah atau sudah tamat tempoh/, ['-KeepRoot', tp]);
      });
    });

    it('a leaf that does not chain to the saved root is refused (chain)', () => {
      withHome((e, suffix, _home, data) => {
        const tp = writePair(data, { otherRoot: true });
        expectRefused(e, suffix, data, /tidak bersambung dengan sijil akar/, ['-KeepRoot', tp]);
      });
    });

    it('a pfx of another certificate is refused (pfx), and so is a missing pfx (missing)', () => {
      withHome((e, suffix, _home, data) => {
        let tp = writePair(data, { pfxOther: true });
        expectRefused(e, suffix, data, /secret\\box\.pfx tidak sepadan dengan sijil kotak/, ['-KeepRoot', tp]);
        rmSync(data, { recursive: true, force: true });
        tp = writePair(data, { noPfx: true });
        expectRefused(e, suffix, data, /Fail sijil tiada/, ['-KeepRoot', tp]);
      });
    });

    it('a leaf without this address in its SAN is refused (leaf_form)', () => {
      withHome((e, suffix, _home, data) => {
        let tp = writePair(data, { sanIp: '10.1.2.3' });
        expectRefused(e, suffix, data, /tidak mengandungi alamat IP ini/, ['-KeepRoot', tp]);
        rmSync(data, { recursive: true, force: true });
        tp = writePair(data, { noSan: true });
        expectRefused(e, suffix, data, /tidak mengandungi alamat IP ini/, ['-KeepRoot', tp]);
      });
    });

    it('a root that is not a self-signed CA is refused (root_form)', () => {
      withHome((e, suffix, _home, data) => {
        const tp = writePair(data, { rootNotCa: true });
        expectRefused(e, suffix, data, /bukan sijil CA yang ditandatangani sendiri/, ['-KeepRoot', tp]);
      });
    });

    it('box-ca.json without the service account is refused (account)', () => {
      withHome((e, suffix, _home, data) => {
        const tp = writePair(data, { noAccount: true });
        expectRefused(e, suffix, data, /akaun perkhidmatan lain/, ['-KeepRoot', tp]);
      });
    });

    it('fewer than 60 days left: still kept, with the AMARAN that it cannot be renewed here', () => {
      withHome((e, suffix, _home, data) => {
        const tp = writePair(data, { leafToDays: 30 });
        const r = runSetup(dryArgs(e, suffix, data, ['-KeepRoot', tp]));
        expect(r.out).toMatch(KEPT);
        expect(r.out).toMatch(/AMARAN: sijil kotak tamat dalam (29|30) hari \(\d{4}-\d{2}-\d{2}\) dan tidak boleh diperbaharui di PC ini: rancang sijil akar baharu sekarang\./);
        expect(r.status, r.out).toBe(0);
      });
    });

    it('an explicit -NewRoot is still honoured when the saved pair could be kept (no keep NOTA)', () => {
      withHome((e, suffix, _home, data) => {
        const tp = writePair(data);
        const r = runSetup(dryArgs(e, suffix, data, ['-NewRoot', '-KeepRoot', tp]));
        expect(r.out).not.toMatch(/NOTA: kunci sijil akar tiada/);
        expect(r.status, r.out).toBe(0);
      });
    });

    it('-MigrateFrom with a keepable pair: a NOTA and exit 0, no -NewRoot needed; without the anchor it is refused', () => {
      withHome((e, suffix, home) => {
        const from = join(e.base, 'old data');
        const tp = writePair(from);
        let r = runSetup(dryArgs(e, suffix, join(home, 'data'), ['-MigrateFrom', from]));
        expect(r.status, r.out).toBe(1);
        expect(r.out).toContain(`-KeepRoot ${tp}`);
        r = runSetup(dryArgs(e, suffix, join(home, 'data'), ['-MigrateFrom', from, '-KeepRoot', tp]));
        expect(r.out).toMatch(/NOTA: kunci sijil akar MAXCOM lama tiada di PC ini, tetapi sijil kotak masih sah/);
        expect(r.out).not.toMatch(/GAGAL: pra-semak: sijil akar/);
        expect(r.status, r.out).toBe(0);
      });
    });
  });

  describe('setup.ps1 certificate decisions (pure functions run in PowerShell)', () => {
    const fn = (name: string): string => {
      const m = new RegExp(`function ${name}[\\s\\S]*?\\r?\\n\\}\\r?\\n`).exec(src);
      return must(m, `function ${name} in setup.ps1`)[0];
    };
    const runPs = (script: string) =>
      spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8', timeout: 120_000 });

    it('Get-CertKeepAction: keep only with the key elsewhere, no -NewRoot, keepable, and still keepable after the ACL repair', () => {
      const r = runPs([
        fn('Get-CertKeepAction'),
        "'A=' + (Get-CertKeepAction $true $false $true)",
        "'B=' + (Get-CertKeepAction $false $false $true)",
        "'C=' + (Get-CertKeepAction $false $true $true)",
        "'D=' + (Get-CertKeepAction $false $false $false)",
        "'E=' + (Get-CertKeepAction $false $false $true $false)",
      ].join('\n'));
      expect(r.status, `${r.stdout}${r.stderr}`).toBe(0);
      for (const x of ['A=normal', 'B=keep', 'C=prompt', 'D=prompt', 'E=abort']) expect(r.stdout).toContain(x);
    });

    it('Get-RenewTaskAction: off when the key is elsewhere, back on when the key is here and the task was turned off', () => {
      const r = runPs([
        fn('Get-RenewTaskAction'),
        "'A=' + (Get-RenewTaskAction $true 'Ready')",
        "'B=' + (Get-RenewTaskAction $true 'Disabled')",
        "'C=' + (Get-RenewTaskAction $false 'Disabled')",
        "'D=' + (Get-RenewTaskAction $false 'Ready')",
      ].join('\n'));
      expect(r.status, `${r.stdout}${r.stderr}`).toBe(0);
      for (const x of ['A=disable', 'B=none', 'C=enable', 'D=none']) expect(r.stdout).toContain(x);
    });

    it('Get-KeepExpiryWarning: a warning under 60 days, nothing from 60 days on', () => {
      const r = runPs([
        fn('Get-KeepExpiryWarning'),
        "$n = [datetime]'2026-12-10'",
        "'A=' + (Get-KeepExpiryWarning $n.AddDays(59.5) $n)",
        "'B=[' + (Get-KeepExpiryWarning $n.AddDays(61) $n) + ']'",
      ].join('\n'));
      expect(r.status, `${r.stdout}${r.stderr}`).toBe(0);
      expect(r.stdout).toContain('A=AMARAN: sijil kotak tamat dalam 59 hari (2027-02-07) dan tidak boleh diperbaharui di PC ini');
      expect(r.stdout).toContain('B=[]');
    });

    it('Get-SanIpAddresses reads the IP addresses of the raw SAN, short and long length forms', () => {
      const r = runPs([
        fn('Get-SanIpAddresses'),
        "$sb = New-Object System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder",
        "$sb.AddDnsName('localhost'); $sb.AddIpAddress([System.Net.IPAddress]::Parse('10.168.1.20')); $sb.AddIpAddress([System.Net.IPAddress]::Parse('127.0.0.1')); $sb.AddIpAddress([System.Net.IPAddress]::Parse('::1'))",
        "'A=' + ((Get-SanIpAddresses $sb.Build().RawData) -join ',')",
        "$sb2 = New-Object System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder",
        "1..20 | ForEach-Object { $sb2.AddDnsName('host-number-' + $_ + '.example.test') }; $sb2.AddIpAddress([System.Net.IPAddress]::Parse('10.9.8.7'))",
        "'B=' + ((Get-SanIpAddresses $sb2.Build().RawData) -join ',')",
        "'C=[' + ((Get-SanIpAddresses ([byte[]](1, 2, 3))) -join ',') + ']'",
      ].join('\n'));
      expect(r.status, `${r.stdout}${r.stderr}`).toBe(0);
      expect(r.stdout).toContain('A=10.168.1.20,127.0.0.1,::1');
      expect(r.stdout).toContain('B=10.9.8.7');
      expect(r.stdout).toContain('C=[]');
    });
  });

  it('-DryRun with an install root under the user profile is refused', () => {
    const e = makeEnv();
    const r = runSetup([
      '-DryRun', '-Yes', '-InstallRoot', e.root, '-DataDir', 'C:\\ProgramData\\MAXCOM-uji-x\\data', '-BundleDir', e.bundle.dir,
      '-PinsFile', e.pins, '-Ip', '127.0.0.1', '-Kiosk', 'tiada',
    ]);
    expect(r.status).toBe(1);
    expect(r.out).toContain('GAGAL:');
    expect(r.out).toMatch(/profil pengguna/);
    expect(r.out).not.toMatch(/^DRYRUN /m);
    expect(existsSync(e.root)).toBe(false);
  });

  it('-LayoutOnly lays out the tree, then a second identical run reports every step as done and changes no file', () => {
    const e = makeEnv();
    const r = runSetup(layoutArgs(e));
    expect(r.status, r.out).toBe(0);
    const ok = join(e.root, 'releases', '2026.11.1', '.ok');
    expect(existsSync(ok)).toBe(true);
    expect(existsSync(join(e.root, 'current', 'apps', 'box-server', 'src', 'main.ts'))).toBe(true);
    expect(existsSync(join(e.root, 'current', 'node_modules', '@surau', 'core', 'package.json'))).toBe(true);
    expect(existsSync(join(e.root, 'runtime', 'node', 'node.exe'))).toBe(true);
    for (const f of ['launcher.mjs', 'start.cmd', 'box-config.json']) expect(existsSync(join(e.root, f)), f).toBe(true);
    for (const f of ['setup.ps1', 'MaxcomSetup.psm1', 'box-ca.ps1', 'install-box-task.ps1', 'cli.mjs', 'maxcom.cmd']) {
      expect(existsSync(join(e.root, 'bin', f)), f).toBe(true);
    }
    const cfg = JSON.parse(readFileSync(join(e.root, 'box-config.json'), 'utf8'));
    expect(cfg.v).toBe(1);
    expect(cfg.dataDir).toBe(e.data);
    expect(cfg.env.SURAU_PORT).toBe('18787');
    expect(cfg.env).not.toHaveProperty('SURAU_ROLE');
    const stateText = readFileSync(join(e.root, 'state', 'install.json'), 'utf8');
    const state = JSON.parse(stateText);
    expect(state.version).toBe('2026.11.1');
    for (const k of Object.keys(state)) expect(k).not.toMatch(/pass|secret|token|pfx|pwd|private|key/i);
    expect(existsSync(e.data)).toBe(true);

    const before = new Map(listFiles(e.root).map((p) => [p, statSync(p).mtimeMs]));
    const r2 = runSetup(layoutArgs(e));
    expect(r2.status, r2.out).toBe(0);
    for (const n of ['1 salin-persediaan', '3 runtime-alat', '4 keluaran', '5 konfigurasi', '6 folder-data']) {
      expect(r2.out, n).toContain(`OK ${n} sudah siap`);
    }
    expect(r2.out).not.toMatch(/^SET /m);
    const after = listFiles(e.root);
    expect(after.length).toBe(before.size);
    for (const p of after) expect(statSync(p).mtimeMs, p).toBe(before.get(p));
  });

  it('a saved address this PC no longer has is replaced only by an address of an adapter with a default gateway; with none the saved one is kept with a NOTA line and the run goes on', () => {
    const at = src.indexOf('Get-PrivateIPv4 -GatewayOnly');
    expect(at).toBeGreaterThan(0);
    const block = src.slice(src.indexOf('# address'), src.indexOf('# kiosk'));
    expect(block).toContain('Get-PrivateIPv4 -GatewayOnly');
    expect(block).toMatch(/alamat tersimpan \$v dikekalkan/);
    // the kept address is not a pre-check problem and nothing is asked on this path
    expect(block).toMatch(/\$keptSaved/);
    expect(block).toMatch(/\$S\.IpOnThisPc = .*\$keptSaved/);
  });

  it('a saved address this PC no longer has (new lease, new router, cable instead of Wi-Fi) is detected again when -Ip is not given; a given -Ip is kept', () => {
    const GONE = '10.255.255.254';
    const e = makeEnv();
    const withIp = (ip: string): string[] => layoutArgs(e).map((a) => (a === '127.0.0.1' ? ip : a));
    const noIp = (): string[] => {
      const a = layoutArgs(e);
      a.splice(a.indexOf('-Ip'), 2);
      return a;
    };
    const ipOf = (): string => JSON.parse(readFileSync(join(e.root, 'state', 'install.json'), 'utf8')).ip;
    let r = runSetup(withIp(GONE));
    expect(r.status, r.out).toBe(0);
    expect(ipOf()).toBe(GONE);
    r = runSetup(noIp());
    expect(r.status, r.out).toBe(0);
    expect(ipOf()).not.toBe(GONE);
    expect(r.out).toContain(`NOTA: alamat tersimpan ${GONE} tiada lagi pada PC ini`);
    // the pre-check of a real run (seen through -DryRun) no longer stops on it
    const suffix = Math.random().toString(36).slice(2, 8);
    const root = `C:\\MAXCOM-uji-${suffix}`;
    mkdirSync(join(root, 'state'), { recursive: true });
    try {
      writeFileSync(join(root, 'state', 'install.json'), JSON.stringify({ v: 1, ip: GONE }));
      const dry = ['-DryRun', '-Yes', '-InstallRoot', root, '-DataDir', `C:\\ProgramData\\MAXCOM-uji-${suffix}\\data`, '-BundleDir', e.bundle.dir, '-PinsFile', e.pins, '-Surau', 'Uji', '-Kiosk', 'tiada'];
      r = runSetup(dry);
      expect(r.status, r.out).toBe(0);
      expect(r.out).not.toMatch(/bukan alamat PC ini/);
      r = runSetup([...dry, '-Ip', GONE]);
      expect(r.out).toContain(`alamat ${GONE} bukan alamat PC ini (pemasangan sebenar akan GAGAL)`);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  describe('-Wizard markers, language, usage defaults', () => {
    const IDS = ['salin-persediaan', 'henti-kotak', 'runtime-alat', 'keluaran', 'konfigurasi', 'folder-data', 'sijil', 'tembok-api', 'tugas', 'kuasa', 'mula-semak'];
    const markers = (out: string): string[] => out.split(/\r?\n/).filter((l) => l.startsWith('@@MAXCOM ')).map((l) => l.slice('@@MAXCOM '.length));
    const noYes = (e: Env, extra: string[] = []): string[] => layoutArgs(e).filter((a) => a !== '-Yes').concat(extra);
    const stateOf = (e: Env) => JSON.parse(readFileSync(join(e.root, 'state', 'install.json'), 'utf8'));
    const fullSequence = (kiosk: string): string[] => {
      const seq = ['begin 11', `info kiosk=${kiosk}`];
      IDS.forEach((id, i) => seq.push(`step ${i + 1} ${id}`, `done ${i + 1}`));
      seq.push('end ok');
      return seq;
    };

    it('-Wizard -LayoutOnly: begin, kiosk info, every step and done in order, one end ok, exit 0, no prompt', () => {
      const e = makeEnv();
      const r = runSetup(noYes(e, ['-Wizard']));
      expect(r.status, r.out).toBe(0);
      const m = markers(r.out);
      expect(m).toEqual(fullSequence('tiada'));
      for (const l of r.out.split(/\r?\n/).filter((x) => x.startsWith('@@MAXCOM '))) expect(l).toMatch(/^[\x20-\x7e]+$/);
    });

    it('-Wizard -DryRun prints the same marker sequence and creates nothing', () => {
      const e = makeEnv();
      const suffix = Math.random().toString(36).slice(2, 8);
      const root = `C:\\MAXCOM-uji-${suffix}`;
      const data = `C:\\ProgramData\\MAXCOM-uji-${suffix}\\data`;
      const r = runSetup([
        '-DryRun', '-Wizard', '-InstallRoot', root, '-DataDir', data, '-BundleDir', e.bundle.dir, '-PinsFile', e.pins,
        '-Ip', '127.0.0.1', '-Kiosk', 'tiada',
      ]);
      expect(r.status, r.out).toBe(0);
      expect(markers(r.out)).toEqual(fullSequence('tiada'));
      expect(existsSync(root)).toBe(false);
    });

    it('without -Wizard no marker line is printed and the usual lines stay', () => {
      const e = makeEnv();
      const r = runSetup(layoutArgs(e));
      expect(r.status, r.out).toBe(0);
      expect(r.out).not.toContain('@@MAXCOM');
      expect(r.out).toContain('Susunan fail MAX Kiosk Server selesai');
    });

    it('a failure before step 1 (tampered bundle) gives fail 0, one reason line and one end fail', () => {
      const e = makeEnv();
      writeFileSync(e.bundle.mediamtxZip, Buffer.from('tampered'));
      const r = runSetup(noYes(e, ['-Wizard']));
      expect(r.status).toBe(1);
      const m = markers(r.out);
      expect(m[0]).toBe('begin 11');
      expect(m.slice(-3, -2)).toEqual(['fail 0']);
      expect(m.at(-2)).toMatch(/^reason [^\r\n]+sha256 tidak sama|^reason [^\r\n]+saiz tidak sama/);
      expect(m.at(-1)).toBe('end fail');
      expect(m.filter((x) => x.startsWith('end ')).length).toBe(1);
      expect(m.filter((x) => x.startsWith('step ')).length).toBe(0);
    });

    it('a bad -Lang with -Wizard gives fail 0, a reason and one end fail (no prompt, nothing created)', () => {
      const e = makeEnv();
      const r = runSetup(noYes(e, ['-Wizard', '-Lang', 'fr']));
      expect(r.status).toBe(1);
      const m = markers(r.out);
      expect(m).toEqual(['begin 11', 'fail 0', expect.stringMatching(/^reason GAGAL: -Lang mesti ms, en atau ar: fr$/), 'end fail']);
      expect(existsSync(e.root)).toBe(false);
    });

    it('the surau short name is never asked (console mode too): default Surau, -Surau and the saved name are honoured', () => {
      const e = makeEnv();
      // no -Yes, no -Surau, no -Wizard: Read-Host would fail under -NonInteractive
      const base = layoutArgs(e).filter((a, i, all) => a !== '-Yes' && a !== '-Surau' && all[i - 1] !== '-Surau');
      const r = runSetup(base);
      expect(r.status, r.out).toBe(0);
      expect(stateOf(e).surau).toBe('Surau');
      const r2 = runSetup([...base, '-Surau', 'Al Hidayah']);
      expect(r2.status, r2.out).toBe(0);
      expect(stateOf(e).surau).toBe('Al Hidayah');
      const r3 = runSetup(base);
      expect(r3.status, r3.out).toBe(0);
      expect(stateOf(e).surau).toBe('Al Hidayah');
    });

    it('-Lang is saved, reused when absent, replaced by a new -Lang; default ms', () => {
      const e = makeEnv();
      expect(runSetup(layoutArgs(e)).status).toBe(0);
      expect(stateOf(e).lang).toBe('ms');
      expect(runSetup(layoutArgs(e, ['-Lang', 'ar'])).status).toBe(0);
      expect(stateOf(e).lang).toBe('ar');
      expect(runSetup(layoutArgs(e)).status).toBe(0);
      expect(stateOf(e).lang).toBe('ar');
      expect(runSetup(layoutArgs(e, ['-Lang', 'en'])).status).toBe(0);
      expect(stateOf(e).lang).toBe('en');
    });

    it('power follows an explicit -Kiosk when -Power is not given; -Power wins; no -Kiosk keeps the saved value', () => {
      const e = makeEnv();
      const withKiosk = (k: string, extra: string[] = []): string[] => {
        const a = layoutArgs(e, ['-KioskUser', 'Uji', ...extra]);
        a[a.indexOf('-Kiosk') + 1] = k;
        return a;
      };
      expect(runSetup(withKiosk('khas')).status).toBe(0);
      expect(stateOf(e).power).toBe('kotak');
      expect(runSetup(withKiosk('kongsi')).status).toBe(0);
      expect(stateOf(e).power).toBe('kekal');
      expect(runSetup(withKiosk('khas')).status).toBe(0);
      expect(stateOf(e).power).toBe('kotak');
      expect(runSetup(withKiosk('kongsi', ['-Power', 'kotak'])).status).toBe(0);
      expect(stateOf(e).power).toBe('kotak');
      // the same mode again keeps the saved power value (only a changed mode makes power follow it)
      expect(runSetup(withKiosk('kongsi')).status).toBe(0);
      expect(stateOf(e).power).toBe('kotak');
      const noKiosk = layoutArgs(e);
      noKiosk.splice(noKiosk.indexOf('-Kiosk'), 2);
      expect(runSetup(noKiosk).status).toBe(0);
      expect(stateOf(e).kiosk).toBe('kongsi');
      expect(stateOf(e).power).toBe('kotak');
    });

    it('dedicated mode without -KioskUser: the console user when it fits the account pattern, else the running account; no prompt', () => {
      const e = makeEnv();
      const cim = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '(Get-CimInstance Win32_ComputerSystem).UserName'], { encoding: 'utf8' });
      const console1 = (cim.stdout ?? '').trim();
      const fits = /^[A-Za-z0-9 ._$-]{1,64}(\\[A-Za-z0-9 ._$-]{1,64})?$/.test(console1);
      const a = noYes(e, ['-Wizard']);
      a[a.indexOf('-Kiosk') + 1] = 'khas';
      const r = runSetup(a);
      expect(r.status, r.out).toBe(0);
      const want = fits ? console1 : `${process.env.USERDOMAIN}\\${process.env.USERNAME}`;
      expect(stateOf(e).kioskUser.toLowerCase()).toBe(want.toLowerCase());
    });
  });

  describe('dedicated mode: which account gets the screen (no -KioskUser, nothing recorded)', () => {
    // MAXCOM_TEST_* stand in for the console and autologon accounts; setup.ps1 reads them with -LayoutOnly only ('-' = none).
    const seam = (console1: string, auto: string) => ({ MAXCOM_TEST_CONSOLE_USER: console1, MAXCOM_TEST_AUTOLOGON_USER: auto });
    const none = seam('-', '-');
    const stateOf = (e: Env): { kiosk: string; kioskUser: string } =>
      JSON.parse(readFileSync(join(e.root, 'state', 'install.json'), 'utf8')) as { kiosk: string; kioskUser: string };
    const khas = (e: Env, extra: string[] = []): string[] => {
      const a = layoutArgs(e, extra);
      a[a.indexOf('-Kiosk') + 1] = 'khas';
      return a;
    };
    const wizard = (e: Env, extra: string[] = []): string[] => khas(e, ['-Wizard', ...extra]).filter((x) => x !== '-Yes');
    const running = `${process.env.USERDOMAIN}\\${process.env.USERNAME}`.toLowerCase();

    it('the console user comes first, then the autologon user', () => {
      const e = makeEnv();
      const r = runSetup(khas(e), seam('PC\\Skrin', 'PC\\Auto'));
      expect(r.status, r.out).toBe(0);
      expect(stateOf(e).kioskUser).toBe('PC\\Skrin');
      const e2 = makeEnv();
      const r2 = runSetup(wizard(e2, ['-Silent']), seam('-', 'PC\\Auto'));
      expect(r2.status, r2.out).toBe(0);
      expect(stateOf(e2).kioskUser).toBe('PC\\Auto');
    });

    it('unattended with neither: succeeds, records no account (never the installing one) and says why', () => {
      for (const args of [(e: Env) => khas(e), (e: Env) => wizard(e, ['-Silent'])]) {
        const e = makeEnv();
        const r = runSetup(args(e), none);
        expect(r.status, r.out).toBe(0);
        expect(stateOf(e).kiosk).toBe('khas');
        expect(stateOf(e).kioskUser).toBe('');
        expect(r.out).toMatch(/AMARAN: .*-KioskUser/);
        expect(r.out).toContain('/KIOSKUSER=');
      }
    });

    it('an interactive wizard run with neither keeps the running account and names it', () => {
      const e = makeEnv();
      const r = runSetup(wizard(e), none);
      expect(r.status, r.out).toBe(0);
      expect(stateOf(e).kioskUser.toLowerCase()).toBe(running);
      expect(r.out).toContain('NOTA: ');
    });

    it('a recorded account is unchanged by an upgrade, and -KioskUser still wins; a run without one fills it later', () => {
      const e = makeEnv();
      expect(runSetup(khas(e), none).status).toBe(0);
      expect(runSetup(wizard(e, ['-Silent']), seam('PC\\Skrin', '-')).status).toBe(0);
      expect(stateOf(e).kioskUser).toBe('PC\\Skrin');
      expect(runSetup(wizard(e, ['-Silent']), seam('PC\\Lain', 'PC\\Auto')).status).toBe(0);
      expect(stateOf(e).kioskUser).toBe('PC\\Skrin');
      expect(runSetup(khas(e, ['-KioskUser', 'Uji']), seam('PC\\Lain', '-')).status).toBe(0);
      expect(stateOf(e).kioskUser).toBe('Uji');
    });

    // -LayoutOnly skips the account lookup unless MAXCOM_TEST_CHECK_ACCOUNT=1
    const checked = { ...none, MAXCOM_TEST_CHECK_ACCOUNT: '1' };
    const missing = 'tiada-akaun-uji-9f3';

    it('-KioskUser naming no account stops at the preflight: nothing is created or saved', () => {
      const e = makeEnv();
      const r = runSetup(khas(e, ['-KioskUser', missing]), checked);
      expect(r.status, r.out).toBe(1);
      expect(r.out).toContain('GAGAL: pra-semak: akaun skrin tidak dijumpai');
      expect(r.out).toContain(missing);
      expect(existsSync(e.root)).toBe(false);
      expect(existsSync(e.data)).toBe(false);
    });

    it('-KioskUser naming an existing account passes the preflight', () => {
      const e = makeEnv();
      const r = runSetup(khas(e, ['-KioskUser', `${process.env.USERDOMAIN}\\${process.env.USERNAME}`]), checked);
      expect(r.status, r.out).toBe(0);
      expect(stateOf(e).kioskUser.toLowerCase()).toBe(running);
    });

    it('-KioskUser naming a system account or a group stops at the preflight: nothing is created or saved', () => {
      for (const bad of ['NT AUTHORITY\\SYSTEM', 'Administrators', 'Everyone', 'BUILTIN\\Users']) {
        const e = makeEnv();
        const r = runSetup(khas(e, ['-KioskUser', bad]), checked);
        expect(r.status, `${bad}\n${r.out}`).toBe(1);
        expect(r.out).toContain('GAGAL: pra-semak: akaun skrin tidak sesuai');
        expect(r.out).toContain(bad);
        expect(existsSync(e.root)).toBe(false);
        expect(existsSync(e.data)).toBe(false);
      }
    });

    it('a recorded account that is no longer usable: warns, drops it (no kiosk task) and finishes the upgrade', () => {
      for (const gone of [missing, 'BUILTIN\\Users']) {
        const e = makeEnv();
        expect(runSetup(khas(e, ['-KioskUser', gone]), none).status).toBe(0);
        const r = runSetup(wizard(e, ['-Silent']), checked);
        expect(r.status, r.out).toBe(0);
        expect(r.out).toMatch(/AMARAN pra-semak: akaun skrin yang direkodkan[^\r\n]*-KioskUser/);
        expect(r.out).toContain(gone);
        expect(stateOf(e).kiosk).toBe('khas');
        expect(stateOf(e).kioskUser).toBe('');
      }
    });

    it('a recorded account that still exists is kept', () => {
      const e = makeEnv();
      const me = `${process.env.USERDOMAIN}\\${process.env.USERNAME}`;
      expect(runSetup(khas(e, ['-KioskUser', me]), none).status).toBe(0);
      const r = runSetup(khas(e), checked);
      expect(r.status, r.out).toBe(0);
      expect(stateOf(e).kioskUser).toBe(me);
    });

    it('one shared rule: users pass; groups (local ones too), well-known SIDs and unknown names do not', () => {
      const psm1 = join(dirname(setupPath), 'MaxcomSetup.psm1').replaceAll("'", "''");
      const f = join(tmp(), 'case.ps1');
      writeFileSync(
        f,
        [
          "$ErrorActionPreference = 'Stop'",
          `Import-Module -Name '${psm1}' -Force -DisableNameChecking`,
          'function Case($n) { Write-Output ("CASE " + $n + "=" + (Get-MaxcomKioskAccountProblem $n)) }',
          'Case "$env:USERDOMAIN\\$env:USERNAME"',
          `Case '${missing}'`,
          "foreach ($n in 'SYSTEM', 'NT AUTHORITY\\NETWORK SERVICE', 'Authenticated Users', 'INTERACTIVE', 'NT SERVICE\\TrustedInstaller') { Case $n }",
          '$g = Get-CimInstance Win32_Group -Filter "LocalAccount=True" | Where-Object { $_.SID -like \'S-1-5-21-*\' } | Select-Object -First 1',
          'if ($g) { Case "$($g.Domain)\\$($g.Name)" }',
        ].join('\n'),
      );
      const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f], { encoding: 'utf8', timeout: 100_000 });
      const got = (r.stdout ?? '').split(/\r?\n/).filter((l) => l.startsWith('CASE ')).map((l) => l.slice(5).split('=')[1]);
      expect(got.length, `${r.stdout}${r.stderr}`).toBeGreaterThanOrEqual(7);
      expect(got.slice(0, 2)).toEqual(['', 'tiada']);
      for (const v of got.slice(2)) expect(v, r.stdout).toBe('bukan');
    });

    it('setup.ps1 and install-kiosk-task.ps1 use that same rule', () => {
      const task = readFileSync(join(dirname(setupPath), 'install-kiosk-task.ps1'), 'utf8');
      expect(src).toContain('Get-MaxcomKioskAccountProblem');
      expect(task).toContain('Get-MaxcomKioskAccountProblem');
    });
  });

  it('a changed byte in the bundle stops at the preflight with GAGAL and creates nothing', () => {
    const e = makeEnv();
    writeFileSync(e.bundle.mediamtxZip, Buffer.from('tampered'));
    const r = runSetup(layoutArgs(e));
    expect(r.status).toBe(1);
    expect(r.out).toContain('GAGAL:');
    expect(r.out).toMatch(/sha256 tidak sama|saiz tidak sama/);
    expect(existsSync(e.root)).toBe(false);
    expect(existsSync(e.data)).toBe(false);
  });

  it('a second version installs beside the first, previous.txt names the first and the database is copied', () => {
    const e1 = makeEnv('2026.11.1');
    const r1 = runSetup(layoutArgs(e1));
    expect(r1.status, r1.out).toBe(0);
    mkdirSync(e1.data, { recursive: true });
    writeFileSync(join(e1.data, 'surau.db'), 'fake database bytes');

    const b2 = makeFakeBundle(join(e1.base, 'bundle2'), { version: '2026.11.2', nodeStub: true });
    const pins2 = join(e1.base, 'release-pins2.json');
    writePins(pins2, b2);
    const r2 = runSetup(layoutArgs({ ...e1, bundle: b2, pins: pins2 }));
    expect(r2.status, r2.out).toBe(0);
    expect(readFileSync(join(e1.root, 'previous.txt'), 'utf8')).toBe('2026.11.1');
    expect(existsSync(join(e1.root, 'releases', '2026.11.1', '.ok'))).toBe(true);
    expect(existsSync(join(e1.root, 'releases', '2026.11.2', '.ok'))).toBe(true);
    expect(existsSync(join(e1.root, 'current', 'release.json'))).toBe(true);
    expect(JSON.parse(readFileSync(join(e1.root, 'current', 'release.json'), 'utf8')).version).toBe('2026.11.2');
    const backups = join(e1.base, 'backups');
    const pre = readdirSync(backups).filter((n) => n.startsWith('pre-2026.11.2-'));
    expect(pre.length).toBe(1);
    expect(readFileSync(join(backups, must(pre[0], 'pre-upgrade backup'), 'surau.db'), 'utf8')).toBe('fake database bytes');
  });

  describe('internal build of the same public version', () => {
    const bundleWithBuild = (e: Env, build: number, tag: string): Env => {
      const b = makeFakeBundle(join(e.base, `bundle-${tag}`), { version: '2026.11.1', nodeStub: true, build });
      const pins = join(e.base, `pins-${tag}.json`);
      writePins(pins, b);
      return { ...e, bundle: b, pins };
    };

    it('same version and same build is a no-op (an installed release without a build marker is build 0)', () => {
      const e = makeEnv('2026.11.1');
      expect(runSetup(layoutArgs(e)).status).toBe(0);
      mkdirSync(e.data, { recursive: true });
      writeFileSync(join(e.data, 'surau.db'), 'db');
      const again = runSetup(layoutArgs(bundleWithBuild(e, 0, 'again')));
      expect(again.status, again.out).toBe(0);
      expect(existsSync(join(e.root, 'previous.txt'))).toBe(false);
      expect(readdirSync(join(e.base, 'backups')).filter((x) => x.startsWith('pre-'))).toEqual([]);
      expect(readdirSync(join(e.root, 'releases'))).toEqual(['2026.11.1']);

      const b1 = bundleWithBuild(e, 1, 'b1');
      expect(runSetup(layoutArgs(b1)).status).toBe(0);
      const same = runSetup(layoutArgs(bundleWithBuild(e, 1, 'b1again')));
      expect(same.status, same.out).toBe(0);
      expect(readdirSync(join(e.root, 'releases')).sort()).toEqual(['2026.11.1', '2026.11.1-b1']);
      expect(readFileSync(join(e.root, 'previous.txt'), 'utf8')).toBe('2026.11.1');
      expect(readdirSync(join(e.base, 'backups')).length).toBe(1);
    });

    it('a higher build of the same version upgrades, keeps the data and can switch back', () => {
      const e = makeEnv('2026.11.1');
      expect(runSetup(layoutArgs(e)).status).toBe(0); // no marker: build 0
      mkdirSync(e.data, { recursive: true });
      writeFileSync(join(e.data, 'surau.db'), 'fake database bytes');

      const r = runSetup(layoutArgs(bundleWithBuild(e, 1, 'b1')));
      expect(r.status, r.out).toBe(0);
      expect(readFileSync(join(e.root, 'previous.txt'), 'utf8')).toBe('2026.11.1');
      expect(existsSync(join(e.root, 'releases', '2026.11.1', '.ok'))).toBe(true);
      expect(existsSync(join(e.root, 'releases', '2026.11.1-b1', '.ok'))).toBe(true);
      const rel = JSON.parse(readFileSync(join(e.root, 'current', 'release.json'), 'utf8')) as { version: string; build?: number };
      expect(rel.version).toBe('2026.11.1');
      expect(rel.build).toBe(1);
      expect(readFileSync(join(e.data, 'surau.db'), 'utf8')).toBe('fake database bytes');
      const backups = join(e.base, 'backups');
      const pre = readdirSync(backups).filter((n) => n.startsWith('pre-2026.11.1-b1-'));
      expect(pre.length).toBe(1);
      expect(readFileSync(join(backups, must(pre[0], 'pre-upgrade backup'), 'surau.db'), 'utf8')).toBe('fake database bytes');

      const sw = spawnSync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', join(dirname(setupPath), 'switch-release.ps1'),
          '-InstallRoot', e.root, '-Previous', '-Yes', '-LayoutOnly'],
        { encoding: 'utf8', timeout: 150_000 },
      );
      expect(sw.status, `${sw.stdout}${sw.stderr}`).toBe(0);
      const back = JSON.parse(readFileSync(join(e.root, 'current', 'release.json'), 'utf8')) as { build?: number };
      expect(back.build).toBeUndefined();
      expect(readFileSync(join(e.root, 'previous.txt'), 'utf8')).toBe('2026.11.1-b1');
    });

    it('fails closed: a bundle whose release.json cannot be read (or has a bad build) stops setup with GAGAL and installs nothing, never an assumed build 0', () => {
      const e = makeEnv('2026.11.1');
      expect(runSetup(layoutArgs(e)).status).toBe(0); // build 0 installed
      const unreadable = (text: string, tag: string): Env => {
        const b = makeFakeBundle(join(e.base, `bundle-${tag}`), { version: '2026.11.1', nodeStub: true, releaseJsonText: text });
        const pins = join(e.base, `pins-${tag}.json`);
        writePins(pins, b);
        return { ...e, bundle: b, pins };
      };
      for (const [text, tag] of [['{ this is not json', 'junk'], ['', 'empty'], ['{"v":1,"version":"2026.11.1","build":"x"}', 'badbuild'], ['{"v":1,"version":"2026.11.1","build":12}', 'bigbuild']] as const) {
        const r = runSetup(layoutArgs(unreadable(text, tag)));
        expect(r.status, `${tag}: ${r.out}`).toBe(1);
        expect(r.out, tag).toMatch(/GAGAL: (release\.json dalam arkib|build dalam release\.json)/);
        expect(readdirSync(join(e.root, 'releases')), tag).toEqual(['2026.11.1']);
      }
    });

    it('a bundle whose archive name says -b1 but whose release.json says another build is refused', () => {
      const e = makeEnv('2026.11.1');
      const b = makeFakeBundle(join(e.base, 'bundle-mismatch'), { version: '2026.11.1', nodeStub: true, build: 1, nameBuild: 2 });
      const pins = join(e.base, 'pins-mismatch.json');
      writePins(pins, b);
      const r = runSetup(layoutArgs({ ...e, bundle: b, pins }));
      expect(r.status, r.out).toBe(1);
      expect(r.out).toMatch(/GAGAL: nama arkib .* menyatakan binaan 2 tetapi release\.json dalamnya binaan 1/);
    });

    it('refuses a lower build of the same version over a higher one', () => {
      const e = makeEnv('2026.11.1');
      expect(runSetup(layoutArgs(bundleWithBuild(e, 2, 'b2'))).status).toBe(0);
      const r = runSetup(layoutArgs(bundleWithBuild(e, 1, 'b1')));
      expect(r.status).toBe(1);
      expect(r.out).toMatch(/GAGAL: binaan 1 lebih lama daripada binaan 2/);
      expect((JSON.parse(readFileSync(join(e.root, 'current', 'release.json'), 'utf8')) as { build?: number }).build).toBe(2);
    });
  });

  it('refuses to install an older version over a newer one', () => {
    const e2 = makeEnv('2026.11.2');
    expect(runSetup(layoutArgs(e2)).status).toBe(0);
    const b1 = makeFakeBundle(join(e2.base, 'bundle1'), { version: '2026.11.1', nodeStub: true });
    const pins1 = join(e2.base, 'release-pins1.json');
    writePins(pins1, b1);
    const r = runSetup(layoutArgs({ ...e2, bundle: b1, pins: pins1 }));
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/GAGAL: 4 keluaran/);
    expect(readFileSync(join(e2.root, 'current', 'release.json'), 'utf8')).toContain('2026.11.2');
  });
});

describe('setup.ps1 locks %ProgramData%\\MAXCOM before data\\ (static)', () => {
  it('Initialize-MaxcomHome runs first in the data and backups steps and uses icacls with inheritance off', () => {
    const fn = src.indexOf('function Initialize-MaxcomHome');
    expect(fn).toBeGreaterThan(0);
    const body = src.slice(fn, src.indexOf('function Initialize-BackupsDir'));
    expect(body).toContain('/inheritance:r');
    expect(body).toContain('/setowner');
    expect(body).toContain('S-1-5-32-545');
    expect(body).toContain('(OI)(CI)RX');
    expect(body).toMatch(/if \(-not \$S\.LayoutOnly\)/);
    const bk = src.slice(src.indexOf('function Initialize-BackupsDir'));
    expect(bk.indexOf('Initialize-MaxcomHome')).toBeGreaterThan(0);
    expect(bk.indexOf('Initialize-MaxcomHome')).toBeLessThan(bk.indexOf('CreateDirectory'));
    const df = src.slice(src.indexOf('function Step-DataFolder'));
    expect(df.indexOf('Initialize-MaxcomHome')).toBeGreaterThan(0);
    expect(df.indexOf('Initialize-MaxcomHome')).toBeLessThan(df.indexOf('CreateDirectory($P.DataDir)'));
  });

  it('copies the pins file into bin so doctor can compare versions', () => {
    expect(src).toContain("(Join-Path $P.Bin 'release-pins.json')");
  });

  it('names the product MAX Kiosk Server in the Apps list, with the icon, and keeps the MAXCOM folders', () => {
    expect(src).toContain("DisplayName = 'MAX Kiosk Server'");
    expect(src).toContain("Publisher = 'MAXCOM'");
    expect(src).toContain("$want['DisplayIcon'] = $icoUse");
    expect(src).toContain("Join-Path $P.Bin 'maxcom.ico'");
    expect(src).toContain('$e.IconLocation');
    expect(src).toContain('$s.IconLocation = $iconWant');
    expect(src).toContain("'Semak MAXCOM.cmd', 'Buang MAXCOM.cmd', 'maxcom.ico'");
    expect(src).not.toContain("DisplayName = 'MAXCOM'");
    const psm = readFileSync(join(dirname(setupPath), 'MaxcomSetup.psm1'), 'utf8');
    expect(psm).toMatch(/UninstallKey\s*=\s*'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\MAXCOM'/);
    expect(psm).toMatch(/StartMenu\s*=\s*\$startMenu/);
    expect(psm).toMatch(/Programs\\MAXCOM'/);
  });
});

describe.runIf(isWin)('setup.ps1 ProgramData folder and installed layout', { timeout: PS_CASE_TIMEOUT_MS }, () => {
  /** A data folder whose parent ("MaxcomHome") is <base>\pd, created by the test. */
  function homeEnv() {
    const e = makeEnv();
    const home = join(e.base, 'pd');
    return { e, home, data: join(home, 'data') };
  }
  function args(e: Env, data: string, extra: string[] = []): string[] {
    return layoutArgs({ ...e, data }, extra);
  }
  function junction(target: string, link: string): void {
    mkdirSync(target, { recursive: true });
    symlinkSync(target, link, 'junction');
  }

  it('refuses a %ProgramData%\\MAXCOM that is a junction and creates nothing through it', () => {
    const { e, home, data } = homeEnv();
    const elsewhere = join(e.base, 'elsewhere');
    junction(elsewhere, home);
    try {
      const r = runSetup(args(e, data));
      expect(r.status, r.out).toBe(1);
      expect(r.out).toMatch(/GAGAL: pra-semak: pautan \(reparse point\)/);
      expect(readdirSync(elsewhere)).toEqual([]);
      expect(existsSync(e.root)).toBe(false);
    } finally {
      rmdirSync(home);
    }
  });

  it('refuses a data\\ that is a junction, before any step runs', () => {
    const { e, home, data } = homeEnv();
    mkdirSync(home, { recursive: true });
    const elsewhere = join(e.base, 'elsewhere');
    junction(elsewhere, data);
    try {
      const r = runSetup(args(e, data));
      expect(r.status, r.out).toBe(1);
      expect(r.out).toMatch(/pautan \(reparse point\)/);
      expect(readdirSync(elsewhere)).toEqual([]);
      expect(existsSync(e.root)).toBe(false);
    } finally {
      rmdirSync(data);
    }
  });

  it('refuses a backups\\ that is a junction', () => {
    const { e, home, data } = homeEnv();
    mkdirSync(home, { recursive: true });
    const elsewhere = join(e.base, 'elsewhere');
    junction(elsewhere, join(home, 'backups'));
    try {
      const r = runSetup(args(e, data));
      expect(r.status, r.out).toBe(1);
      expect(r.out).toMatch(/pautan \(reparse point\)/);
      expect(readdirSync(elsewhere)).toEqual([]);
    } finally {
      rmdirSync(join(home, 'backups'));
    }
  });

  it('a pre-created folder that others can write is reported, and the plan to reset it is printed (-LayoutOnly warns, -DryRun plans)', () => {
    const { e, home, data } = homeEnv();
    mkdirSync(home, { recursive: true }); // made by this (non-elevated) user: user-writable, like a planted folder
    const lay = runSetup(args(e, data));
    expect(lay.status, lay.out).toBe(0);
    expect(lay.out).toMatch(/AMARAN pra-semak: folder .* boleh ditulis oleh/);
    expect(lay.out).toContain('menetapkan semula');
    // -DryRun needs a root outside the user profile, so it points at drive-root paths and creates nothing
    const suffix = Math.random().toString(36).slice(2, 8);
    const dryHome = `C:\\ProgramData\\MAXCOM-uji-${suffix}`;
    const dry = runSetup([
      '-DryRun', '-Yes', '-InstallRoot', `C:\\MAXCOM-uji-${suffix}`, '-DataDir', `${dryHome}\\data`, '-BundleDir', e.bundle.dir,
      '-PinsFile', e.pins, '-Ip', '127.0.0.1', '-Surau', 'Uji', '-Kiosk', 'tiada',
    ]);
    expect(dry.status, dry.out).toBe(0);
    const line = dry.out.split(/\r?\n/).find((l) => l.startsWith('DRYRUN kunci folder')) ?? '';
    expect(line).toContain(dryHome);
    expect(line).toContain('/inheritance:r');
    expect(line).toContain('Administrators:(OI)(CI)F');
    expect(line).toContain('Users:(OI)(CI)RX');
    expect(existsSync(dryHome)).toBe(false);
  });

  it('-LayoutOnly copies release-pins.json into bin', () => {
    const e = makeEnv();
    const r = runSetup(layoutArgs(e));
    expect(r.status, r.out).toBe(0);
    expect(readFileSync(join(e.root, 'bin', 'release-pins.json'), 'utf8')).toBe(readFileSync(e.pins, 'utf8'));
  });

  it('<root>\\bin\\maxcom.cmd runs a CLI of the installed release against the install data (bin layout)', () => {
    const e = makeEnv('2026.11.1', false);
    const r = runSetup(layoutArgs(e));
    expect(r.status, r.out).toBe(0);
    const cliDir = join(e.root, 'current', 'apps', 'box-server', 'src', 'cli');
    mkdirSync(cliDir, { recursive: true });
    writeFileSync(join(cliDir, 'hello.ts'), "console.log('HELLO ' + process.env.SURAU_DB + ' | ' + process.env.SURAU_DATA_DIR);\n");
    const cmdFile = join(e.root, 'bin', 'maxcom.cmd');
    const run = spawnSync('cmd.exe', ['/d', '/s', '/c', `""${cmdFile}" hello"`], {
      encoding: 'utf8',
      timeout: 60_000,
      windowsVerbatimArguments: true,
    });
    const out = `${run.stdout}${run.stderr}`;
    expect(run.status, out).toBe(0);
    expect(out).toContain(`HELLO ${join(e.data, 'surau.db')} | ${e.data}`);
  });
});

describe.runIf(isWin)('setup.ps1 marker paths and helpers, run in-process (functions cut out of setup.ps1)', { timeout: PS_CASE_TIMEOUT_MS }, () => {
  const psm1 = join(dirname(setupPath), 'MaxcomSetup.psm1');
  const fn = (name: string): string => {
    const m = new RegExp(`^function ${name}\\b[\\s\\S]*?^}\\r?$`, 'm').exec(src);
    if (!m) throw new Error(`function ${name} not found in setup.ps1`);
    return m[0];
  };
  const prelude = (names: string[]): string =>
    [
      "$ErrorActionPreference = 'Stop'",
      `Import-Module -Name '${psm1.replaceAll("'", "''")}' -Force -Global -DisableNameChecking`,
      '$Wizard = $true',
      "$script:EndDone = $false; $script:CurStep = 0; $script:FailReason = ''; $script:PreflightFirst = ''; $script:FailMsg = ''; $script:MicFailed = $false; $script:Dirty = $false",
      '$script:StepNames = @(1..11 | ForEach-Object { "$_ id$_" })',
      "$script:S = @{ Dry = $false; Lang = 'en'; BoxId = ''; P = @{ InstallRoot = 'x' } }",
      ...names.map(fn),
    ].join('\n');
  function ps(names: string[], body: string): { status: number | null; lines: string[]; out: string } {
    const d = tmp();
    const f = join(d, 'case.ps1');
    writeFileSync(f, `${prelude(names)}\n${body}\n`);
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f], { encoding: 'utf8', timeout: 100_000 });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    return { status: r.status, lines: out.split(/\r?\n/), out };
  }
  const markers = (lines: string[]): string[] => lines.filter((l) => l.startsWith('@@MAXCOM ')).map((l) => l.slice(9));
  const MARK = ['Write-Marker', 'ConvertTo-OneLine', 'Write-End', 'Complete-Wizard', 'Invoke-MarkedStep'];

  it('a failure inside a numbered step: fail <n>, the reason from the step GAGAL text, one end fail', () => {
    const r = ps(MARK, `
try { Invoke-MarkedStep 5 'x' { throw 'boom in the step' } } catch { }
Complete-Wizard 1
Complete-Wizard 1`);
    const m = markers(r.lines);
    expect(m).toEqual(['step 5 id5', 'fail 5', 'reason 5 id5: boom in the step', 'end fail']);
    expect(r.out).toContain('GAGAL: 5 id5: boom in the step');
  });

  it('the health check failing: the reason is the first failing check line of the run, else the generic text', () => {
    const mock = (output: string) => `
function Get-ScheduledTask { param($TaskName, $ErrorAction) [pscustomobject]@{ State = 'Running' } }
function Enable-ScheduledTask { param($TaskName) }
function Start-ScheduledTask { param($TaskName) }
function Invoke-SetupScript { param($Name, $Arguments, [switch]$Show) $script:LastScriptOutput = @(${output}); throw 'GAGAL: doctor.ps1 gagal (kod 1)' }
try { Invoke-MarkedStep 11 'x' { Step-StartCheck } } catch { }
Complete-Wizard 1`;
    const names = [...MARK, 'Step-StartCheck'];
    const a = ps(names, mock("'OK health_http fine', '  GAGAL: health_https: No answer.', 'GAGAL: second: other'"));
    expect(markers(a.lines)).toEqual(['step 11 id11', 'fail 11', 'reason 11 id11: GAGAL: health_https: No answer.', 'end fail']);
    const b = ps(names, mock("'OK health_http fine', 'LANGKAU x: y'"));
    expect(markers(b.lines)).toContain('reason 11 id11: GAGAL: Semak MAXCOM tidak lulus; lihat baris di atas');
    const c = ps(names, mock("'GAGAL: café: bad'"));
    expect(markers(c.lines).find((x) => x.startsWith('reason '))).toMatch(/^[\x20-\x7e]+$/);
  });

  it('a microphone problem: warn mic, step 10 still done, end warn (and end ok when the microphone step succeeds)', () => {
    const m = /^ {6}Invoke-MarkedStep 10 'tetapan kuasa' \{ Step-Power \} \{[\s\S]*?^ {6}\}\r?$/m.exec(src);
    expect(m, 'the step 10 block of Invoke-Main').not.toBeNull();
    const block = (m as RegExpExecArray)[0];
    const run = (mic: string) =>
      ps(MARK, `function Step-Power { return $false }\nfunction Step-MicAccess { ${mic} }\n${block}\nComplete-Wizard 0`);
    const bad = run("throw 'mic broke'");
    expect(markers(bad.lines)).toEqual(['step 10 id10', 'warn mic', 'done 10', 'end warn']);
    expect(bad.out).toContain('GAGAL: 10 id10 (mikrofon): mic broke');
    expect(markers(run('return $false').lines)).toEqual(['step 10 id10', 'done 10', 'end ok']);
  });

  it('the health check failing ONLY on the microphone or the theme (not the install): step 11 done with a warning, the setup succeeds', () => {
    const mock = (output: string, code = 1) => `
function Get-ScheduledTask { param($TaskName, $ErrorAction) [pscustomobject]@{ State = 'Running' } }
function Enable-ScheduledTask { param($TaskName) }
function Start-ScheduledTask { param($TaskName) }
function Invoke-SetupScript { param($Name, $Arguments, [switch]$Show) $script:LastScriptOutput = @(${output}); throw 'GAGAL: doctor.ps1 gagal (kod ${code})' }
$rc = 0
try { Invoke-MarkedStep 11 'x' { Step-StartCheck } } catch { $rc = 1 }
Write-Output "RC=$rc"
Complete-Wizard $rc`;
    const names = [...MARK, 'Step-StartCheck'];
    const mic = ps(names, mock("'OK health_http fine', 'GAGAL: mic_access: The Mic-in gives silence.'"));
    // not 'warn mic' (the wizard's page about Windows refusing the microphone): a silent Mic-in is mostly nothing plugged in
    expect(markers(mic.lines), mic.out).toEqual(['step 11 id11', 'warn mic_access', 'done 11', 'end ok']);
    expect(mic.out).toContain('RC=0');
    expect(mic.out).toMatch(/AMARAN: .*mic_access/);
    const theme = ps(names, mock("'OK health_http fine', '  GAGAL: theme: The theme is not valid.'"));
    expect(markers(theme.lines), theme.out).toEqual(['step 11 id11', 'warn theme', 'done 11', 'end ok']);
    expect(theme.out).toContain('RC=0');
    const both = ps(names, mock("'GAGAL: mic_access: busy', 'GAGAL: theme: bad'"));
    expect(markers(both.lines), both.out).toEqual(['step 11 id11', 'warn mic_access', 'warn theme', 'done 11', 'end ok']);
    // any other failing check still fails the setup, and the reason is that check, not the optional one before it
    const other = ps(names, mock("'GAGAL: mic_access: busy', 'GAGAL: health_http: no answer'"));
    expect(markers(other.lines)).toEqual(['step 11 id11', 'fail 11', 'reason 11 id11: GAGAL: health_http: no answer', 'end fail']);
    // the check itself did not finish (not its "checks failed" code): still a failure
    const crash = ps(names, mock("'GAGAL: mic_access: busy'", 2));
    expect(markers(crash.lines)).toContain('end fail');
  });

  it('a power setting that cannot be applied or restored is a warning: step 10 done, powerApplied not recorded', () => {
    const run = (power: string, had: string) =>
      ps([...MARK, 'Step-Power'], `
function Get-StateValue { param($Key) return ${had} }
function Update-State { param($Patch) Write-Output ('UPDATED=' + ($Patch.Keys -join ',')); return $true }
function Invoke-SetupScript { param($Name, $Arguments, [switch]$Show) throw "GAGAL: $Name gagal (kod 1)" }
$script:S.Power = '${power}'; $script:S.P.PowerBefore = 'x'
$rc = 0
try { Invoke-MarkedStep 10 'x' { Step-Power } } catch { $rc = 1 }
Write-Output "RC=$rc"
Complete-Wizard $rc`);
    const apply = run('kotak', '$null');
    expect(markers(apply.lines), apply.out).toEqual(['step 10 id10', 'warn power', 'done 10', 'end ok']);
    expect(apply.out).toContain('RC=0');
    expect(apply.out).not.toContain('UPDATED=');
    expect(apply.out).toMatch(/AMARAN: .*set-box-power\.ps1/);
    const restore = run('kekal', '$true');
    expect(markers(restore.lines), restore.out).toEqual(['step 10 id10', 'warn power', 'done 10', 'end ok']);
    expect(restore.out).not.toContain('UPDATED=');
  });

  it('Set-Shortcut saves a shortcut under its Arabic name and Arabic description, whatever the code page of this PC', () => {
    const r = ps(['Set-Shortcut'], `
$d = Join-Path $env:TEMP ('maxcom-lnk-' + [guid]::NewGuid().ToString('N'))
[void][System.IO.Directory]::CreateDirectory($d)
try {
  $names = Get-MaxcomStartNames 'ar'
  $lnk = Join-Path $d ($names.Check + '.lnk')
  $desc = $names.Display
  $t = Join-Path $env:SystemRoot 'System32\\cmd.exe'
  $first = Set-Shortcut $lnk $t '/c exit' $d $desc
  $second = Set-Shortcut $lnk $t '/c exit' $d $desc
  # read back through an ASCII copy (WScript.Shell cannot open the Arabic name on this PC either)
  $copy = Join-Path $d 'read-back.lnk'
  [System.IO.File]::Copy($lnk, $copy)
  $e = (New-Object -ComObject WScript.Shell).CreateShortcut($copy)
  [System.IO.File]::Delete($copy)
  $cp = { param($s) (@($s.ToCharArray() | ForEach-Object { [int]$_ }) -join '.') }
  Write-Output ('CODEPAGE=' + [System.Text.Encoding]::Default.CodePage)
  Write-Output ('FIRST=' + $first + ' SECOND=' + $second + ' TARGET=' + ($e.TargetPath -eq $t))
  Write-Output ('FILES=' + (@(Get-ChildItem -LiteralPath $d | ForEach-Object { & $cp $_.Name }) -join '|'))
  Write-Output ('WANT=' + (& $cp ($names.Check + '.lnk')))
  # the Arabic text where the code page holds it, else none: never question marks
  Write-Output ('DESC=' + (($e.Description -ceq $desc) -or ($e.Description -eq '' -and [System.Text.Encoding]::Default.CodePage -ne 1256)))
} finally { Remove-Item -LiteralPath $d -Recurse -Force -ErrorAction SilentlyContinue }`);
    const get = (k: string): string => (r.lines.find((l) => l.startsWith(`${k}=`)) ?? '').slice(k.length + 1).trim();
    expect(get('FIRST'), r.out).toBe('True SECOND=False TARGET=True');
    expect(get('FILES')).toBe(get('WANT'));
    expect(get('WANT')).toMatch(/^1601\./);
    expect(get('DESC')).toBe('True');
  });

  it('Get-ReliableBoxName: file and certificate agree gives the name; mismatch, bad number, oversized file, missing certificate or file give nothing', () => {
    const r = ps(['Get-ReliableBoxName'], `
function New-Leaf([string]$Path, [string]$Dns) {
  $rsa = [System.Security.Cryptography.RSA]::Create(2048)
  $req = New-Object System.Security.Cryptography.X509Certificates.CertificateRequest('CN=uji', $rsa, [System.Security.Cryptography.HashAlgorithmName]::SHA256, [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
  $san = New-Object System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder
  $san.AddDnsName($Dns)
  $req.CertificateExtensions.Add($san.Build())
  $c = $req.CreateSelfSigned([DateTimeOffset]::UtcNow.AddDays(-1), [DateTimeOffset]::UtcNow.AddDays(30))
  [System.IO.File]::WriteAllBytes($Path, $c.Export('Cer'))
}
$base = Join-Path ([System.IO.Path]::GetTempPath()) ('rbn-' + [guid]::NewGuid().ToString('N'))
function Case([string]$Label, [string]$Json, [string]$CertDns) {
  $d = Join-Path $base $Label
  $data = Join-Path $d 'data'; $pki = Join-Path $d 'pki'
  [void][System.IO.Directory]::CreateDirectory($data); [void][System.IO.Directory]::CreateDirectory($pki)
  if ($Json -ne '') { [System.IO.File]::WriteAllText((Join-Path $data 'box-name.json'), $Json) }
  if ($CertDns -ne '') { New-Leaf (Join-Path $pki 'box-leaf.cer') $CertDns }
  $script:S = @{ P = @{ DataDir = $data; Pki = $pki } }
  Write-Output ('CASE ' + $Label + '=' + (Get-ReliableBoxName))
}
try {
  Case 'match' '{"n":3}' 'box3-surau.local'
  Case 'match-two-digits' '{"v":1,"n":12,"x":1}' 'box12-surau.local'
  Case 'mismatch' '{"n":3}' 'box4-surau.local'
  Case 'zero' '{"n":0}' 'box0-surau.local'
  Case 'three-digits' '{"n":100}' 'box10-surau.local'
  Case 'oversized' ('{"n":3,"pad":"' + ('x' * 1100) + '"}') 'box3-surau.local'
  Case 'no-cert' '{"n":3}' ''
  Case 'no-file' '' 'box3-surau.local'
  Case 'other-name' '{"n":3}' 'example.local'
} finally { Remove-Item -LiteralPath $base -Recurse -Force -ErrorAction SilentlyContinue }`);
    const got = Object.fromEntries(r.lines.filter((l) => l.startsWith('CASE ')).map((l) => l.slice(5).split('=') as [string, string]));
    expect(got, r.out).toEqual({
      match: 'box3-surau.local',
      'match-two-digits': 'box12-surau.local',
      mismatch: '',
      zero: '',
      'three-digits': '',
      oversized: '',
      'no-cert': '',
      'no-file': '',
      'other-name': '',
    });
  });
});

describe.runIf(isWin)('setup.ps1 autologon account and the kiosk task decision', { timeout: PS_CASE_TIMEOUT_MS }, () => {
  const fnText = (name: string): string => {
    const m = new RegExp(`^function ${name}\\b[\\s\\S]*?^}\\r?$`, 'm').exec(src);
    if (!m) throw new Error(`function ${name} not found`);
    return m[0];
  };
  const ps = (names: string[], body: string): { out: string; lines: string[] } => {
    const f = join(tmp(), 'case.ps1');
    writeFileSync(f, `$ErrorActionPreference = 'Stop'\n${names.map(fnText).join('\n')}\n${body}\n`);
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f], { encoding: 'utf8', timeout: 100_000 });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    return { out, lines: out.split(/\r?\n/) };
  };

  it('Get-AutoLogonUser: only an enabled AutoAdminLogon with an existing local account counts', () => {
    const r = ps(['Get-AutoLogonUser'], `
$env:COMPUTERNAME = 'PC'
function Test-LocalAccount { param($Name) return ($Name -eq 'Skrin') }
function Case($Label, $On, $User, $Domain) {
  $v = [pscustomobject]@{ AutoAdminLogon = $On; DefaultUserName = $User; DefaultDomainName = $Domain }
  Write-Output ('CASE ' + $Label + '=' + (Get-AutoLogonUser $v))
}
Case 'empty-domain' '1' 'Skrin' ''
Case 'dot' '1' 'Skrin' '.'
Case 'pc' '1' 'Skrin' 'pc'
Case 'qualified' '1' 'PC\\Skrin' ''
Case 'off' '0' 'Skrin' ''
Case 'no-user' '1' '' ''
Case 'unknown' '1' 'Tiada' ''
Case 'domain' '1' 'Skrin' 'CORP'
Case 'msa' '1' 'a@b.com' 'MicrosoftAccount'
Write-Output ('CASE nothing=' + (Get-AutoLogonUser $null))`);
    const got = Object.fromEntries(r.lines.filter((l) => l.startsWith('CASE ')).map((l) => l.slice(5).split('=') as [string, string]));
    expect(got, r.out).toEqual({
      'empty-domain': 'PC\\Skrin', dot: 'PC\\Skrin', pc: 'PC\\Skrin', qualified: 'PC\\Skrin',
      off: '', 'no-user': '', unknown: '', domain: '', msa: '', nothing: '',
    });
  });

  it('Get-KioskTaskAction: registers only with an account, never removes a task of a dedicated PC', () => {
    const r = ps(['Get-KioskTaskAction'], `
Write-Output ('A=' + (Get-KioskTaskAction 'khas' 'PC\\Skrin' $false))
Write-Output ('B=' + (Get-KioskTaskAction 'khas' '' $false))
Write-Output ('C=' + (Get-KioskTaskAction 'khas' '' $true))
Write-Output ('D=' + (Get-KioskTaskAction 'kongsi' '' $true))
Write-Output ('E=' + (Get-KioskTaskAction 'tiada' '' $false))`);
    expect(r.lines.filter(Boolean), r.out).toEqual(['A=register', 'B=none', 'C=none', 'D=remove', 'E=none']);
  });

  it('step 9 follows that decision and expects the task only when there is an account', () => {
    const i = src.indexOf('function Step-Tasks');
    const body = src.slice(i, src.indexOf('# Start menu folder for all users', i));
    expect(body).toContain("if ($S.Kiosk -eq 'khas' -and $S.KioskUser -ne '') { $need += 'MAXCOM Kiosk' }");
    expect(body).toContain('Get-KioskTaskAction $S.Kiosk $S.KioskUser $kioskThere');
  });
});

describe.runIf(isWin)('setup.ps1 console-mode language question (Read-LanguageChoice)', { timeout: PS_CASE_TIMEOUT_MS }, () => {
  const psm1 = join(dirname(setupPath), 'MaxcomSetup.psm1');
  const fnText = (name: string): string => {
    const m = new RegExp(`^function ${name}\\b[\\s\\S]*?^}\\r?$`, 'm').exec(src);
    if (!m) throw new Error(`function ${name} not found`);
    return m[0];
  };
  const PROMPT = 'Bahasa / Language: 1 = Bahasa Melayu, 2 = English, 3 = Arabic';

  /** Answers are given in order; a mocked Read-Line returns the next one (or the default for 'Enter'). */
  function choose(answers: string[]): { result: string; asked: number } {
    const d = tmp();
    const f = join(d, 'choice.ps1');
    const list = answers.map((a) => `'${a}'`).join(', ');
    writeFileSync(
      f,
      [
        `$script:answers = @(${list}); $script:asked = 0; $script:prompts = @()`,
        "function Read-Line([string]$Prompt, [string]$Default = '') { $script:prompts += $Prompt; $a = $script:answers[$script:asked]; $script:asked++; if ($a -eq '') { return $Default }; return $a }",
        fnText('Read-LanguageChoice'),
        "$r = Read-LanguageChoice",
        "Write-Output ('RESULT=' + $r + ' ASKED=' + $script:asked + ' PROMPT=' + $script:prompts[0])",
      ].join('\n'),
    );
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f], { encoding: 'utf8', timeout: 60_000 });
    const m = /RESULT=(\w+) ASKED=(\d+) PROMPT=(.*)/.exec(r.stdout ?? '');
    if (!m) throw new Error(`no result: ${r.stdout}${r.stderr}`);
    expect(m[3]?.trim()).toBe(PROMPT);
    return { result: m[1] as string, asked: Number(m[2]) };
  }

  it('maps 1, Enter, 2 and 3 to ms, ms, en and ar; a wrong answer asks again at most twice, then ms', () => {
    expect(choose(['1'])).toEqual({ result: 'ms', asked: 1 });
    expect(choose([''])).toEqual({ result: 'ms', asked: 1 });
    expect(choose(['2'])).toEqual({ result: 'en', asked: 1 });
    expect(choose(['3'])).toEqual({ result: 'ar', asked: 1 });
    expect(choose(['x', '3'])).toEqual({ result: 'ar', asked: 2 });
    expect(choose(['9', '0', '2'])).toEqual({ result: 'en', asked: 3 });
    expect(choose(['9', '0', 'y', '2'])).toEqual({ result: 'ms', asked: 3 });
  });

  it('the question is ASCII and goes through Read-Line (no extra Read-Host)', () => {
    const t = fnText('Read-LanguageChoice');
    for (const ch of t) expect(ch.charCodeAt(0)).toBeLessThan(128);
    expect(t).not.toContain('Read-Host');
    expect(src).toContain("$S.Ask -and -not $Wizard -and (Test-MaxcomInteractive)) { $v = Read-LanguageChoice }");
  });

  /** A run at a "console" (MAXCOM_UI_FORCE) with typed input, so Read-Host can really be answered. No -NonInteractive. */
  function typed(args: string[], input: string) {
    const r = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', setupPath, ...args], {
      encoding: 'utf8',
      timeout: 150_000,
      input,
      env: { ...process.env, MAXCOM_UI_FORCE: '1' },
    });
    return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
  }
  const stateLang = (e: Env): string => (JSON.parse(readFileSync(join(e.root, 'state', 'install.json'), 'utf8')) as { lang: string }).lang;
  const noYes = (e: Env, extra: string[] = []): string[] => layoutArgs(e, extra).filter((a) => a !== '-Yes');

  it('asked once, before anything else, at a console with nothing given and nothing saved; the answer is saved like -Lang', () => {
    const e = makeEnv();
    const r = typed(noYes(e), '3\r\n');
    expect(r.status, r.out).toBe(0);
    expect(stateLang(e)).toBe('ar');
    const e2 = makeEnv();
    const r2 = typed(noYes(e2), '2\r\n');
    expect(r2.status, r2.out).toBe(0);
    expect(stateLang(e2)).toBe('en');
    const e3 = makeEnv();
    const r3 = typed(noYes(e3), '\r\n');
    expect(r3.status, r3.out).toBe(0);
    expect(stateLang(e3)).toBe('ms');
  });

  it('NOT asked (the typed answer stays unread, so the language is the given or saved one): with -Yes, with -Lang, with a saved language, with -Wizard, and when the run is captured (no console)', () => {
    const a = makeEnv();
    const ra = typed(layoutArgs(a), '3\r\n'); // -Yes
    expect(ra.status, ra.out).toBe(0);
    expect(stateLang(a)).toBe('ms');
    const b = makeEnv();
    const rb = typed(noYes(b, ['-Lang', 'en']), '3\r\n');
    expect(rb.status, rb.out).toBe(0);
    expect(stateLang(b)).toBe('en');
    const c = makeEnv();
    expect(typed(layoutArgs(c, ['-Lang', 'ar']), '').status).toBe(0); // saves ar
    const rc = typed(noYes(c), '2\r\n');
    expect(rc.status, rc.out).toBe(0);
    expect(stateLang(c)).toBe('ar');
    const d = makeEnv();
    const rd = typed(noYes(d, ['-Wizard']), '3\r\n');
    expect(stateLang(d)).toBe('ms');
    // captured run: stdin and stdout are pipes and MAXCOM_UI_FORCE is not set
    const e = makeEnv();
    const re = runSetup(noYes(e));
    expect(re.status, re.out).toBe(0);
    expect(stateLang(e)).toBe('ms');
  });
});
