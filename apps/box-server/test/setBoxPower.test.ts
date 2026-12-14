import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

// set-box-power.ps1 run with powercfg.exe replaced by a function, so nothing on this PC changes.
const powerPs1 = fileURLToPath(new URL('../../../scripts/setup/set-box-power.ps1', import.meta.url));
const isWin = process.platform === 'win32';
const SCHEME = '381b4222-f694-41f0-9685-ff5bb260df2e';

const dirs: string[] = [];
function tmp(): string {
  const d = mkdtempSync(join(tmpdir(), 'maxcom power '));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** The /query answer of one setting, in English or in German (powercfg translates every label, never the numbers). */
const LABELS = {
  en: { min: 'Minimum Possible Setting', max: 'Maximum Possible Setting', inc: 'Possible Settings increment', idx: 'Possible Setting Index', ac: 'Current AC Power Setting Index', dc: 'Current DC Power Setting Index' },
  de: { min: 'Minimal moegliche Einstellung', max: 'Maximal moegliche Einstellung', inc: 'Schrittweite fuer moegliche Einstellungen', idx: 'Index der moeglichen Einstellung', ac: 'Index der aktuellen Wechselstromeinstellung', dc: 'Index der aktuellen Gleichstromeinstellung' },
};

function run(args: string[], lang: 'en' | 'de' | 'none', state: string) {
  const d = tmp();
  const f = join(d, 'case.ps1');
  const L = LABELS[lang === 'none' ? 'en' : lang];
  writeFileSync(
    f,
    [
      "$ErrorActionPreference = 'Stop'",
      '$global:calls = @()',
      'function powercfg.exe {',
      '  $global:LASTEXITCODE = 0',
      '  $a = @($args)',
      `  if ($a[0] -eq '/getactivescheme') { return 'Power Scheme GUID: ${SCHEME}  (x)' }`,
      "  if ($a[0] -eq '/query') {",
      lang === 'none' ? "    return @('Power Scheme GUID: x', '  GUID Alias: x')" : '',
      "    $ac = @{ STANDBYIDLE = '0x00000708'; HIBERNATEIDLE = '0x00002a30'; VIDEOIDLE = '0x00000258'; LIDACTION = '0x00000001' }[[string]$a[3]]",
      "    $head = @('Power Scheme GUID: x', '  GUID Alias: x', '    Power Setting GUID: x', ('      GUID Alias: ' + $a[3]))",
      `    if ($a[3] -eq 'LIDACTION') { $mid = @('      ${L.idx}: 000', '      x: 0', '      ${L.idx}: 001', '      x: 1') }`,
      `    else { $mid = @('      ${L.min}: 0x00000000', '      ${L.max}: 0xffffffff', '      ${L.inc}: 0x00000001', '      x: x') }`,
      `    return @($head + $mid + @(('    ${L.ac}: ' + $ac), '    ${L.dc}: 0x00000384'))`,
      '  }',
      "  $global:calls += ($a -join ' ')",
      '}',
      `$state = '${state.replaceAll("'", "''")}'`,
      `try { & '${powerPs1.replaceAll("'", "''")}' ${args.join(' ')} -StateFile $state; Write-Output ('EXIT=' + $LASTEXITCODE) }`,
      "catch { Write-Output ('THROW=' + $_.Exception.Message) }",
      "Write-Output ('CALLS=' + ($global:calls -join ';'))",
    ].join('\n'),
  );
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f], { encoding: 'utf8', timeout: 60_000 });
  return `${r.stdout ?? ''}${r.stderr ?? ''}`;
}

describe.runIf(isWin)('set-box-power.ps1 reads the mains values on a Windows in any language', { timeout: 120_000 }, () => {
  for (const lang of ['en', 'de'] as const) {
    it(`${lang}: the four values are read, recorded, then set to 0`, () => {
      const state = join(tmp(), 'power-before.json');
      const dry = run(['-Apply', '-DryRun'], lang, state);
      expect(dry, dry).toContain('now 1800)');
      expect(dry).toContain('now 600)');
      expect(dry).not.toContain('tiada (n/a)');
      const out = run(['-Apply'], lang, state);
      expect(out, out).toContain('EXIT=0');
      const rec = JSON.parse(readFileSync(state, 'utf8'));
      expect(rec.scheme).toBe(SCHEME);
      expect(rec.ac).toEqual({ standby: 1800, hibernate: 10800, monitor: 600, lid: 1 });
      expect(out).toContain('/change standby-timeout-ac 0');
      expect(out).toContain(`/setacvalueindex ${SCHEME} SUB_BUTTONS LIDACTION 0`);
    });
  }

  it('no value readable at all: a GAGAL, nothing recorded and nothing changed (never a success line)', () => {
    const state = join(tmp(), 'power-before.json');
    const out = run(['-Apply'], 'none', state);
    expect(out).toMatch(/THROW=GAGAL: /);
    expect(out).not.toContain('Kuasa: tidur');
    expect(existsSync(state)).toBe(false);
    expect(out).toMatch(/^CALLS=\s*$/m);
  });
});
