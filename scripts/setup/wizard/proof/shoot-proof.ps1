<#
.SYNOPSIS
  UI proof only: walks the pages of a /DUiProof=1 build of maxcom-setup.iss and saves a PNG of every page.
  Windows PowerShell 5.1, run NON-elevated. Nothing is installed: the proof exe runs a stub script.
.PARAMETER Exe         The proof exe (compiled with /DUiProof=1).
.PARAMETER OutDir      Where the PNG files go.
.PARAMETER Lang        en, ms or ar.
.PARAMETER Case        ok, warn, fail or update (passed as /PROOF=).
.PARAMETER Kiosk       Optional /KIOSK= value (tiada shows the server-only finish page).
.PARAMETER Choose      khas or kongsi: the answer picked on the question page.
.PARAMETER Change      Update case: tick "Change how this computer is used" and show the question.
.PARAMETER LangDialog  Start without /LANG= and capture the language dialog first.
.PARAMETER Tag         Extra text in the file names.
#>
param(
  [Parameter(Mandatory)][string]$Exe,
  [Parameter(Mandatory)][string]$OutDir,
  [ValidateSet('en', 'ms', 'ar')][string]$Lang = 'en',
  [ValidateSet('ok', 'warn', 'fail', 'update')][string]$Case = 'ok',
  [string]$Kiosk = '',
  [ValidateSet('khas', 'kongsi')][string]$Choose = 'khas',
  [switch]$Change,
  [switch]$LangDialog,
  [switch]$NoDetails,
  [string]$Tag = ''
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class W32 {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern IntPtr FindWindow(string cls, string title);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint flags);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr p, EnumProc f, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr l);
  public static int VisibleConsoles() {
    int n = 0;
    EnumWindows((h, l) => {
      if (IsWindowVisible(h)) { var c = Cls(h); if (c == "ConsoleWindowClass" || c == "CASCADIA_HOSTING_WINDOW_CLASS") n++; }
      return true;
    }, IntPtr.Zero);
    return n;
  }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  public static List<IntPtr> Children(IntPtr p) {
    var list = new List<IntPtr>();
    EnumChildWindows(p, (h, l) => { list.Add(h); return true; }, IntPtr.Zero);
    return list;
  }
  public static string Cls(IntPtr h) { var s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
  public static string Text(IntPtr h) { var s = new StringBuilder(1024); GetWindowText(h, s, 1024); return s.ToString(); }
}
'@
[void][W32]::SetProcessDPIAware()
New-Item -ItemType Directory -Force $OutDir | Out-Null

function Get-Caption([string]$file, [string]$key) {
  $line = Get-Content -LiteralPath $file -Encoding UTF8 | Where-Object { $_ -like "$key=*" } | Select-Object -Last 1
  if (-not $line) { return $null }
  return ($line.Substring($key.Length + 1) -replace '[&<>]', '').Trim()
}
$innoDir = Join-Path $env:LOCALAPPDATA 'Programs\Inno Setup 6'
$langDir = Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'lang'
$base = @{ en = (Join-Path $innoDir 'Default.isl'); ms = (Join-Path $innoDir 'Default.isl'); ar = (Join-Path $innoDir 'Languages\Arabic.isl') }
$forward = @()
foreach ($l in 'en', 'ms', 'ar') {
  foreach ($k in 'ButtonNext', 'ButtonInstall', 'ButtonFinish', 'ButtonOK') {
    foreach ($f in @($base[$l], (Join-Path $langDir "$l.isl"))) { $c = Get-Caption $f $k; if ($c) { $forward += $c } }
  }
  $c = Get-Caption (Join-Path $langDir "$l.isl") 'ButtonUpdate'; if ($c) { $forward += $c }
}
$forward = @($forward | Select-Object -Unique)

function Find-Top([string]$cls, [int]$timeoutMs = 90000) {
  $t = 0
  while ($t -lt $timeoutMs) {
    $h = [W32]::FindWindow($cls, [NullString]::Value)
    if ($h -ne [IntPtr]::Zero -and [W32]::IsWindowVisible($h)) { return $h }
    Start-Sleep -Milliseconds 250; $t += 250
  }
  throw "window $cls not found"
}

function Save-Shot([IntPtr]$h, [string]$name) {
  Start-Sleep -Milliseconds 400
  $r = New-Object W32+RECT
  [void][W32]::GetWindowRect($h, [ref]$r)
  $w = $r.R - $r.L; $hh = $r.B - $r.T
  $bmp = New-Object System.Drawing.Bitmap $w, $hh
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $hdc = $g.GetHdc()
  [void][W32]::PrintWindow($h, $hdc, 2)
  $g.ReleaseHdc($hdc); $g.Dispose()
  $file = Join-Path $OutDir ("$Lang-$name.png")
  $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
  Write-Host "shot $file"
}

function Get-Kids([IntPtr]$h, [string]$cls) {
  return @([W32]::Children($h) | Where-Object { [W32]::Cls($_) -eq $cls -and [W32]::IsWindowVisible($_) })
}
function Get-TopOf([IntPtr]$h) { $r = New-Object W32+RECT; [void][W32]::GetWindowRect($h, [ref]$r); return $r.T }
# Posted, not sent: a click on Install runs the whole install inside the click handler.
function Send-Click([IntPtr]$h) { [void][W32]::PostMessage($h, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero) }

