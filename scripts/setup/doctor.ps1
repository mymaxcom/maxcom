<#
.SYNOPSIS
  Semak MAXCOM: read-only health check of an installed MAXCOM box on Windows.
  Windows PowerShell 5.1, built-ins only, ASCII only. It never changes anything and never prints a secret.

.DESCRIPTION
  One line per check: "OK <id> <text>", "GAGAL: <id>: <text>" or "LANGKAU <id>: <text>".
  Exit code 0 only when every check that could run passed.
  Checks that need an administrator window (tasks, the box account, the folder rights, the log lines) say
  "LANGKAU: perlukan Run as administrator" when the window is not elevated.

  Language: -Lang ms, en or ar; when absent the "lang" saved at install time (state\install.json), else ms. The three
  words OK, GAGAL and LANGKAU and the check ids are the same in every language (other tools read them).
  Arabic: the classic console cannot draw Arabic, so when a person runs the tool at a console it shows the result in a
  right-to-left window (text from lang-ar.json beside this script; English when that file is missing or broken) and
  prints nothing Arabic to the console. That run exits with the usual code plus 100 (100 = well, 101 = failed), which
  Semak MAXCOM.cmd uses to skip its pause. A captured or redirected run, -Plain or -Json never opens a window: with
  -Lang ar it prints the English lines.

  Check ids: health_http, theme, health_https, release, cert_days, fw_webrtc, fw_srt, fw_rtmp, fw_https, tools, task_box,
  task_renew, task_firewall, task_kiosk, box_account, acl_data, acl_root, disk, log_warnings, box_id, capability.

  The check capability prints the Box level (Asas, Kod semula or Dua gambar), then the reasons, when it was measured and the trial
  numbers, as the command clicapability.ts --show gives them. It only reads the stored result (never starts a trial, 15 s at
  most) and is never a failure: a missing or failing command is one LANGKAU line.

.PARAMETER InstallRoot        Install root (default: the folder above this script when it lives in bin, else C:\Program Files\MAXCOM).
.PARAMETER Wait               Seconds to keep retrying the two health checks (the box may still be starting).
.PARAMETER Json               Print one JSON object { ok, checks: [{ id, state, text }] } and nothing else.
.PARAMETER ExpectBoxId        16 hex: the box id must equal sha256(secret\box.key), first 16 hex (checked after a migration).
.PARAMETER SkipSystemChecks   Skip everything that needs the complete install (HTTPS, certificate, firewall, tools,
                              tasks, rights, disk, logs). For tests and a layout-only install.
.PARAMETER Lang               ms, en or ar (see above).
.PARAMETER Plain              Console lines only, never a window (with ar: English lines).
.PARAMETER PreviewWindow      Show the Arabic window with sample lines and exit. Runs no check and changes nothing.
#>
[CmdletBinding()]
param(
  [string]$InstallRoot = '',
  [ValidateRange(0, 3600)][int]$Wait = 0,
  [switch]$Json,
  [ValidatePattern('^[0-9a-f]{16}$')][string]$ExpectBoxId = '',
  [switch]$SkipSystemChecks,
  [ValidateSet('ms', 'en', 'ar')][string]$Lang = '',
  [switch]$Plain,
  [switch]$PreviewWindow
)

$ErrorActionPreference = 'Stop'
Import-Module -Name (Join-Path $PSScriptRoot 'MaxcomSetup.psm1') -Global -Force -DisableNameChecking

$script:Checks = New-Object System.Collections.ArrayList
$script:SidSystem = 'S-1-5-18'
$script:SidAdmins = 'S-1-5-32-544'
$script:SidService = 'S-1-5-19'

# ---------------------------------------------------------------------------------------------
# Messages: key -> @(Malay, English). Malay is the original text. Arabic is in lang-ar.json (same keys).
# {0}, {1} ... are filled by Get-Msg. A $null Malay entry means "same as English" (window texts, never shown in ms).
# ---------------------------------------------------------------------------------------------

