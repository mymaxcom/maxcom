import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const setupDir = join(repoRoot, 'scripts', 'setup');
const issBytes = readFileSync(join(setupDir, 'maxcom-setup.iss'));
const ps1Bytes = readFileSync(join(setupDir, 'build-setup-exe.ps1'));
// what git holds: a Windows checkout shows CRLF in the working copy
const iss = issBytes.toString('utf8').replace(/\r\n/g, '\n');
const ps1 = ps1Bytes.toString('utf8');
const LANGS = ['en', 'ms', 'ar'] as const;
const islBytes = Object.fromEntries(LANGS.map((l) => [l, readFileSync(join(setupDir, 'lang', `${l}.isl`))])) as Record<
  (typeof LANGS)[number],
  Buffer
>;
const isl = Object.fromEntries(LANGS.map((l) => [l, islBytes[l].toString('utf8').replace(/^\uFEFF/, '')])) as Record<
  (typeof LANGS)[number],
  string
>;

// The script as the release build sees it: every "#ifdef UiProof" branch dropped (its #else kept).
function withoutProof(text: string): string {
  const out: string[] = [];
  const stack: Array<{ proof: boolean; inElse: boolean }> = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (/^#\s*ifdef\s+UiProof\b/.test(t)) {
      stack.push({ proof: true, inElse: false });
      continue;
    }
    if (/^#\s*if(n?def)?\b/.test(t)) {
      stack.push({ proof: false, inElse: false });
      out.push(line);
      continue;
    }
    if (/^#\s*else\b/.test(t)) {
      const top = stack[stack.length - 1];
      if (top?.proof) {
        top.inElse = true;
        continue;
      }
    }
    if (/^#\s*endif\b/.test(t)) {
      const top = stack.pop();
      if (top?.proof) continue;
    }
    if (stack.some((s) => s.proof && !s.inElse)) continue;
    out.push(line);
  }
  return out.join('\n');
}
// The [Code] text only, without comments, for checks on what runs.
function code(text: string): string {
  const i = text.indexOf('[Code]');
  return text
    .slice(i)
    .split(/\r?\n/)
    .map((l) => l.replace(/\/\/.*$/, ''))
    .join('\n');
}
const release = withoutProof(iss);

function sectionLines(text: string, name: string): string[] {
  const lines = text.split(/\r?\n/);
  const i = lines.indexOf(`[${name}]`);
  if (i < 0) return [];
  const out: string[] = [];
  for (const l of lines.slice(i + 1)) {
    if (/^\[[A-Za-z]+\]$/.test(l)) break;
    if (l.trim() !== '' && !l.trim().startsWith(';')) out.push(l);
  }
  return out;
}
function messages(text: string, section: 'Messages' | 'CustomMessages'): Map<string, string> {
  const m = new Map<string, string>();
  for (const l of sectionLines(text, section)) {
    const k = l.indexOf('=');
    if (k > 0) m.set(l.slice(0, k).trim(), l.slice(k + 1));
  }
  return m;
}

