<#
.SYNOPSIS
  MAXCOM box: remove the installed software from this PC ("Buang MAXCOM"). Keeps the surau's data.
  Windows PowerShell 5.1, ASCII only, built-ins only.

.DESCRIPTION
  Removes the scheduled tasks, firewall rules, Start menu folder, Apps list entry, the admin-only
  firewall copy, restores the power settings, stops the processes that run from the install root (by PID,
  after showing the command line) and removes the install root.

  Kept unless asked: the data folder named in box-config.json, backups\ beside it, the root CA in
  LocalMachine\Root and its key in LocalMachine\My (a reinstall on this PC reuses them).
    -RemoveData  also removes the data folder and backups\ (needs the typed word BUANG DATA).
    -RemoveCa    also removes the root CA and its key (needs the typed word BUANG SIJIL). The thumbprint
                 is the one recorded in state\install.json at install time (an admin-only folder); a
                 certificate is removed only when its subject starts with "CN=MAXCOM Root CA". It fails,
                 and does not print success, when the private key could not be deleted.
  -ConfirmText gives the typed word(s) on the command line; without it they are asked for, and with -Yes
  but no word the request is refused and nothing is removed.

  The install root is accepted only when it holds state\install.json (written by setup) and launcher.mjs.
  Every delete goes through Remove-TreeSafe / Remove-JunctionSafe of MaxcomSetup.psm1: links are removed
  as links and never followed. The script is read whole by PowerShell before it runs, so removing its own
  folder (<root>\bin) is safe.

  Started as a normal user it asks Windows for administrator rights itself (a new window opens: allow
  it), like Pasang MAXCOM. -DryRun and -LayoutOnly never ask.

  -DryRun    prints what would go and what stays; changes nothing, needs no elevation.
  -LayoutOnly  files and junctions only, in any folder, no elevation: skips tasks, firewall, power, Start
               menu, registry, processes and certificates (it exists for tests).

  Language: -Lang ms, en or ar; when absent the "lang" saved at install time (state\install.json), else ms. The words
  OK, SET, DRYRUN, LANGKAU and GAGAL at the start of a line, the typed words BUANG DATA and BUANG SIJIL and the answer
  y are the same in every language.
  Arabic: the classic console cannot draw Arabic, so when a person runs the tool at a console, the questions, the
  confirmations and the result are shown in right-to-left windows (text from lang-ar.json beside this script; English
  when that file is missing or broken) and nothing Arabic is printed to the console. Every confirmation of the console
  run is asked in a window too, and the default answer is No. That run exits with the usual code plus 100, which
  Buang MAXCOM.cmd uses to skip its pause. A captured or redirected run, -Plain, or -Yes (a scripted removal) never
  opens a window and keeps the usual exit codes: with -Lang ar it prints the English lines.
  -ForceWindow is used only by the tool itself when it restarts as administrator.
  -PreviewWindow shows the Arabic windows with sample text and exits; it removes nothing and checks nothing.
#>
[CmdletBinding()]
param(
  [string]$InstallRoot = '',
  [switch]$RemoveData,
  [switch]$RemoveCa,
  [switch]$Yes,
  [string[]]$ConfirmText = @(),
  [switch]$LayoutOnly,
  [switch]$DryRun,
  [switch]$PauseAtEnd,
  [ValidateSet('LocalMachine', 'CurrentUser')][string]$StoreLocation = 'LocalMachine',
  [ValidateSet('ms', 'en', 'ar')][string]$Lang = '',
  [switch]$Plain,
  [switch]$ForceWindow,
  [switch]$PreviewWindow
)

$ErrorActionPreference = 'Stop'
$script:Bound = $PSBoundParameters
Import-Module -Name (Join-Path $PSScriptRoot 'MaxcomSetup.psm1') -Force

$WordData = 'BUANG DATA'
$WordCa = 'BUANG SIJIL'
$TaskNames = @('MAXCOM Kiosk', 'MAXCOM Box', 'MaxcomCertRenew', 'MAXCOM Live Firewall')
$RuleNames = @('MAXCOM Live WebRTC', 'MAXCOM Live SRT', 'MAXCOM Live RTP', 'MAXCOM Live RTMP', 'MAXCOM Box HTTPS', 'MAXCOM Box mDNS')

# ---------------------------------------------------------------------------------------------
# Messages: key -> @(Malay, English). Malay is the original text. Arabic is in lang-ar.json (same keys).
# {0}, {1} ... are filled by Get-Msg. A $null Malay entry means "same as English" (window texts, never shown in ms).
# ---------------------------------------------------------------------------------------------