$script:Msg = @{
  'run_error'      = @('semakan tidak dapat dijalankan: {0}', 'The check could not run: {0}')
  'waiting'        = @('Menunggu MAXCOM menjawab (paling lama {0} saat)...', 'Waiting for MAXCOM to answer (up to {0} seconds)...')
  'sys_skip'       = @('dilangkau (-SkipSystemChecks)', 'skipped (-SkipSystemChecks)')
  'admin_skip'     = @('perlukan Run as administrator', 'needs Run as administrator')
  'fw_none'        = @('peraturan {0} tiada', 'The firewall rule {0} is missing.')
  'fw_count'       = @('peraturan {0} mesti tepat satu (ada {1})', 'There must be exactly one firewall rule {0}, but there are {1}.')
  'fw_off'         = @('peraturan {0} tidak dihidupkan', 'The firewall rule {0} is turned off.')
  'fw_dir'         = @('peraturan {0} bukan peraturan masuk', 'The firewall rule {0} is not an inbound rule.')
  'fw_action'      = @('peraturan {0} bukan Allow', 'The firewall rule {0} does not allow traffic.')
  'fw_profile'     = @('peraturan {0} tidak meliputi semua profil rangkaian', 'The firewall rule {0} does not cover every network profile.')
  'fw_portfilter'  = @('peraturan {0} tidak mempunyai tepat satu penapis port', 'The firewall rule {0} must have exactly one port filter.')
  'fw_proto'       = @('peraturan {0} bukan protokol {1}', 'The firewall rule {0} is not for the protocol {1}.')
  'fw_port'        = @('peraturan {0} bukan untuk port {1}', 'The firewall rule {0} is not for port {1}.')
  'fw_subnet'      = @('peraturan {0} tidak terhad kepada LocalSubnet', 'The firewall rule {0} is not limited to the local network (LocalSubnet).')
  'fw_prog'        = @('peraturan {0} tidak terikat kepada {1}', 'The firewall rule {0} is not tied to {1}.')
  'fw_open'        = @('tembok api: {0} {1} dibuka untuk subnet setempat', 'Firewall: {0} {1} is open for the local network.')
  'fw_rtmp_note'   = @('nota: peraturan tembok api MAXCOM Live RTMP (TCP 1935) tiada. Ia hanya perlu untuk sumber video RTMP. Jalankan Pasang MAXCOM sekali lagi.', 'Note: the firewall rule MAXCOM Live RTMP (TCP 1935) is missing. It is only needed for an RTMP video source. Run the MAXCOM installer again.')
  'task_none'      = @('tugas {0} tiada', 'The scheduled task {0} is missing.')
  'task_off'       = @('tugas {0} dimatikan', 'The scheduled task {0} is turned off.')
  'task_user'      = @('tugas {0} berjalan sebagai {1}, bukan akaun yang dijangka', 'The scheduled task {0} runs as {1}, not as the expected account.')
  'task_result'    = @('tugas {0}: keputusan terakhir 0x{1:X}', 'The scheduled task {0} ended with the code 0x{1:X} last time.')
  'task_ok_as'     = @('tugas {0} ada, sebagai {1}', 'The scheduled task {0} exists and runs as {1}.')
  'copy_none'      = @('salinan {0} tiada', 'The copy {0} is missing.')
  'hh_ok'          = @('MAXCOM menjawab di {0} (versi {1})', 'MAXCOM answers at {0} (version {1}).')
  'port_notok'     = @('MAXCOM menjawab di port {0} tetapi tidak melaporkan ok', 'MAXCOM answers on port {0} but does not report that it is healthy.')
  'hh_down'        = @('MAXCOM tidak menjawab di {0} : {1}', 'MAXCOM does not answer at {0} : {1}')
  'no_answer'      = @('MAXCOM tidak menjawab (lihat health_http)', 'MAXCOM does not answer (see health_http).')
  'theme_none'     = @('tema paparan: tiada laporan', 'Display theme: no report.')
  'theme_bad'      = @('Tema tidak sah: TV memakai tema asas. Buka aplikasi MAX Admin Client, Tetapan, Templat paparan.', 'The theme is not valid, so the TV uses the basic theme. Open the MAX Admin Client app, then Settings, then Display templates.')
  'theme_ok'       = @('tema paparan sah', 'The display theme is valid.')
  'mic_fix'        = @('Windows tidak membenarkan MAXCOM menggunakan Mic-in. Jalankan Pasang MAXCOM sekali lagi (ia membenarkan akses mikrofon untuk akaun MAXCOM), atau buka Windows Settings, Privacy, Microphone dan benarkan akses.', 'Windows does not let MAXCOM use the microphone input (Mic-in). Run the MAXCOM installer again, which allows microphone access for the MAXCOM account, or open Windows Settings, Privacy, Microphone and allow access.')
  'mic_denyall'    = @('Windows menyekat mikrofon untuk seluruh PC ini. Buka Windows Settings, Privacy, Microphone dan hidupkan "Microphone access" dan "Let desktop apps access your microphone".', 'Windows blocks the microphone for this whole computer. Open Windows Settings, Privacy, Microphone and turn on "Microphone access" and "Let desktop apps access your microphone".')
  'mic_nodata'     = @('MAXCOM pada komputer ini tidak melaporkan Mic-in', 'MAXCOM on this computer does not report the microphone input.')
  'mic_ok'         = @('Mic-in: MAXCOM melihat {0} peranti rakaman dan bunyi sampai (ujian 1 saat)', 'Mic-in: MAXCOM sees {0} recording devices and sound arrives (1 second test).')
  'mic_untested'   = @('Mic-in: MAXCOM melihat {0} peranti rakaman; ujian bunyi dilangkau (siaran sedang berjalan atau peranti belum dipilih)', 'Mic-in: MAXCOM sees {0} recording devices. The sound test was skipped (a broadcast is running or no device is chosen yet).')
  'mic_denied'     = @('MAXCOM melihat {0} peranti rakaman tetapi Windows tidak membenarkan akses. {1}', 'MAXCOM sees {0} recording devices but Windows does not allow access. {1}')
  'mic_busy'       = @('MAXCOM melihat {0} peranti rakaman tetapi tidak dapat membukanya. Semak mikrofon disambung dan tidak sedang digunakan oleh aplikasi lain, kemudian cuba lagi.', 'MAXCOM sees {0} recording devices but cannot open one. Check that the microphone is plugged in and that no other app is using it, then try again.')
  'mic_silent'     = @('MAXCOM melihat {0} peranti rakaman tetapi tiada bunyi sampai. Semak mikrofon disambung dan tidak dibisukan. {1}', 'MAXCOM sees {0} recording devices but no sound arrives. Check that the microphone is plugged in and not muted. {1}')
  'mic_notool'     = @('alat siaran (ffmpeg) tiada pada komputer ini, jadi Mic-in tidak dapat diuji. Jalankan Pasang MAXCOM sekali lagi.', 'The broadcast tool (ffmpeg) is missing, so the microphone input cannot be tested. Run the MAXCOM installer again.')
  'mic_listfail'   = @('senarai peranti rakaman MAXCOM tidak dapat dibaca. Cuba Semak MAXCOM sekali lagi; jika kekal, mulakan semula MAXCOM.', 'The list of recording devices cannot be read. Run the MAXCOM health check again. If it stays the same, restart this computer.')
  'mic_hidden'     = @('Windows menyenaraikan {0} peranti rakaman tetapi MAXCOM tidak melihat satu pun. {1}', 'Windows lists {0} recording devices but MAXCOM sees none. {1}')
  'mic_nodev'      = @('Mic-in: tiada peranti rakaman pada PC ini', 'Mic-in: there is no recording device on this computer.')
  'no_ip'          = @('alamat komputer ini tiada dalam state\install.json', 'The address of this computer is not in state\install.json.')
  'https_ok'       = @('MAXCOM menjawab di {0} dengan sijil yang dipercayai Windows', 'MAXCOM answers at {0} with a certificate that Windows trusts.')
  'https_fail'     = @('{0} gagal (sijil akar belum dipercayai atau MAXCOM tidak menjawab): {1}', '{0} failed. Windows does not trust the root certificate yet, or MAXCOM does not answer: {1}')
  'rel_nolink'     = @('folder current bukan pautan atau tiada: {0}', 'The folder "current" is not a link or is missing: {0}')
  'rel_nojson'     = @('current\release.json tiada', 'current\release.json is missing.')
  'rel_badver'     = @('versi dalam release.json tidak sah', 'The version in release.json is not valid.')
  'rel_incomplete' = @('keluaran {0} tidak lengkap (fail .ok tiada)', 'The release {0} is not complete (the .ok file is missing).')
  'rel_ok'         = @('keluaran {0} terpasang dan lengkap', 'The release {0} is installed and complete.')
  'cert_none'      = @('pki\box-leaf.cer tiada', 'pki\box-leaf.cer is missing.')
  'cert_expired'   = @('sijil MAXCOM sudah tamat tempoh', 'The MAXCOM certificate has expired.')
  'cert_warn'      = @('AMARAN: sijil MAXCOM tinggal {0} hari; tugas MaxcomCertRenew akan memperbaharuinya', 'WARNING: the MAXCOM certificate has {0} days left. The task MaxcomCertRenew will renew it.')
  'cert_ok'        = @('sijil MAXCOM tinggal {0} hari', 'The MAXCOM certificate has {0} days left.')
  'task_renew_elsewhere' = @('AMARAN: kunci sijil akar ada di PC lain; sijil MAXCOM tidak boleh diperbaharui di PC ini. Sijil sah hingga {0}: buat sijil akar baharu sebelum tarikh itu.', 'WARNING: the root certificate key is on another PC, so this PC cannot renew the MAXCOM certificate. It is valid until {0}: make a new root before then.')
  't_missing'      = @('{0} tiada', '{0} is missing')
  't_pin'          = @('{0} tidak sama dengan versi pin', '{0} does not match the pinned version')
  't_pin_skip'     = @('versi pin tidak disemak (release-pins.json tiada)', 'the pinned versions were not checked (release-pins.json is missing)')
  't_pin_ok'       = @('versi sama dengan pin', 'the versions match the pins')
  'tools_ok'       = @('node, mediamtx dan ffmpeg ada; {0}', 'node, mediamtx and ffmpeg are present; {0}.')
  'kiosk_skip'     = @('komputer ini tidak khas untuk MAXCOM, jadi tugas skrin tidak diperlukan', 'This computer is not dedicated to MAXCOM, so no display task is needed.')
  'kiosk_nouser'   = @('akaun skrin dalam tetapan yang disimpan tidak dapat dikenal pasti', 'The display account in the saved settings cannot be identified.')
  'kiosk_noaccount' = @('AMARAN: tiada akaun skrin direkodkan, jadi skrin tidak bermula sendiri. Log masuk Windows dengan akaun skrin dan jalankan pemasang sekali lagi, atau beri -KioskUser (pemasang: /KIOSKUSER=).', 'WARNING: no display account is recorded, so the display does not start by itself. Sign in to Windows as the display account and run setup again, or give -KioskUser (installer: /KIOSKUSER=).')
  'kiosk_noaccount_task' = @('AMARAN: tiada akaun skrin direkodkan, tetapi tugas MAXCOM Kiosk ada untuk {0}. Untuk merekodkan akaun skrin, jalankan pemasang sekali lagi dengan -KioskUser (pemasang: /KIOSKUSER=).', 'WARNING: no display account is recorded, but the scheduled task MAXCOM Kiosk exists for {0}. To record the display account, run setup again with -KioskUser (installer: /KIOSKUSER=).')
  'kiosk_ok'       = @('tugas MAXCOM Kiosk ada untuk {0}', 'The scheduled task MAXCOM Kiosk exists for {0}.')
  'acct_nolisten'  = @('tiada proses mendengar di port {0}', 'Nothing is listening on port {0}.')
  'acct_owner'     = @('PID {0} ({1}) dimiliki oleh ''{2}''', 'The process {0} ({1}) is owned by ''{2}''.')
  'acct_notnode'   = @('PID {0} bukan node.exe pemasangan ini', 'The process {0} is not the node.exe of this installation.')
  'acct_ok'        = @('proses MAXCOM berjalan sebagai LOCAL SERVICE', 'MAXCOM runs as LOCAL SERVICE.')
  'data_none'      = @('folder data tiada: {0}', 'The data folder is missing: {0}')
  'is_link'        = @('{0} ialah pautan (reparse point)', '{0} is a link (reparse point).')
  'parent_write'   = @('folder induk {0} boleh ditulis oleh: {1}', 'The parent folder {0} can be written by: {1}')
  'more'           = @('; dan {0} lagi', '; and {0} more')
  'acl_data_ok'    = @('folder data hanya untuk SYSTEM, Administrators dan akaun MAXCOM', 'The data folder is open only to SYSTEM, Administrators and the MAXCOM account.')
  'root_none'      = @('folder pemasangan tiada: {0}', 'The installation folder is missing: {0}')
  'acl_root_ok'    = @('folder pemasangan hanya boleh ditulis oleh SYSTEM dan Administrators', 'The installation folder can be written only by SYSTEM and Administrators.')
  'acl_root_bad'   = @('boleh menulis ke folder pemasangan: {0}', 'These can write to the installation folder: {0}')
  'disk_low'       = @('{0} tinggal {1:N1} GB', '{0} has {1:N1} GB left')
  'disk_ok'        = @('ruang kosong lebih daripada 2 GB', 'There is more than 2 GB of free space.')
  'log_none'       = @('logs\box.log belum ada', 'logs\box.log does not exist yet.')
  'log_clean'      = @('tiada baris WARNING atau failed dalam log MAXCOM', 'The MAXCOM log has no WARNING or failed lines.')
  'log_warn'       = @('AMARAN: {0} baris terakhir dalam log MAXCOM: {1}', 'WARNING: the last {0} warning lines in the MAXCOM log: {1}')
  'id_skip'        = @('tiada -ExpectBoxId', 'no -ExpectBoxId was given')
  'id_nokey'       = @('secret\box.key tiada', 'secret\box.key is missing.')
  'id_badlen'      = @('secret\box.key bukan 32 bait', 'secret\box.key is not 32 bytes.')
  'id_ok'          = @('id MAXCOM {0} sama dengan yang dijangka', 'The MAXCOM id {0} is the expected one.')
  'cap_skip'       = @('tahap keupayaan MAXCOM tidak dapat dibaca ({0})', 'The capability level of MAXCOM cannot be read ({0}).')
  'id_bad'         = @('id MAXCOM {0} tidak sama dengan {1}', 'The MAXCOM id {0} is not the expected {1}.')
  'sum_ok'         = @('Semak MAXCOM: semua semakan yang dijalankan lulus.', 'MAXCOM health check: every check that ran passed.')
  'sum_fail'       = @('Semak MAXCOM: {0} semakan gagal. Baca baris GAGAL di atas.', 'MAXCOM health check: failed checks: {0}. Read the lines that start with GAGAL (failed) above.')
  'd_title'       = @($null, 'MAXCOM health check')
  'd_ok'          = @($null, 'MAXCOM is working well.')
  'd_fail'        = @($null, 'Failed checks: {0}. Please read the lines marked as failed.')
  'ui_state_ok'    = @($null, 'Good')
  'ui_state_fail'  = @($null, 'Failed')
  'ui_state_skip'  = @($null, 'Skipped')
  'ui_close'       = @($null, 'Close')
}

