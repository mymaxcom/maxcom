<#
.SYNOPSIS
  MAXCOM: make sure the four live firewall rules exist and are exactly right. Windows PowerShell 5.1.

.DESCRIPTION
  Keeps three inbound UDP rules and one inbound TCP rule, on every network profile (Windows may call the
  Wi-Fi Private or Public), open to the local subnet only:
    "MAXCOM Live WebRTC"  UDP 8189  (WebRTC / ICE)
    "MAXCOM Live SRT"     UDP 8890  (SRT, the phone's stream)
    "MAXCOM Live RTP"     UDP 8000-8001  (RTP and RTCP of the external camera over UDP transport)
    "MAXCOM Live RTMP"    TCP 1935  (RTMP in, from a laptop or camera that pushes; always present, the listener
                          behind it is on only while an RTMP source is offered)
  A rule that is already exactly right is left alone; a missing or different one is deleted by name and
  added again. Nothing else is changed or written. Changing the firewall needs an elevated process, so
  without an administrator window the script exits 1 with a message and touches nothing.

  Run by scripts\install-live-tools.ps1 (once, elevated), by the scheduled task "MAXCOM Live Firewall"
  at every boot, and by the box itself at start when it runs elevated.

.PARAMETER WebrtcPort  UDP port of MAXCOM Live WebRTC (default 8189).
.PARAMETER SrtPort     UDP port of MAXCOM Live SRT (default 8890).
.PARAMETER RtpPorts    UDP ports of MAXCOM Live RTP: the RTP and RTCP pair (default 8000-8001).
.PARAMETER RtmpPort    TCP port of MAXCOM Live RTMP (default 1935).
#>
[CmdletBinding()]
param(
  [int]$WebrtcPort = 8189,
  [int]$SrtPort = 8890,
  [ValidatePattern('^[0-9]{1,5}(-[0-9]{1,5})?$')][string]$RtpPorts = '8000-8001',
  [int]$RtmpPort = 1935
)

$ErrorActionPreference = 'Stop'

$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) {
  Write-Host 'This needs an elevated PowerShell (Run as administrator) to change the Windows Firewall.'
  Write-Host 'Nothing was changed.'
  exit 1
}

# True when the existing rule(s) of this name are exactly the wanted one (one copy, enabled, inbound, the
# protocol, the port, allow, every profile, local subnet). An unreadable answer counts as "different": the rule is re-made.
function Test-RuleExact([string]$Name, [string]$Port, [string]$Protocol) {
  $text = (& netsh advfirewall firewall show rule name="$Name" verbose) | Out-String
  if ($LASTEXITCODE -ne 0) { return $false }
  $blocks = @($text -split '(?m)^\s*Rule Name:' | Where-Object { $_ -match 'Enabled:' })
  if ($blocks.Count -ne 1) { return $false }
  $b = $blocks[0]
  foreach ($want in @('Enabled:\s+Yes', 'Direction:\s+In\b', "Protocol:\s+$($Protocol.ToUpperInvariant())", "LocalPort:\s+$Port\b", 'Action:\s+Allow', 'RemoteIP:\s+LocalSubnet\b', 'Profiles:\s+Domain,Private,Public')) {
    if ($b -notmatch "(?m)^\s*$want") { return $false }
  }
  return $true
}

function Set-LiveRule([string]$Name, [string]$Port, [ValidateSet('udp', 'tcp')][string]$Protocol) {
  $label = $Protocol.ToUpperInvariant()
  if (Test-RuleExact $Name $Port $Protocol) {
    Write-Host "OK      $Name ($label $Port) already set."
    return
  }
  & netsh advfirewall firewall delete rule name="$Name" | Out-Null
  & netsh advfirewall firewall add rule name="$Name" dir=in action=allow protocol=$Protocol localport=$Port profile=any remoteip=localsubnet | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Could not add the firewall rule $Name" }
  Write-Host "SET     $Name ($label $Port), every network profile, local subnet only."
}

Set-LiveRule 'MAXCOM Live WebRTC' $WebrtcPort 'udp'
Set-LiveRule 'MAXCOM Live SRT' $SrtPort 'udp'
Set-LiveRule 'MAXCOM Live RTP' $RtpPorts 'udp'
Set-LiveRule 'MAXCOM Live RTMP' $RtmpPort 'tcp'
exit 0