$script:Msg = @{
  'pause'          = @('Tekan Enter untuk menutup', 'Press Enter to close')
  'q_quote'        = @('nilai tidak boleh mengandungi tanda petik: {0}', 'the value must not contain a quotation mark: {0}')
  'elev_note'      = @('Membuang MAX Kiosk Server memerlukan hak pentadbir. Tetingkap baharu akan dibuka; sila benarkan (Yes).', 'Removing MAX Kiosk Server needs administrator rights. A new window will open. Please allow it (Yes).')
  'elev_denied'    = @('hak pentadbir tidak diberi. Klik kanan Buang MAXCOM dan pilih Run as administrator. Tiada apa yang dibuang.', 'Administrator rights were not given. Right-click "Remove MAXCOM" and choose Run as administrator. Nothing was removed.')
  'ca_thumb_bad'   = @('cap jari sijil tidak sah', 'The certificate thumbprint is not valid.')
  'ca_not_maxcom'  = @('cap jari {0} ialah sijil ''{1}'', bukan MAXCOM Root CA: tidak dibuang', 'The thumbprint {0} belongs to the certificate ''{1}'', not to MAXCOM Root CA. It was not removed.')
  'ca_key_fail'    = @('kunci peribadi sijil root CA tidak dapat dibuang; sijil dibiarkan', 'The private key of the root CA certificate could not be removed. The certificate was left in place.')
  'ca_still'       = @('sijil {0} masih ada dalam {1}\{2} selepas dibuang', 'The certificate {0} is still in {1}\{2} after removal.')
  'not_install'    = @('{0} bukan pemasangan MAXCOM (state\install.json atau launcher.mjs tiada). Tiada apa yang dibuang.', '{0} is not a MAXCOM installation (state\install.json or launcher.mjs is missing). Nothing was removed.')
  'root_missing'   = @('folder pemasangan tiada: {0}', 'The installation folder is missing: {0}')
  'state_link'     = @('state\install.json atau launcher.mjs ialah pautan: {0}. Tiada apa yang dibuang.', 'state\install.json or launcher.mjs is a link: {0}. Nothing was removed.')
  'state_bad'      = @('state\install.json tidak sah. Tiada apa yang dibuang.', 'state\install.json is not valid. Nothing was removed.')
  'state_other'    = @('state\install.json menyebut folder lain ({0}). Tiada apa yang dibuang.', 'state\install.json names another folder ({0}). Nothing was removed.')
  'cfg_bad'        = @('box-config.json tidak sah. Tiada apa yang dibuang.', 'box-config.json is not valid. Nothing was removed.')
  'data_nested'    = @('folder data dan folder pemasangan tidak boleh berada di dalam satu sama lain. Tiada apa yang dibuang.', 'The data folder and the installation folder must not be inside each other. Nothing was removed.')
  'data_link'      = @('folder data ialah pautan: {0}. Tiada apa yang dibuang.', 'The data folder is a link: {0}. Nothing was removed.')
  'nodata_opts'    = @('box-config.json tidak menyebut folder data, -RemoveData dan -RemoveCa ditolak. Tiada apa yang dibuang.', 'box-config.json does not name a data folder, so -RemoveData and -RemoveCa are refused. Nothing was removed.')
  'data_unknown'   = @('folder data tidak diketahui.', 'The data folder is not known.')
  'data_notmaxcom' = @('{0} tidak kelihatan seperti folder data MAXCOM, tidak dibuang. Tiada apa yang dibuang.', '{0} does not look like a MAXCOM data folder. Nothing was removed.')
  'data_system'    = @('folder data ialah folder sistem ({0}), tidak dibuang. Tiada apa yang dibuang.', 'The data folder is a system folder ({0}). Nothing was removed.')
  'need_word_data' = @('-RemoveData perlukan perkataan {0} (-ConfirmText ''{0}''). Tiada apa yang dibuang.', '-RemoveData needs the word {0} (-ConfirmText ''{0}''). Nothing was removed.')
  'need_word_ca'   = @('-RemoveCa perlukan perkataan {0} (-ConfirmText ''{0}''). Tiada apa yang dibuang.', '-RemoveCa needs the word {0} (-ConfirmText ''{0}''). Nothing was removed.')
  'need_admin'     = @('perlukan Run as administrator. Tiada apa yang dibuang.', 'This needs Run as administrator. Nothing was removed.')
  'ask_word'       = @('Taip {0} untuk mengesahkan:', 'Type {0} to confirm:')
  'q_data'         = @('Buang perisian MAX Kiosk Server dari PC ini? Data surau AKAN DIBUANG. (y/t)', 'Remove the MAX Kiosk Server software from this computer? The surau data WILL BE REMOVED. (y/n)')
  'q_keep'         = @('Buang perisian MAX Kiosk Server dari PC ini? Data surau DIKEKALKAN. (y/t)', 'Remove the MAX Kiosk Server software from this computer? The surau data will be KEPT. (y/n)')
  'cancelled'      = @('Dibatalkan. Tiada apa yang dibuang.', 'Cancelled. Nothing was removed.')
  'step_ok'        = @('sudah siap', 'already in place')
  'step_set'       = @('selesai', 'done')
  'st_tasks'       = @('tugas berjadual', 'scheduled tasks')
  'd_tasks'        = @('buang tugas: {0}', 'remove the tasks: {0}')
  'st_proc'        = @('proses MAXCOM', 'MAXCOM processes')
  'd_proc'         = @('henti proses (ikut PID) yang dijalankan dari folder pemasangan, dan Edge skrin MAXCOM', 'stop the processes (by PID) that run from the installation folder, and the Edge window of the MAXCOM display')
  'proc_stop'      = @('  henti PID {0}: {1}', '  stopping process {0}: {1}')
  'proc_stop_edge' = @('  henti Edge PID {0}: {1}', '  stopping Edge process {0}: {1}')
  'st_fw'          = @('peraturan tembok api', 'firewall rules')
  'd_fw'           = @('buang peraturan: {0}', 'remove the rules: {0}')
  'st_power'       = @('tetapan kuasa', 'power settings')
  'd_power'        = @('pulihkan tetapan kuasa dari state\power-before.json', 'restore the power settings from state\power-before.json')
  'power_noscript' = @('set-box-power.ps1 tiada, tetapan kuasa tidak dipulihkan', 'set-box-power.ps1 is missing, so the power settings were not restored')
  'power_fail'     = @('set-box-power.ps1 -Restore gagal (kod {0})', 'set-box-power.ps1 -Restore failed (code {0})')
  'st_menu'        = @('menu Start dan senarai Apps', 'Start menu and Apps list')
  'd_menu'         = @('buang folder menu Start MAXCOM, entri senarai Apps dan salinan ensure-live-firewall.ps1', 'remove the MAXCOM Start menu folder, the Apps list entry and the copy of ensure-live-firewall.ps1')
  'st_apps'        = @('senarai Apps', 'Apps list')
  'apps_other'     = @('entri MAXCOM menunjuk ke pemasangan lain, tidak dibuang', 'the MAXCOM entry points to another installation, so it was not removed')
  'st_ca'          = @('sijil root CA', 'root CA certificate')
  'd_ca'           = @('buang root CA dan kuncinya (cap jari dari state\install.json; hanya sijil CN=MAXCOM Root CA*)', 'remove the root CA and its key (thumbprint from state\install.json; only certificates named CN=MAXCOM Root CA*)')
  'ca_nothumb'     = @('cap jari tidak direkodkan dan pki\root-ca.cer tiada, sijil tidak dibuang', 'the thumbprint was not recorded and pki\root-ca.cer is missing, so the certificate was not removed')
  'ca_done'        = @('  sijil dibuang: {0}, kunci dibuang: {1}', '  certificates removed: {0}, keys removed: {1}')
  'st_links'       = @('pautan', 'links')
  'd_links'        = @('buang pautan current dan node_modules\@surau\* sebagai pautan (sasaran tidak disentuh)', 'remove the links current and node_modules\@surau\* as links (their targets are not touched)')
  'link_left'      = @('current masih ada', 'current is still there')
  'st_root'        = @('folder pemasangan', 'installation folder')
  'd_root'         = @('buang {0}', 'remove {0}')
  'st_data'        = @('data surau', 'surau data')
  'd_data'         = @('buang {0} dan sandaran (perkataan {1} {2})', 'remove {0} and backups (the word {1} was {2})')
  'word_given'     = @('diberi', 'given')
  'word_not'       = @('BELUM diberi: akan ditolak', 'NOT given, so it will be refused')
  'st_backups'     = @('sandaran', 'backups')
  'backups_other'  = @('{0} mengandungi bukan salinan MAXCOM (pre-*), tidak dibuang', '{0} holds things that are not MAXCOM copies (pre-*), so it was not removed')
  'dry_done'       = @('DRYRUN selesai: tiada apa yang diubah.', 'DRYRUN finished: nothing was changed.')
  'all_done'       = @('Perisian MAX Kiosk Server telah dibuang.', 'The MAX Kiosk Server software has been removed.')
  'data_removed'   = @('DIBUANG: data surau di {0}', 'REMOVED: the surau data in {0}')
  'data_kept'      = @('KEKAL: data surau di {0}', 'KEPT: the surau data stays in {0}')
  'backups_kept'   = @('KEKAL: sandaran di {0}', 'KEPT: the backup copies stay in {0}')
  'ca_removed'     = @('DIBUANG: sijil root CA MAXCOM dan kuncinya.', 'REMOVED: the MAXCOM root CA certificate and its key.')
  'ca_kept'        = @('KEKAL: sijil root CA MAXCOM (LocalMachine\Root) dan kuncinya; pasang semula di PC ini tidak memerlukan apa-apa pada telefon.', 'KEPT: the MAXCOM root CA certificate (LocalMachine\Root) and its key. Installing again on this computer needs nothing on the phones.')
  'u_title'       = @($null, 'Remove MAXCOM')
  'ui_close'       = @($null, 'Close')
  'ui_yes'         = @($null, 'Yes, remove')
  'ui_no'          = @($null, 'No, do not remove')
  'u_ok'          = @($null, 'Confirm')
  'ui_cancel'      = @($null, 'Cancel')
  'ui_confirm'     = @($null, 'Please confirm')
  'ui_ask_data'    = @($null, 'Remove the MAX Kiosk Server software from this computer? The surau data WILL BE REMOVED.')
  'ui_ask_keep'    = @($null, 'Remove the MAX Kiosk Server software from this computer? The surau data will be KEPT.')
  'ui_done'        = @($null, 'MAXCOM has been removed.')
  'ui_dry'         = @($null, 'Dry run finished. Nothing was changed.')
  'ui_failed'      = @($null, 'MAXCOM was not removed.')
  'ui_s_ok'        = @($null, 'Already in place')
  'ui_s_set'       = @($null, 'Done')
  'ui_s_plan'      = @($null, 'Planned')
  'ui_s_skip'      = @($null, 'Skipped')
  'ui_s_fail'      = @($null, 'Failed')
}