function Get-Msg {
  param([Parameter(Mandatory, Position = 0)][string]$Key, [Parameter(ValueFromRemainingArguments = $true)][object[]]$V)
  if ($null -eq $V) { $V = @() }
  return (Get-MaxcomMessage -Table $script:Msg -Ar $script:ArData -Lang $script:RenderLang -Key $Key -Values @($V))
}

function Add-Check([string]$Id, [string]$State, [string]$Text) {
  [void]$script:Checks.Add([pscustomobject]@{ id = $Id; state = $State; text = $Text })
}

function Test-Run([string]$Id, [scriptblock]$Body) {
  # A check that throws is a failed check, never a crash of the whole run.
  try { & $Body }
  catch { Add-Check $Id 'fail' (Get-Msg 'run_error' $_.Exception.Message) }
}

function ConvertTo-SidText([string]$Name) {
  if ($Name -match '^S-1-') { return $Name }
  try { return ([System.Security.Principal.NTAccount]$Name).Translate([System.Security.Principal.SecurityIdentifier]).Value }
  catch { return '' }
}

function Hide-Secrets([string]$Line) {
  $t = $Line -replace '(?i)(pass|passwd|password|token|secret|key|pin|cookie|authorization)(\w*)\s*[=:]\s*\S+', '$1$2=***'
  if ($t.Length -gt 200) { $t = $t.Substring(0, 200) + '...' }
  return $t
}

function Get-Json([string]$Url, [int]$WaitSeconds) {
  # GET with the default certificate validation (no override: the root must be trusted by Windows).
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $deadline = (Get-Date).AddSeconds($WaitSeconds)
  $err = ''
  while ($true) {
    try {
      $req = [System.Net.HttpWebRequest]::Create($Url)
      $req.Method = 'GET'
      $req.Timeout = 4000
      $req.ReadWriteTimeout = 4000
      $req.Proxy = $null
      $req.AllowAutoRedirect = $false
      $resp = $req.GetResponse()
      try {
        $sr = New-Object System.IO.StreamReader($resp.GetResponseStream(), [System.Text.Encoding]::UTF8)
        try { $body = $sr.ReadToEnd() } finally { $sr.Dispose() }
      } finally { $resp.Dispose() }
      return @{ Ok = $true; Data = ($body | ConvertFrom-Json); Error = '' }
    } catch {
      $err = $_.Exception.Message
      if ($null -ne $_.Exception.InnerException) { $err = $_.Exception.InnerException.Message }
    }
    if ((Get-Date) -ge $deadline) { break }
    Start-Sleep -Seconds 1
  }
  return @{ Ok = $false; Data = $null; Error = $err }
}

