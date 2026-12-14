<#
.SYNOPSIS
  MAXCOM box installer for Windows: shared functions (paths, ACLs, bundle and archive checks,
  junctions, install state). Windows PowerShell 5.1, ASCII only, built-ins only.

.DESCRIPTION
  Imported by setup.ps1, doctor.ps1, uninstall.ps1, switch-release.ps1 and migrate-data.ps1 (from
  scripts\setup, from the bundle, or from <root>\bin: see Resolve-SetupScript).

  Rules this module keeps:
    - No function uses the current directory: every path must be a full path (drive letter).
    - Junctions are removed as links and never followed. PowerShell 5.1 Remove-Item -Recurse follows
      junctions, so deletes here walk the tree themselves and delete a reparse point as a link.
    - Archives are listed and checked before anything is extracted.
    - Nothing here prints or stores a secret.

  Deviation from the plan text, on purpose: junctions are made with New-Item -ItemType Junction and
  removed with [System.IO.Directory]::Delete(path, $false) instead of "cmd /c mklink /J" and
  "cmd /c rmdir". The effect is the same (no administrator needed, only the link is removed) and no
  command line is parsed by cmd.exe, so a folder name with & ' or spaces cannot change a command.

  Manifest format (manifest.json at the root of the setup bundle, written by build-setup.ps1):
    { "v": 1, "files": [ { "path": "payload/x.zip", "size": 123, "sha256": "<64 hex>" } ] }
  Paths are relative, forward slashes. Every file of the bundle except manifest.json must be listed.
#>

$ErrorActionPreference = 'Stop'

$script:SidSystem = 'S-1-5-18'
$script:SidAdmins = 'S-1-5-32-544'
$script:SidUsers = 'S-1-5-32-545'
$script:SidCreatorOwner = 'S-1-3-0'
$script:SidTrustedInstaller = 'S-1-5-80-956008885-3418522649-1831038044-1853292631-2271478464'
$script:PublicVersionPattern = '^[0-9]+\.[0-9]+\.[0-9]+$'
# A release folder is <version>, or <version>-b<N> for internal build N (1 to 9) of the same public version.
$script:VersionPattern = '^[0-9]+\.[0-9]+\.[0-9]+(-b[1-9])?$'

# ---------------------------------------------------------------------------------------------
# Small internal helpers (some exported because the other setup scripts need the same primitives)
# ---------------------------------------------------------------------------------------------