function Get-Msg {
  param([Parameter(Mandatory, Position = 0)][string]$Key, [Parameter(ValueFromRemainingArguments = $true)][object[]]$V)
  if ($null -eq $V) { $V = @() }
  return (Get-MaxcomMessage -Table $script:Msg -Ar $script:ArData -Lang $script:RenderLang -Key $Key -Values @($V))
}

$script:WinMode = $false
$script:RenderLang = 'ms'
$script:ArData = $null
$script:UiLines = New-Object System.Collections.ArrayList
$script:IconFile = Join-Path $PSScriptRoot 'maxcom.ico'

function Out-U {
  # One output line: printed on the console, or kept for the result window (Arabic).
  # WindowText: what the window shows when it is not the console line itself (no OK, SET words there).
  param([string]$Text, [string]$Kind = 'info', [string]$Label = '', [string]$WindowText = '')
  if ($script:WinMode) {
    if ($WindowText -eq '') { $WindowText = $Text }
    [void]$script:UiLines.Add([pscustomobject]@{ Label = $Label; Kind = $Kind; Text = $WindowText })
  }
  else { Write-Host $Text }
}

function Show-Result {
  # The Arabic result window: the verdict on top, then every line collected so far.
  param([string]$HeadingKey, [string]$Kind)
  [void](Show-MaxcomArWindow -Title (Get-Msg 'u_title') -Heading (Get-Msg $HeadingKey) -Kind $Kind -Lines @($script:UiLines.ToArray()) -CloseText (Get-Msg 'ui_close') -IconPath $script:IconFile)
}