function Test-FirewallRule {
  # Locale neutral: the NetSecurity cmdlets and their filters, never parsed command output.
  param([string]$Name, [string]$Protocol, [int]$Port, [string]$Program = '')
  $rules = @(Get-NetFirewallRule -DisplayName $Name -ErrorAction SilentlyContinue)
  if ($rules.Count -eq 0) { return (Get-Msg 'fw_none' $Name) }
  if ($rules.Count -ne 1) { return (Get-Msg 'fw_count' $Name $rules.Count) }
  $r = $rules[0]
  if ([string]$r.Enabled -ne 'True') { return (Get-Msg 'fw_off' $Name) }
  if ([string]$r.Direction -ne 'Inbound') { return (Get-Msg 'fw_dir' $Name) }
  if ([string]$r.Action -ne 'Allow') { return (Get-Msg 'fw_action' $Name) }
  # Any (0) or Domain+Private+Public (7): every profile.
  $prof = [int]$r.Profile
  if ($prof -ne 0 -and $prof -ne 7) { return (Get-Msg 'fw_profile' $Name) }
  $pf = @($r | Get-NetFirewallPortFilter)
  if ($pf.Count -ne 1) { return (Get-Msg 'fw_portfilter' $Name) }
  if ([string]$pf[0].Protocol -ne $Protocol) { return (Get-Msg 'fw_proto' $Name $Protocol) }
  $lp = @($pf[0].LocalPort | ForEach-Object { [string]$_ })
  if ($lp.Count -ne 1 -or $lp[0] -ne [string]$Port) { return (Get-Msg 'fw_port' $Name $Port) }
  $af = @($r | Get-NetFirewallAddressFilter)
  $ra = @()
  foreach ($a in $af) { $ra += @($a.RemoteAddress | ForEach-Object { [string]$_ }) }
  if ($ra.Count -ne 1 -or $ra[0] -ne 'LocalSubnet') { return (Get-Msg 'fw_subnet' $Name) }
  if ($Program -ne '') {
    $app = @($r | Get-NetFirewallApplicationFilter)
    $prog = ''
    if ($app.Count -eq 1) { $prog = [string]$app[0].Program }
    if (-not $prog.Equals($Program, [System.StringComparison]::OrdinalIgnoreCase)) { return (Get-Msg 'fw_prog' $Name $Program) }
  }
  return ''
}

# True when pki\root-ca.cer exists but its key is not in LocalMachine\My (the data came from another PC, and the root key
# is created non-exportable, so it cannot be copied). $StoreCerts is the list of certificates to look in (objects with
# Thumbprint and HasPrivateKey); without it the real LocalMachine\My is read.
function Test-RootKeyElsewhere([string]$Pki, [object[]]$StoreCerts = $null) {
  $rootCer = Join-Path $Pki 'root-ca.cer'
  if (-not (Test-Path -LiteralPath $rootCer -PathType Leaf)) { return $false }
  $r = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($rootCer)
  if ($null -eq $StoreCerts) { $StoreCerts = @(Get-ChildItem Cert:\LocalMachine\My) }
  $m = @($StoreCerts | Where-Object { $_.Thumbprint -eq $r.Thumbprint -and $_.HasPrivateKey })
  return ($m.Count -eq 0)
}

# Pure decision for the renewal task check. A task that is turned off is only a warning (not a failure) when ALL hold: it is
# the setup's own doing (turned off, still run as SYSTEM), the root key is on another PC, and the saved box certificate is
# still valid. Any other problem keeps failing exactly as before.
function Get-RenewTaskVerdict([string]$Problem, [bool]$TaskDisabled, [bool]$PrincipalOk, [bool]$RootElsewhere, [bool]$LeafValid = $true) {
  if ($Problem -ne '' -and $TaskDisabled -and $PrincipalOk -and $RootElsewhere -and $LeafValid) { return 'elsewhere' }
  if ($Problem -eq '') { return 'ok' }
  return 'fail'
}

# No display account is recorded: a MAXCOM Kiosk task from an earlier setup may still be there, so name its account.
function Get-KioskNoAccountText($Task) {
  $u = ''
  if ($null -ne $Task) { $u = [string]$Task.Principal.UserId }
  if ($u -ne '') { return (Get-Msg 'kiosk_noaccount_task' $u) }
  return (Get-Msg 'kiosk_noaccount')
}

function Get-TaskProblem {
  param([string]$Name, [string[]]$AllowedSids, [switch]$IgnoreLastResult, [object]$Task = $null)
  $t = $Task
  if ($null -eq $t) { $t = Get-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue }
  if ($null -eq $t) { return (Get-Msg 'task_none' $Name) }
  if ($t.State -eq 'Disabled') { return (Get-Msg 'task_off' $Name) }
  $sid = ConvertTo-SidText ([string]$t.Principal.UserId)
  if ($AllowedSids -notcontains $sid) { return (Get-Msg 'task_user' $Name ([string]$t.Principal.UserId)) }
  if (-not $IgnoreLastResult -and $t.State -ne 'Running') {
    $info = Get-ScheduledTaskInfo -TaskName $Name
    $r = [int64]$info.LastTaskResult
    if (@(0, 267008, 267009, 267011) -notcontains $r) { return (Get-Msg 'task_result' $Name $r) }
  }
  return ''
}

# ---------------------------------------------------------------------------------------------
# Inputs
# ---------------------------------------------------------------------------------------------

$rootIn = $InstallRoot
if ($rootIn -eq '') {
  $parent = Split-Path -Parent $PSScriptRoot
  if ((Split-Path -Leaf $PSScriptRoot) -ieq 'bin' -and $parent) { $rootIn = $parent } else { $rootIn = Join-Path $env:ProgramFiles 'MAXCOM' }
}
$root = ConvertTo-FullPath $rootIn

# Language: -Lang, else the one saved at install time, else ms. A window only for a person at a console (ar).
$toolLang = Resolve-MaxcomToolLang $Lang $root
if ($PreviewWindow -and $Lang -eq '') { $toolLang = 'ar' }
$windowMode = ($toolLang -eq 'ar' -and -not $Plain -and -not $Json -and (Test-MaxcomInteractive))
if ($PreviewWindow) { $toolLang = 'ar'; $windowMode = $true }
$script:RenderLang = $toolLang
if ($toolLang -eq 'ar' -and -not $windowMode) { $script:RenderLang = 'en' }
$script:ArData = $null
if ($script:RenderLang -eq 'ar') { $script:ArData = Import-MaxcomArData @($PSScriptRoot) }
$iconFile = Join-Path $PSScriptRoot 'maxcom.ico'