describe('maxcom-setup.iss', () => {
  it('runs elevated, carries no uninstaller and installs no app dir', () => {
    expect(release).toMatch(/^PrivilegesRequired=admin$/m);
    expect(release).not.toMatch(/^PrivilegesRequired=lowest$/m);
    expect(iss).toMatch(/^Uninstallable=no$/m);
    expect(iss).toMatch(/^CreateUninstallRegKey=no$/m);
    expect(iss).toMatch(/^CreateAppDir=no$/m);
    expect(iss).toMatch(/^DisableDirPage=yes$/m);
    expect(iss).toMatch(/^DisableProgramGroupPage=yes$/m);
    expect(iss).toMatch(/^DisableReadyPage=yes$/m);
    expect(iss).toMatch(/^ArchitecturesAllowed=x64compatible$/m);
    expect(iss).toMatch(/^ArchitecturesInstallIn64BitMode=x64compatible$/m);
    expect(iss).toMatch(/^MinVersion=10\.0$/m);
    expect(iss).toMatch(/^WizardStyle=modern$/m);
    expect(iss).toMatch(/^Compression=lzma2$/m);
    expect(iss).toMatch(/^SolidCompression=yes$/m);
  });

  it('extracts to a random locked run folder under ProgramData, never to the user temp', () => {
    const entries = sectionLines(release, 'Files');
    expect(entries.length).toBe(1);
    expect(entries[0]).toContain('DestDir: "{code:GetRunDir}"');
    expect(entries[0]).toContain('{#BundleDir}');
    for (const flag of ['ignoreversion', 'recursesubdirs', 'createallsubdirs']) expect(entries[0]).toContain(flag);
    expect(entries[0]).not.toContain('deleteafterinstall');
    expect(iss).not.toMatch(/DestDir:\s*"\{(app|pf|commonpf|autopf|sd|userdocs|tmp)/);
    expect(iss).not.toContain('{tmp}\\maxcom-setup');
    expect(iss).toContain('function GetRunDir(Param: String): String;');
    // build 5 wrote its log inside the bundle, and setup.ps1 refused every install: the log sits beside the bundle
    expect(iss).toContain("Result := RunDir + '\\bundle';");
    expect(iss.match(/RunLog := (?!'')/g)?.length).toBe(1);
    expect(iss).toContain("RunLog := RunDir + '\\setup-wizard.log';");
    expect(release).toContain("ExpandConstant('{commonappdata}') + '\\MAXCOM-setup-' + Suffix");
    expect(release).not.toContain('GetTempDir');
    expect(iss).toContain('CoCreateGuid');
    // the folder is made fresh, locked by SID before any file is written, and checked empty
    expect(iss).toMatch(/if CurStep = ssInstall then\s+begin\s+PrepareRunDir;/);
    expect(iss).toContain('if DirExists(RunDir) then');
    expect(iss).toContain('CreateDir(RunDir)');
    expect(release).toContain("{sys}\\icacls.exe");
    expect(release).toContain('/inheritance:r /grant:r *S-1-5-18:(OI)(CI)F *S-1-5-32-544:(OI)(CI)F');
    expect(release).toMatch(/\(ResultCode <> 0\)/);
    expect(iss).toContain('FolderIsEmpty(RunDir)');
    expect(release.indexOf('/inheritance:r')).toBeLessThan(release.indexOf('FolderIsEmpty(RunDir)'));
    expect(iss).not.toMatch(/icacls[^\n]*(Administrators|SYSTEM|Users)/i);
    // only the folder this run made is removed; nothing else is created anywhere
    expect(iss).toMatch(/if RunDirCreated and \(RunDir <> ''\) then\s+DelTree\(RunDir, True, True, True\);/);
    expect(iss.match(/DelTree\(/g)?.length).toBe(1);
    expect(code(iss).match(/\bCreateDir\(/g)?.length).toBe(1);
    expect(code(iss)).not.toMatch(/ForceDirectories|CreateDirectory/);
  });

  it('is silent-safe: only SuppressibleMsgBox, never a pause, and a real exit code', () => {
    expect(iss).not.toMatch(/(^|[^e])MsgBox\(/m);
    expect(iss).toContain('SuppressibleMsgBox(');
    expect(iss).not.toContain('PauseAtEnd');
    expect(iss).toContain("' -Wizard -Lang ' + WizardLangArg");
    // a silent run without /LANG stays Malay; the value comes from a fixed list only
    expect(iss).toMatch(/Result := 'ms';\s+if WizardSilent and \(ExpandConstant\('\{param:LANG\|\}'\) = ''\) then Exit;/);
    expect(iss).toContain("if ActiveLanguage = 'en' then Result := 'en'");
    expect(iss).toContain("else if ActiveLanguage = 'ar' then Result := 'ar';");
    // the question is never asked in a silent run
    expect(iss).toMatch(/if WizardSilent or \(not QuestionShown\) then Exit;/);
    expect(iss).toContain('function GetCustomSetupExitCode: Integer;');
    expect(iss).toMatch(/FailRun\(ResultCode\)/);
    expect(iss).toContain('Result := SetupExitCode;');
  });

  it('runs setup.ps1 hidden with the fixed PowerShell flags and reads its output line by line', () => {
    expect(iss).toContain("ExecAndLogOutput(ExpandConstant('{sys}\\WindowsPowerShell\\v1.0\\powershell.exe'), Args, RunDir");
    expect(iss).toContain('ewWaitUntilTerminated, ResultCode, @OnScriptLine)');
    expect(iss).toContain('-NoProfile -ExecutionPolicy Bypass -File ');
    expect(iss).toContain("QuoteArg(GetRunDir('') + '\\setup\\setup.ps1')");
    // hidden: the powershell run itself is started with SW_HIDE
    expect(iss).toMatch(
      /ExecAndLogOutput\(ExpandConstant\('\{sys\}\\WindowsPowerShell\\v1\.0\\powershell\.exe'\), Args, RunDir, SW_HIDE, ewWaitUntilTerminated/,
    );
    expect(iss).not.toMatch(/SW_SHOW(NORMAL)?, ewWaitUntilTerminated, ResultCode, @OnScriptLine/);
    // the command line is not written to the log
    expect(iss).not.toMatch(/AppendRunLog\([^)]*Args/);
    expect(iss).not.toMatch(/\bExec\([^)]*powershell/i);
    expect(iss).toMatch(/CurStepChanged/);
    expect(iss).toMatch(/ssPostInstall/);
    // cancel is off while the script runs; the window keeps repainting (a timer moves the bar)
    expect(iss).toContain('WizardForm.CancelButton.Enabled := False;');
    expect(iss).toContain('CreateCallback(@TimerTick)');
    expect(iss).toContain('KillTimer(0, TimerId)');
  });

  it('parses the @@MAXCOM markers and maps the steps to five stages', () => {
    expect(iss).toContain("if Copy(S, 1, 9) = '@@MAXCOM ' then");
    for (const verb of ['step', 'done', 'warn', 'info', 'fail', 'reason', 'end'])
      expect(iss).toContain(`Verb = '${verb}'`);
    expect(iss).toContain("if First = 'mic' then WarnMic := True;");
    expect(iss).toContain("Copy(Arg, 1, 6) = 'kiosk='");
    expect(iss).toContain("Copy(Arg, 1, 8) = 'boxname='");
    // stages: 1 to 6, 7, 8, 9 and 10, 11
    expect(iss).toMatch(/else if N <= 6 then Result := 1\s+else if N = 7 then Result := 2\s+else if N = 8 then Result := 3\s+else if N <= 10 then Result := 4\s+else Result := 5;/);
    // a network name is shown only when it looks like one
    expect(iss).toContain("'abcdefghijklmnopqrstuvwxyz0123456789.-'");
  });

  it('checks the exit code and the end marker and does not claim success on failure', () => {
    expect(iss).toMatch(/if \(ResultCode <> 0\) or \(EndState = 'fail'\) then/);
    expect(iss).toMatch(/RunOk := True;/);
    expect(iss).toContain('if not RunOk then');
    expect(iss).toContain("CustomMessage('FailTitle')");
    expect(iss).toContain("CustomMessage('WarnTitle')");
    expect(iss).toContain("CustomMessage('FinTitle')");
    expect(iss).toContain("CustomMessage('UpdDone')");
    expect(iss).toContain('RunDirExists');
  });

  it('keeps the log in ProgramData only through real folders, never creates them, shows it inside the wizard', () => {
    expect(iss).toContain("RunLog := RunDir + '\\setup-wizard.log';");
    expect(iss).toContain('SaveStringsToUTF8FileWithoutBOM(RunLog, A, True)');
    expect(release).toContain("Root := ExpandConstant('{commonappdata}');");
    expect(iss).toContain("Base := Root + '\\MAXCOM';");
    // copy 1 only after "done 6": setup.ps1 step 6 (folder-data) runs Initialize-MaxcomHome, which locks the folder
    expect(iss).toContain('HomeStep = 6;');
    expect(iss).toContain('if N >= HomeStep then SawHomeDone := True;');
    expect(iss.match(/SawHomeDone := True/g)?.length).toBe(1);
    expect(iss).toContain("if SawHomeDone and IsPlainDir(Base) and IsPlainDir(Base + '\\logs') then");
    expect(readFileSync(join(setupDir, 'setup.ps1'), 'utf8')).toMatch(/function Step-DataFolder \{[\s\S]{0,300}Initialize-MaxcomHome/);
    expect(readFileSync(join(setupDir, 'setup.ps1'), 'utf8')).toMatch(/'6 folder-data'/);
    expect(iss).toContain("((Rec.Attributes and $400) = 0)");
    expect(iss).toContain("Stamp := GetDateTimeString('yyyymmdd-hhnnss', #0, #0);");
    expect(iss).toContain("CopyLogNew(Base + '\\logs\\setup-' + Stamp + '.log')");
    // fallback only after a failure or a warning, as one new file directly in ProgramData (no folder made)
    expect(iss).toContain(
      "if (KeptLog = '') and (Failed or WarnMic or (not RunOk)) and IsPlainDir(Root) then\n    if CopyLogNew(Root + '\\MAXCOM-setup-' + Stamp + '.log') then",
    );
    // never over an existing file or folder; CopyFile with FailIfExists makes a new file only
    expect(iss).toContain('if FileExists(Dest) or DirExists(Dest) then Exit;');
    expect(iss).toContain('Result := CopyFile(RunLog, Dest, True);');
    expect(iss.match(/CopyFile\(/g)?.length).toBe(1);
    // the kept path is shown on the failure and warning pages, left to right in Arabic
    expect(iss.match(/AddLogLine\(\d\);/g)?.length).toBe(2);
    expect(iss).toContain("FmtMessage(CustomMessage('LogSavedAt'), [Ltr(KeptLog)])");
    expect(iss).toContain('FlowParaAdd(FinPara, Ltr(KeptLog), False, ColMuted, Gap);');
    // "Show the log": a read-only viewer inside the wizard, capped; no other program, no file dialog
    expect(iss).toMatch(/F := RunLog;\s+if \(F = ''\) or \(not FileExists\(F\)\) then F := KeptLog;/);
    expect(iss).toContain('LoadStringsFromFile(F, Lines)');
    expect(iss).toContain('LogMaxLines = 2000;');
    expect(iss).toContain('LogMaxChars = 262144;');
    expect(iss).toContain('Memo.ReadOnly := True;');
    expect(iss).toContain("CustomMessage('LogClose')");
    expect(code(release)).not.toMatch(/notepad|BrowseFor|GetSaveFileName|GetOpenFileName/i);
  });

  it('starts only icacls, the powershell run and the two original-user shell opens', () => {
    const re = /\b(Exec|ShellExec|ExecAsOriginalUser|ShellExecAsOriginalUser|ExecAndLogOutput|ExecAndCaptureOutput)\(([^;]*)/g;
    const calls = [...code(release).matchAll(re)].map((m) => `${m[1]}(${m[2]}`);
    expect(calls.length).toBe(4);
    expect(calls.filter((c) => c.startsWith("Exec(ExpandConstant('{sys}\\icacls.exe')")).length).toBe(1);
    expect(
      calls.filter((c) => c.startsWith("ExecAndLogOutput(ExpandConstant('{sys}\\WindowsPowerShell\\v1.0\\powershell.exe')")).length,
    ).toBe(1);
    expect(calls.filter((c) => c.startsWith('ShellExecAsOriginalUser(')).length).toBe(2);
    expect(release.toLowerCase()).not.toContain('notepad');
  });

  it('shows the script reason as a labelled technical detail and has no fixed Malay error text', () => {
    expect(iss).toMatch(/FlowParaAdd\(FinPara, CustomMessage\('TechDetail'\), False, ColMuted, 1\);\s+FlowParaAdd\(FinPara, Ltr\(FailReason\)/);
    expect(iss).toContain("Err := CustomMessage('ArgBad');");
    expect(iss).toContain("Err := CustomMessage('ArgBadKiosk');");
    expect(code(iss)).not.toMatch(/'nilai /);
  });

  it('opens the display and the microphone settings as the original user only', () => {
    expect(iss).toContain("ShellExecAsOriginalUser('open', 'ms-settings:privacy-microphone'");
    expect(iss).toContain("ShellExecAsOriginalUser('open', Lnk");
    expect(iss).toContain("ExpandConstant('{commonprograms}') + '\\MAXCOM\\'");
    expect(iss).toContain("CustomMessage('SmDisplay') + '.lnk'");
    expect(code(iss)).not.toMatch(/[^l]ShellExec\('open', Lnk/);
    expect(code(release)).not.toMatch(/ExecAsOriginalUser\([^)]*powershell/i);
  });

  it('maps each switch to its setup.ps1 parameter and validates every value for quotes and newlines', () => {
    const map: Array<[string, string]> = [
      ['MIGRATEFROM', '-MigrateFrom'],
      ['SURAU', '-Surau'],
      ['KIOSK', '-Kiosk'],
      ['DATADIR', '-DataDir'],
      ['CLOUDURL', '-CloudUrl'],
    ];
    for (const [sw, prm] of map) {
      expect(iss).toContain(`{param:${sw}|}`);
      expect(iss).toContain(`' ${prm} ' + QuoteArg(`);
      expect(iss).toContain(`CheckValue('/${sw}'`);
    }
    expect(iss).toContain("SwitchGiven('YES')");
    expect(iss).toContain("' -Yes'");
    // kept data whose root key is not on this PC can only go on with a new root: the wizard must be able to say so
    expect(iss).toContain("if SwitchGiven('NEWROOT') then Result := Result + ' -NewRoot';");
    // the thumbprint of the old root, confirmed once: exactly 40 hex characters, else the same refusal as any bad argument
    expect(iss).toContain("KeepRoot := ExpandConstant('{param:KEEPROOT|}');");
    expect(iss).toContain("if KeepRoot <> '' then Result := Result + ' -KeepRoot ' + KeepRoot;");
    expect(iss).toMatch(/if \(KeepRoot <> ''\) and not IsHex40\(KeepRoot\) then\s+begin\s+Err := CustomMessage\('ArgBad'\);/);
    expect(iss).toMatch(/function IsHex40[\s\S]*?Result := Length\(S\) = 40;/);
    expect(iss).toMatch(/Pos\('"', S\) > 0/);
    expect(iss).toMatch(/Pos\(#13, S\) > 0/);
    expect(iss).toMatch(/Pos\(#10, S\) > 0/);
    // powershell -File reads a value with a leading dash (hyphen, en dash, em dash, horizontal bar) as a parameter name
    expect(iss).toMatch(/function IsBadValue[\s\S]*?Copy\(S, 1, 1\) = '-'[\s\S]*?#\$2013[\s\S]*?#\$2014[\s\S]*?#\$2015[\s\S]*?end;/);
    for (const lang of ['ms', 'en', 'ar']) {
      const isl = readFileSync(new URL(`../../../scripts/setup/lang/${lang}.isl`, import.meta.url), 'utf8');
      expect(/^BadValue=.*$/m.exec(isl)?.[0]).toContain('(-)');
    }
    for (const v of ['Migrate', 'Surau', 'Kiosk', 'DataDir', 'CloudUrl']) expect(iss).toContain(`IsBadValue(${v})`);
    expect(iss).toMatch(/function QuoteArg/);
    expect(iss).toContain("Result := '\"' + V + '\"';");
    expect(iss).toMatch(/function InitializeSetup\(\): Boolean;/);
    // the page answer is one of two fixed words
    expect(iss).toMatch(/if RadioKhas\.Checked then Result := 'khas'\s+else if RadioKongsi\.Checked then Result := 'kongsi';/);
  });

  it('passes /KIOSKUSER= to setup.ps1 and tells it when the run is silent', () => {
    expect(iss).toContain("KioskUser := ExpandConstant('{param:KIOSKUSER|}');");
    expect(iss).toContain("CheckValue('/KIOSKUSER', ExpandConstant('{param:KIOSKUSER|}'))");
    expect(iss).toContain("IsBadValue(KioskUser)");
    expect(iss).toContain("' -KioskUser ' + QuoteArg(KioskUser)");
    expect(iss).toContain("if WizardSilent then Result := Result + ' -Silent';");
  });

  it('whitelists KIOSK to khas, kongsi, tiada', () => {
    expect(iss).toContain("CompareText(Value, 'khas') = 0");
    expect(iss).toContain("CompareText(Value, 'kongsi') = 0");
    expect(iss).toContain("CompareText(Value, 'tiada') = 0");
    expect(iss).toContain('BadKiosk');
  });

  it('asks one question with two choices, skipped for an update unless the user wants to change it', () => {
    expect(iss).toContain("CreateCustomPage(wpWelcome, CustomMessage('QTitle')");
    expect(iss.match(/TNewRadioButton\.Create/g)?.length).toBe(2);
    expect(iss).not.toMatch(/MigrateEdit|BrowseForFolder|MigratePage/);
    expect(iss).toMatch(/Result := \(ExpandConstant\('\{param:KIOSK\|\}'\) = ''\) and \(\(not IsUpdate\) or ChangeCheck\.Checked\);/);
    // the existing install is read from the Apps list entry setup.ps1 writes and from install.json
    expect(iss).toContain("UninstallKey = 'Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\MAXCOM';");
    expect(iss).toContain("RegQueryStringValue(HKLM64, UninstallKey, 'DisplayVersion', Ver)");
    expect(iss).toContain("ExpandConstant('{commonpf64}\\MAXCOM')");
    expect(iss).toContain("'state\\install.json'");
  });

  it('has three languages: English, Malay (preselected from Windows) and Arabic, with a language dialog', () => {
    const langs = sectionLines(iss, 'Languages');
    expect(langs).toEqual([
      'Name: "en"; MessagesFile: "compiler:Default.isl,lang\\en.isl"',
      'Name: "ms"; MessagesFile: "compiler:Default.isl,lang\\ms.isl"',
      'Name: "ar"; MessagesFile: "compiler:Languages\\Arabic.isl,lang\\ar.isl"',
    ]);
    expect(iss).toMatch(/^ShowLanguageDialog=yes$/m);
    expect(iss).toMatch(/^UsePreviousLanguage=no$/m);
    expect(iss).toMatch(/^LanguageDetectionMethod=uilanguage$/m);
    expect(isl.ms).toMatch(/^LanguageName=Bahasa Melayu$/m);
    expect(isl.ms).toMatch(/^LanguageID=\$043E$/m);
    for (const l of LANGS) expect([...islBytes[l].subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  });

  it('defines every custom message the script uses, in every language', () => {
    const used = new Set<string>();
    for (const m of iss.matchAll(/CustomMessage\('([A-Za-z0-9]+)'\)/g)) used.add(m[1]!);
    for (let i = 0; i <= 5; i++) used.add(`Stage${i}`);
    expect(used.size).toBeGreaterThan(60);
    for (const l of LANGS) {
      const cm = messages(isl[l], 'CustomMessages');
      const missing = [...used].filter((k) => !cm.has(k));
      expect(missing, `${l}.isl`).toEqual([]);
    }
  });

  it('gives a window title without the product name twice', () => {
    for (const l of LANGS) {
      const t = messages(isl[l], 'Messages').get('SetupWindowTitle') ?? '';
      expect(t.match(/%1/g)?.length, l).toBe(1);
      expect(t).not.toContain('MAX Kiosk Server');
    }
    expect(iss).toMatch(/^AppName=MAX Kiosk Server$/m);
  });

  it('follows the wording rules in every language', () => {
    for (const l of LANGS) {
      const text = [...messages(isl[l], 'Messages').values(), ...messages(isl[l], 'CustomMessages').values()].join('\n');
      expect(text, l).not.toMatch(/[\u2013\u2014\u2190-\u21ff\u27f5-\u27ff]/);
      expect(text, l).not.toMatch(/\bkotak\b|\bbox\b/i);
      expect(text, l).not.toMatch(/inno setup|\bAI\b/i);
      for (const p of ['MAX Kiosk Server', 'MAX Admin Client', 'MAXCOM', 'Google Play']) expect(text, l).toContain(p);
    }
    for (const w of ['Seterusnya', 'Kembali', 'Batal', 'Pasang', 'Selesai', 'muat turun', 'boleh']) expect(isl.ms).toContain(w);
    for (const bad of ['unduh', 'mengunduh', 'instal ', 'membutuhkan', 'Jangan khawatir', 'berkas', 'Silakan', 'silakan'])
      expect(isl.ms).not.toContain(bad);
  });

  it('shows the full MAXCOM logo beside the welcome and finish pages and the mark on the inner pages', () => {
    const big = ['202x386', '269x515', '336x643', '403x772', '430x824'];
    const small = ['58', '77', '97', '116', '124'];
    expect(iss).toContain(`WizardImageFile=${big.map((s) => `wizard\\wizard-large-${s}.png`).join(',')}`);
    expect(iss).toContain(`WizardSmallImageFile=${small.map((s) => `wizard\\wizard-small-${s}.png`).join(',')}`);
    const png = (f: string): [number, number] => {
      const b = readFileSync(join(setupDir, 'wizard', f));
      expect(b.readUInt32BE(0)).toBe(0x89504e47);
      return [b.readUInt32BE(16), b.readUInt32BE(20)];
    };
    for (const s of big) expect(png(`wizard-large-${s}.png`).join('x')).toBe(s);
    for (const s of small) expect(png(`wizard-small-${s}.png`)).toEqual([Number(s), Number(s)]);
    expect(readFileSync(join(setupDir, 'wizard', 'make-wizard-images.mjs'), 'utf8')).toContain('maxcom-wordmark-dark.svg');
  });

  it('shows the build number only when /DMyBuild is above 0', () => {
    expect(iss).toContain('#define MyVersionText MyVersion + " (build " + MyBuildStr + ")"');
    expect(iss).toMatch(/#if MyBuildStr == "0" \|\| MyBuildStr == ""\s+#define MyBuildNum "0"\s+#define MyVersionText MyVersion/);
    expect(iss).toContain('VersionInfoVersion={#MyVersion}.{#MyBuildNum}');
  });

  it('keeps every UI proof difference behind #ifdef UiProof', () => {
    expect((iss.match(/^#ifdef UiProof$/gm) ?? []).length).toBeGreaterThan(5);
    const releaseNoComments = release
      .split('\n')
      .filter((l) => !l.trim().startsWith(';'))
      .map((l) => l.replace(/\/\/.*$/, ''))
      .join('\n');
    expect(releaseNoComments).not.toMatch(/UiProof|ProofCase|-Proof|wizard\\proof|GetTempDir|PrivilegesRequired=lowest|UI proof/);
    // the proof build skips only the lock, never the fresh-folder and empty checks
    expect(release).toMatch(/if \(not Exec\(ExpandConstant\('\{sys\}\\icacls\.exe'\)/);
    expect(iss).not.toMatch(/^\s*#\s*define\s+UiProof\b/m);
  });

  it('is pure ASCII', () => {
    for (const b of issBytes) expect(b).toBeLessThan(128);
  });
});

describe('UI proof stub', () => {
  const stub = readFileSync(join(setupDir, 'wizard', 'proof', 'bundle', 'setup', 'setup.ps1'));
  it('changes nothing: only prints lines and sleeps', () => {
    const t = stub.toString('utf8');
    for (const b of stub) expect(b).toBeLessThan(128);
    expect(t).toContain('UI PROOF STUB ONLY');
    expect(t).not.toMatch(/Set-|New-Item|Remove-Item|Copy-Item|Register-|netsh|icacls|reg\.exe|Start-Process/i);
    expect(t).toContain("[ValidateSet('ok', 'warn', 'fail', 'update')][string]$Proof");
  });
});

describe('build-setup-exe.ps1', () => {
  it('is pure ASCII (PS 5.1 reads BOM-less files as ANSI)', () => {
    for (const b of ps1Bytes) expect(b).toBeLessThan(128);
  });

  it('has the params, the version check and the ISCC lookup', () => {
    expect(ps1).toMatch(/\[string\]\$Version = ''/);
    expect(ps1).toContain("Resolve-ProductVersion 'kiosk-server-windows'");
    expect(ps1).toMatch(/--check --key \$Key/);
    expect(ps1).toContain('[string]$SetupDir');
    expect(ps1).toContain('[string]$Iscc');
    expect(ps1).toContain('[switch]$DryRun');
    expect(ps1).toContain("'^20[0-9]{2}\\.(0[1-9]|1[0-2])\\.[1-9][0-9]?$'");
    expect(ps1).toContain('Programs\\Inno Setup 6\\ISCC.exe');
    expect(ps1).toContain('${env:ProgramFiles(x86)}');
    expect(ps1).toMatch(/Fail 'ISCC\.exe/);
    expect(ps1).toContain('GAGAL:');
  });

  it('verifies the bundle with Test-BundleManifest before compiling', () => {
    const iTest = ps1.indexOf('Test-BundleManifest $bundle');
    const iRun = ps1.indexOf('& $Iscc');
    expect(iTest).toBeGreaterThan(-1);
    expect(iRun).toBeGreaterThan(iTest);
    expect(ps1).toContain('MaxcomSetup.psm1');
  });

  it('passes the icon by default, with an -IconFile override and a GAGAL when missing', () => {
    expect(ps1).toContain('[string]$IconFile');
    expect(ps1).toContain('branding\\maxcom\\maxcom.ico');
    expect(ps1).toContain('"/DIconFile=$IconFile"');
    expect(ps1).toMatch(/Fail "ikon tiada: \$IconFile/);
    expect(iss).toContain('#ifdef IconFile');
    expect(iss).toContain('SetupIconFile={#IconFile}');
  });

  it('passes the five defines, checks the ISCC exit code and writes the .sha256', () => {
    for (const d of ['/DMyVersion=$Version', '/DBundleDir=$bundle', '/DOutDir=$SetupDir', '/DOutBase=$topName', '/DMyBuild=$Build'])
      expect(ps1).toContain(d);
    expect(ps1).toMatch(/\$LASTEXITCODE -ne 0/);
    expect(ps1).toContain('.sha256');
    expect(ps1).toContain('"$hash  $topName.exe`n"');
  });

  it('refuses to produce a UI proof exe', () => {
    expect(ps1).toContain("if ($issText -match '(?m)^[ \\t]*#[ \\t]*define[ \\t]+UiProof\\b') { Fail");
    expect(ps1).toContain("foreach ($a in $isccArgs) { if ($a -match 'UiProof') { Fail");
    const iDesc = ps1.indexOf("if ($desc -match 'proof') {");
    expect(iDesc).toBeGreaterThan(ps1.indexOf('& $Iscc'));
    expect(ps1.slice(iDesc, iDesc + 200)).toContain('Remove-Item -LiteralPath $exePath -Force');
    expect(ps1.indexOf("if ($desc -match 'proof')")).toBeLessThan(ps1.indexOf('Get-Sha256Of $exePath'));
    expect(ps1).toContain("'lang\\ms.isl'");
  });
});

const isccCandidates = [
  join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Inno Setup 6', 'ISCC.exe'),
  join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'Inno Setup 6', 'ISCC.exe'),
  join(process.env.ProgramFiles ?? 'C:\\Program Files', 'Inno Setup 6', 'ISCC.exe'),
];
const iscc = isccCandidates.find((p) => existsSync(p));

function compile(extra: string[], bundle: string | null) {
  const d = mkdtempSync(join(tmpdir(), 'maxcom-iscc-'));
  try {
    const out = join(d, 'out');
    mkdirSync(out, { recursive: true });
    const args = ['/DMyVersion=2026.11.16', `/DOutDir=${out}`, '/DOutBase=t', ...extra];
    if (bundle !== null) {
      const b = join(d, 'bundle');
      mkdirSync(join(b, 'setup'), { recursive: true });
      writeFileSync(join(b, 'setup', 'setup.ps1'), 'exit 0\r\n');
      writeFileSync(join(b, 'manifest.json'), '{}\n');
      args.push(`/DBundleDir=${b}`);
    }
    args.push(`/DIconFile=${join(repoRoot, 'branding', 'maxcom', 'maxcom.ico')}`, join(setupDir, 'maxcom-setup.iss'));
    const r = spawnSync(iscc!, args, { encoding: 'utf8', timeout: 150_000 });
    return { text: `${r.stdout}${r.stderr}`, status: r.status, exe: existsSync(join(out, 't.exe')) };
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
}

describe('maxcom-setup.iss compiles', () => {
  it.skipIf(!iscc)('compiles against a tiny fake bundle with a build number (ISCC exit 0, exe written)', () => {
    const r = compile(['/DMyBuild=5'], '');
    expect(r.text).toContain('Successful compile');
    expect(r.status).toBe(0);
    expect(r.exe).toBe(true);
  }, 180_000);

  it.skipIf(!iscc)('compiles without a build number too', () => {
    const r = compile([], '');
    expect(r.status).toBe(0);
  }, 180_000);

  it.skipIf(!iscc)('refuses a build number that is not one digit', () => {
    const r = compile(['/DMyBuild=12'], '');
    expect(r.status).not.toBe(0);
  }, 180_000);

  it.skipIf(!iscc)('compiles the UI proof build with its own stub bundle', () => {
    const r = compile(['/DUiProof=1', '/DMyBuild=5'], null);
    expect(r.text).toContain('Successful compile');
    expect(r.status).toBe(0);
    expect(r.exe).toBe(true);
  }, 180_000);
});
