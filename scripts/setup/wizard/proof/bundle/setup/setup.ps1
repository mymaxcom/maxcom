<#
  UI PROOF STUB ONLY. Never part of a release bundle.
  Stands in for setup.ps1 when maxcom-setup.iss is compiled with /DUiProof=1, so the wizard pages can be looked at on a
  developer PC without installing anything. It changes nothing on the computer: it only prints a realistic sequence of
  output lines and @@MAXCOM marker lines with short pauses.
  -Proof ok|warn|fail|update picks the outcome (passed by the proof exe from its /PROOF= switch).
#>
param(
  [switch]$Wizard,
  [string]$Lang = 'ms',
  [string]$Kiosk = '',
  [string]$Surau = '',
  [string]$MigrateFrom = '',
  [string]$DataDir = '',
  [string]$CloudUrl = '',
  [switch]$Yes,
  [switch]$Silent,
  [string]$KioskUser = '',
  [ValidateSet('ok', 'warn', 'fail', 'update')][string]$Proof = 'ok'
)
$ErrorActionPreference = 'Stop'

function Say([string]$Text, [int]$Ms = 250) {
  [Console]::Out.WriteLine($Text)
  [Console]::Out.Flush()
  if ($Ms -gt 0) { Start-Sleep -Milliseconds $Ms }
}

$mode = $Kiosk
if ($mode -eq '') { $mode = 'khas' }
$names = @('', 'salin-persediaan', 'henti-kotak', 'runtime-alat', 'keluaran', 'konfigurasi', 'folder-data', 'sijil', 'tembok-api', 'tugas', 'kuasa', 'mula-semak')
$slow = @{ 3 = 1400; 4 = 1200; 7 = 1500; 9 = 1200 }

Say '@@MAXCOM begin 11' 100
Say "OK pra-semak: bundle disahkan (versi 2026.11.16), tiada apa diubah lagi (lang $Lang, kiosk $mode)" 600
for ($n = 1; $n -le 11; $n++) {
  Say "@@MAXCOM step $n $($names[$n])" 150
  if ($n -eq 8 -and $Proof -eq 'fail') {
    Say 'SET 8 tembok-api: menambah peraturan MAXCOM Box HTTPS (TCP 8443, subnet tempatan)' 900
    Say 'GAGAL: peraturan tembok api tidak dapat ditambah (Akses ditolak)' 200
    Say '@@MAXCOM fail 8' 50
    Say '@@MAXCOM reason GAGAL: peraturan tembok api tidak dapat ditambah (Akses ditolak). Pastikan pemasang dijalankan sebagai pentadbir.' 50
    Say '@@MAXCOM end fail' 0
    exit 1
  }
  if ($n -eq 11) {
    Say 'Menunggu kotak menjawab (paling lama 90 saat)...' 4500
  } else {
    $ms = 500
    if ($slow.ContainsKey($n)) { $ms = $slow[$n] }
    Say "SET $n $($names[$n]): sedang dibuat" $ms
  }
  if ($n -eq 10 -and $Proof -eq 'warn') {
    Say 'AMARAN 10 kuasa (mikrofon): akses mikrofon tidak dapat ditetapkan' 200
    Say '@@MAXCOM warn mic' 50
  }
  Say "SET $n $($names[$n]): selesai" 150
  Say "@@MAXCOM done $n" 100
}
Say "@@MAXCOM info kiosk=$mode" 50
Say '@@MAXCOM info boxname=box1-surau.local' 50
if ($Proof -eq 'warn') { Say '@@MAXCOM end warn' 0 } else { Say '@@MAXCOM end ok' 0 }
exit 0