function Show-ReportWindow {
  # The Arabic result window: the verdict on top, then the failed lines, then the others.
  param([object[]]$Checks)
  $bad = @($Checks | Where-Object { $_.state -eq 'fail' })
  $lines = @()
  foreach ($c in @($bad) + @($Checks | Where-Object { $_.state -eq 'ok' }) + @($Checks | Where-Object { $_.state -ne 'ok' -and $_.state -ne 'fail' })) {
    $kind = 'info'
    $label = Get-Msg 'ui_state_skip'
    $text = [string]$c.text
    if ($c.state -eq 'ok') { $kind = 'ok'; $label = Get-Msg 'ui_state_ok' }
    elseif ($c.state -eq 'fail') { $kind = 'fail'; $label = Get-Msg 'ui_state_fail'; $text = $text + '  ' + [string][char]0x200E + $c.id + [string][char]0x200E }
    $lines += [pscustomobject]@{ Label = $label; Kind = $kind; Text = $text }
  }
  $heading = Get-Msg 'd_ok'
  $hk = 'ok'
  if ($bad.Count -gt 0) { $heading = Get-Msg 'd_fail' $bad.Count; $hk = 'fail' }
  [void](Show-MaxcomArWindow -Title (Get-Msg 'd_title') -Heading $heading -Kind $hk -Lines $lines -CloseText (Get-Msg 'ui_close') -IconPath $iconFile)
}

if ($PreviewWindow) {
  # Sample lines for looking at the window and proofreading the Arabic text. No check runs, nothing is changed.
  Add-Check 'health_http' 'ok' (Get-Msg 'hh_ok' 'http://127.0.0.1:8787/' '2026.11.16')
  Add-Check 'theme' 'ok' (Get-Msg 'theme_ok')
  Add-Check 'mic_access' 'fail' (Get-Msg 'mic_denied' 2 (Get-Msg 'mic_fix'))
  Add-Check 'health_https' 'ok' (Get-Msg 'https_ok' 'https://10.168.1.20:8443/')
  Add-Check 'release' 'ok' (Get-Msg 'rel_ok' '2026.11.16')
  Add-Check 'cert_days' 'ok' (Get-Msg 'cert_warn' 40)
  Add-Check 'fw_https' 'fail' (Get-Msg 'fw_none' 'MAXCOM Box HTTPS')
  Add-Check 'task_box' 'skip' (Get-Msg 'admin_skip')
  Add-Check 'disk' 'ok' (Get-Msg 'disk_ok')
  Add-Check 'log_warnings' 'ok' (Get-Msg 'log_clean')
  Show-ReportWindow @($script:Checks.ToArray())
  exit 0
}

$state = $null
try { $state = Read-InstallState $root } catch { $state = $null }
$cfg = $null
$cfgPath = Join-Path $root 'box-config.json'
if (Test-Path -LiteralPath $cfgPath -PathType Leaf) {
  try { $cfg = Get-Content -LiteralPath $cfgPath -Raw -Encoding UTF8 | ConvertFrom-Json } catch { $cfg = $null }
}
$dataIn = ''
if ($null -ne $cfg -and $cfg.dataDir) { $dataIn = [string]$cfg.dataDir }
elseif ($null -ne $state -and $state.dataDir) { $dataIn = [string]$state.dataDir }
$P = Get-MaxcomPaths -InstallRoot $root -DataDir $dataIn

$port = 8787
$httpsPort = 8443
if ($null -ne $state -and $state.port) { $port = [int]$state.port }
if ($null -ne $state -and $state.httpsPort) { $httpsPort = [int]$state.httpsPort }
if ($null -ne $cfg -and $null -ne $cfg.env) {
  if ($cfg.env.SURAU_PORT) { $port = [int]$cfg.env.SURAU_PORT }
  if ($cfg.env.SURAU_HTTPS_PORT) { $httpsPort = [int]$cfg.env.SURAU_HTTPS_PORT }
}
$ip = ''
if ($null -ne $state -and $state.ip) { $ip = [string]$state.ip }
$kiosk = ''
if ($null -ne $state -and $state.kiosk) { $kiosk = [string]$state.kiosk }
$elevated = Test-MaxcomElevated
$skipSys = $SkipSystemChecks.IsPresent
$sysSkipText = Get-Msg 'sys_skip'
$adminSkipText = Get-Msg 'admin_skip'

if (-not $Json -and -not $windowMode -and $Wait -gt 0) { Write-Host (Get-Msg 'waiting' $Wait) }

# ---------------------------------------------------------------------------------------------
# Checks
# ---------------------------------------------------------------------------------------------

$script:HealthData = $null
Test-Run 'health_http' {
  $r = Get-Json "http://127.0.0.1:$port/api/health" $Wait
  if ($r.Ok) { $script:HealthData = $r.Data }
  if ($r.Ok -and $r.Data.ok -eq $true) { Add-Check 'health_http' 'ok' (Get-Msg 'hh_ok' "http://127.0.0.1:$port/" $r.Data.version) }
  elseif ($r.Ok) { Add-Check 'health_http' 'fail' (Get-Msg 'port_notok' $port) }
  else { Add-Check 'health_http' 'fail' (Get-Msg 'hh_down' "http://127.0.0.1:$port/" $r.Error) }
}

# The theme the TV wears: an uploaded theme that hides the clock, the prayer times or the logo is replaced by its base
# theme on the display and reported here ("themeOk" in the same health answer; an older box has no such key).
Test-Run 'theme' {
  $d = $script:HealthData
  if ($null -eq $d) { Add-Check 'theme' 'skip' (Get-Msg 'no_answer'); return }
  if ($null -eq $d.PSObject.Properties['themeOk']) { Add-Check 'theme' 'ok' (Get-Msg 'theme_none'); return }
  if ($d.themeOk -eq $false) { Add-Check 'theme' 'fail' (Get-Msg 'theme_bad') }
  else { Add-Check 'theme' 'ok' (Get-Msg 'theme_ok') }
}

function Get-CaptureEndpointCount {
  # Audio capture endpoints (microphone, Mic-in) that Windows lists as present; a test names the number in the environment.
  if ($env:MAXCOM_DOCTOR_CAPTURE_ENDPOINTS -match '^[0-9]+$') { return [int]$env:MAXCOM_DOCTOR_CAPTURE_ENDPOINTS }
  try {
    $n = @(Get-PnpDevice -Class AudioEndpoint -PresentOnly -ErrorAction Stop | Where-Object { $_.InstanceId -like '*{0.0.1.00000000}*' -and $_.Status -eq 'OK' }).Count
    return $n
  } catch { return 0 }
}

function Get-MachineMicValue {
  # The machine-wide microphone privacy value ('Allow', 'Deny' or empty); a test names it in the environment.
  if ($null -ne $env:MAXCOM_DOCTOR_MIC_MACHINE) { return [string]$env:MAXCOM_DOCTOR_MIC_MACHINE }
  try {
    $i = Get-ItemProperty -LiteralPath 'Registry::HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\microphone' -Name 'Value' -ErrorAction Stop
    return [string]$i.Value
  } catch { return '' }
}