function Exit-Script([int]$Code) {
  # In the window opened by self-elevation the text must stay readable until a key is pressed.
  if ($script:WinMode) { exit ($Code + 100) }
  if ($PauseAtEnd) { try { Read-Host (Get-Msg 'pause') | Out-Null } catch { } }
  exit $Code
}

function Stop-Here([string]$Text) {
  if ($script:WinMode) {
    Out-U $Text 'fail'
    Show-Result 'ui_failed' 'fail'
  } else { Write-Host "GAGAL: $Text" }
  Exit-Script 1
}

# a stop that nobody caught: the window says so (Arabic); on the console the error stays as it always was
trap {
  if ($script:WinMode) {
    Out-U ([string]$_.Exception.Message) 'fail'
    try { Show-Result 'ui_failed' 'fail' } catch { }
    exit 101
  }
  break
}

function Write-UStep {
  # One step line, the same words as the setup steps: OK, SET, DRYRUN, LANGKAU, GAGAL stay at the start of the line.
  param([string]$Status, [string]$Name, [string]$Text = '')
  switch ($Status) {
    'OK' {
      if ($Text -eq '') { $Text = Get-Msg 'step_ok' }
      Out-U "OK $Name $Text" 'ok' (Get-Msg 'ui_s_ok') $Name
    }
    'SET' { Out-U "SET $Name`: $Text" 'ok' (Get-Msg 'ui_s_set') $Name }
    'DRYRUN' { Out-U "DRYRUN $Name`: $Text" 'info' (Get-Msg 'ui_s_plan') "${Name}: $Text" }
    'LANGKAU' { Out-U "LANGKAU $Name`: $Text" 'warn' (Get-Msg 'ui_s_skip') "${Name}: $Text" }
    'GAGAL' { Out-U "GAGAL: $Name`: $Text" 'fail' (Get-Msg 'ui_s_fail') "${Name}: $Text" }
  }
}

function Invoke-UStep {
  # Like Invoke-Step of MaxcomSetup.psm1 (the action returns $true when it changed something), with these texts.
  param([Parameter(Mandatory)][string]$Name, [Parameter(Mandatory)][scriptblock]$Action, [switch]$DryRun, [string]$Describe = '')
  if ($DryRun) { Write-UStep 'DRYRUN' $Name $Describe; return $false }
  try {
    $result = @(& $Action)
  } catch {
    Write-UStep 'GAGAL' $Name $_.Exception.Message
    throw "GAGAL: $Name"
  }
  $changed = $false
  if ($result.Count -gt 0) { $changed = [bool]$result[$result.Count - 1] }
  if ($changed) { Write-UStep 'SET' $Name (Get-Msg 'step_set') } else { Write-UStep 'OK' $Name }
  return $changed
}