function Invoke-Forward([IntPtr]$h) {
  foreach ($b in (Get-Kids $h 'TNewButton')) {
    $n = ([W32]::Text($b) -replace '[&<>]', '').Trim()
    if ([W32]::IsWindowEnabled($b) -and ($forward -contains $n)) { Send-Click $b; return $n }
  }
  throw "no forward button (seen: $((Get-Kids $h 'TNewButton' | ForEach-Object { [W32]::Text($_) }) -join ' | '))"
}

function Send-LinkClick([IntPtr]$h) {
  $l = Get-Kids $h 'SysLink' | Select-Object -First 1
  if (-not $l) { $l = Get-Kids $h 'TNewLinkLabel' | Select-Object -First 1 }
  if (-not $l) { return $false }
  # a left click at the start of the link text (the right end when the page is right to left)
  $r = New-Object W32+RECT; [void][W32]::GetWindowRect($l, [ref]$r)
  $x = 6; if ($Lang -eq 'ar') { $x = $r.R - $r.L - 6 }
  $lp = [IntPtr](($x -band 0xFFFF) -bor (8 -shl 16))
  [void][W32]::PostMessage($l, 0x0201, [IntPtr]1, $lp)   # WM_LBUTTONDOWN
  [void][W32]::PostMessage($l, 0x0202, [IntPtr]::Zero, $lp)   # WM_LBUTTONUP
  return $true
}

$args1 = @("/PROOF=$Case")
if (-not $LangDialog) { $args1 += "/LANG=$Lang" }
if ($Kiosk -ne '') { $args1 += "/KIOSK=$Kiosk" }
$consolesBefore = [W32]::VisibleConsoles()
$p = Start-Process -FilePath $Exe -ArgumentList $args1 -PassThru
$pre = "$Case$Tag"
if ($LangDialog) {
  $hl = Find-Top 'TSelectLanguageForm'
  Save-Shot $hl 'b1-language'
  [void](Invoke-Forward $hl)
}
$h = Find-Top 'TWizardForm'
Save-Shot $h "$pre-1-welcome"
if ($Change) {
  $cb = Get-Kids $h 'TNewCheckBox' | Select-Object -First 1
  Send-Click $cb
  Save-Shot $h "$pre-1b-welcome-change"
}
[void](Invoke-Forward $h)
Start-Sleep -Milliseconds 700
$radios = @(Get-Kids $h 'TNewRadioButton' | Sort-Object { Get-TopOf $_ })
if ($radios.Count -ge 2) {
  if ($Choose -eq 'kongsi') { Send-Click $radios[1] }
  Save-Shot $h "$pre-2-question-$Choose"
  [void](Invoke-Forward $h)
}
Start-Sleep -Milliseconds 2600
Save-Shot $h "$pre-3-installing"
Write-Host "console windows during the run: $([W32]::VisibleConsoles()) (before the run: $consolesBefore)"
if (-not $NoDetails) {
  if (Send-LinkClick $h) {
    Start-Sleep -Milliseconds 3000
    Save-Shot $h "$pre-4-details"
    [void](Send-LinkClick $h)
    Start-Sleep -Milliseconds 2000
    Save-Shot $h "$pre-5-installing-later"
  }
}
# the finish page: no Back or Cancel button left, only the forward one (and the footer buttons of ours)
$t = 0
while ($t -lt 90000) {
  $names = @(Get-Kids $h 'TNewButton' | Where-Object { [W32]::IsWindowEnabled($_) } | ForEach-Object { ([W32]::Text($_) -replace '[&<>]', '').Trim() })
  $fin = @($names | Where-Object { $forward -contains $_ })
  if ($fin.Count -ge 1 -and $names.Count -le 2) { break }
  Start-Sleep -Milliseconds 500; $t += 500
}
Start-Sleep -Milliseconds 500
Save-Shot $h "$pre-6-finish"
# failure page: open the in-wizard log viewer, capture it, close it with its own button
$logCaption = Get-Caption (Join-Path $langDir "$Lang.isl") 'LogButton'
$lb = Get-Kids $h 'TNewButton' | Where-Object { ([W32]::Text($_) -replace '[&<>]', '').Trim() -eq $logCaption } | Select-Object -First 1
if ($lb) {
  Send-Click $lb
  $hv = Find-Top 'TSetupForm' 15000
  Save-Shot $hv "$pre-7-log-viewer"
  $cl = Get-Kids $hv 'TNewButton' | Select-Object -First 1
  Send-Click $cl
  Start-Sleep -Milliseconds 800
}
foreach ($cb in (Get-Kids $h 'TNewCheckBox')) {
  if ([int][W32]::SendMessage($cb, 0x00F0, [IntPtr]::Zero, [IntPtr]::Zero) -eq 1) { Send-Click $cb }   # BM_GETCHECK: untick
}
[void](Invoke-Forward $h)
[void]$p.WaitForExit(20000)
Write-Host "exit $($p.ExitCode)"