# Mic-in of the box: the box runs as LOCAL SERVICE, and Windows microphone privacy is per account. The box answers (health
# ?mic=1, this machine only) how many capture devices it sees and whether a 1-second probe got sound. Each answer has its own advice.
Test-Run 'mic_access' {
  if ($null -eq $script:HealthData) { Add-Check 'mic_access' 'skip' (Get-Msg 'no_answer'); return }
  $fix = Get-Msg 'mic_fix'
  $machineDeny = Get-Msg 'mic_denyall'
  $r = Get-Json "http://127.0.0.1:$port/api/health?mic=1" 0
  $m = $null
  if ($r.Ok -and $null -ne $r.Data.PSObject.Properties['mic']) { $m = $r.Data.mic }
  if ($null -eq $m) { Add-Check 'mic_access' 'skip' (Get-Msg 'mic_nodata'); return }
  $seen = [int]$m.devices
  $endpoints = Get-CaptureEndpointCount
  $deny = ((Get-MachineMicValue) -eq 'Deny')
  # the privacy advice names the whole-PC block when that is what Windows has set
  $privacy = $(if ($deny) { $machineDeny } else { $fix })
  switch ([string]$m.code) {
    'ok' { Add-Check 'mic_access' 'ok' (Get-Msg 'mic_ok' $seen); return }
    'untested' { Add-Check 'mic_access' 'ok' (Get-Msg 'mic_untested' $seen); return }
    'access_denied' { Add-Check 'mic_access' 'fail' (Get-Msg 'mic_denied' $seen $privacy); return }
    'device_unavailable' { Add-Check 'mic_access' 'fail' (Get-Msg 'mic_busy' $seen); return }
    'silent' { Add-Check 'mic_access' 'fail' ((Get-Msg 'mic_silent' $seen $(if ($deny) { $machineDeny } else { '' })).TrimEnd()); return }
    'no_tool' { Add-Check 'mic_access' 'fail' (Get-Msg 'mic_notool'); return }
    'list_failed' { Add-Check 'mic_access' 'fail' (Get-Msg 'mic_listfail'); return }
    'no_device' {
      if ($endpoints -gt 0) { Add-Check 'mic_access' 'fail' (Get-Msg 'mic_hidden' $endpoints $privacy); return }
      Add-Check 'mic_access' 'ok' (Get-Msg 'mic_nodev')
      return
    }
    default {
      if ($endpoints -gt 0) { Add-Check 'mic_access' 'fail' (Get-Msg 'mic_hidden' $endpoints $privacy); return }
      Add-Check 'mic_access' 'ok' (Get-Msg 'mic_nodev')
    }
  }
}

if ($skipSys) { Add-Check 'health_https' 'skip' $sysSkipText }
else {
  Test-Run 'health_https' {
    if ($ip -eq '') { Add-Check 'health_https' 'fail' (Get-Msg 'no_ip'); return }
    $r = Get-Json "https://${ip}:$httpsPort/api/health" $Wait
    if ($r.Ok -and $r.Data.ok -eq $true) { Add-Check 'health_https' 'ok' (Get-Msg 'https_ok' "https://${ip}:$httpsPort/") }
    elseif ($r.Ok) { Add-Check 'health_https' 'fail' (Get-Msg 'port_notok' $httpsPort) }
    else { Add-Check 'health_https' 'fail' (Get-Msg 'https_fail' "https://${ip}:$httpsPort/" $r.Error) }
  }
}

Test-Run 'release' {
  if (-not (Test-IsReparsePoint $P.Current)) { Add-Check 'release' 'fail' (Get-Msg 'rel_nolink' $P.Current); return }
  $rj = Join-Path $P.Current 'release.json'
  if (-not (Test-Path -LiteralPath $rj -PathType Leaf)) { Add-Check 'release' 'fail' (Get-Msg 'rel_nojson'); return }
  $rel = Get-Content -LiteralPath $rj -Raw -Encoding UTF8 | ConvertFrom-Json
  $ver = [string]$rel.version
  if ($ver -notmatch '^[0-9]+\.[0-9]+\.[0-9]+$') { Add-Check 'release' 'fail' (Get-Msg 'rel_badver'); return }
  if (-not (Test-Path -LiteralPath (Join-Path $P.Current '.ok') -PathType Leaf)) { Add-Check 'release' 'fail' (Get-Msg 'rel_incomplete' $ver); return }
  Add-Check 'release' 'ok' (Get-Msg 'rel_ok' $ver)
}

if ($skipSys) { Add-Check 'cert_days' 'skip' $sysSkipText }
else {
  Test-Run 'cert_days' {
    $cer = Join-Path $P.Pki 'box-leaf.cer'
    if (-not (Test-Path -LiteralPath $cer -PathType Leaf)) { Add-Check 'cert_days' 'fail' (Get-Msg 'cert_none'); return }
    $c = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($cer)
    $days = [int][math]::Floor(($c.NotAfter.ToUniversalTime() - (Get-Date).ToUniversalTime()).TotalDays)
    if ($days -le 0) { Add-Check 'cert_days' 'fail' (Get-Msg 'cert_expired'); return }
    if ($days -lt 60) { Add-Check 'cert_days' 'ok' (Get-Msg 'cert_warn' $days) }
    else { Add-Check 'cert_days' 'ok' (Get-Msg 'cert_ok' $days) }
  }
}

if ($skipSys) {
  foreach ($id in @('fw_webrtc', 'fw_srt', 'fw_rtmp', 'fw_https', 'tools')) { Add-Check $id 'skip' $sysSkipText }
} else {
  Test-Run 'fw_webrtc' {
    $m = Test-FirewallRule 'MAXCOM Live WebRTC' 'UDP' 8189
    if ($m -eq '') { Add-Check 'fw_webrtc' 'ok' (Get-Msg 'fw_open' 'UDP' 8189) } else { Add-Check 'fw_webrtc' 'fail' $m }
  }
  Test-Run 'fw_srt' {
    $m = Test-FirewallRule 'MAXCOM Live SRT' 'UDP' 8890
    if ($m -eq '') { Add-Check 'fw_srt' 'ok' (Get-Msg 'fw_open' 'UDP' 8890) } else { Add-Check 'fw_srt' 'fail' $m }
  }
  Test-Run 'fw_rtmp' {
    # a box without the rule works for everything but an RTMP source: a missing rule is a note, a wrong one is a failure
    $m = Test-FirewallRule 'MAXCOM Live RTMP' 'TCP' 1935
    if ($m -eq '') { Add-Check 'fw_rtmp' 'ok' (Get-Msg 'fw_open' 'TCP' 1935) }
    elseif ($m -eq (Get-Msg 'fw_none' 'MAXCOM Live RTMP')) { Add-Check 'fw_rtmp' 'skip' (Get-Msg 'fw_rtmp_note') }
    else { Add-Check 'fw_rtmp' 'fail' $m }
  }
  Test-Run 'fw_https' {
    $m = Test-FirewallRule 'MAXCOM Box HTTPS' 'TCP' $httpsPort $P.NodeExe
    if ($m -eq '') { Add-Check 'fw_https' 'ok' (Get-Msg 'fw_open' 'TCP' $httpsPort) } else { Add-Check 'fw_https' 'fail' $m }
  }
  Test-Run 'tools' {
    $probs = @()
    $vf = Join-Path $P.LiveTools 'VERSIONS.md'
    foreach ($f in @('mediamtx\mediamtx.exe', 'ffmpeg\ffmpeg.exe')) {
      if (-not (Test-Path -LiteralPath (Join-Path $P.LiveTools $f) -PathType Leaf)) { $probs += (Get-Msg 't_missing' $f) }
    }
    if (-not (Test-Path -LiteralPath $P.NodeExe -PathType Leaf)) { $probs += (Get-Msg 't_missing' 'runtime\node\node.exe') }
    $pinNote = Get-Msg 't_pin_skip'
    if (-not (Test-Path -LiteralPath $vf -PathType Leaf)) { $probs += (Get-Msg 't_missing' 'tools\live\VERSIONS.md') }
    else {
      $pinsFile = $null
      foreach ($d in @($PSScriptRoot, (Split-Path -Parent $PSScriptRoot))) {
        $c = Join-Path $d 'release-pins.json'
        if (Test-Path -LiteralPath $c -PathType Leaf) { $pinsFile = $c; break }
      }
      if ($null -ne $pinsFile) {
        $pins = Get-Content -LiteralPath $pinsFile -Raw -Encoding UTF8 | ConvertFrom-Json
        $txt = [System.IO.File]::ReadAllText($vf)
        foreach ($n in @('mediamtx', 'ffmpeg')) {
          $h = ([string]$pins.$n.sha256).ToLowerInvariant()
          if ($h -notmatch '^[0-9a-f]{64}$' -or -not $txt.Contains($h)) { $probs += (Get-Msg 't_pin' $n) }
        }
        $pinNote = Get-Msg 't_pin_ok'
      }
    }
    if ($probs.Count -gt 0) { Add-Check 'tools' 'fail' ($probs -join '; ') }
    else { Add-Check 'tools' 'ok' (Get-Msg 'tools_ok' $pinNote) }
  }
}