function ConvertTo-QuotedArg([string]$Value) {
  if ($Value.Contains('"')) { throw (Get-Msg 'q_quote' $Value) }
  if ($Value.EndsWith('\')) { $Value = $Value + '\' }
  return ('"' + $Value + '"')
}

function Start-Elevated {
  # Same method as setup.ps1: an argument ARRAY for Start-Process, every value quoted on its own.
  $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (ConvertTo-QuotedArg $PSCommandPath))
  foreach ($k in $script:Bound.Keys) {
    if ($k -eq 'PauseAtEnd' -or $k -eq 'ForceWindow') { continue }
    $v = $script:Bound[$k]
    if ($v -is [System.Management.Automation.SwitchParameter]) { if ($v.IsPresent) { $a += "-$k" } }
    elseif ($v -is [System.Array]) {
      if ($v.Count -gt 0) { $a += "-$k"; foreach ($e in $v) { $a += (ConvertTo-QuotedArg ([string]$e)) } }
    }
    else { $a += "-$k"; $a += (ConvertTo-QuotedArg ([string]$v)) }
  }
  # the new window speaks the same language and, for Arabic, shows its windows (its console is hidden)
  if (-not $script:Bound.ContainsKey('Lang')) { $a += '-Lang'; $a += (ConvertTo-QuotedArg $script:ToolLang) }
  if ($script:WinMode) { $a += '-ForceWindow' }
  $a += '-PauseAtEnd'
  $extra = @{}
  if ($script:WinMode) { $extra['WindowStyle'] = 'Hidden' }
  else { Write-Host (Get-Msg 'elev_note') }
  try {
    $p = Start-Process -FilePath (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe') -ArgumentList $a -Verb RunAs -Wait -PassThru @extra
  } catch {
    if ($script:WinMode) {
      Out-U (Get-Msg 'elev_denied') 'fail'
      Show-Result 'ui_failed' 'fail'
      return 101
    }
    Write-Host ('GAGAL: ' + (Get-Msg 'elev_denied'))
    return 1
  }
  return [int]$p.ExitCode
}

function Remove-CertPrivateKey($Cert) {
  # Deletes the key container behind a certificate (CNG ECDSA or RSA, or a legacy CSP RSA). True when a key was deleted.
  $deleted = $false
  $ec = $null
  try { $ec = [System.Security.Cryptography.X509Certificates.ECDsaCertificateExtensions]::GetECDsaPrivateKey($Cert) } catch { $ec = $null }
  if ($ec -is [System.Security.Cryptography.ECDsaCng]) { $ec.Key.Delete(); $deleted = $true }
  if (-not $deleted) {
    $rsa = $null
    try { $rsa = [System.Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($Cert) } catch { $rsa = $null }
    if ($rsa -is [System.Security.Cryptography.RSACng]) { $rsa.Key.Delete(); $deleted = $true }
    elseif ($rsa -is [System.Security.Cryptography.RSACryptoServiceProvider]) { $rsa.PersistKeyInCsp = $false; $rsa.Clear(); $deleted = $true }
  }
  return $deleted
}

function Remove-MaxcomRootCa {
  # Removes the MAXCOM root CA (Root store) and its key (My store) by the recorded thumbprint. Everything is
  # checked before anything is removed: the certificate subject must start with "CN=MAXCOM Root CA". Throws
  # when a private key could not be deleted (the certificate is then left in place so it can be retried).
  param([Parameter(Mandatory)][string]$Thumbprint, [string]$Location = 'LocalMachine')
  if ($Thumbprint -notmatch '^[0-9A-Fa-f]{40}$') { throw (Get-Msg 'ca_thumb_bad') }
  $want = $Thumbprint.ToUpperInvariant()
  $found = @()
  foreach ($loc in @('Root', 'My')) {
    $store = New-Object System.Security.Cryptography.X509Certificates.X509Store -ArgumentList $loc, $Location
    $store.Open('ReadWrite')
    try {
      foreach ($c in @($store.Certificates | Where-Object { $_.Thumbprint -eq $want })) {
        if ($c.Subject -notlike 'CN=MAXCOM Root CA*') {
          throw (Get-Msg 'ca_not_maxcom' $Thumbprint $c.Subject)
        }
        $found += [pscustomobject]@{ Store = $loc; Cert = $c }
      }
    } finally { $store.Close() }
  }
  $removed = 0
  $keys = 0
  foreach ($f in $found) {
    if ($f.Store -eq 'My' -and $f.Cert.HasPrivateKey) {
      if (-not (Remove-CertPrivateKey $f.Cert)) { throw (Get-Msg 'ca_key_fail') }
      $keys++
    }
    $store = New-Object System.Security.Cryptography.X509Certificates.X509Store -ArgumentList $f.Store, $Location
    $store.Open('ReadWrite')
    try { $store.Remove($f.Cert); $removed++ } finally { $store.Close() }
  }
  foreach ($loc in @('Root', 'My')) {
    $store = New-Object System.Security.Cryptography.X509Certificates.X509Store -ArgumentList $loc, $Location
    $store.Open('ReadOnly')
    try {
      if (@($store.Certificates | Where-Object { $_.Thumbprint -eq $want }).Count -gt 0) {
        throw (Get-Msg 'ca_still' $Thumbprint $Location $loc)
      }
    } finally { $store.Close() }
  }
  return [pscustomobject]@{ Removed = $removed; KeysDeleted = $keys }
}

function Test-Inside([string]$Child, [string]$Parent) {
  $c = (ConvertTo-FullPath $Child).TrimEnd('\') + '\'
  $p = (ConvertTo-FullPath $Parent).TrimEnd('\') + '\'
  return $c.StartsWith($p, [System.StringComparison]::OrdinalIgnoreCase)
}

function Read-Confirm([string]$Question, [string]$WindowKey = '') {
  # Console: the question and a typed y. Arabic window: Yes / No, with No as the default answer.
  if ($script:WinMode) {
    return [bool](Show-MaxcomArWindow -Title (Get-Msg 'u_title') -Heading (Get-Msg 'ui_confirm') -Kind 'warn' -Intro (Get-Msg $WindowKey) -Mode YesNo -YesText (Get-Msg 'ui_yes') -NoText (Get-Msg 'ui_no') -IconPath $script:IconFile)
  }
  Write-Host $Question
  try { $a = Read-Host } catch { return $false }
  return ([string]$a -ceq 'y')
}

function Read-Word([string]$Word) {
  # The word is given with -ConfirmText, or typed. Case-sensitive; no partial match.
  foreach ($w in $ConfirmText) { if ([string]$w -ceq $Word) { return $true } }
  if ($Yes -or $DryRun) { return $false }
  if ($script:WinMode) {
    return [bool](Show-MaxcomArWindow -Title (Get-Msg 'u_title') -Heading (Get-Msg 'ui_confirm') -Kind 'warn' -Intro (Get-Msg 'ask_word' $Word) -Mode Word -Word $Word -OkText (Get-Msg 'u_ok') -NoText (Get-Msg 'ui_cancel') -IconPath $script:IconFile)
  }
  Write-Host (Get-Msg 'ask_word' $Word)
  try { $a = Read-Host } catch { return $false }
  return ([string]$a -ceq $Word)
}

# --- leave the folder we may be started from, so it can be removed ---------------------------------
try {
  Set-Location -LiteralPath $env:TEMP
  [System.Environment]::CurrentDirectory = $env:TEMP
} catch { }

# --- language: -Lang, else the one saved at install time, else ms. A window only for a person at a console (ar).
if ($InstallRoot -eq '') { $InstallRoot = Join-Path $env:ProgramFiles 'MAXCOM' }
$script:ToolLang = Resolve-MaxcomToolLang $Lang $InstallRoot
if ($PreviewWindow -and $Lang -eq '') { $script:ToolLang = 'ar' }
$script:WinMode = ($script:ToolLang -eq 'ar' -and -not $Plain -and -not $Yes -and ($ForceWindow -or (Test-MaxcomInteractive)))
if ($PreviewWindow) { $script:ToolLang = 'ar'; $script:WinMode = $true }
$script:RenderLang = $script:ToolLang
if ($script:ToolLang -eq 'ar' -and -not $script:WinMode) { $script:RenderLang = 'en' }
if ($script:RenderLang -eq 'ar') { $script:ArData = Import-MaxcomArData @($PSScriptRoot) }

if ($PreviewWindow) {
  # Sample windows for looking at them and proofreading the Arabic text. Nothing is checked or removed.
  [void](Read-Confirm '' 'ui_ask_keep')
  [void](Show-MaxcomArWindow -Title (Get-Msg 'u_title') -Heading (Get-Msg 'ui_confirm') -Kind 'warn' -Intro (Get-Msg 'ask_word' $WordData) -Mode Word -Word $WordData -OkText (Get-Msg 'u_ok') -NoText (Get-Msg 'ui_cancel') -IconPath $script:IconFile)
  Write-UStep 'SET' (Get-Msg 'st_tasks') (Get-Msg 'step_set')
  Write-UStep 'OK' (Get-Msg 'st_proc')
  Write-UStep 'SET' (Get-Msg 'st_fw') (Get-Msg 'step_set')
  Write-UStep 'LANGKAU' (Get-Msg 'st_apps') (Get-Msg 'apps_other')
  Write-UStep 'SET' (Get-Msg 'st_root') (Get-Msg 'step_set')
  Out-U (Get-Msg 'data_kept' 'C:\ProgramData\MAXCOM\data') 'info'
  Out-U (Get-Msg 'backups_kept' 'C:\ProgramData\MAXCOM\backups') 'info'
  Out-U (Get-Msg 'ca_kept') 'info'
  Show-Result 'ui_done' 'ok'
  exit 0
}

# --- 0. check everything before anything is changed ------------------------------------------------
$relaxed = ($LayoutOnly -or $DryRun)
try {
  $rootProblems = @(Get-InstallRootProblem $InstallRoot -AllowUserProfile:$relaxed)
} catch { Stop-Here $_.Exception.Message }
if ($rootProblems.Count -gt 0) { Stop-Here ($rootProblems -join '; ') }
$root = ConvertTo-FullPath $InstallRoot

if (-not (Test-Path -LiteralPath $root -PathType Container)) { Stop-Here (Get-Msg 'root_missing' $root) }
$stateDir = Join-Path $root 'state'
$stateFile = Join-Path $stateDir 'install.json'
$launcher = Join-Path $root 'launcher.mjs'
if (-not (Test-Path -LiteralPath $stateFile -PathType Leaf) -or -not (Test-Path -LiteralPath $launcher -PathType Leaf)) {
  Stop-Here (Get-Msg 'not_install' $root)
}
if ((Test-IsReparsePoint $stateDir) -or (Test-IsReparsePoint $stateFile) -or (Test-IsReparsePoint $launcher)) {
  Stop-Here (Get-Msg 'state_link' $root)
}
try {
  $state = [string](Get-Content -LiteralPath $stateFile -Raw -Encoding UTF8) | ConvertFrom-Json
} catch { Stop-Here (Get-Msg 'state_bad') }
if ($null -eq $state -or $null -eq $state.v) { Stop-Here (Get-Msg 'state_bad') }
if ($null -ne $state.installRoot -and [string]$state.installRoot -ne '') {
  try { $recorded = ConvertTo-FullPath ([string]$state.installRoot) } catch { $recorded = '' }
  if ($recorded -ne '' -and -not $recorded.Equals($root, [System.StringComparison]::OrdinalIgnoreCase)) {
    Stop-Here (Get-Msg 'state_other' $recorded)
  }
}

# data folder: the one named in box-config.json
$cfgFile = Join-Path $root 'box-config.json'
$dataDir = ''
if (Test-Path -LiteralPath $cfgFile -PathType Leaf) {
  try {
    $cfg = [string](Get-Content -LiteralPath $cfgFile -Raw -Encoding UTF8) | ConvertFrom-Json
    if ($null -ne $cfg.dataDir) { $dataDir = [string]$cfg.dataDir }
  } catch { Stop-Here (Get-Msg 'cfg_bad') }
}
$paths = $null
if ($dataDir -ne '') {
  try { $paths = Get-MaxcomPaths -InstallRoot $root -DataDir $dataDir } catch { Stop-Here $_.Exception.Message }
  if ((Test-Inside $paths.DataDir $root) -or (Test-Inside $root $paths.DataDir)) {
    Stop-Here (Get-Msg 'data_nested')
  }
  if (Test-IsReparsePoint $paths.DataDir) { Stop-Here (Get-Msg 'data_link' $paths.DataDir) }
} else {
  $paths = Get-MaxcomPaths -InstallRoot $root
  if ($RemoveData -or $RemoveCa) { Stop-Here (Get-Msg 'nodata_opts') }
}
$data = $paths.DataDir

# what the data options are allowed to touch
$backupsOk = $false
if ($RemoveData) {
  if ($dataDir -eq '') { Stop-Here (Get-Msg 'data_unknown') }
  $markers = @('surau.db', 'pki', 'secret', 'logs', 'assets')
  $hasMarker = $false
  foreach ($m in $markers) { if (Test-Path -LiteralPath (Join-Path $data $m)) { $hasMarker = $true } }
  if ((Test-Path -LiteralPath $data) -and -not $hasMarker) {
    Stop-Here (Get-Msg 'data_notmaxcom' $data)
  }
  $protected = @($env:SystemRoot, $env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:ProgramData, $env:SystemDrive + '\Users', $env:USERPROFILE)
  foreach ($pr in $protected) {
    if ($pr -and $data.TrimEnd('\').Equals($pr.TrimEnd('\'), [System.StringComparison]::OrdinalIgnoreCase)) {
      Stop-Here (Get-Msg 'data_system' $data)
    }
  }
  $backupsOk = $true
  if (Test-Path -LiteralPath $paths.Backups) {
    if ((Test-IsReparsePoint $paths.Backups) -or (Test-Inside $paths.Backups $root) -or (Test-Inside $root $paths.Backups)) { $backupsOk = $false }
    else {
      foreach ($c in [System.IO.Directory]::GetFileSystemEntries($paths.Backups)) {
        if ((Split-Path -Leaf $c) -notmatch '^pre-') { $backupsOk = $false }
      }
    }
  }
}

# administrator rights: ask for them now (before any question), like setup.ps1
if (-not $DryRun -and -not $LayoutOnly -and -not (Test-MaxcomElevated)) {
  $code = Start-Elevated
  exit $code
}

# typed words and the one question
$haveData = $true
$haveCa = $true
if ($RemoveData) { $haveData = (Read-Word $WordData) }
if ($RemoveCa) { $haveCa = (Read-Word $WordCa) }
if (-not $DryRun) {
  if ($RemoveData -and -not $haveData) { Stop-Here (Get-Msg 'need_word_data' $WordData) }
  if ($RemoveCa -and -not $haveCa) { Stop-Here (Get-Msg 'need_word_ca' $WordCa) }
  if (-not $LayoutOnly -and -not (Test-MaxcomElevated)) { Stop-Here (Get-Msg 'need_admin') }
  if (-not $Yes) {
    if ($RemoveData) { $q = Get-Msg 'q_data'; $qw = 'ui_ask_data' }
    else { $q = Get-Msg 'q_keep'; $qw = 'ui_ask_keep' }
    if (-not (Read-Confirm $q $qw)) {
      if (-not $script:WinMode) { Write-Host (Get-Msg 'cancelled') }
      Exit-Script 2
    }
  }
}

# --- 1. the steps ----------------------------------------------------------------------------------
function Get-RootProcesses {
  # Processes whose program file lives inside the install root. Never by name.
  $found = @()
  foreach ($p in @(Get-CimInstance -ClassName Win32_Process -ErrorAction SilentlyContinue)) {
    if ($null -eq $p.ExecutablePath -or $p.ExecutablePath -eq '') { continue }
    if ($p.ProcessId -eq $PID) { continue }
    if (Test-Inside $p.ExecutablePath $root) { $found += $p }
  }
  return $found
}

if (-not $LayoutOnly) {
  Invoke-UStep -Name (Get-Msg 'st_tasks') -DryRun:$DryRun -Describe (Get-Msg 'd_tasks' ($TaskNames -join ', ')) -Action {
    $changed = $false
    foreach ($n in $TaskNames) {
      $t = Get-ScheduledTask -TaskName $n -ErrorAction SilentlyContinue | Where-Object { $_.TaskPath -eq '\' }
      if ($null -eq $t) { continue }
      try { Stop-ScheduledTask -TaskName $n -ErrorAction SilentlyContinue } catch { }
      Unregister-ScheduledTask -TaskName $n -Confirm:$false
      $changed = $true
    }
    $changed
  } | Out-Null

  Invoke-UStep -Name (Get-Msg 'st_proc') -DryRun:$DryRun -Describe (Get-Msg 'd_proc') -Action {
    $changed = $false
    foreach ($p in (Get-RootProcesses)) {
      Out-U (Get-Msg 'proc_stop' $p.ProcessId $p.CommandLine)
      Stop-Process -Id ([int]$p.ProcessId) -Force
      $changed = $true
    }
    foreach ($p in @(Get-CimInstance -ClassName Win32_Process -Filter "Name = 'msedge.exe'" -ErrorAction SilentlyContinue)) {
      $cl = [string]$p.CommandLine
      if ($cl.IndexOf('\MAXCOM\kiosk-profile', [System.StringComparison]::OrdinalIgnoreCase) -lt 0) { continue }
      Out-U (Get-Msg 'proc_stop_edge' $p.ProcessId $cl)
      Stop-Process -Id ([int]$p.ProcessId) -Force
      $changed = $true
    }
    if ($changed) { Start-Sleep -Seconds 2 }
    $changed
  } | Out-Null

  Invoke-UStep -Name (Get-Msg 'st_fw') -DryRun:$DryRun -Describe (Get-Msg 'd_fw' ($RuleNames -join ', ')) -Action {
    $changed = $false
    foreach ($n in $RuleNames) {
      $rules = @(Get-NetFirewallRule -DisplayName $n -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -ceq $n })
      foreach ($r in $rules) { Remove-NetFirewallRule -Name $r.Name; $changed = $true }
    }
    $changed
  } | Out-Null

  Invoke-UStep -Name (Get-Msg 'st_power') -DryRun:$DryRun -Describe (Get-Msg 'd_power') -Action {
    if (-not (Test-Path -LiteralPath $paths.PowerBefore -PathType Leaf)) { return $false }
    $script = $null
    foreach ($d in @($PSScriptRoot, (Join-Path $root 'bin'))) {
      $c = Join-Path $d 'set-box-power.ps1'
      if (Test-Path -LiteralPath $c -PathType Leaf) { $script = $c; break }
    }
    if ($null -eq $script) { Write-UStep 'LANGKAU' (Get-Msg 'st_power') (Get-Msg 'power_noscript'); return $false }
    $ps = Join-Path $PSHOME 'powershell.exe'
    & $ps -NoProfile -ExecutionPolicy Bypass -File $script -Restore -StateFile $paths.PowerBefore
    # a deleted plan or a damaged power-before.json must not stop the removal half way (tasks gone, files kept)
    if ($LASTEXITCODE -ne 0) { Write-UStep 'LANGKAU' (Get-Msg 'st_power') (Get-Msg 'power_fail' $LASTEXITCODE); return $false }
    $true
  } | Out-Null

  Invoke-UStep -Name (Get-Msg 'st_menu') -DryRun:$DryRun -Describe (Get-Msg 'd_menu') -Action {
    $changed = $false
    $sm = $paths.StartMenu
    if ((Split-Path -Leaf $sm) -ceq 'MAXCOM' -and (Test-Path -LiteralPath $sm)) {
      if (Remove-TreeSafe $sm -Under (Split-Path -Parent $sm)) { $changed = $true }
    }
    $key = $paths.UninstallKey
    if (Test-Path -LiteralPath $key) {
      $us = [string](Get-ItemProperty -LiteralPath $key -Name UninstallString -ErrorAction SilentlyContinue).UninstallString
      if ($us.IndexOf($root, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
        [Microsoft.Win32.Registry]::LocalMachine.DeleteSubKey('Software\Microsoft\Windows\CurrentVersion\Uninstall\MAXCOM', $false)
        $changed = $true
      } else {
        Write-UStep 'LANGKAU' (Get-Msg 'st_apps') (Get-Msg 'apps_other')
      }
    }
    $home1 = Join-Path $env:ProgramData 'MAXCOM'
    $fw = Join-Path $home1 'ensure-live-firewall.ps1'
    if (Test-Path -LiteralPath $fw) { if (Remove-TreeSafe $fw -Under $home1) { $changed = $true } }
    $changed
  } | Out-Null

  if ($RemoveCa) {
    Invoke-UStep -Name (Get-Msg 'st_ca') -DryRun:$DryRun -Describe (Get-Msg 'd_ca') -Action {
      # the thumbprint recorded by setup in state\install.json (admin-only folder); never read from the data folder
      $thumb = ''
      if ($null -ne $state.rootThumbprint) { $thumb = ([string]$state.rootThumbprint).Trim() }
      if ($thumb -eq '') {
        # installed before the thumbprint was recorded: the root certificate file; the subject check in the store still decides
        $cer = Join-Path $paths.Pki 'root-ca.cer'
        if (-not (Test-Path -LiteralPath $cer -PathType Leaf)) {
          Write-UStep 'LANGKAU' (Get-Msg 'st_ca') (Get-Msg 'ca_nothumb')
          return $false
        }
        $thumb = (New-Object System.Security.Cryptography.X509Certificates.X509Certificate2 -ArgumentList $cer).Thumbprint
      }
      $r = Remove-MaxcomRootCa -Thumbprint $thumb -Location $StoreLocation
      Out-U (Get-Msg 'ca_done' $r.Removed $r.KeysDeleted)
      ($r.Removed -gt 0)
    } | Out-Null
  }
}

# links first, checked gone; then the tree
Invoke-UStep -Name (Get-Msg 'st_links') -DryRun:$DryRun -Describe (Get-Msg 'd_links') -Action {
  $changed = $false
  $cur = $paths.Current
  if ((Test-Path -LiteralPath $cur) -or (Test-IsReparsePoint $cur)) {
    if (Test-IsReparsePoint $cur) { if (Remove-JunctionSafe $cur) { $changed = $true } }
  }
  if (Test-Path -LiteralPath $paths.Releases -PathType Container) {
    foreach ($rel in [System.IO.Directory]::GetDirectories($paths.Releases)) {
      if (Test-IsReparsePoint $rel) { if (Remove-JunctionSafe $rel) { $changed = $true }; continue }
      $scope = Join-Path $rel 'node_modules\@surau'
      if (Test-Path -LiteralPath $scope -PathType Container) {
        if (Test-IsReparsePoint $scope) { if (Remove-JunctionSafe $scope) { $changed = $true }; continue }
        foreach ($l in [System.IO.Directory]::GetFileSystemEntries($scope)) {
          if (Test-IsReparsePoint $l) { if (Remove-JunctionSafe $l) { $changed = $true } }
        }
      }
    }
  }
  if (Test-IsReparsePoint $paths.Current) { throw (Get-Msg 'link_left') }
  $changed
} | Out-Null

Invoke-UStep -Name (Get-Msg 'st_root') -DryRun:$DryRun -Describe (Get-Msg 'd_root' $root) -Action {
  [bool](Remove-TreeSafe $root -Under $root)
} | Out-Null

if ($RemoveData) {
  Invoke-UStep -Name (Get-Msg 'st_data') -DryRun:$DryRun -Describe (Get-Msg 'd_data' $data $WordData $(if ($haveData) { Get-Msg 'word_given' } else { Get-Msg 'word_not' })) -Action {
    $changed = $false
    if (Test-Path -LiteralPath $data) { if (Remove-TreeSafe $data -Under $paths.MaxcomHome) { $changed = $true } }
    if ($backupsOk) {
      if (Test-Path -LiteralPath $paths.Backups) { if (Remove-TreeSafe $paths.Backups -Under $paths.MaxcomHome) { $changed = $true } }
    } else {
      Write-UStep 'LANGKAU' (Get-Msg 'st_backups') (Get-Msg 'backups_other' $paths.Backups)
    }
    $changed
  } | Out-Null
}

# --- 2. what stays ---------------------------------------------------------------------------------
if ($DryRun) { Out-U (Get-Msg 'dry_done') }
else { Out-U (Get-Msg 'all_done') 'ok' }
if ($dataDir -ne '') {
  if ($RemoveData) {
    Out-U (Get-Msg 'data_removed' $data)
  } else {
    Out-U (Get-Msg 'data_kept' $data)
    Out-U (Get-Msg 'backups_kept' $paths.Backups)
  }
}
if (-not $LayoutOnly) {
  if ($RemoveCa) { Out-U (Get-Msg 'ca_removed') }
  else { Out-U (Get-Msg 'ca_kept') }
}
if ($script:WinMode) {
  if ($DryRun) { Show-Result 'ui_dry' 'info' } else { Show-Result 'ui_done' 'ok' }
}
Exit-Script 0