function Get-SystemTool([string]$Name) {
  return (Join-Path $env:SystemRoot ('System32\' + $Name))
}

function ConvertTo-FullPath {
  <# Full path without trailing slash. Refuses relative paths: nothing here uses the current directory. #>
  param([Parameter(Mandatory)][string]$Path)
  if ($Path -notmatch '^[A-Za-z]:[\\/]' -and $Path -notmatch '^\\\\') {
    throw "GAGAL: laluan mesti laluan penuh dengan huruf pemacu: $Path"
  }
  $p = [System.IO.Path]::GetFullPath($Path)
  $root = [System.IO.Path]::GetPathRoot($p)
  if ($p.Length -gt $root.Length) { $p = $p.TrimEnd('\') }
  return $p
}

function Test-PathInside {
  <# True when Child is Parent or below it (case-insensitive, whole path segments). #>
  param([string]$Child, [string]$Parent, [switch]$AllowEqual)
  $c = $Child.TrimEnd('\')
  $p = $Parent.TrimEnd('\')
  if ($c.Equals($p, [System.StringComparison]::OrdinalIgnoreCase)) { return [bool]$AllowEqual }
  return $c.StartsWith($p + '\', [System.StringComparison]::OrdinalIgnoreCase)
}

function Test-AnyPath([string]$Path) {
  # True also for a broken link (Test-Path says false for those).
  try { [void][System.IO.File]::GetAttributes($Path); return $true } catch { return $false }
}

function Test-IsReparsePoint {
  param([Parameter(Mandatory)][string]$Path)
  try { $a = [System.IO.File]::GetAttributes($Path) } catch { return $false }
  return ((([int]$a) -band 0x400) -ne 0)
}

function Get-LinkTarget {
  param([Parameter(Mandatory)][string]$Path)
  $item = Get-Item -LiteralPath $Path -Force
  $t = $item.Target
  if ($t -is [array]) { $t = $t | Select-Object -First 1 }
  if ($null -eq $t) { return $null }
  $t = [string]$t
  $t = $t -replace '^\\\?\?\\', ''
  return $t.TrimEnd('\')
}

function Get-SafeTree {
  <# Every entry below Dir (files, folders, links). Never descends into a reparse point. #>
  param([Parameter(Mandatory)][string]$Dir)
  $out = New-Object System.Collections.ArrayList
  $stack = New-Object System.Collections.Stack
  $stack.Push($Dir)
  while ($stack.Count -gt 0) {
    $d = $stack.Pop()
    foreach ($e in [System.IO.Directory]::GetFileSystemEntries($d)) {
      $attr = [int][System.IO.File]::GetAttributes($e)
      $isLink = (($attr -band 0x400) -ne 0)
      $isDir = (($attr -band 0x10) -ne 0)
      [void]$out.Add([pscustomobject]@{ Path = $e; IsDir = $isDir; IsLink = $isLink })
      if ($isDir -and -not $isLink) { $stack.Push($e) }
    }
  }
  return $out.ToArray()
}

function New-Junction([string]$Link, [string]$Target) {
  if ($Link -match '[\[\]\*\?]' -or $Target -match '[\[\]\*\?]') {
    throw "GAGAL: aksara [ ] * ? tidak dibenarkan dalam laluan pautan: $Link"
  }
  New-Item -ItemType Junction -Path $Link -Target $Target | Out-Null
}

function Assert-NoSecretKey($Obj, [string]$Where) {
  if ($null -eq $Obj) { return }
  $names = @()
  if ($Obj -is [System.Collections.IDictionary]) { $names = @($Obj.Keys) }
  elseif ($Obj -is [pscustomobject]) { $names = @($Obj.PSObject.Properties | ForEach-Object { $_.Name }) }
  foreach ($n in $names) {
    if ([string]$n -match '(?i)pass|secret|token|pfx|pwd|private|key') {
      throw "GAGAL: nama medan '$n' kelihatan seperti rahsia dan tidak boleh disimpan dalam state ($Where)"
    }
    if ($Obj -is [System.Collections.IDictionary]) { $child = $Obj[$n] } else { $child = $Obj.$n }
    if ($child -is [System.Collections.IDictionary] -or $child -is [pscustomobject]) { Assert-NoSecretKey $child "$Where.$n" }
  }
}

# ---------------------------------------------------------------------------------------------
# Paths, elevation, step output
# ---------------------------------------------------------------------------------------------

function Get-MaxcomPaths {
  <# Every path of the "Installed layout" as one object. Full paths, no trailing slash. #>
  param([string]$InstallRoot = '', [string]$DataDir = '')
  if ($InstallRoot -eq '') { $InstallRoot = Join-Path $env:ProgramFiles 'MAXCOM' }
  if ($DataDir -eq '') { $DataDir = Join-Path (Join-Path $env:ProgramData 'MAXCOM') 'data' }
  $root = ConvertTo-FullPath $InstallRoot
  $data = ConvertTo-FullPath $DataDir
  $home1 = Split-Path -Parent $data
  if ($null -eq $home1 -or $home1 -eq '') { throw "GAGAL: folder data tidak boleh berada di akar pemacu: $data" }
  $node = Join-Path $root 'runtime\node'
  $startMenu = Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu\Programs\MAXCOM'
  return [pscustomobject]@{
    InstallRoot  = $root
    Launcher     = Join-Path $root 'launcher.mjs'
    StartCmd     = Join-Path $root 'start.cmd'
    BoxConfig    = Join-Path $root 'box-config.json'
    PreviousTxt  = Join-Path $root 'previous.txt'
    RollbackJson = Join-Path $root 'rollback.json'
    Current      = Join-Path $root 'current'
    Releases     = Join-Path $root 'releases'
    Runtime      = Join-Path $root 'runtime'
    NodeDir      = $node
    NodeExe      = Join-Path $node 'node.exe'
    Tools        = Join-Path $root 'tools'
    LiveTools    = Join-Path $root 'tools\live'
    Bin          = Join-Path $root 'bin'
    State        = Join-Path $root 'state'
    InstallJson  = Join-Path $root 'state\install.json'
    PowerBefore  = Join-Path $root 'state\power-before.json'
    MaxcomHome   = $home1
    FirewallCopy = Join-Path $home1 'ensure-live-firewall.ps1'
    Backups      = Join-Path $home1 'backups'
    DataDir      = $data
    Db           = Join-Path $data 'surau.db'
    Secret       = Join-Path $data 'secret'
    Pki          = Join-Path $data 'pki'
    Logs         = Join-Path $data 'logs'
    BoxLog       = Join-Path $data 'logs\box.log'
    HomeLogs     = Join-Path $home1 'logs'
    CertRenewLog = Join-Path $home1 'logs\cert-renew.log'
    StartMenu    = $startMenu
    UninstallKey = 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\MAXCOM'
  }
}

function Test-MaxcomElevated {
  $id = [Security.Principal.WindowsIdentity]::GetCurrent()
  return ([Security.Principal.WindowsPrincipal]$id).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

$script:SidApi = $null

function Get-MaxcomSidType([System.Security.Principal.SecurityIdentifier]$Sid) {
  # SID_NAME_USE of LookupAccountSid (1 = a user; groups are 2, 4 or 5), 0 when Windows cannot say. The call is declared
  # in memory: no compiler and no temporary file in an elevated run.
  try {
    if ($null -eq $script:SidApi) {
      $asm = [AppDomain]::CurrentDomain.DefineDynamicAssembly((New-Object System.Reflection.AssemblyName 'MaxcomSidApi'), [System.Reflection.Emit.AssemblyBuilderAccess]::Run)
      $tb = $asm.DefineDynamicModule('MaxcomSidApi').DefineType('MaxcomSidApi', 'Public')
      $types = [type[]]@([string], [byte[]], [System.Text.StringBuilder], [int].MakeByRefType(), [System.Text.StringBuilder], [int].MakeByRefType(), [int].MakeByRefType())
      $m = $tb.DefinePInvokeMethod('LookupAccountSidW', 'advapi32.dll', 'Public,Static,PinvokeImpl', 'Standard', [bool], $types, 'Winapi', 'Unicode')
      $m.SetImplementationFlags('PreserveSig')
      $script:SidApi = $tb.CreateType()
    }
    # ::new, not New-Object: a PSObject wrapper is not accepted by Invoke
    $bytes = [byte[]]::new($Sid.BinaryLength)
    $Sid.GetBinaryForm($bytes, 0)
    $a = [object[]]@($null, $bytes, [System.Text.StringBuilder]::new(512), 512, [System.Text.StringBuilder]::new(512), 512, 0)
    if ($script:SidApi.GetMethod('LookupAccountSidW').Invoke($null, $a)) { return [int]$a[6] }
  } catch { }
  return 0
}

function Get-MaxcomKioskAccountProblem([string]$Name) {
  <# Can this account show the kiosk screen? '' = yes, 'tiada' = no such account, 'bukan' = not a person's account
     (SYSTEM and the service accounts, well-known SIDs, any group). Members of Administrators are users and pass. #>
  if ($Name -match '^(NT AUTHORITY\\)?(SYSTEM|LOCAL SERVICE|NETWORK SERVICE)$') { return 'bukan' }
  # a bare name is a local account first (a user may be called the same as the computer)
  $try = @($Name)
  if ($Name -notmatch '\\') { $try = @("$env:COMPUTERNAME\$Name", $Name) }
  $sid = $null
  foreach ($n in $try) {
    try { $sid = (New-Object System.Security.Principal.NTAccount($n)).Translate([System.Security.Principal.SecurityIdentifier]); break } catch { }
  }
  if ($null -eq $sid) { return 'tiada' }
  # only local or domain accounts (S-1-5-21) and Entra ID accounts (S-1-12-1) can be a person
  if ($sid.Value -notmatch '^S-1-(5-21|12-1)-') { return 'bukan' }
  if (@(0, 1) -notcontains (Get-MaxcomSidType $sid)) { return 'bukan' }
  return ''
}

function Resolve-SetupScript {
  <# Finds a sibling script: the module's folder first, then its parent (scripts\setup, scripts, bundle, <root>\bin). #>
  param([Parameter(Mandatory, Position = 0)][string]$Name)
  if ($Name -notmatch '^[A-Za-z0-9][A-Za-z0-9._ -]*$') { throw "GAGAL: nama skrip tidak sah: $Name" }
  $here = $PSScriptRoot
  $parent = Split-Path -Parent $here
  foreach ($dir in @($here, $parent)) {
    if ($null -eq $dir -or $dir -eq '') { continue }
    $p = Join-Path $dir $Name
    if (Test-Path -LiteralPath $p -PathType Leaf) { return $p }
  }
  throw "GAGAL: skrip $Name tidak dijumpai di $here atau $parent"
}

function Write-Step {
  param(
    [Parameter(Mandatory, Position = 0)][ValidateSet('OK', 'SET', 'DRYRUN', 'GAGAL', 'LANGKAU')][string]$Status,
    [Parameter(Mandatory, Position = 1)][string]$Name,
    [Parameter(Position = 2)][string]$Text = ''
  )
  switch ($Status) {
    'OK' { if ($Text -eq '') { $line = "OK $Name sudah siap" } else { $line = "OK $Name $Text" } }
    'SET' { $line = "SET $Name`: $Text" }
    'DRYRUN' { $line = "DRYRUN $Name`: $Text" }
    'LANGKAU' { $line = "LANGKAU $Name`: $Text" }
    'GAGAL' { $line = "GAGAL: $Name`: $Text"; $script:LastFailure = "$Name`: $Text" }
  }
  Write-Host $line
}

function Get-LastStepFailure {
  <# The "<step>: <reason>" text of the last GAGAL line Write-Step printed, or '' (the wizard shows it as the reason). #>
  if ($null -eq $script:LastFailure) { return '' }
  return [string]$script:LastFailure
}

function Test-MaxcomLang([string]$Lang) {
  return ($Lang -cin @('ms', 'en', 'ar'))
}

function Get-MaxcomStartNames {
  <#
    The Start menu shortcut names (without .lnk) for one language: Display, Check, Remove, Stop. The Arabic names are
    built from code points so this file stays ASCII.
  #>
  param([Parameter(Mandatory, Position = 0)][string]$Lang)
  switch ($Lang) {
    'ms' { return @{ Display = 'Skrin MAXCOM'; Check = 'Semak MAXCOM'; Remove = 'Buang MAXCOM'; Stop = 'Henti skrin MAXCOM' } }
    'en' { return @{ Display = 'MAXCOM display'; Check = 'MAXCOM health check'; Remove = 'Remove MAXCOM'; Stop = 'Stop MAXCOM display' } }
    'ar' {
      $screen = -join ([char[]](0x634, 0x627, 0x634, 0x629))
      $check = -join ([char[]](0x641, 0x62D, 0x635))
      $remove = -join ([char[]](0x625, 0x632, 0x627, 0x644, 0x629))
      $stopWord = -join ([char[]](0x625, 0x64A, 0x642, 0x627, 0x641))
      return @{
        Display = "$screen MAXCOM"; Check = "$check MAXCOM"; Remove = "$remove MAXCOM"; Stop = "$stopWord $screen MAXCOM"
      }
    }
    default { throw "GAGAL: bahasa tidak sah: $Lang (ms, en atau ar)" }
  }
}

function Remove-MaxcomOtherLangShortcuts {
  <#
    Deletes the .lnk files that carry the known names of the OTHER two languages, only inside the folder named MAXCOM.
    Returns the file names removed. Never touches a name that is not in the table.
  #>
  param([Parameter(Mandatory, Position = 0)][string]$Folder, [Parameter(Mandatory, Position = 1)][string]$Lang)
  $removed = @()
  if ((Split-Path -Leaf $Folder) -cne 'MAXCOM') { return $removed }
  if (-not (Test-Path -LiteralPath $Folder -PathType Container)) { return $removed }
  $keep = @{}
  $mine = Get-MaxcomStartNames $Lang
  foreach ($k in $mine.Keys) { $keep[[string]$mine[$k]] = $true }
  foreach ($other in @('ms', 'en', 'ar')) {
    if ($other -ceq $Lang) { continue }
    $names = Get-MaxcomStartNames $other
    foreach ($k in $names.Keys) {
      $n = [string]$names[$k]
      if ($keep.ContainsKey($n)) { continue }
      $f = Join-Path $Folder ($n + '.lnk')
      if (Test-Path -LiteralPath $f -PathType Leaf) {
        [System.IO.File]::Delete($f)
        $removed += ($n + '.lnk')
      }
    }
  }
  return $removed
}

function Invoke-Step {
  <#
    Runs one named setup step. The action returns $true when it changed something (prints SET) or
    $false when everything was already in place (prints OK ... sudah siap); only its last output
    value counts. With -DryRun nothing runs and one DRYRUN line is printed. A failure prints
    "GAGAL: <name>: <reason>" and throws, so the setup stops with the step name.
  #>
  param(
    [Parameter(Mandatory)][string]$Name,
    [Parameter(Mandatory)][scriptblock]$Action,
    [switch]$DryRun,
    [string]$Describe = ''
  )
  if ($DryRun) {
    if ($Describe -eq '') { $Describe = 'langkah ini akan dijalankan' }
    Write-Step 'DRYRUN' $Name $Describe
    return $false
  }
  try {
    $result = @(& $Action)
  } catch {
    Write-Step 'GAGAL' $Name $_.Exception.Message
    throw "GAGAL: $Name"
  }
  $changed = $false
  if ($result.Count -gt 0) { $changed = [bool]$result[$result.Count - 1] }
  if ($changed) { Write-Step 'SET' $Name 'selesai' } else { Write-Step 'OK' $Name }
  return $changed
}

# ---------------------------------------------------------------------------------------------
# ACLs
# ---------------------------------------------------------------------------------------------

function Get-UntrustedWriters {
  <#
    Names that can write to Path but are not SYSTEM, Administrators, TrustedInstaller or CREATOR OWNER
    (plus -AlsoTrusted SIDs). Includes an untrusted owner. A missing path gives an empty list: callers
    check existence themselves.
  #>
  param([Parameter(Mandatory, Position = 0)][string]$Path, [string[]]$AlsoTrusted = @())
  $trusted = @($script:SidSystem, $script:SidAdmins, $script:SidCreatorOwner, $script:SidTrustedInstaller) + @($AlsoTrusted)
  $found = @()
  if (-not (Test-Path -LiteralPath $Path)) { return $found }
  $acl = Get-Acl -LiteralPath $Path
  # WriteData, AppendData, WriteExtendedAttributes, WriteAttributes, Delete, DeleteSubdirectoriesAndFiles,
  # ChangePermissions, TakeOwnership, plus GenericWrite and GenericAll bits.
  $writeMask = 0x2 -bor 0x4 -bor 0x10 -bor 0x100 -bor 0x10000 -bor 0x40 -bor 0x40000 -bor 0x80000 -bor 0x40000000 -bor 0x10000000
  foreach ($ace in $acl.Access) {
    if ($ace.AccessControlType -ne 'Allow') { continue }
    if ((([int]$ace.FileSystemRights) -band $writeMask) -eq 0) { continue }
    try { $sid = $ace.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value } catch { $sid = [string]$ace.IdentityReference }
    if ($trusted -contains $sid) { continue }
    $found += [string]$ace.IdentityReference
  }
  try { $ownerSid = $acl.GetOwner([Security.Principal.SecurityIdentifier]).Value } catch { $ownerSid = '' }
  if ($ownerSid -ne '' -and $trusted -notcontains $ownerSid) { $found += "owner $ownerSid" }
  return $found
}

function Get-AclEntryProblem {
  <# Problems when Path has an entry that is not an Allow for one of AllowedSids. #>
  param([string]$Path, [string[]]$AllowedSids, [switch]$ExpectProtected, [switch]$ExpectInherited)
  $probs = @()
  $acl = Get-Acl -LiteralPath $Path
  if ($ExpectProtected -and -not $acl.AreAccessRulesProtected) { $probs += "$Path : pewarisan kebenaran masih hidup" }
  if ($ExpectInherited -and $acl.AreAccessRulesProtected) { $probs += "$Path : pewarisan kebenaran tidak diwarisi daripada folder" }
  foreach ($ace in $acl.Access) {
    try { $sid = $ace.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value } catch { $sid = [string]$ace.IdentityReference }
    if ($ace.AccessControlType -ne 'Allow') { $probs += "$Path : entri tolak $($ace.IdentityReference)"; continue }
    if ($AllowedSids -notcontains $sid) { $probs += "$Path : entri tidak dibenarkan $($ace.IdentityReference)" }
  }
  return $probs
}

function Invoke-Icacls([string[]]$Arguments) {
  $icacls = Get-SystemTool 'icacls.exe'
  $out = & $icacls @Arguments
  if ($LASTEXITCODE -ne 0) { throw ("GAGAL: icacls " + ($Arguments -join ' ') + " gagal (kod $LASTEXITCODE): " + ($out -join ' ')) }
}

function Set-MaxcomRootAcl {
  <#
    Install root: inheritance off; SYSTEM full, Administrators full, Users read and execute; owner
    Administrators. Needs an elevated shell. Verified with Get-UntrustedWriters.
  #>
  param([Parameter(Mandatory, Position = 0)][string]$Root, [switch]$DryRun)
  $r = ConvertTo-FullPath $Root
  $grants = @("*$($script:SidSystem):(OI)(CI)F", "*$($script:SidAdmins):(OI)(CI)F", "*$($script:SidUsers):(OI)(CI)RX")
  if ($DryRun) {
    Write-Host "DRYRUN acl akar: icacls `"$r`" /inheritance:r /grant:r $($grants -join ' ') ; /setowner *$($script:SidAdmins)"
    return $false
  }
  if (-not (Test-MaxcomElevated)) { throw 'GAGAL: perlukan Run as administrator untuk menetapkan kebenaran folder pemasangan' }
  if (-not (Test-Path -LiteralPath $r -PathType Container)) { throw "GAGAL: folder pemasangan tiada: $r" }
  if (Test-IsReparsePoint $r) { throw "GAGAL: folder pemasangan ialah pautan, bukan folder sebenar: $r" }
  Invoke-Icacls (@($r, '/inheritance:r', '/grant:r') + $grants)
  Invoke-Icacls @($r, '/setowner', "*$($script:SidAdmins)")
  $bad = @(Get-UntrustedWriters $r)
  if ($bad.Count -gt 0) { throw "GAGAL: folder pemasangan masih boleh ditulis oleh: $($bad -join ', ')" }
  $probs = @(Get-AclEntryProblem $r @($script:SidSystem, $script:SidAdmins, $script:SidUsers) -ExpectProtected)
  if ($probs.Count -gt 0) { throw ("GAGAL: " + ($probs -join '; ')) }
  return $true
}

function Get-MaxcomAclContract {
  <#
    The ONE ACL contract for data\secret ('secret') and data\pki ('pki'), inheritance off. Used by
    Set-MaxcomDataAcl (apply), Get-MaxcomDataAclProblem (verify; setup and doctor) and mirrored as
    icacls text in box-ca.ps1 and install-cert-renew-task.ps1.
      secret: SYSTEM and Administrators full; the box account (S-1-5-19) Modify on what is INSIDE the folder
              (inherit-only entry) and, on the folder itself, only read, create files and subfolders and
              write attributes: no DELETE and no delete-child, so the box account can neither rename nor
              replace the folder (a junction planted there would be followed by SYSTEM code).
      pki:    SYSTEM and Administrators full; the box account read and execute only. No Users entry.
    Rights are the numeric NTFS masks that icacls F, M and RX produce (2032127, 1245631, 1179817), and
    1180095 for icacls (RX,WD,AD,WEA,WA). Inherit 3 = container+object inherit; Propagation 2 = inherit only.
  #>
  param(
    [Parameter(Mandatory, Position = 0)][ValidateSet('secret', 'pki')][string]$Kind,
    [Parameter(Mandatory)][string]$ServiceSid
  )
  if ($ServiceSid -notmatch '^S-1-\d+(-\d+)+$') { throw "GAGAL: SID akaun perkhidmatan tidak sah: $ServiceSid" }
  $rules = @(
    [pscustomobject]@{ Sid = $script:SidSystem; Rights = 2032127; Inherit = 3; Propagation = 0 },
    [pscustomobject]@{ Sid = $script:SidAdmins; Rights = 2032127; Inherit = 3; Propagation = 0 }
  )
  if ($Kind -eq 'secret') {
    $rules += [pscustomobject]@{ Sid = $ServiceSid; Rights = 1245631; Inherit = 3; Propagation = 2 }
    $rules += [pscustomobject]@{ Sid = $ServiceSid; Rights = 1180095; Inherit = 0; Propagation = 0 }
  } else {
    $rules += [pscustomobject]@{ Sid = $ServiceSid; Rights = 1179817; Inherit = 3; Propagation = 0 }
  }
  return $rules
}

function Set-ExactDirAcl {
  <# Replaces the whole DACL of a folder in one step (inheritance off, nothing else kept). #>
  param([Parameter(Mandatory)][string]$Dir, [Parameter(Mandatory)][ValidateSet('secret', 'pki')][string]$Kind, [Parameter(Mandatory)][string]$ServiceSid)
  $sec = New-Object System.Security.AccessControl.DirectorySecurity
  $sec.SetAccessRuleProtection($true, $false)
  foreach ($r in (Get-MaxcomAclContract $Kind -ServiceSid $ServiceSid)) {
    $sid = New-Object System.Security.Principal.SecurityIdentifier($r.Sid)
    $rule = New-Object System.Security.AccessControl.FileSystemAccessRule(
      $sid,
      [System.Security.AccessControl.FileSystemRights][int]$r.Rights,
      [System.Security.AccessControl.InheritanceFlags][int]$r.Inherit,
      [System.Security.AccessControl.PropagationFlags][int]$r.Propagation,
      [System.Security.AccessControl.AccessControlType]::Allow)
    $sec.AddAccessRule($rule)
  }
  [System.IO.Directory]::SetAccessControl($Dir, $sec)
}

function Get-ExactAclProblem {
  <# Problems when Path does not carry exactly the contract of Kind (protected, no deny, no extra, none missing). #>
  param([Parameter(Mandatory)][string]$Path, [Parameter(Mandatory)][string]$Kind, [Parameter(Mandatory)][string]$ServiceSid)
  $probs = @()
  $acl = Get-Acl -LiteralPath $Path
  if (-not $acl.AreAccessRulesProtected) { $probs += "$Path : pewarisan kebenaran masih hidup" }
  $want = @(Get-MaxcomAclContract $Kind -ServiceSid $ServiceSid | ForEach-Object { "{0}|{1}|{2}|{3}" -f $_.Sid, $_.Rights, $_.Inherit, $_.Propagation })
  $have = @()
  foreach ($ace in $acl.Access) {
    try { $sid = $ace.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value } catch { $sid = [string]$ace.IdentityReference }
    if ($ace.AccessControlType -ne 'Allow') { $probs += "$Path : entri tolak $($ace.IdentityReference)"; continue }
    $key = "{0}|{1}|{2}|{3}" -f $sid, ([int]$ace.FileSystemRights), ([int]$ace.InheritanceFlags), ([int]$ace.PropagationFlags)
    if ($ace.IsInherited) { $probs += "$Path : entri diwarisi $($ace.IdentityReference)" }
    if ($want -notcontains $key) { $probs += "$Path : entri tidak dibenarkan $($ace.IdentityReference) (hak $([int]$ace.FileSystemRights))" }
    $have += $key
  }
  foreach ($k in $want) {
    if ($have -notcontains $k) { $probs += "$Path : entri yang dijangka tiada ($k)" }
  }
  return $probs
}

function Get-MaxcomDataAclProblem {
  <#
    Problems with the data folder ACL, empty when it is right. data\: inheritance off, only SYSTEM,
    Administrators and the service account. data\secret and data\pki: exactly Get-MaxcomAclContract.
    Everything below inherits, with no entry for any other account; nothing below pki\ can be written by
    the service account. Does not descend into links. Looks at the first 600 entries.
  #>
  param([Parameter(Mandatory, Position = 0)][string]$Data, [Parameter(Mandatory)][string]$ServiceSid)
  $d = ConvertTo-FullPath $Data
  if (-not (Test-Path -LiteralPath $d -PathType Container)) { return @("folder data tiada: $d") }
  $allowed = @($script:SidSystem, $script:SidAdmins, $ServiceSid)
  $probs = @(Get-AclEntryProblem $d $allowed -ExpectProtected)
  $special = @{}
  foreach ($kind in @('secret', 'pki')) {
    $p = Join-Path $d $kind
    if (-not (Test-AnyPath $p)) { $probs += "folder $kind tiada: $p"; continue }
    if (Test-IsReparsePoint $p) { $probs += "$p ialah pautan (reparse point)"; continue }
    if (-not (Test-Path -LiteralPath $p -PathType Container)) { $probs += "$p bukan folder"; continue }
    $special[$p.ToLowerInvariant()] = $kind
    $probs += @(Get-ExactAclProblem $p $kind $ServiceSid)
  }
  $pkiLower = (Join-Path $d 'pki').ToLowerInvariant()
  $seen = 0
  $queue = New-Object System.Collections.Queue
  $queue.Enqueue($d)
  while ($queue.Count -gt 0 -and $seen -lt 600) {
    $dir = [string]$queue.Dequeue()
    foreach ($e in [System.IO.Directory]::GetFileSystemEntries($dir)) {
      $seen++
      if ($seen -gt 600) { break }
      $attr = [int][System.IO.File]::GetAttributes($e)
      if (($attr -band 0x400) -ne 0) { continue }
      $isDir = (($attr -band 0x10) -ne 0)
      $lower = $e.ToLowerInvariant()
      if (-not $special.ContainsKey($lower)) {
        $probs += @(Get-AclEntryProblem $e $allowed -ExpectInherited)
        if ($lower -eq $pkiLower -or $lower.StartsWith($pkiLower + '\')) {
          $w = @(Get-UntrustedWriters $e | Where-Object { $_ -notlike 'owner *' })
          if ($w.Count -gt 0) { $probs += "$e : boleh ditulis oleh $($w -join ', ')" }
        }
      }
      if ($isDir) { $queue.Enqueue($e) }
    }
  }
  return $probs
}

function Test-MaxcomDataAcl {
  param([Parameter(Mandatory, Position = 0)][string]$Data, [Parameter(Mandatory)][string]$ServiceSid)
  return (@(Get-MaxcomDataAclProblem $Data -ServiceSid $ServiceSid).Count -eq 0)
}

function Set-MaxcomDataAcl {
  <#
    Data folder: inheritance off; SYSTEM full, Administrators full, the service account modify, nobody
    else. Existing children are reset to inherit from the folder (each top-level child, not the folder
    itself, so the folder keeps its own protected ACL), EXCEPT secret\ and pki\: those are created when
    missing, refuse to be links, and get the exact Get-MaxcomAclContract (their own children are reset to
    inherit from them). Verified with Get-MaxcomDataAclProblem. Running it twice changes nothing.
  #>
  param(
    [Parameter(Mandatory, Position = 0)][string]$Data,
    [Parameter(Mandatory)][string]$ServiceSid,
    [switch]$DryRun
  )
  if ($ServiceSid -notmatch '^S-1-\d+(-\d+)+$') { throw "GAGAL: SID akaun perkhidmatan tidak sah: $ServiceSid" }
  $d = ConvertTo-FullPath $Data
  $grants = @("*$($script:SidSystem):(OI)(CI)F", "*$($script:SidAdmins):(OI)(CI)F", "*${ServiceSid}:(OI)(CI)M")
  if ($DryRun) {
    Write-Host "DRYRUN acl data: icacls `"$d`" /inheritance:r /grant:r $($grants -join ' ') ; reset anak ; secret dan pki ikut kontrak (akaun MAXCOM tiada DELETE pada folder itu sendiri)"
    return $false
  }
  if (-not (Test-Path -LiteralPath $d -PathType Container)) { throw "GAGAL: folder data tiada: $d" }
  if (Test-IsReparsePoint $d) { throw "GAGAL: folder data ialah pautan, bukan folder sebenar: $d" }
  Invoke-Icacls (@($d, '/inheritance:r', '/grant:r') + $grants)
  foreach ($kind in @('secret', 'pki')) {
    $p = Join-Path $d $kind
    if (Test-AnyPath $p) {
      if (Test-IsReparsePoint $p) { throw "GAGAL: $p ialah pautan (reparse point), bukan folder sebenar" }
      if (-not (Test-Path -LiteralPath $p -PathType Container)) { throw "GAGAL: $p bukan folder" }
    } else {
      [void][System.IO.Directory]::CreateDirectory($p)
    }
  }
  foreach ($child in [System.IO.Directory]::GetFileSystemEntries($d)) {
    $leaf = [System.IO.Path]::GetFileName($child)
    $kind = ''
    if ($leaf -ieq 'secret') { $kind = 'secret' } elseif ($leaf -ieq 'pki') { $kind = 'pki' }
    if ($kind -eq '') {
      # /L: act on a link itself, never on what it points to. /C: go on after an error and report it by exit code.
      Invoke-Icacls @($child, '/reset', '/T', '/C', '/L', '/Q')
      continue
    }
    Set-ExactDirAcl $child $kind $ServiceSid
    foreach ($inner in [System.IO.Directory]::GetFileSystemEntries($child)) {
      Invoke-Icacls @($inner, '/reset', '/T', '/C', '/L', '/Q')
    }
  }
  $probs = @(Get-MaxcomDataAclProblem $d -ServiceSid $ServiceSid)
  if ($probs.Count -gt 0) { throw ("GAGAL: kebenaran folder data tidak betul: " + (($probs | Select-Object -First 5) -join '; ')) }
  return $true
}

# ---------------------------------------------------------------------------------------------
# The folder that holds data\ and backups\ (%ProgramData%\MAXCOM) must be a folder of its own
# ---------------------------------------------------------------------------------------------

function Get-MaxcomHomeProblem {
  <#
    Setup locks the PARENT of the data folder and resets the ACL of everything in it except data\ and
    backups\. So that parent must be a dedicated folder: refused when it is a drive root, %ProgramData%,
    %SystemRoot%, %ProgramFiles%, %ProgramFiles(x86)%, the Users folder or a user profile, unless its
    name is MAXCOM or it is empty or holds only data, backups and logs. MAXCOM_EXTRA_PROTECTED_DIRS
    (semicolon list) can only ADD folders to the refused list; tests use it as a stand-in for a drive root.
  #>
  param([Parameter(Mandatory, Position = 0)][string]$Data)
  $d = ConvertTo-FullPath $Data
  $parent = Split-Path -Parent $d
  if ($null -eq $parent -or $parent -eq '') { return @("folder data tidak boleh berada di akar pemacu: $d") }
  $h = ConvertTo-FullPath $parent
  $root = [System.IO.Path]::GetPathRoot($h)
  $isRoot = ($h.Length -le $root.Length)
  $hit = $isRoot
  $guard = @($env:ProgramData, $env:SystemRoot, $env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:USERPROFILE)
  if ($env:SystemDrive) { $guard += (Join-Path $env:SystemDrive 'Users') }
  if ($env:MAXCOM_EXTRA_PROTECTED_DIRS) { $guard += @($env:MAXCOM_EXTRA_PROTECTED_DIRS -split ';') }
  foreach ($g in $guard) {
    if (-not $g) { continue }
    if ($g -notmatch '^[A-Za-z]:[\\/]') { continue }
    if ((ConvertTo-FullPath $g).Equals($h, [System.StringComparison]::OrdinalIgnoreCase)) { $hit = $true }
  }
  if (-not $hit) { return @() }
  if (-not $isRoot -and (Split-Path -Leaf $h) -ieq 'MAXCOM') { return @() }
  if (Test-Path -LiteralPath $h -PathType Container) {
    $names = @([System.IO.Directory]::GetFileSystemEntries($h) | ForEach-Object { [System.IO.Path]::GetFileName($_) })
    $other = @($names | Where-Object { @('data', 'backups', 'logs') -notcontains $_.ToLowerInvariant() })
    if ($other.Count -eq 0) { return @() }
  } else {
    return @()
  }
  return @("folder induk bagi folder data ($h) bukan folder khas MAXCOM: pemasangan akan mengunci dan menukar pemilik semua isinya. Pilih folder data seperti $((Join-Path $h 'MAXCOM\data')) .")
}

# ---------------------------------------------------------------------------------------------
# Backups
# ---------------------------------------------------------------------------------------------

function Remove-OldBackups {
  <#
    Keeps the newest -Keep database backups made by setup (folders named pre-<version>-<yyyyMMdd-HHmmss>)
    and removes the older ones with Remove-TreeSafe. Never touches -Except (the one just made), a link, or
    any other name (pre-install-* holds the migrated hand-run box and is never removed here).
    Returns the number removed.
  #>
  param([Parameter(Mandatory, Position = 0)][string]$BackupsDir, [int]$Keep = 3, [string]$Except = '')
  $b = ConvertTo-FullPath $BackupsDir
  if (-not (Test-Path -LiteralPath $b -PathType Container)) { return 0 }
  if (Test-IsReparsePoint $b) { throw "GAGAL: folder sandaran ialah pautan: $b" }
  $ex = ''
  if ($Except -ne '') { $ex = (ConvertTo-FullPath $Except).ToLowerInvariant() }
  $all = @()
  foreach ($e in [System.IO.Directory]::GetFileSystemEntries($b)) {
    $n = [System.IO.Path]::GetFileName($e)
    if ($n -notmatch '^pre-[0-9]+\.[0-9]+\.[0-9]+(-b[1-9])?-([0-9]{8}-[0-9]{6})$') { continue }
    if (Test-IsReparsePoint $e) { continue }
    if (-not (Test-Path -LiteralPath $e -PathType Container)) { continue }
    $all += [pscustomobject]@{ Path = $e; Stamp = $Matches[2] }
  }
  $sorted = @($all | Sort-Object -Property @{ Expression = { $_.Stamp }; Descending = $true }, @{ Expression = { $_.Path }; Descending = $true })
  $removed = 0
  for ($i = 0; $i -lt $sorted.Count; $i++) {
    if ($i -lt $Keep) { continue }
    if ($ex -ne '' -and $sorted[$i].Path.ToLowerInvariant() -eq $ex) { continue }
    [void](Remove-TreeSafe $sorted[$i].Path -Under $b)
    $removed++
  }
  return $removed
}

# ---------------------------------------------------------------------------------------------
# Install root safety
# ---------------------------------------------------------------------------------------------

function Get-InstallRootProblem {
  <# Reasons the install root is refused; empty when it is acceptable. #>
  param([Parameter(Mandatory, Position = 0)][string]$Path, [switch]$AllowUserProfile)
  if ($Path -notmatch '^[A-Za-z]:\\') { return @("laluan pemasangan mesti laluan penuh dengan huruf pemacu: $Path") }
  if ($Path -match '[\x00-\x1f"%^<>|*?\[\]`]') { return @("laluan pemasangan mengandungi aksara yang tidak dibenarkan: $Path") }
  $full = ConvertTo-FullPath $Path
  $driveRoot = [System.IO.Path]::GetPathRoot($full)
  if ($full.Length -le $driveRoot.Length) { return @("laluan pemasangan tidak boleh akar pemacu: $full") }
  $probs = @()
  if (-not $AllowUserProfile) {
    $guard = @()
    if ($env:USERPROFILE) { $guard += $env:USERPROFILE }
    if ($env:SystemDrive) { $guard += (Join-Path $env:SystemDrive 'Users') }
    foreach ($g in $guard) {
      if (Test-PathInside $full (ConvertTo-FullPath $g) -AllowEqual) { $probs += "laluan pemasangan berada dalam profil pengguna ($g): $full" ; break }
    }
  }
  if (Test-AnyPath $full) {
    if (Test-IsReparsePoint $full) { $probs += "laluan pemasangan ialah pautan (reparse point): $full" }
    elseif (-not (Test-Path -LiteralPath $full -PathType Container)) { $probs += "laluan pemasangan ialah fail: $full" }
  }
  $p = Split-Path -Parent $full
  while ($null -ne $p -and $p.Length -gt $driveRoot.Length) {
    if (Test-IsReparsePoint $p) { $probs += "folder induk ialah pautan (reparse point): $p" }
    $p = Split-Path -Parent $p
  }
  return $probs
}

function Test-SafeInstallRoot {
  param([Parameter(Mandatory, Position = 0)][string]$Path, [switch]$AllowUserProfile)
  $probs = @(Get-InstallRootProblem $Path -AllowUserProfile:$AllowUserProfile)
  return ($probs.Count -eq 0)
}

# ---------------------------------------------------------------------------------------------
# Bundle manifest and archive checks
# ---------------------------------------------------------------------------------------------

function Get-BundleManifestProblem {
  <# Problems found when checking every bundle file against manifest.json; empty when all is well. #>
  param([Parameter(Mandatory, Position = 0)][string]$BundleDir)
  $dir = ConvertTo-FullPath $BundleDir
  $mf = Join-Path $dir 'manifest.json'
  if (-not (Test-Path -LiteralPath $mf -PathType Leaf)) { return @("manifest.json tiada dalam $dir") }
  try { $m = Get-Content -LiteralPath $mf -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return @("manifest.json tidak boleh dibaca: $($_.Exception.Message)") }
  if ($null -eq $m -or $m.v -ne 1 -or $null -eq $m.files) { return @('manifest.json bukan format v1 dengan senarai files') }
  $probs = New-Object System.Collections.ArrayList
  $listed = @{}
  foreach ($f in @($m.files)) {
    $rel = [string]$f.path
    if ($rel -eq '' -or $rel -match '^[/\\]' -or $rel -match '[\\:*?"<>|]' -or (@($rel -split '/') -contains '..') -or (@($rel -split '/') -contains '')) {
      [void]$probs.Add("laluan tidak sah dalam manifest: $rel"); continue
    }
    $key = $rel.ToLowerInvariant()
    if ($listed.ContainsKey($key)) { [void]$probs.Add("manifest menyenaraikan fail dua kali: $rel"); continue }
    $listed[$key] = $true
    if ([string]$f.sha256 -notmatch '^[0-9a-fA-F]{64}$') { [void]$probs.Add("sha256 dalam manifest tidak sah: $rel"); continue }
    $full = [System.IO.Path]::GetFullPath((Join-Path $dir ($rel -replace '/', '\')))
    if (-not (Test-PathInside $full $dir)) { [void]$probs.Add("laluan di luar bundle: $rel"); continue }
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) { [void]$probs.Add("fail hilang: $rel"); continue }
    if (Test-IsReparsePoint $full) { [void]$probs.Add("fail ialah pautan: $rel"); continue }
    $len = (Get-Item -LiteralPath $full -Force).Length
    if ([int64]$f.size -ne $len) { [void]$probs.Add("saiz tidak sama: $rel"); continue }
    $h = (Get-FileHash -LiteralPath $full -Algorithm SHA256).Hash
    if ($h -ne ([string]$f.sha256).ToUpperInvariant()) { [void]$probs.Add("sha256 tidak sama: $rel") }
  }
  foreach ($e in (Get-SafeTree $dir)) {
    $rel = $e.Path.Substring($dir.Length + 1).Replace('\', '/')
    if ($e.IsLink) { [void]$probs.Add("pautan dalam bundle: $rel"); continue }
    if ($e.IsDir) { continue }
    if ($rel -eq 'manifest.json') { continue }
    if (-not $listed.ContainsKey($rel.ToLowerInvariant())) { [void]$probs.Add("fail tambahan tiada dalam manifest: $rel") }
  }
  return $probs.ToArray()
}

function Test-BundleManifest {
  param([Parameter(Mandatory, Position = 0)][string]$BundleDir)
  $probs = @(Get-BundleManifestProblem $BundleDir)
  return ($probs.Count -eq 0)
}

function Get-EntryNameProblem([string]$Name) {
  if ($Name -eq '') { return 'nama entri kosong' }
  if ($Name -match '[\x00-\x1f]') { return "aksara kawalan dalam nama entri: $Name" }
  if ($Name.Contains('\')) { return "garis serong terbalik dalam nama entri: $Name" }
  if ($Name.Contains(':')) { return "titik bertindih (huruf pemacu atau aliran data) dalam nama entri: $Name" }
  if ($Name.StartsWith('/')) { return "laluan mutlak dalam arkib: $Name" }
  $n = $Name
  while ($n.StartsWith('./')) { $n = $n.Substring(2) }
  if ($n -eq '' -or $n -eq '.') { return $null }
  foreach ($seg in $n.TrimEnd('/').Split('/')) {
    if ($seg -eq '') { return "segmen kosong dalam nama entri: $Name" }
    if ($seg -eq '..') { return "'..' dalam nama entri: $Name" }
    if ($seg -ne '.' -and ($seg.EndsWith('.') -or $seg.EndsWith(' '))) { return "segmen berakhir dengan titik atau ruang: $Name" }
    if ($seg -match '^(?i)(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\..*)?$') { return "nama peranti Windows dalam nama entri: $Name" }
  }
  return $null
}

function Get-ArchiveEntryProblem {
  <# Lists the archive (names and types) and returns what is wrong; extracts nothing. #>
  param([Parameter(Mandatory, Position = 0)][string]$Archive)
  $a = ConvertTo-FullPath $Archive
  if (-not (Test-Path -LiteralPath $a -PathType Leaf)) { return @("arkib tiada: $a") }
  $tar = Get-SystemTool 'tar.exe'
  if (-not (Test-Path -LiteralPath $tar -PathType Leaf)) { return @("tar.exe tiada di $tar") }
  $names = @(& $tar -tzf $a)
  if ($LASTEXITCODE -ne 0) { return @("tar tidak dapat membaca arkib (kod $LASTEXITCODE)") }
  $verbose = @(& $tar -tvzf $a)
  if ($LASTEXITCODE -ne 0) { return @("tar tidak dapat membaca arkib (kod $LASTEXITCODE)") }
  if ($names.Count -ne $verbose.Count) { return @("senarai arkib tidak konsisten ($($names.Count) nama, $($verbose.Count) baris)") }
  if ($names.Count -eq 0) { return @('arkib kosong') }
  $probs = @()
  for ($i = 0; $i -lt $names.Count; $i++) {
    $p = Get-EntryNameProblem ([string]$names[$i])
    if ($null -ne $p) { $probs += $p }
    $line = [string]$verbose[$i]
    $t = ''
    if ($line.Length -gt 0) { $t = $line.Substring(0, 1) }
    if ($t -ne '-' -and $t -ne 'd') { $probs += "jenis entri tidak dibenarkan ('$t', pautan atau fail khas): $($names[$i])" }
  }
  return $probs
}

function Test-ArchiveEntries {
  param([Parameter(Mandatory, Position = 0)][string]$Archive)
  $probs = @(Get-ArchiveEntryProblem $Archive)
  return ($probs.Count -eq 0)
}

# ---------------------------------------------------------------------------------------------
# Junction handling
# ---------------------------------------------------------------------------------------------

function Remove-JunctionSafe {
  <# Removes a junction (or directory link) as a link. Refuses a real folder. Verifies the target survived. #>
  param([Parameter(Mandatory, Position = 0)][string]$Path)
  $full = ConvertTo-FullPath $Path
  if (-not (Test-AnyPath $full)) { return $false }
  if (-not (Test-IsReparsePoint $full)) { throw "GAGAL: bukan pautan, tidak dibuang: $full" }
  $target = $null
  try { $target = Get-LinkTarget $full } catch { $target = $null }
  $targetExisted = ($null -ne $target -and (Test-Path -LiteralPath $target))
  if ((([int][System.IO.File]::GetAttributes($full)) -band 0x10) -ne 0) { [System.IO.Directory]::Delete($full, $false) }
  else { [System.IO.File]::Delete($full) }
  if (Test-AnyPath $full) { throw "GAGAL: pautan masih ada selepas dibuang: $full" }
  if ($targetExisted -and -not (Test-Path -LiteralPath $target)) { throw "GAGAL: sasaran pautan hilang selepas pautan dibuang: $target" }
  return $true
}

function Remove-TreeSafe {
  <#
    Deletes a folder tree without ever following a reparse point: links are removed as links first, then
    files, then folders bottom-up. Refuses a Path outside -Under, an -Under that is a drive root or a
    link, and a Path reached through a link.
  #>
  param([Parameter(Mandatory, Position = 0)][string]$Path, [Parameter(Mandatory)][string]$Under)
  $full = ConvertTo-FullPath $Path
  $base = ConvertTo-FullPath $Under
  $driveRoot = [System.IO.Path]::GetPathRoot($base)
  if ($base.Length -le $driveRoot.Length) { throw "GAGAL: pembuangan tidak dibenarkan dengan akar pemacu sebagai had: $base" }
  if (-not (Test-PathInside $full $base -AllowEqual)) { throw "GAGAL: $full di luar $base, tidak dibuang" }
  if (Test-IsReparsePoint $base) { throw "GAGAL: folder had ialah pautan: $base" }
  $p = Split-Path -Parent $full
  while ($null -ne $p -and $p.Length -gt $base.Length) {
    if (Test-IsReparsePoint $p) { throw "GAGAL: laluan melalui pautan, tidak dibuang: $p" }
    $p = Split-Path -Parent $p
  }
  if (-not (Test-AnyPath $full)) { return $false }
  if (Test-IsReparsePoint $full) { return (Remove-JunctionSafe $full) }
  if (-not (Test-Path -LiteralPath $full -PathType Container)) {
    [System.IO.File]::SetAttributes($full, [System.IO.FileAttributes]::Normal)
    [System.IO.File]::Delete($full)
    return $true
  }
  $entries = @(Get-SafeTree $full)
  foreach ($e in ($entries | Where-Object { $_.IsLink })) {
    if ($e.IsDir) { [System.IO.Directory]::Delete($e.Path, $false) } else { [System.IO.File]::Delete($e.Path) }
    if (Test-AnyPath $e.Path) { throw "GAGAL: pautan tidak dapat dibuang: $($e.Path)" }
  }
  foreach ($e in ($entries | Where-Object { -not $_.IsLink -and -not $_.IsDir })) {
    [System.IO.File]::SetAttributes($e.Path, [System.IO.FileAttributes]::Normal)
    [System.IO.File]::Delete($e.Path)
  }
  foreach ($e in ($entries | Where-Object { -not $_.IsLink -and $_.IsDir } | Sort-Object { $_.Path.Length } -Descending)) {
    [System.IO.File]::SetAttributes($e.Path, [System.IO.FileAttributes]::Directory)
    [System.IO.Directory]::Delete($e.Path, $false)
  }
  [System.IO.File]::SetAttributes($full, [System.IO.FileAttributes]::Directory)
  [System.IO.Directory]::Delete($full, $false)
  if (Test-AnyPath $full) { throw "GAGAL: folder tidak dapat dibuang sepenuhnya: $full" }
  return $true
}

function New-WorkspaceLinks {
  <# Makes node_modules\@surau\<name> junctions from release.json.workspaceLinks. Run AFTER the release folder has its final name. #>
  param([Parameter(Mandatory, Position = 0)][string]$ReleaseDir)
  $rel = ConvertTo-FullPath $ReleaseDir
  $rj = Join-Path $rel 'release.json'
  if (-not (Test-Path -LiteralPath $rj -PathType Leaf)) { throw "GAGAL: release.json tiada dalam $rel" }
  $meta = Get-Content -LiteralPath $rj -Raw -Encoding UTF8 | ConvertFrom-Json
  $made = @()
  if ($null -eq $meta.workspaceLinks) { return $made }
  foreach ($w in @($meta.workspaceLinks)) {
    $name = [string]$w.name
    $target = [string]$w.target
    if ($name -notmatch '^@surau/[a-z-]+$') { throw "GAGAL: nama pautan ruang kerja tidak sah: $name" }
    if ($target -eq '' -or $target -match '[\\:]' -or $target.StartsWith('/')) { throw "GAGAL: sasaran pautan tidak sah: $target" }
    $targetFull = [System.IO.Path]::GetFullPath((Join-Path $rel ($target -replace '/', '\'))).TrimEnd('\')
    if (-not (Test-PathInside $targetFull $rel)) { throw "GAGAL: sasaran pautan di luar keluaran: $target" }
    if (-not (Test-Path -LiteralPath $targetFull -PathType Container)) { throw "GAGAL: sasaran pautan tiada: $target" }
    # the target and every folder between it and the release must be real folders
    $q = $targetFull
    while ($q.Length -gt $rel.Length) {
      if (Test-IsReparsePoint $q) { throw "GAGAL: sasaran pautan melalui pautan lain: $q" }
      $q = Split-Path -Parent $q
    }
    $leaf = $name.Substring('@surau/'.Length)
    $scopeDir = Join-Path (Join-Path $rel 'node_modules') '@surau'
    foreach ($d in @((Join-Path $rel 'node_modules'), $scopeDir)) {
      if (Test-IsReparsePoint $d) { throw "GAGAL: folder ialah pautan: $d" }
    }
    [void][System.IO.Directory]::CreateDirectory($scopeDir)
    $link = Join-Path $scopeDir $leaf
    if (Test-AnyPath $link) {
      if (-not (Test-IsReparsePoint $link)) { throw "GAGAL: $link ialah folder sebenar, bukan pautan" }
      $cur = Get-LinkTarget $link
      if ($null -ne $cur -and $cur.Equals($targetFull, [System.StringComparison]::OrdinalIgnoreCase)) { continue }
      [void](Remove-JunctionSafe $link)
    }
    New-Junction $link $targetFull
    $now = Get-LinkTarget $link
    if ($null -eq $now -or -not $now.Equals($targetFull, [System.StringComparison]::OrdinalIgnoreCase)) { throw "GAGAL: pautan $link tidak menuju ke $targetFull" }
    $made += $link
  }
  return $made
}

function Get-ReleaseName {
  <# Folder name of a release: the version, plus -b<Build> when the internal build is above 0. #>
  param([Parameter(Mandatory)][string]$Version, [int]$Build = 0)
  if ($Build -gt 0) { return "$Version-b$Build" }
  return $Version
}

function ConvertTo-BuildNumber($Meta, [bool]$Strict) {
  # release.json 'build' (0 to 9); absent = 0. Strict throws on a bad value, otherwise a bad value counts as 0.
  $p = $null
  if ($null -ne $Meta) { $p = $Meta.PSObject.Properties['build'] }
  if ($null -eq $p -or $null -eq $p.Value) { return 0 }
  $n = 0
  if ([int]::TryParse([string]$p.Value, [ref]$n) -and $n -ge 0 -and $n -le 9) { return $n }
  if ($Strict) { throw "GAGAL: build dalam release.json tidak sah: $($p.Value)" }
  return 0
}

function Get-ReleaseBuild {
  <# Internal build of an installed release folder (or <root>\current): release.json 'build'; no marker = 0. #>
  param([Parameter(Mandatory)][string]$Dir)
  $rj = Join-Path $Dir 'release.json'
  if (-not (Test-Path -LiteralPath $rj -PathType Leaf)) { return 0 }
  try { $m = Get-Content -LiteralPath $rj -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return 0 }
  return (ConvertTo-BuildNumber $m $false)
}

function Read-ArchiveEntryText {
  <#
    Text of one entry of a .tar.gz, read through a process object: tar's stderr is collected on its own, so a line on
    stderr can never become a terminating error in Windows PowerShell 5.1 (which `2>$null` under
    $ErrorActionPreference = 'Stop' can do). Returns $null when tar fails or the entry is missing or empty.
  #>
  param([Parameter(Mandatory)][string]$Archive, [Parameter(Mandatory)][string]$Entry)
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = (Get-SystemTool 'tar.exe')
  $psi.Arguments = '-xzOf "' + (ConvertTo-FullPath $Archive) + '" ' + $Entry
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
  $proc = New-Object System.Diagnostics.Process
  $proc.StartInfo = $psi
  try {
    [void]$proc.Start()
    $errTask = $proc.StandardError.ReadToEndAsync()
    $txt = $proc.StandardOutput.ReadToEnd()
    $proc.WaitForExit()
    [void]$errTask.Result
    if ($proc.ExitCode -ne 0) { return $null }
  } catch {
    return $null
  } finally {
    $proc.Dispose()
  }
  if ($null -eq $txt -or $txt.Trim() -eq '') { return $null }
  return $txt
}

function Get-ArchiveBuild {
  <#
    Internal build stamped in the archive's release.json (0 to 9; no marker = 0). Fails CLOSED: an archive that tar
    cannot read, a release.json that is missing or empty, bad JSON or a bad build value stops setup with GAGAL. A build is
    never assumed to be 0 (that could make setup think an old release is current and install nothing).
  #>
  param([Parameter(Mandatory)][string]$Archive)
  $txt = $null
  foreach ($entry in 'release.json', './release.json') {
    $txt = Read-ArchiveEntryText -Archive $Archive -Entry $entry
    if ($null -ne $txt) { break }
  }
  if ($null -eq $txt) { throw "GAGAL: release.json dalam arkib tidak dapat dibaca: $Archive" }
  try { $m = $txt | ConvertFrom-Json } catch { throw "GAGAL: release.json dalam arkib bukan JSON yang sah: $Archive" }
  return (ConvertTo-BuildNumber $m $true)
}

function Expand-Release {
  <#
    Check the archive, extract to <version>.part, rename to <version>, make the workspace links, write
    .ok last. A release that already has .ok is left alone. A leftover .part or a folder without .ok
    (interrupted run) is deleted safely and the extraction is redone.
    Deviation from the plan order: the rename comes BEFORE the links because a junction stores an
    absolute target, so a link made inside <version>.part would point into the .part folder after the rename.
  #>
  param(
    [Parameter(Mandatory)][string]$Archive,
    [Parameter(Mandatory)][string]$ReleasesDir,
    [Parameter(Mandatory)][string]$Version,
    [ValidateRange(0, 9)][int]$Build = 0
  )
  if ($Version -notmatch $script:PublicVersionPattern) { throw "GAGAL: versi tidak sah: $Version" }
  $name = Get-ReleaseName $Version $Build
  $releases = ConvertTo-FullPath $ReleasesDir
  if (Test-IsReparsePoint $releases) { throw "GAGAL: folder releases ialah pautan: $releases" }
  [void][System.IO.Directory]::CreateDirectory($releases)
  $final = Join-Path $releases $name
  $part = Join-Path $releases ($name + '.part')
  $ok = Join-Path $final '.ok'
  if (Test-Path -LiteralPath $ok -PathType Leaf) {
    return [pscustomobject]@{ Version = $Version; Name = $name; Path = $final; Changed = $false }
  }
  $probs = @(Get-ArchiveEntryProblem $Archive)
  if ($probs.Count -gt 0) { throw ("GAGAL: arkib keluaran ditolak: " + (($probs | Select-Object -First 5) -join '; ')) }
  foreach ($stale in @($part, $final)) {
    if (Test-AnyPath $stale) { [void](Remove-TreeSafe $stale -Under $releases) }
  }
  [void][System.IO.Directory]::CreateDirectory($part)
  try {
    $tar = Get-SystemTool 'tar.exe'
    & $tar -xzf (ConvertTo-FullPath $Archive) -C $part
    if ($LASTEXITCODE -ne 0) { throw "GAGAL: tar tidak dapat mengekstrak arkib (kod $LASTEXITCODE)" }
    # belt and braces: nothing extracted may be a link or lie outside the part folder
    foreach ($e in (Get-SafeTree $part)) {
      if ($e.IsLink) { throw "GAGAL: arkib menghasilkan pautan: $($e.Path)" }
      if (-not (Test-PathInside $e.Path $part)) { throw "GAGAL: entri di luar folder ekstrak: $($e.Path)" }
    }
    $rj = Join-Path $part 'release.json'
    if (-not (Test-Path -LiteralPath $rj -PathType Leaf)) { throw 'GAGAL: release.json tiada dalam arkib' }
    $meta = Get-Content -LiteralPath $rj -Raw -Encoding UTF8 | ConvertFrom-Json
    if ([string]$meta.version -ne $Version) { throw "GAGAL: versi dalam release.json ($($meta.version)) tidak sama dengan $Version" }
    if ((ConvertTo-BuildNumber $meta $true) -ne $Build) { throw "GAGAL: build dalam release.json tidak sama dengan $Build" }
  } catch {
    $msg = $_.Exception.Message
    try { [void](Remove-TreeSafe $part -Under $releases) } catch { }
    throw $msg
  }
  [System.IO.Directory]::Move($part, $final)
  [void](New-WorkspaceLinks $final)
  [System.IO.File]::WriteAllText($ok, $name, (New-Object System.Text.UTF8Encoding($false)))
  return [pscustomobject]@{ Version = $Version; Name = $name; Path = $final; Changed = $true }
}

function Switch-Current {
  <# Points <root>\current at releases\<version> (needs .ok), writing previous.txt with the version it left. #>
  param([Parameter(Mandatory)][string]$Root, [Parameter(Mandatory)][string]$Version)
  if ($Version -notmatch $script:VersionPattern) { throw "GAGAL: versi tidak sah: $Version" }
  $rootFull = ConvertTo-FullPath $Root
  $target = Join-Path (Join-Path $rootFull 'releases') $Version
  $cur = Join-Path $rootFull 'current'
  if (-not (Test-Path -LiteralPath (Join-Path $target '.ok') -PathType Leaf)) { throw "GAGAL: keluaran $Version belum lengkap (.ok tiada)" }
  if (Test-IsReparsePoint $target) { throw "GAGAL: folder keluaran ialah pautan: $target" }
  $old = $null
  if (Test-AnyPath $cur) {
    if (-not (Test-IsReparsePoint $cur)) { throw "GAGAL: $cur ialah folder sebenar, bukan pautan" }
    $t = Get-LinkTarget $cur
    if ($null -ne $t -and $t.Equals($target, [System.StringComparison]::OrdinalIgnoreCase)) {
      return [pscustomobject]@{ Changed = $false; From = $Version; To = $Version }
    }
    if ($null -ne $t) { $old = Split-Path -Leaf $t }
  }
  if ($null -ne $old -and $old -match $script:VersionPattern -and $old -ne $Version) {
    [System.IO.File]::WriteAllText((Join-Path $rootFull 'previous.txt'), $old, (New-Object System.Text.UTF8Encoding($false)))
  }
  if (Test-AnyPath $cur) { [void](Remove-JunctionSafe $cur) }
  New-Junction $cur $target
  $now = Get-LinkTarget $cur
  if ($null -eq $now -or -not $now.Equals($target, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "GAGAL: pautan current tidak menuju ke $target"
  }
  return [pscustomobject]@{ Changed = $true; From = $old; To = $Version }
}

# ---------------------------------------------------------------------------------------------
# Network and processes
# ---------------------------------------------------------------------------------------------

function Get-PrivateIPv4 {
  <# Private IPv4 addresses of adapters that are up; the one with a default gateway comes first. -GatewayOnly: only those with a default gateway. #>
  param([switch]$GatewayOnly)
  $withGw = @()
  $without = @()
  foreach ($nic in [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
    if ($nic.OperationalStatus -ne 'Up') { continue }
    if ($nic.NetworkInterfaceType -eq 'Loopback' -or $nic.NetworkInterfaceType -eq 'Tunnel') { continue }
    $props = $nic.GetIPProperties()
    $hasGw = $false
    foreach ($g in $props.GatewayAddresses) {
      if ($g.Address.AddressFamily -eq 'InterNetwork' -and $g.Address.ToString() -ne '0.0.0.0') { $hasGw = $true }
    }
    foreach ($u in $props.UnicastAddresses) {
      if ($u.Address.AddressFamily -ne 'InterNetwork') { continue }
      $ip = $u.Address.ToString()
      $b = $u.Address.GetAddressBytes()
      $private = ($b[0] -eq 10) -or ($b[0] -eq 192 -and $b[1] -eq 168) -or ($b[0] -eq 172 -and $b[1] -ge 16 -and $b[1] -le 31)
      if (-not $private) { continue }
      if ($hasGw) { $withGw += $ip } else { $without += $ip }
    }
  }
  if ($GatewayOnly) { return @($withGw) }
  return @($withGw) + @($without)
}

function Get-PortOwner {
  <# Who listens on a TCP port: one object per owning process (Pid, Name, CommandLine, Owner, StartTime), or nothing. #>
  param([Parameter(Mandatory, Position = 0)][ValidateRange(1, 65535)][int]$Port)
  $conns = @(Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue)
  $seen = @{}
  foreach ($c in $conns) {
    $procId = [int]$c.OwningProcess
    if ($seen.ContainsKey($procId)) { continue }
    $seen[$procId] = $true
    $name = ''; $cmd = ''; $owner = ''; $start = $null
    $cim = Get-CimInstance -ClassName Win32_Process -Filter "ProcessId = $procId" -ErrorAction SilentlyContinue
    if ($null -ne $cim) {
      $name = [string]$cim.Name
      $cmd = [string]$cim.CommandLine
      $start = $cim.CreationDate
      try {
        $o = Invoke-CimMethod -InputObject $cim -MethodName GetOwner -ErrorAction Stop
        if ($o.ReturnValue -eq 0) { $owner = "$($o.Domain)\$($o.User)" }
      } catch { $owner = '' }
    }
    [pscustomobject]@{
      Port = $Port; Address = [string]$c.LocalAddress; Pid = $procId; Name = $name
      CommandLine = $cmd; Owner = $owner; StartTime = $start
    }
  }
}

# ---------------------------------------------------------------------------------------------
# Install state (<root>\state\install.json): paths, versions, kiosk mode, ip. Never a secret.
# ---------------------------------------------------------------------------------------------

function Read-InstallState {
  param([Parameter(Mandatory, Position = 0)][string]$InstallRoot)
  $p = Join-Path (ConvertTo-FullPath $InstallRoot) 'state\install.json'
  if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { return $null }
  return (Get-Content -LiteralPath $p -Raw -Encoding UTF8 | ConvertFrom-Json)
}

function Write-InstallState {
  <# Merges State (hashtable) into install.json and writes it atomically. Refuses a key that looks like a secret. #>
  param([Parameter(Mandatory, Position = 0)][string]$InstallRoot, [Parameter(Mandatory)][System.Collections.IDictionary]$State)
  Assert-NoSecretKey $State 'state'
  $root = ConvertTo-FullPath $InstallRoot
  $stateDir = Join-Path $root 'state'
  $file = Join-Path $stateDir 'install.json'
  [void][System.IO.Directory]::CreateDirectory($stateDir)
  $merged = [ordered]@{ v = 1 }
  if (Test-Path -LiteralPath $file -PathType Leaf) {
    $old = Get-Content -LiteralPath $file -Raw -Encoding UTF8 | ConvertFrom-Json
    foreach ($prop in $old.PSObject.Properties) { $merged[$prop.Name] = $prop.Value }
  }
  foreach ($k in $State.Keys) { $merged[[string]$k] = $State[$k] }
  $json = $merged | ConvertTo-Json -Depth 6
  $tmp = $file + '.tmp'
  [System.IO.File]::WriteAllText($tmp, $json, (New-Object System.Text.UTF8Encoding($false)))
  if (Test-Path -LiteralPath $file -PathType Leaf) { [System.IO.File]::Replace($tmp, $file, [NullString]::Value) }
  else { [System.IO.File]::Move($tmp, $file) }
  return $file
}

# ---------------------------------------------------------------------------------------------
# Microphone privacy (Mic-in of the box)
# ---------------------------------------------------------------------------------------------

# The LOCAL SERVICE profile hive is mounted under this name while it is edited (and found again if an earlier run left it mounted).
$script:MicMount = 'HKU\MAXCOM-LOCALSERVICE'
# Test hook: a hive file to load instead of the LOCAL SERVICE profile, and the last reg.exe complaint (read by LastError).
$script:MicHiveFile = $null
$script:MicRegError = ''

function Invoke-MaxcomReg {
  <#
    Runs reg.exe and returns @{ Code; Text }. Windows PowerShell 5.1 turns a native program's stderr into a terminating
    error when $ErrorActionPreference is Stop (this module's setting), so the program is started as a process with its
    output in files: nothing reaches the error stream, whatever reg.exe prints, and the exit code is what counts.
  #>
  param([Parameter(Mandatory)][string[]]$Arguments)
  $o = $null
  $e = $null
  try {
    $o = [System.IO.Path]::GetTempFileName()
    $e = [System.IO.Path]::GetTempFileName()
    $line = (@($Arguments | ForEach-Object { if ($_ -match '[\s"]' -or $_ -eq '') { '"' + $_ + '"' } else { $_ } }) -join ' ')
    $p = Start-Process -FilePath (Get-SystemTool 'reg.exe') -ArgumentList $line -Wait -NoNewWindow -PassThru -RedirectStandardOutput $o -RedirectStandardError $e
    $text = ''
    foreach ($f in @($e, $o)) {
      $t = [System.IO.File]::ReadAllText($f).Trim()
      if ($t -ne '') { $text = $t; break }
    }
    $code = -1
    if ($null -ne $p -and $null -ne $p.ExitCode) { $code = [int]$p.ExitCode }
    return @{ Code = $code; Text = $text }
  } catch {
    return @{ Code = -1; Text = [string]$_.Exception.Message }
  } finally {
    foreach ($f in @($o, $e)) { if ($null -ne $f) { Remove-Item -LiteralPath $f -Force -ErrorAction SilentlyContinue } }
  }
}

function Get-MaxcomRegistryProvider {
  <#
    The real registry, as the small operations Set-MaxcomMicAccess needs. A test passes its own.
    Load and Unload never throw when reg.exe fails: Load answers $null (and LastError says why), Unload answers $false.
    -HiveFile is a test hook: a file to load as the hive instead of the LOCAL SERVICE profile.
  #>
  param([string]$HiveFile = '')
  $script:MicHiveFile = $(if ($HiveFile -ne '') { $HiveFile } else { $null })
  return @{
    # value of one name under a key path ('HKLM\...' or 'HKU\...'), or $null when the key or the name is missing
    Get = {
      param([string]$Path, [string]$Name)
      $item = Get-ItemProperty -LiteralPath ('Registry::' + $Path) -Name $Name -ErrorAction SilentlyContinue
      if ($null -eq $item) { return $null }
      return [string]$item.$Name
    }
    Set = {
      param([string]$Path, [string]$Name, [string]$Value)
      $full = 'Registry::' + $Path
      if (-not (Test-Path -LiteralPath $full)) { [void](New-Item -Path $full -Force) }
      Set-ItemProperty -LiteralPath $full -Name $Name -Value $Value -Type String
    }
    Exists = {
      param([string]$Path)
      return (Test-Path -LiteralPath ('Registry::' + $Path))
    }
    # the LOCAL SERVICE profile hive is only mounted while a process of that account runs: mount the file when it is not
    Load = {
      $script:MicRegError = ''
      $dat = $script:MicHiveFile
      if ($null -eq $dat) { $dat = Join-Path $env:SystemRoot 'ServiceProfiles\LocalService\NTUSER.DAT' }
      if (-not (Test-Path -LiteralPath $dat)) { $script:MicRegError = 'fail profil LOCAL SERVICE tiada: ' + $dat; return $null }
      $r = Invoke-MaxcomReg @('load', $script:MicMount, $dat)
      if ($r.Code -ne 0) { $script:MicRegError = $r.Text; return $null }
      return $script:MicMount
    }
    Unload = {
      $script:MicRegError = ''
      [GC]::Collect()
      [GC]::WaitForPendingFinalizers()
      # a handle released a moment ago can still hold the hive: a few tries
      for ($i = 0; $i -lt 4; $i++) {
        $r = Invoke-MaxcomReg @('unload', $script:MicMount)
        if ($r.Code -eq 0) { return $true }
        $script:MicRegError = $r.Text
        Start-Sleep -Milliseconds 500
      }
      return $false
    }
    LastError = { return [string]$script:MicRegError }
  }
}

function Set-MaxcomMicAccess {
  <#
    Windows microphone privacy is per account (CapabilityAccessManager ConsentStore). The box runs as LOCAL SERVICE
    (S-1-5-19), so dshow capture of the Mic-in is silent unless the microphone is allowed for that account too.
    Idempotent. LOCAL SERVICE: ...\microphone and ...\microphone\NonPackaged are set to Allow when they are not already
    (a missing key is created). A machine-wide Deny (the whole PC blocks microphones) is NOT changed: that is the owner's
    choice for every program; a NOTA line says so and how to allow it.
    Returns the lines to show: the changes made, 'NOTA: ...' notices and 'GAGAL: ...' problems (empty when everything was
    already right). A key that cannot be written is a GAGAL line and the others are still done. When the LOCAL SERVICE
    hive is not mounted and cannot be loaded, nothing is written under it (a GAGAL line says so). A hive an earlier run left
    mounted is unloaded first. Never undone by the uninstall: the setting belongs to Windows.
  #>
  param([hashtable]$Provider = $null)
  if ($null -eq $Provider) { $Provider = Get-MaxcomRegistryProvider }
  $cap = 'SOFTWARE\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\microphone'
  $changes = New-Object System.Collections.ArrayList
  $why = {
    if ($Provider.ContainsKey('LastError')) { $m = [string](& $Provider.LastError); if ($m -ne '') { return (' (' + $m + ')') } }
    return ''
  }

  $machine = 'HKLM\' + $cap
  $now = & $Provider.Get $machine 'Value'
  if ($now -eq 'Deny') {
    [void]$changes.Add('NOTA: Windows menyekat mikrofon untuk seluruh PC ini (Deny peringkat mesin), jadi Mic-in MAXCOM akan senyap. MAXCOM tidak mengubahnya. Buka Windows Settings, Privacy, Microphone dan hidupkan "Microphone access" dan "Let desktop apps access your microphone".')
  }

  $hive = 'HKU\S-1-5-19'
  $loaded = $null
  $usable = $true
  if (-not (& $Provider.Exists $hive)) {
    # an earlier run that could not unload leaves its mount behind: release it before mounting again
    if (& $Provider.Exists $script:MicMount) {
      $u = $null
      try { $u = & $Provider.Unload } catch { $u = $false }
      if ($u -is [bool] -and -not $u) { [void]$changes.Add('GAGAL: sambungan hive LOCAL SERVICE daripada larian lama tidak dapat dilepaskan' + (& $why)) }
    }
    try { $loaded = & $Provider.Load } catch { $loaded = $null; [void]$changes.Add('GAGAL: hive LOCAL SERVICE tidak dapat dimuatkan: ' + $_.Exception.Message) }
    if ($null -ne $loaded -and $loaded -ne '') { $hive = [string]$loaded }
    else {
      $usable = $false
      [void]$changes.Add('GAGAL: profil LOCAL SERVICE tidak dapat dimuatkan' + (& $why) + '; akses mikrofon untuk LOCAL SERVICE tidak ditetapkan (tiada kunci ditulis)')
    }
  }
  if ($usable) {
    try {
      foreach ($sub in @($cap, ($cap + '\NonPackaged'))) {
        $path = $hive + '\' + $sub
        $cur = & $Provider.Get $path 'Value'
        if ($cur -eq 'Allow') { continue }
        $was = $(if ($null -eq $cur) { 'tiada' } else { $cur })
        try { & $Provider.Set $path 'Value' 'Allow'; [void]$changes.Add("akses mikrofon untuk LOCAL SERVICE ($sub): $was diubah kepada Allow") }
        catch { [void]$changes.Add("GAGAL: akses mikrofon LOCAL SERVICE ($sub) tidak dapat diubah: " + $_.Exception.Message) }
      }
    } finally {
      if ($null -ne $loaded -and $loaded -ne '') {
        $u = $null
        try { $u = & $Provider.Unload } catch { $u = $false }
        if ($u -is [bool] -and -not $u) { [void]$changes.Add('GAGAL: hive LOCAL SERVICE tidak dapat dilepaskan selepas ditulis' + (& $why) + '; larian seterusnya akan melepaskannya') }
      }
    }
  }
  return $changes.ToArray()
}

# ---------------------------------------------------------------------------------------------
# Language and window helpers for the two tools a person starts from the Start menu
# (doctor.ps1 = Semak MAXCOM, uninstall.ps1 = Buang MAXCOM). ASCII only: the Arabic text lives in lang-ar.json.
# ---------------------------------------------------------------------------------------------

function Resolve-MaxcomToolLang {
  <#
    The language of a tool: the requested one (ms, en or ar), else the "lang" saved in <root>\state\install.json,
    else ms. A requested value outside the fixed list is an error; a bad saved value is ignored.
  #>
  param([string]$Requested = '', [string]$InstallRoot = '')
  if ($Requested -ne '') {
    if (-not (Test-MaxcomLang $Requested)) { throw "GAGAL: bahasa tidak sah: $Requested (ms, en atau ar)" }
    return $Requested
  }
  if ($InstallRoot -ne '') {
    try {
      $st = Read-InstallState $InstallRoot
      if ($null -ne $st -and $null -ne $st.lang -and (Test-MaxcomLang ([string]$st.lang))) { return [string]$st.lang }
    } catch { }
  }
  return 'ms'
}

function Test-MaxcomInteractive {
  <#
    True only when a person runs the tool at a console: output and input are not redirected. A captured run (setup.ps1,
    a test, a pipe) is never interactive. MAXCOM_UI_FORCE=1 is for tests only.
  #>
  if ($env:MAXCOM_UI_FORCE -eq '1') { return $true }
  try { return ([Environment]::UserInteractive -and -not [Console]::IsOutputRedirected -and -not [Console]::IsInputRedirected) }
  catch { return $false }
}

function Import-MaxcomArData {
  <#
    Reads lang-ar.json (UTF-8, ASCII-escaped) from the first folder that has it. Returns the object, or $null when the
    file is missing, empty or not valid JSON: the caller then shows English (never a failure).
  #>
  param([string[]]$Dir)
  foreach ($d in $Dir) {
    if ([string]::IsNullOrEmpty($d)) { continue }
    $f = Join-Path $d 'lang-ar.json'
    if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { continue }
    try {
      $txt = [System.IO.File]::ReadAllText($f, (New-Object System.Text.UTF8Encoding($false)))
      $o = $txt | ConvertFrom-Json
      if ($null -ne $o -and @($o.PSObject.Properties).Count -gt 0) { return $o }
    } catch { }
    return $null
  }
  return $null
}

function Get-MaxcomMessage {
  <#
    One message. Table: key -> @(ms, en) (a $null ms means "same as English"). Ar: the object from Import-MaxcomArData
    or $null. Lang ms and en use the table; ar uses the data file and falls back to English for a missing key, a missing
    file or a format that does not fit the values. Values fill {0}, {1} ... (string values are kept left-to-right
    inside Arabic text).
  #>
  param([Parameter(Mandatory)][hashtable]$Table, $Ar, [string]$Lang, [Parameter(Mandatory)][string]$Key, [object[]]$Values = @())
  if (-not $Table.ContainsKey($Key)) { return $Key }
  $e = $Table[$Key]
  $en = [string]$e[1]
  $fmt = $null
  $isAr = $false
  if ($Lang -ceq 'ar' -and $null -ne $Ar) {
    $p = $Ar.PSObject.Properties[$Key]
    if ($null -ne $p -and [string]$p.Value -ne '') { $fmt = [string]$p.Value; $isAr = $true }
  } elseif ($Lang -ceq 'ms' -and $null -ne $e[0]) { $fmt = [string]$e[0] }
  if ($null -eq $fmt) { $fmt = $en }
  if ($Values.Count -eq 0) { return $fmt }
  $vals = @($Values)
  if ($isAr) {
    # a left-to-right mark (U+200E) on both sides keeps an address, a path or a number in one piece inside Arabic text
    $lrm = [string][char]0x200E
    $vals = @($Values | ForEach-Object { if ($_ -is [string] -and $_ -ne '') { $lrm + $_ + $lrm } else { $_ } })
  }
  try { return ($fmt -f $vals) }
  catch {
    try { return ($en -f @($Values)) } catch { return $en }
  }
}

function Get-MaxcomShortcutText {
  <# The Start menu shortcut description (check, remove, display or stop) in one language; Arabic comes from the data file Ar. #>
  param([Parameter(Mandatory, Position = 0)][string]$Lang, [Parameter(Mandatory, Position = 1)][string]$Key, [Parameter(Position = 2)]$Ar = $null)
  $t = @{
    'sc_check'   = @('Semak kesihatan MAX Kiosk Server', 'Check that MAX Kiosk Server is working well')
    'sc_remove'  = @('Buang perisian MAX Kiosk Server (data surau dikekalkan)', 'Remove the MAX Kiosk Server software (the surau data is kept)')
    'sc_display' = @('Buka skrin MAXCOM', 'Open the MAXCOM display')
    'sc_stop'    = @('Henti skrin MAXCOM sehingga log masuk seterusnya', 'Stop the MAXCOM display until the next sign in')
  }
  return (Get-MaxcomMessage -Table $t -Ar $Ar -Lang $Lang -Key ('sc_' + $Key))
}

function Show-MaxcomArWindow {
  <#
    A simple right-to-left Windows Forms window (built-in assemblies only) for the Arabic tools; the classic console
    cannot draw Arabic. Mode Close: heading, lines, one Close button (returns $true). Mode YesNo: a question with Yes and
    No, No is the default (Enter, Escape and closing the window all mean No); returns $true only for Yes. Mode Word: the
    question plus a box in which the exact Word must be typed; returns $true only for an exact, case-sensitive match;
    Cancel is the way out. Lines: objects with Text and optional Label and Kind (ok, fail, warn, info).
    Tests only: MAXCOM_UI_AUTOCLOSE_MS closes the window after that many milliseconds (as No/Cancel).
    OnShown: a script block run once the window is on screen (used by the proof script to take a picture).
  #>
  param(
    [string]$Title = 'MAXCOM',
    [string]$Heading = '',
    [ValidateSet('ok', 'fail', 'warn', 'info')][string]$Kind = 'info',
    [string]$Intro = '',
    [object[]]$Lines = @(),
    [ValidateSet('Close', 'YesNo', 'Word')][string]$Mode = 'Close',
    [string]$CloseText = 'Close',
    [string]$YesText = 'Yes',
    [string]$NoText = 'No',
    [string]$OkText = 'OK',
    [string]$Word = '',
    [string]$IconPath = '',
    [scriptblock]$OnShown = $null
  )
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -AssemblyName System.Drawing
  [System.Windows.Forms.Application]::EnableVisualStyles()
  $green = [System.Drawing.Color]::FromArgb(22, 120, 70)
  $red = [System.Drawing.Color]::FromArgb(176, 32, 32)
  $amber = [System.Drawing.Color]::FromArgb(176, 112, 0)
  $blue = [System.Drawing.Color]::FromArgb(30, 70, 140)
  $grey = [System.Drawing.Color]::FromArgb(90, 90, 90)
  $kindColor = @{ ok = $green; fail = $red; warn = $amber; info = $blue; skip = $grey }

  $f = New-Object System.Windows.Forms.Form
  $f.Text = $Title
  $f.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
  $f.RightToLeftLayout = $true
  $f.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen
  # a question is a small window; a result with many lines is a big one
  $f.ClientSize = $(if ($Mode -eq 'Close' -and @($Lines).Count -gt 0) { New-Object System.Drawing.Size(860, 640) } else { New-Object System.Drawing.Size(740, 360) })
  $f.MinimumSize = New-Object System.Drawing.Size(560, 420)
  $f.Font = New-Object System.Drawing.Font('Segoe UI', 12)
  $f.BackColor = [System.Drawing.Color]::White
  $f.TopMost = $true
  $f.MaximizeBox = $false
  if ($IconPath -ne '' -and (Test-Path -LiteralPath $IconPath -PathType Leaf)) {
    try { $f.Icon = New-Object System.Drawing.Icon($IconPath) } catch { }
  }

  $result = [ref]$false

  # bottom: buttons
  $bar = New-Object System.Windows.Forms.FlowLayoutPanel
  $bar.Dock = [System.Windows.Forms.DockStyle]::Bottom
  $bar.Height = 76
  $bar.Padding = New-Object System.Windows.Forms.Padding(16, 14, 16, 12)
  $bar.FlowDirection = [System.Windows.Forms.FlowDirection]::LeftToRight
  $bar.RightToLeft = [System.Windows.Forms.RightToLeft]::No
  $bar.BackColor = [System.Drawing.Color]::FromArgb(243, 243, 243)

  function New-ArButton([string]$Text, $Dialog) {
    $b = New-Object System.Windows.Forms.Button
    $b.Text = $Text
    $b.AutoSize = $true
    $b.MinimumSize = New-Object System.Drawing.Size(150, 46)
    $b.Padding = New-Object System.Windows.Forms.Padding(12, 2, 12, 2)
    $b.Font = New-Object System.Drawing.Font('Segoe UI', 13)
    $b.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
    $b.DialogResult = $Dialog
    $b.Margin = New-Object System.Windows.Forms.Padding(8, 0, 8, 0)
    return $b
  }

  $box = $null
  $primary = $null
  if ($Mode -eq 'Close') {
    $primary = New-ArButton $CloseText ([System.Windows.Forms.DialogResult]::OK)
    [void]$bar.Controls.Add($primary)
    $f.AcceptButton = $primary
    $f.CancelButton = $primary
  } elseif ($Mode -eq 'YesNo') {
    $yes = New-ArButton $YesText ([System.Windows.Forms.DialogResult]::Yes)
    $no = New-ArButton $NoText ([System.Windows.Forms.DialogResult]::No)
    [void]$bar.Controls.Add($no)
    [void]$bar.Controls.Add($yes)
    $f.AcceptButton = $no
    $f.CancelButton = $no
    $primary = $no
  } else {
    $ok = New-ArButton $OkText ([System.Windows.Forms.DialogResult]::OK)
    $cancel = New-ArButton $NoText ([System.Windows.Forms.DialogResult]::Cancel)
    [void]$bar.Controls.Add($cancel)
    [void]$bar.Controls.Add($ok)
    $f.AcceptButton = $ok
    $f.CancelButton = $cancel
    $primary = $ok
  }

  # the typed word (Latin text: left to right)
  $inputPanel = $null
  if ($Mode -eq 'Word') {
    $inputPanel = New-Object System.Windows.Forms.Panel
    $inputPanel.Dock = [System.Windows.Forms.DockStyle]::Bottom
    $inputPanel.Height = 74
    $inputPanel.Padding = New-Object System.Windows.Forms.Padding(20, 14, 20, 10)
    $box = New-Object System.Windows.Forms.TextBox
    $box.Dock = [System.Windows.Forms.DockStyle]::Fill
    $box.Font = New-Object System.Drawing.Font('Consolas', 18)
    $box.RightToLeft = [System.Windows.Forms.RightToLeft]::No
    $box.TextAlign = [System.Windows.Forms.HorizontalAlignment]::Center
    $inputPanel.Controls.Add($box)
  }

  # top: verdict band
  $head = New-Object System.Windows.Forms.Label
  $head.Dock = [System.Windows.Forms.DockStyle]::Top
  $head.Height = 84
  $head.BackColor = $kindColor[$Kind]
  $head.ForeColor = [System.Drawing.Color]::White
  $head.Font = New-Object System.Drawing.Font('Segoe UI', 19, [System.Drawing.FontStyle]::Bold)
  $head.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
  $head.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
  $head.Padding = New-Object System.Windows.Forms.Padding(14, 0, 14, 0)
  $head.Text = $Heading

  # middle: the lines. One small label per word and per text (a plain label draws Arabic correctly and wraps cleanly).
  $pad = New-Object System.Windows.Forms.Panel
  $pad.Dock = [System.Windows.Forms.DockStyle]::Fill
  $pad.AutoScroll = $true
  $pad.Padding = New-Object System.Windows.Forms.Padding(24, 14, 24, 10)
  $pad.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
  $list = New-Object System.Windows.Forms.TableLayoutPanel
  $list.Dock = [System.Windows.Forms.DockStyle]::Top
  $list.AutoSize = $true
  $list.AutoSizeMode = [System.Windows.Forms.AutoSizeMode]::GrowAndShrink
  $list.ColumnCount = 2
  $list.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
  [void]$list.ColumnStyles.Add((New-Object System.Windows.Forms.ColumnStyle([System.Windows.Forms.SizeType]::AutoSize)))
  [void]$list.ColumnStyles.Add((New-Object System.Windows.Forms.ColumnStyle([System.Windows.Forms.SizeType]::Percent, 100)))
  $bold = New-Object System.Drawing.Font('Segoe UI', 13, [System.Drawing.FontStyle]::Bold)
  $regular = New-Object System.Drawing.Font('Segoe UI', 13)
  $wrapLabels = New-Object System.Collections.ArrayList
  $wrapSpan = New-Object System.Collections.ArrayList
  $row = 0
  $addRow = {
    param([string]$Label, $Color, [string]$Text)
    [void]$list.RowStyles.Add((New-Object System.Windows.Forms.RowStyle([System.Windows.Forms.SizeType]::AutoSize)))
    $list.RowCount = $row + 1
    $t = New-Object System.Windows.Forms.Label
    $t.AutoSize = $true
    $t.Font = $regular
    $t.ForeColor = [System.Drawing.Color]::Black
    $t.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
    $t.Margin = New-Object System.Windows.Forms.Padding(6, 9, 6, 9)
    $t.Text = $Text
    if ($Label -ne '') {
      $w = New-Object System.Windows.Forms.Label
      $w.AutoSize = $true
      $w.Font = $bold
      $w.ForeColor = $Color
      $w.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
      $w.Margin = New-Object System.Windows.Forms.Padding(6, 9, 10, 9)
      $w.Text = $Label
      $list.Controls.Add($w, 0, $row)
      $list.Controls.Add($t, 1, $row)
      [void]$wrapLabels.Add(@($t, $w))
    } else {
      $list.Controls.Add($t, 0, $row)
      $list.SetColumnSpan($t, 2)
      [void]$wrapLabels.Add(@($t, $null))
    }
  }
  if ($Intro -ne '') { & $addRow '' $null $Intro; $row = $list.RowCount }
  foreach ($ln in $Lines) {
    $k = 'info'
    $label = ''
    $txt = ''
    if ($ln -is [string]) { $txt = $ln }
    else {
      $txt = [string]$ln.Text
      if ($null -ne $ln.PSObject.Properties['Kind'] -and $kindColor.ContainsKey([string]$ln.Kind)) { $k = [string]$ln.Kind }
      if ($null -ne $ln.PSObject.Properties['Label']) { $label = [string]$ln.Label }
    }
    & $addRow $label $kindColor[$k] $txt
    $row = $list.RowCount
  }
  $pad.Controls.Add($list)
  # the text wraps at the width that is left beside its word; recomputed when the window changes size
  $fit = {
    $avail = $pad.ClientSize.Width - $pad.Padding.Horizontal - 8
    foreach ($pair in $wrapLabels) {
      $used = 24
      if ($null -ne $pair[1]) { $used = $pair[1].PreferredSize.Width + 40 }
      $pair[0].MaximumSize = New-Object System.Drawing.Size([Math]::Max(120, $avail - $used), 0)
    }
  }
  $pad.Add_Resize($fit)

  # dock order: the last added is docked first; Fill must be added first
  $f.Controls.Add($pad)
  if ($null -ne $inputPanel) { $f.Controls.Add($inputPanel) }
  $f.Controls.Add($bar)
  $f.Controls.Add($head)

  $f.ActiveControl = $(if ($Mode -eq 'Word') { $box } else { $primary })

  $timer = $null
  $ms = 0
  if ($env:MAXCOM_UI_AUTOCLOSE_MS -match '^[0-9]{1,7}$') { $ms = [int]$env:MAXCOM_UI_AUTOCLOSE_MS }
  if ($ms -gt 0) {
    $timer = New-Object System.Windows.Forms.Timer
    $timer.Interval = $ms
    $timer.Add_Tick({ $timer.Stop(); $f.Tag = 'auto'; $f.DialogResult = $(if ($Mode -eq 'Close') { [System.Windows.Forms.DialogResult]::OK } else { [System.Windows.Forms.DialogResult]::Cancel }); $f.Close() })
    $timer.Start()
  }
  $f.Add_Shown({
    # a tool restarted hidden (as administrator) is told "hidden" for its first window: minimize and restore forces a real
    # show, using Windows Forms members only. Then the window is raised once; it does not stay on top.
    try {
      $f.WindowState = [System.Windows.Forms.FormWindowState]::Minimized
      $f.WindowState = [System.Windows.Forms.FormWindowState]::Normal
      $f.Activate()
      $f.BringToFront()
      $f.TopMost = $false
    } catch { }
    & $fit
    if ($null -ne $OnShown) { & $OnShown $f }
  })

  $dr = $f.ShowDialog()
  if ($null -ne $timer) { $timer.Dispose() }
  $answer = $false
  if ($f.Tag -ne 'auto') {
    if ($Mode -eq 'Close') { $answer = $true }
    elseif ($Mode -eq 'YesNo') { $answer = ($dr -eq [System.Windows.Forms.DialogResult]::Yes) }
    else { $answer = ($dr -eq [System.Windows.Forms.DialogResult]::OK -and $Word -ne '' -and $box.Text -ceq $Word) }
  } elseif ($Mode -eq 'Close') { $answer = $true }
  $f.Dispose()
  return $answer
}

# ---------------------------------------------------------------------------------------------
# Box capability level (design-box-capability.md): setup measures once at the end, the doctor only reads
# ---------------------------------------------------------------------------------------------

function Get-MaxcomCapabilityLimitSec {
  <# The hard outer limit around the capability command: 60 s to measure (the command ends by itself within 55 s), 15 s to show. #>
  param([Parameter(Mandatory)][ValidateSet('measure', 'show')][string]$Mode)
  if ($Mode -eq 'measure') { return 60 }
  return 15
}

function ConvertTo-MaxcomLogLine {
  <# One line of command output for a log: ASCII only, at most 200 characters, never starting like a wizard marker. #>
  param([string]$Text)
  $t = ($Text -replace '[^\x20-\x7E]', '?').Trim()
  if ($t.Length -gt 200) { $t = $t.Substring(0, 200) }
  if ($t.StartsWith('@@')) { $t = '> ' + $t }
  return $t
}

function Stop-MaxcomProcessTree {
  <# Ends a process and everything it started (the command starts ffmpeg). Never throws. #>
  param([System.Diagnostics.Process]$Process)
  try { & (Get-SystemTool 'taskkill.exe') /PID $Process.Id /T /F 2>&1 | Out-Null } catch { }
  try { if (-not $Process.HasExited) { $Process.Kill() } } catch { }
}

function Remove-MaxcomTrialTemp {
  <# After a command had to be killed: its trial working folder (maxcom-trial-*, made in the temp folder since -Since) is removed, so nothing of the trial stays outside the data folder. Never throws. #>
  param([Parameter(Mandatory)][DateTime]$Since)
  try {
    $tmp = ConvertTo-FullPath ([System.IO.Path]::GetTempPath())
    foreach ($d in @(Get-ChildItem -LiteralPath $tmp -Directory -Filter 'maxcom-trial-*' -ErrorAction SilentlyContinue)) {
      if ($d.CreationTimeUtc -ge $Since) { [void](Remove-TreeSafe $d.FullName -Under $tmp) }
    }
  } catch { }
}

function Invoke-MaxcomCapability {
  <#
    Runs the Box capability command (cli\capability.ts) the way the installed product runs its own commands (launcher.mjs):
    the installed node.exe, the current release as the working folder, a clean environment with the data folder, the live tools
    folder and the port. -Mode measure runs the trial and must run while the Box is not running (the command cannot see a live
    of a running server); -Mode show only reads the stored result. It never asks anything (stdin is closed), opens no window,
    ends the command (and what it started) at the limit and NEVER throws: the answer is an object
    { Ran, Why, Level, Measured, ExitCode, TimedOut, Lines, Seconds }. Why is empty or one of android, bad_port, bad_path, no_node,
    no_cli, start_failed, timeout, exit_<n>, error. Level is basic, reencode or pip, or empty. Measured is true only when the
    trial finished. Lines are log lines (ConvertTo-MaxcomLogLine), at most 60. The caller decides what to show; none of this
    may change the exit code of an installation.
  #>
  param(
    [Parameter(Mandatory)][ValidateSet('measure', 'show')][string]$Mode,
    [Parameter(Mandatory)]$Paths,
    [int]$Port = 8787,
    [switch]$Android,
    [int]$TimeoutSec = 0,
    [string]$NodeExe = '',
    [string]$CliScript = ''
  )
  $res = [ordered]@{ Ran = $false; Why = ''; Level = ''; Measured = $false; ExitCode = -1; TimedOut = $false; Lines = @(); Seconds = 0 }
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  $started = [DateTime]::UtcNow
  $p = $null
  try {
    if ($Android) {
      $res.Why = 'android'
      $res.Lines = @('Box Android: tiada ukuran semasa pemasangan; Box menilai sendiri apabila dimulakan')
      return [pscustomobject]$res
    }
    if ($Port -lt 1 -or $Port -gt 65535) { $res.Why = 'bad_port'; return [pscustomobject]$res }
    if ($TimeoutSec -le 0) { $TimeoutSec = Get-MaxcomCapabilityLimitSec $Mode }
    if ($NodeExe -eq '') { $NodeExe = [string]$Paths.NodeExe }
    if ($CliScript -eq '') { $CliScript = Join-Path ([string]$Paths.Current) 'apps\box-server\src\cli\capability.ts' }
    if (-not (Test-Path -LiteralPath $NodeExe -PathType Leaf)) { $res.Why = 'no_node'; return [pscustomobject]$res }
    if (-not (Test-Path -LiteralPath $CliScript -PathType Leaf)) { $res.Why = 'no_cli'; return [pscustomobject]$res }
    $argv = @($CliScript, "--$Mode", '--data', [string]$Paths.DataDir, '--tools', [string]$Paths.LiveTools, '--port', [string]$Port)
    foreach ($a in $argv) { if ($a.Contains('"') -or $a.EndsWith('\')) { $res.Why = 'bad_path'; return [pscustomobject]$res } }

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $NodeExe
    $psi.Arguments = (($argv | ForEach-Object { '"' + $_ + '"' }) -join ' ')
    $psi.WorkingDirectory = [string]$Paths.Current
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardInput = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.StandardOutputEncoding = New-Object System.Text.UTF8Encoding($false)
    $psi.StandardErrorEncoding = New-Object System.Text.UTF8Encoding($false)
    # the same environment the launcher gives the Box: the Windows base variables and the SURAU_* ones, nothing else
    $psi.EnvironmentVariables.Clear()
    foreach ($k in @('SystemRoot', 'windir', 'SystemDrive', 'TEMP', 'TMP', 'ProgramData', 'ALLUSERSPROFILE', 'LOCALAPPDATA', 'APPDATA', 'USERPROFILE', 'COMPUTERNAME', 'USERNAME', 'NUMBER_OF_PROCESSORS', 'PROCESSOR_ARCHITECTURE', 'OS', 'PATHEXT', 'ComSpec')) {
      $v = [System.Environment]::GetEnvironmentVariable($k)
      if ($v) { $psi.EnvironmentVariables[$k] = $v }
    }
    $sysRoot = $env:SystemRoot
    if (-not $sysRoot) { $sysRoot = 'C:\Windows' }
    $psi.EnvironmentVariables['SURAU_INSTALL_ROOT'] = [string]$Paths.InstallRoot
    $psi.EnvironmentVariables['SURAU_DB'] = [string]$Paths.Db
    $psi.EnvironmentVariables['SURAU_DATA_DIR'] = [string]$Paths.DataDir
    $psi.EnvironmentVariables['SURAU_LIVE_TOOLS'] = [string]$Paths.LiveTools
    $psi.EnvironmentVariables['SURAU_PORT'] = [string]$Port
    $psi.EnvironmentVariables['PATH'] = "$sysRoot\System32;$sysRoot;$sysRoot\System32\WindowsPowerShell\v1.0"

    try { $p = [System.Diagnostics.Process]::Start($psi) } catch { $res.Why = 'start_failed'; $res.Lines = @(ConvertTo-MaxcomLogLine $_.Exception.Message); return [pscustomobject]$res }
    $res.Ran = $true
    try { $p.StandardInput.Close() } catch { }
    # both streams are drained in small pieces so that the limit is kept even when the command hangs with its pipes open
    $streams = @()
    foreach ($r in @($p.StandardOutput, $p.StandardError)) {
      $s = @{ R = $r; Buf = (New-Object 'char[]' 4096); Sb = (New-Object System.Text.StringBuilder); Done = $false; T = $null }
      $s.T = $s.R.ReadAsync($s.Buf, 0, $s.Buf.Length)
      $streams += , $s
    }
    $deadline = [DateTime]::UtcNow.AddSeconds($TimeoutSec)
    $killed = $false
    $graceEnd = [DateTime]::MaxValue
    $exitSeen = [DateTime]::MaxValue
    while ($true) {
      foreach ($s in $streams) {
        if (-not $s.Done -and $s.T.IsCompleted) {
          $n = 0
          if ($s.T.Status -eq 'RanToCompletion') { $n = [int]$s.T.Result }
          if ($n -gt 0) {
            if ($s.Sb.Length -lt 65536) { [void]$s.Sb.Append($s.Buf, 0, $n) }
            $s.T = $s.R.ReadAsync($s.Buf, 0, $s.Buf.Length)
          } else { $s.Done = $true }
        }
      }
      $now = [DateTime]::UtcNow
      if ($p.HasExited) {
        if ($streams[0].Done -and $streams[1].Done) { break }
        # the command is gone but something it started still holds the pipes: do not wait for it for ever
        if ($exitSeen -eq [DateTime]::MaxValue) { $exitSeen = $now.AddSeconds(2) }
        if ($now -ge $exitSeen) { break }
      }
      if (-not $killed -and $now -ge $deadline) {
        $killed = $true
        $res.TimedOut = $true
        Stop-MaxcomProcessTree $p
        $graceEnd = $now.AddSeconds(3)
      }
      if ($killed -and $now -ge $graceEnd) { break }
      Start-Sleep -Milliseconds 40
    }
    if (-not $p.HasExited) { Stop-MaxcomProcessTree $p; [void]$p.WaitForExit(3000) }
    $code = -1
    try { if ($p.HasExited) { $code = [int]$p.ExitCode } } catch { }
    $res.ExitCode = $code

    $raw = @()
    foreach ($s in $streams) { $raw += @(($s.Sb.ToString()) -split '\r?\n') }
    $lines = @()
    $level = ''
    $unfinished = $false
    foreach ($l in $raw) {
      if ($l -match '^level: (\S+)\s*$') { $level = $Matches[1] }
      if ($l -match '^trial: not_measured') { $unfinished = $true }
      $t = ConvertTo-MaxcomLogLine $l
      if ($t -ne '' -and $lines.Count -lt 60) { $lines += $t }
    }
    $res.Lines = $lines
    if ($res.TimedOut) { $res.Why = 'timeout' }
    elseif ($code -ne 0) { $res.Why = "exit_$code" }
    elseif (@('basic', 'reencode', 'pip') -contains $level) {
      $res.Level = $level
      $res.Measured = (-not $unfinished)
    }
  } catch {
    $res.Why = 'error'
    $res.Lines = @(ConvertTo-MaxcomLogLine $_.Exception.Message)
  } finally {
    if ($null -ne $p) {
      try { if (-not $p.HasExited) { Stop-MaxcomProcessTree $p } } catch { }
      try { $p.Dispose() } catch { }
    }
    if ($res.TimedOut) { Remove-MaxcomTrialTemp $started }
    $res.Seconds = [math]::Round($sw.Elapsed.TotalSeconds, 1)
  }
  return [pscustomobject]$res
}

function Get-MaxcomCapabilityText {
  <#
    The one line a person reads about the Box level, in ms, en or ar (Arabic from lang-ar.json through -Ar; English when
    there is none). -Level basic, reencode or pip; anything else (empty included) is "not measured yet". The level words are the
    ones the app shows: Asas, Kod semula, Dua gambar.
  #>
  param([Parameter(Mandatory)][string]$Lang, [string]$Level = '', $Ar = $null)
  $t = @{
    'cap_line'     = @('Tahap keupayaan MAXCOM: {0}.', 'MAXCOM capability level: {0}.')
    'cap_none'     = @('Tahap keupayaan MAXCOM: belum diukur.', 'MAXCOM capability level: not measured yet.')
    'cap_basic'    = @('Asas', 'Basic')
    'cap_reencode' = @('Kod semula', 'Re-encode')
    'cap_pip'      = @('Dua gambar', 'Two pictures')
  }
  if (@('basic', 'reencode', 'pip') -notcontains $Level) { return (Get-MaxcomMessage -Table $t -Ar $Ar -Lang $Lang -Key 'cap_none') }
  $word = Get-MaxcomMessage -Table $t -Ar $Ar -Lang $Lang -Key ('cap_' + $Level)
  # the format is read without values: the Arabic helper would wrap a string value in direction marks, and a plain word needs none
  $fmt = Get-MaxcomMessage -Table $t -Ar $Ar -Lang $Lang -Key 'cap_line'
  return ([string]::Format($fmt, $word))
}

Export-ModuleMember -Function @(
  'Get-MaxcomPaths', 'Test-MaxcomElevated', 'Get-MaxcomKioskAccountProblem', 'Resolve-SetupScript','Write-Step', 'Invoke-Step',
  'Get-LastStepFailure', 'Test-MaxcomLang', 'Get-MaxcomStartNames', 'Remove-MaxcomOtherLangShortcuts',
  'Get-UntrustedWriters', 'Test-SafeInstallRoot', 'Get-InstallRootProblem',
  'Set-MaxcomRootAcl', 'Set-MaxcomDataAcl', 'Get-MaxcomAclContract', 'Get-MaxcomDataAclProblem', 'Test-MaxcomDataAcl',
  'Get-MaxcomHomeProblem', 'Remove-OldBackups', 'Test-PathInside',
  'Test-BundleManifest', 'Get-BundleManifestProblem', 'Test-ArchiveEntries', 'Get-ArchiveEntryProblem',
  'Expand-Release', 'Get-ReleaseName', 'Get-ReleaseBuild', 'Get-ArchiveBuild', 'New-WorkspaceLinks', 'Switch-Current', 'Remove-JunctionSafe', 'Remove-TreeSafe',
  'Get-PrivateIPv4', 'Get-PortOwner', 'Read-InstallState', 'Write-InstallState',
  'ConvertTo-FullPath', 'Test-IsReparsePoint', 'Get-LinkTarget',
  'Get-MaxcomRegistryProvider', 'Set-MaxcomMicAccess', 'Invoke-MaxcomReg',
  'Resolve-MaxcomToolLang', 'Test-MaxcomInteractive', 'Import-MaxcomArData', 'Get-MaxcomMessage', 'Get-MaxcomShortcutText', 'Show-MaxcomArWindow',
  'Invoke-MaxcomCapability', 'Get-MaxcomCapabilityText', 'Get-MaxcomCapabilityLimitSec'
)