$sysIds = @('task_box', 'task_renew', 'task_firewall', 'task_kiosk', 'box_account', 'acl_data', 'acl_root')
if ($skipSys) {
  foreach ($id in $sysIds) { Add-Check $id 'skip' $sysSkipText }
} elseif (-not $elevated) {
  foreach ($id in $sysIds) { Add-Check $id 'skip' $adminSkipText }
} else {
  Test-Run 'task_box' {
    $m = Get-TaskProblem 'MAXCOM Box' @($script:SidService)
    if ($m -eq '') { Add-Check 'task_box' 'ok' (Get-Msg 'task_ok_as' 'MAXCOM Box' 'LOCAL SERVICE') } else { Add-Check 'task_box' 'fail' $m }
  }
  Test-Run 'task_renew' {
    $rt = Get-ScheduledTask -TaskName 'MaxcomCertRenew' -ErrorAction SilentlyContinue
    $m = Get-TaskProblem 'MaxcomCertRenew' @($script:SidSystem) -Task $rt
    $off = ($null -ne $rt -and $rt.State -eq 'Disabled')
    $principalOk = ($null -ne $rt -and (@($script:SidSystem) -contains (ConvertTo-SidText ([string]$rt.Principal.UserId))))
    $elsewhere = $false
    $until = '?'
    $leafValid = $false
    if ($m -ne '' -and $off -and $principalOk) {
      $elsewhere = Test-RootKeyElsewhere $P.Pki
      # the warning is only for a certificate that is still valid: a missing or expired leaf is a failure
      $leaf = Join-Path $P.Pki 'box-leaf.cer'
      if (Test-Path -LiteralPath $leaf -PathType Leaf) {
        try {
          $lc = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($leaf)
          if ($lc.NotAfter -gt (Get-Date)) { $leafValid = $true; $until = $lc.NotAfter.ToString('yyyy-MM-dd') }
        } catch { $leafValid = $false }
      }
    }
    $verdict = Get-RenewTaskVerdict $m $off $principalOk $elsewhere $leafValid
    if ($verdict -eq 'elsewhere') {
      # a warning, shown like the cert_days warning (state ok, text starts with AMARAN): it never fails the run
      Add-Check 'task_renew' 'ok' (Get-Msg 'task_renew_elsewhere' $until)
    }
    elseif ($verdict -eq 'ok') { Add-Check 'task_renew' 'ok' (Get-Msg 'task_ok_as' 'MaxcomCertRenew' 'SYSTEM') }
    else { Add-Check 'task_renew' 'fail' $m }
  }
  Test-Run 'task_firewall' {
    $m = Get-TaskProblem 'MAXCOM Live Firewall' @($script:SidSystem)
    if ($m -eq '' -and -not (Test-Path -LiteralPath $P.FirewallCopy -PathType Leaf)) { $m = Get-Msg 'copy_none' $P.FirewallCopy }
    if ($m -eq '') { Add-Check 'task_firewall' 'ok' (Get-Msg 'task_ok_as' 'MAXCOM Live Firewall' 'SYSTEM') } else { Add-Check 'task_firewall' 'fail' $m }
  }
  Test-Run 'task_kiosk' {
    if ($kiosk -ne 'khas') { Add-Check 'task_kiosk' 'skip' (Get-Msg 'kiosk_skip'); return }
    # an unattended setup with nobody signed in and no autologon records no account: a warning, never a failed install
    if ([string]$state.kioskUser -eq '') { Add-Check 'task_kiosk' 'ok' (Get-KioskNoAccountText (Get-ScheduledTask -TaskName 'MAXCOM Kiosk' -ErrorAction SilentlyContinue)); return }
    $want = ConvertTo-SidText ([string]$state.kioskUser)
    if ($want -eq '') { Add-Check 'task_kiosk' 'fail' (Get-Msg 'kiosk_nouser'); return }
    $m = Get-TaskProblem 'MAXCOM Kiosk' @($want) -IgnoreLastResult
    if ($m -eq '') { Add-Check 'task_kiosk' 'ok' (Get-Msg 'kiosk_ok' $state.kioskUser) } else { Add-Check 'task_kiosk' 'fail' $m }
  }
  Test-Run 'box_account' {
    $o = @(Get-PortOwner $port | Where-Object { $_.Address -eq '127.0.0.1' -or $_.Address -eq '0.0.0.0' -or $_.Address -eq '::' -or $_.Address -eq '::1' })
    if ($o.Count -eq 0) { Add-Check 'box_account' 'fail' (Get-Msg 'acct_nolisten' $port); return }
    $bad = @()
    foreach ($x in $o) {
      $sid = ConvertTo-SidText ([string]$x.Owner)
      if ($sid -ne $script:SidService) { $bad += (Get-Msg 'acct_owner' $x.Pid $x.Name $x.Owner) }
      elseif ($x.Name -ne 'node.exe' -or ([string]$x.CommandLine).IndexOf($P.NodeExe, [System.StringComparison]::OrdinalIgnoreCase) -lt 0) {
        $bad += (Get-Msg 'acct_notnode' $x.Pid)
      }
    }
    if ($bad.Count -eq 0) { Add-Check 'box_account' 'ok' (Get-Msg 'acct_ok') } else { Add-Check 'box_account' 'fail' ($bad -join '; ') }
  }
  Test-Run 'acl_data' {
    if (-not (Test-Path -LiteralPath $P.DataDir -PathType Container)) { Add-Check 'acl_data' 'fail' (Get-Msg 'data_none' $P.DataDir); return }
    # The parent folder (%ProgramData%\MAXCOM) and backups\ matter too: a link or a user-writable parent lets a standard
    # user swap data\ for a junction.
    $probs = @()
    foreach ($x in @($P.MaxcomHome, $P.DataDir, $P.Backups, $P.HomeLogs)) {
      if ((Test-Path -LiteralPath $x) -and (Test-IsReparsePoint $x)) { $probs += (Get-Msg 'is_link' $x) }
    }
    if (Test-Path -LiteralPath $P.MaxcomHome -PathType Container) {
      $hw = @(Get-UntrustedWriters $P.MaxcomHome)
      if ($hw.Count -gt 0) { $probs += (Get-Msg 'parent_write' $P.MaxcomHome ($hw -join ', ')) }
    }
    # data is protected; secret and pki carry exactly the contract; everything below inherits (module).
    $probs += @(Get-MaxcomDataAclProblem $P.DataDir -ServiceSid $script:SidService)
    if ($probs.Count -eq 0) { Add-Check 'acl_data' 'ok' (Get-Msg 'acl_data_ok') }
    else { Add-Check 'acl_data' 'fail' ((($probs | Select-Object -First 3) -join '; ') + $(if ($probs.Count -gt 3) { (Get-Msg 'more' ($probs.Count - 3)) } else { '' })) }
  }
  Test-Run 'acl_root' {
    if (-not (Test-Path -LiteralPath $root -PathType Container)) { Add-Check 'acl_root' 'fail' (Get-Msg 'root_none' $root); return }
    $w = @()
    foreach ($p in @($root, $P.Bin, $P.Releases, $P.Runtime, $P.State, $P.Launcher, $P.StartCmd, $P.BoxConfig)) {
      if (Test-Path -LiteralPath $p) { $w += @(Get-UntrustedWriters $p) }
    }
    $w = @($w | Select-Object -Unique)
    if ($w.Count -eq 0) { Add-Check 'acl_root' 'ok' (Get-Msg 'acl_root_ok') }
    else { Add-Check 'acl_root' 'fail' (Get-Msg 'acl_root_bad' (($w | Select-Object -First 4) -join ', ')) }
  }
}

if ($skipSys) { Add-Check 'disk' 'skip' $sysSkipText }
else {
  Test-Run 'disk' {
    $drives = @()
    foreach ($p in @($root, $P.DataDir)) {
      $r = [System.IO.Path]::GetPathRoot($p)
      if ($r -and $drives -notcontains $r) { $drives += $r }
    }
    $low = @()
    $minFree = 2GB
    foreach ($d in $drives) {
      $di = New-Object System.IO.DriveInfo($d)
      if ($di.AvailableFreeSpace -lt $minFree) { $low += (Get-Msg 'disk_low' $d ($di.AvailableFreeSpace / 1GB)) }
    }
    if ($low.Count -eq 0) { Add-Check 'disk' 'ok' (Get-Msg 'disk_ok') } else { Add-Check 'disk' 'fail' ($low -join '; ') }
  }
}

if ($skipSys) { Add-Check 'log_warnings' 'skip' $sysSkipText }
elseif (-not $elevated) { Add-Check 'log_warnings' 'skip' $adminSkipText }
else {
  Test-Run 'log_warnings' {
    if (-not (Test-Path -LiteralPath $P.BoxLog -PathType Leaf)) { Add-Check 'log_warnings' 'ok' (Get-Msg 'log_none'); return }
    $hits = @(Get-Content -LiteralPath $P.BoxLog -Tail 2000 -Encoding UTF8 | Where-Object { $_ -match 'WARNING|failed' } | Select-Object -Last 5)
    if ($hits.Count -eq 0) { Add-Check 'log_warnings' 'ok' (Get-Msg 'log_clean'); return }
    $lines = @($hits | ForEach-Object { Hide-Secrets ([string]$_) })
    Add-Check 'log_warnings' 'ok' (Get-Msg 'log_warn' $hits.Count ($lines -join ' | '))
  }
}

if ($ExpectBoxId -eq '') { Add-Check 'box_id' 'skip' (Get-Msg 'id_skip') }
else {
  Test-Run 'box_id' {
    $kf = Join-Path $P.Secret 'box.key'
    if (-not (Test-Path -LiteralPath $kf -PathType Leaf)) { Add-Check 'box_id' 'fail' (Get-Msg 'id_nokey'); return }
    $bytes = $null
    try { $bytes = [System.IO.File]::ReadAllBytes($kf) }
    catch [System.UnauthorizedAccessException] { Add-Check 'box_id' 'skip' $adminSkipText; return }
    if ($bytes.Length -ne 32) { Add-Check 'box_id' 'fail' (Get-Msg 'id_badlen'); return }
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try { $h = (($sha.ComputeHash($bytes) | ForEach-Object { $_.ToString('x2') }) -join '') } finally { $sha.Dispose() }
    $id = $h.Substring(0, 16)
    if ($id -eq $ExpectBoxId) { Add-Check 'box_id' 'ok' (Get-Msg 'id_ok' $id) }
    else { Add-Check 'box_id' 'fail' (Get-Msg 'id_bad' $id $ExpectBoxId) }
  }
}

# The Box capability level: the stored result only (the command with --show reads a file; it never starts a trial and ends in 15 s).
# No command, no node or a failing command is a LANGKAU line: the level is information, never a reason to fail the check.
Test-Run 'capability' {
  $r = Invoke-MaxcomCapability -Mode show -Paths $P -Port $port
  if (-not $r.Ran -or $r.Why -ne '') { Add-Check 'capability' 'skip' (Get-Msg 'cap_skip' $r.Why); return }
  $text = Get-MaxcomCapabilityText -Lang $script:RenderLang -Level $r.Level -Ar $script:ArData
  $detail = @($r.Lines | Where-Object { $_ -notmatch '^level: ' })
  if ($detail.Count -gt 0) { $text = $text + ' | ' + ($detail -join ' | ') }
  Add-Check 'capability' 'ok' $text
}

# ---------------------------------------------------------------------------------------------
# Report
# ---------------------------------------------------------------------------------------------

$failed = @($script:Checks | Where-Object { $_.state -eq 'fail' })
$allOk = ($failed.Count -eq 0)

if ($Json) {
  $obj = [ordered]@{ ok = $allOk; checks = @($script:Checks.ToArray()) }
  Write-Output (ConvertTo-Json -InputObject $obj -Depth 4 -Compress)
} elseif ($windowMode) {
  Show-ReportWindow @($script:Checks.ToArray())
  if ($allOk) { exit 100 } else { exit 101 }
} else {
  foreach ($c in $script:Checks) {
    switch ($c.state) {
      'ok' { Write-Host "OK $($c.id) $($c.text)" }
      'fail' { Write-Host "GAGAL: $($c.id): $($c.text)" }
      default { Write-Host "LANGKAU $($c.id): $($c.text)" }
    }
  }
  if ($allOk) { Write-Host (Get-Msg 'sum_ok') }
  else { Write-Host (Get-Msg 'sum_fail' $failed.Count) }
}
if ($allOk) { exit 0 } else { exit 1 }
