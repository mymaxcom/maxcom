; MAXCOM: Windows setup as one .exe (Inno Setup 6.7).
; The exe is only a carrier and a friendly front: it unpacks the finished bundle folder to a fresh random folder under
; ProgramData (locked to SYSTEM and Administrators BEFORE any file is written; never the user-writable %TEMP%) and runs
; setup\setup.ps1 -Wizard from there, hidden, reading its output line by line. All install logic stays in setup.ps1
; (it owns the Add/Remove Programs entry). The script prints "@@MAXCOM ..." marker lines; this wizard turns them into
; a progress bar, a five-stage checklist and the finish page (success, microphone warning or failure).
; Built by scripts\setup\build-setup-exe.ps1, which passes:
;   /DMyVersion=<YYYY.MM.N>  /DBundleDir=<bundle folder>  /DOutDir=<output folder>  /DOutBase=<exe base name>
;   optional /DIconFile=<.ico>  /DMyBuild=<0..9> (0 or absent: no build text)
; /DUiProof=1 is ONLY for looking at the pages on a developer PC (no elevation, run folder in the user temp, stub
; bundle and stub script, /PROOF=ok|warn|fail|update). build-setup-exe.ps1 refuses to ship such an exe.
; ASCII only on purpose: every translated text is in lang\*.isl.

#ifdef UiProof
  #define BundleDir AddBackslash(SourcePath) + "wizard\proof\bundle"
#endif
#ifndef MyVersion
  #error MyVersion mesti diberi (/DMyVersion=2026.11.2)
#endif
#ifndef BundleDir
  #error BundleDir mesti diberi (/DBundleDir=...)
#endif
#ifndef OutDir
  #error OutDir mesti diberi (/DOutDir=...)
#endif
#ifndef OutBase
  #error OutBase mesti diberi (/DOutBase=...)
#endif
#ifndef MyBuild
  #define MyBuild "0"
#endif
#define MyBuildStr Str(MyBuild)
#if MyBuildStr == "0" || MyBuildStr == ""
  #define MyBuildNum "0"
  #define MyVersionText MyVersion
#else
  #if Len(MyBuildStr) != 1 || Pos(MyBuildStr, "123456789") == 0
    #error MyBuild mesti satu digit 0 hingga 9 (/DMyBuild=5)
  #endif
  #define MyBuildNum MyBuildStr
  #define MyVersionText MyVersion + " (build " + MyBuildStr + ")"
#endif

[Setup]
AppId={{6B1E2F0A-3C4D-4E5F-8A9B-0C1D2E3F4A5B}
AppName=MAX Kiosk Server
AppVersion={#MyVersion}
AppVerName=MAX Kiosk Server {#MyVersionText}
AppPublisher=MAXCOM
VersionInfoVersion={#MyVersion}.{#MyBuildNum}
VersionInfoProductName=MAX Kiosk Server
#ifdef UiProof
VersionInfoDescription=MAX Kiosk Server Setup UI proof (not for release)
PrivilegesRequired=lowest
#else
VersionInfoDescription=MAX Kiosk Server Setup
PrivilegesRequired=admin
#endif
Uninstallable=no
CreateUninstallRegKey=no
CreateAppDir=no
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=yes
DisableWelcomePage=no
DisableFinishedPage=no
ShowLanguageDialog=yes
UsePreviousLanguage=no
LanguageDetectionMethod=uilanguage
CloseApplications=no
RestartApplications=no
Compression=lzma2
SolidCompression=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
WizardStyle=modern
WizardSizePercent=130,130
WizardImageFile=wizard\wizard-large-202x386.png,wizard\wizard-large-269x515.png,wizard\wizard-large-336x643.png,wizard\wizard-large-403x772.png,wizard\wizard-large-430x824.png
WizardSmallImageFile=wizard\wizard-small-58.png,wizard\wizard-small-77.png,wizard\wizard-small-97.png,wizard\wizard-small-116.png,wizard\wizard-small-124.png
WizardImageBackColor=#06302B
OutputDir={#OutDir}
OutputBaseFilename={#OutBase}
#ifdef IconFile
SetupIconFile={#IconFile}
#endif

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl,lang\en.isl"
Name: "ms"; MessagesFile: "compiler:Default.isl,lang\ms.isl"
Name: "ar"; MessagesFile: "compiler:Languages\Arabic.isl,lang\ar.isl"

[Files]
Source: "{#BundleDir}\*"; DestDir: "{code:GetRunDir}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Code]
const
  ColText = clWindowText;
  ColMuted = $505050;
  ColTeal = $555C0B;
  ColGreen = $4A7116;
  ColAmber = $005A8A;
  ColRed = $2530D9;
  ColPending = $A0A0A0;
  GlyphFont = 'Segoe MDL2 Assets';
  UninstallKey = 'Software\Microsoft\Windows\CurrentVersion\Uninstall\MAXCOM';
  // setup.ps1 step that runs Initialize-MaxcomHome (6 folder-data): after it, ProgramData\MAXCOM is locked
  HomeStep = 6;
  LogMaxLines = 2000;
  LogMaxChars = 262144;

type
  TGuid4 = record
    A, B, C, D: Cardinal;
  end;
  TLabels = array of TNewStaticText;

var
  RunDone: Boolean;
  RunOk: Boolean;
  RunDir: String;
  RunDirCreated: Boolean;
  SetupExitCode: Integer;
  // what is already on this computer
  IsUpdate: Boolean;
  OldVersion: String;
  SavedKiosk: String;
  // welcome page
  WelPara: TLabels;
  WelMark: TLabels;
  WelItem: TLabels;
  WelVersion: TNewStaticText;
  ChangeCheck: TNewCheckBox;
  // usage question
  QPage: TWizardPage;
  RadioKhas, RadioKongsi: TNewRadioButton;
  DescKhas, DescKongsi, RecLabel: TNewStaticText;
  // installing page
  StepLabel: TNewStaticText;
  StageMark: TLabels;
  StageText: TLabels;
  DetailsLink: TNewLinkLabel;
  DetailsMemo: TNewMemo;
  DetailsShown: Boolean;
  // run state (from the @@MAXCOM marker lines)
  CurStepNo, DoneStepNo, FailStepNo: Integer;
  Failed, WarnMic, SawEnd, SawHomeDone: Boolean;
  EndState, FailReason, ResultKiosk, BoxName, PassedKiosk, ResultCapability: String;
  ShownPm: Integer;
  TimerId: LongWord;
  RunLog, KeptLog: String;
  // finish page
  FinGlyph: TNewStaticText;
  FinPara: TLabels;
  FinMark: TLabels;
  FinItem: TLabels;
  OpenCheck: TNewCheckBox;
  MicButton, LogButton: TNewButton;
  LogMemo: TNewMemo;
  FlowY, FlowPara, FlowItem: Integer;
#ifdef UiProof
  ProofCase: String;
#endif

function CoCreateGuid(var Guid: TGuid4): Integer;
external 'CoCreateGuid@ole32.dll stdcall';
function SetTimer(hWnd: LongWord; nIDEvent, uElapse: LongWord; lpTimerFunc: LongWord): LongWord;
external 'SetTimer@user32.dll stdcall';
function KillTimer(hWnd: LongWord; uIDEvent: LongWord): Integer;
external 'KillTimer@user32.dll stdcall';
function GetWindowLong(hWnd: LongWord; nIndex: Integer): Longint;
external 'GetWindowLongW@user32.dll stdcall';
function SetWindowLong(hWnd: LongWord; nIndex: Integer; dwNewLong: Longint): Longint;
external 'SetWindowLongW@user32.dll stdcall';

// Lower-case hex of a 32-bit value, 8 digits.
function Hex8(V: Cardinal): String;
var
  I: Integer;
  Digits: String;
begin
  Digits := '0123456789abcdef';
  Result := '';
  for I := 1 to 8 do
  begin
    Result := Copy(Digits, Integer(V and 15) + 1, 1) + Result;
    V := V shr 4;
  end;
end;

// 32 random hex digits from a new GUID (CoCreateGuid). Empty when the call fails.
function RandomSuffix: String;
var
  G: TGuid4;
begin
  Result := '';
  G.A := 0; G.B := 0; G.C := 0; G.D := 0;
  if CoCreateGuid(G) <> 0 then Exit;
  Result := Hex8(G.A) + Hex8(G.B) + Hex8(G.C) + Hex8(G.D);
end;

// The bundle has its own folder inside the locked run folder: setup.ps1 refuses a bundle that holds any file not in
// manifest.json, so the wizard's log stays beside it (RunLog), never in it.
function GetRunDir(Param: String): String;
begin
  Result := RunDir + '\bundle';
end;

function GetCustomSetupExitCode: Integer;
begin
  Result := SetupExitCode;
end;

procedure FailRun(Code: Integer);
begin
  if Code = 0 then Code := 1;
  SetupExitCode := Code;
end;

// True when the folder holds nothing (ignoring . and ..).
function FolderIsEmpty(const Dir: String): Boolean;
var
  Rec: TFindRec;
begin
  Result := True;
  if FindFirst(Dir + '\*', Rec) then
  begin
    try
      repeat
        if (Rec.Name <> '.') and (Rec.Name <> '..') then
        begin
          Result := False;
          Exit;
        end;
      until not FindNext(Rec);
    finally
      FindClose(Rec);
    end;
  end;
end;

// True only for an existing real folder: not a junction, symbolic link or any other reparse point.
function IsPlainDir(const Path: String): Boolean;
var
  Rec: TFindRec;
begin
  Result := False;
  if FindFirst(Path, Rec) then
  begin
    try
      Result := ((Rec.Attributes and $10) <> 0) and ((Rec.Attributes and $400) = 0);
    finally
      FindClose(Rec);
    end;
  end;
end;

// A value is unsafe when it holds a double quote or a line break, or starts with a dash (powershell -File reads it as a
// parameter name; PowerShell also takes the en dash, em dash and horizontal bar). Nothing else is put on the command line.
function IsBadValue(const S: String): Boolean;
begin
  Result := (Pos('"', S) > 0) or (Pos(#13, S) > 0) or (Pos(#10, S) > 0) or
    (Copy(S, 1, 1) = '-') or (Copy(S, 1, 1) = #$2013) or (Copy(S, 1, 1) = #$2014) or (Copy(S, 1, 1) = #$2015);
end;

// A thumbprint for -KeepRoot: exactly 40 hexadecimal characters.
function IsHex40(const S: String): Boolean;
var
  I: Integer;
begin
  Result := Length(S) = 40;
  if not Result then Exit;
  for I := 1 to 40 do
    if Pos(Uppercase(Copy(S, I, 1)), '0123456789ABCDEF') = 0 then
    begin
      Result := False;
      Exit;
    end;
end;

function SwitchGiven(const Name: String): Boolean;
var
  I: Integer;
begin
  Result := False;
  for I := 1 to ParamCount do
    if CompareText(ParamStr(I), '/' + Name) = 0 then
    begin
      Result := True;
      Exit;
    end;
end;

// Quote a validated value. A trailing backslash would escape the closing quote, so a dot is added.
function QuoteArg(const S: String): String;
var
  V: String;
begin
  V := S;
  if (Length(V) > 0) and (V[Length(V)] = '\') then V := V + '.';
  Result := '"' + V + '"';
end;

function CheckValue(const Name, Value: String): Boolean;
begin
  Result := not IsBadValue(Value);
  if not Result then
    SuppressibleMsgBox(FmtMessage(CustomMessage('BadValue'), [Name]), mbError, MB_OK, IDOK);
end;

function IsKioskWord(const Value: String): Boolean;
begin
  Result := (CompareText(Value, 'khas') = 0) or (CompareText(Value, 'kongsi') = 0) or (CompareText(Value, 'tiada') = 0);
end;

function CheckKiosk(const Value: String): Boolean;
begin
  Result := (Value = '') or (CompareText(Value, 'khas') = 0) or (CompareText(Value, 'kongsi') = 0) or (CompareText(Value, 'tiada') = 0);
  if not Result then
    SuppressibleMsgBox(CustomMessage('BadKiosk'), mbError, MB_OK, IDOK);
end;

// The -Lang value: fixed whitelist from the active wizard language. A silent run without /LANG stays Malay.
function WizardLangArg: String;
begin
  Result := 'ms';
  if WizardSilent and (ExpandConstant('{param:LANG|}') = '') then Exit;
  if ActiveLanguage = 'en' then Result := 'en'
  else if ActiveLanguage = 'ar' then Result := 'ar';
end;

// Keeps a value left to right inside Arabic text (versions, network names, script lines): a left-to-right
// mark on each side, so a closing bracket or a full stop stays where it belongs.
function Ltr(const S: String): String;
begin
  if ActiveLanguage = 'ar' then Result := #$200E + S + #$200E else Result := S;
end;

// A version for running text: never broken across two lines, left to right inside Arabic text. In Arabic the
// brackets of "(build N)" are dropped: at the end of a left-to-right run the static text control mirrors them.
function VerText(const S: String): String;
begin
  Result := S;
  if ActiveLanguage = 'ar' then
  begin
    StringChangeEx(Result, '(', '', True);
    StringChangeEx(Result, ')', '', True);
  end;
  StringChangeEx(Result, ' ', #$00A0, True);
  Result := Ltr(Result);
end;

// Only digits and dots, at most 24 characters; anything else gives ''.
function CleanVersion(const S: String): String;
var
  I: Integer;
begin
  Result := Trim(S);
  if (Length(Result) = 0) or (Length(Result) > 24) then begin Result := ''; Exit; end;
  for I := 1 to Length(Result) do
    if Pos(Result[I], '0123456789.') = 0 then begin Result := ''; Exit; end;
end;

// Tolerant text search for "kiosk": "<value>" in install.json; only khas, kongsi or tiada is returned.
function KioskFromStateText(const Text: String): String;
var
  P, Q: Integer;
  T, V: String;
begin
  Result := '';
  P := Pos('"kiosk"', Text);
  if P = 0 then Exit;
  T := Copy(Text, P + 7, 64);
  P := Pos(':', T);
  if P = 0 then Exit;
  T := Copy(T, P + 1, 64);
  P := Pos('"', T);
  if P = 0 then Exit;
  T := Copy(T, P + 1, 64);
  Q := Pos('"', T);
  if Q = 0 then Exit;
  V := LowerCase(Copy(T, 1, Q - 1));
  if IsKioskWord(V) then Result := V;
end;

// Reads the Apps list entry setup.ps1 writes (HKLM, 64-bit view) and the saved kiosk mode from <root>\state\install.json.
procedure DetectExisting;
var
  Ver, Root: String;
  Text: AnsiString;
  RootS: String;
begin
  IsUpdate := False;
  OldVersion := '';
  SavedKiosk := '';
#ifdef UiProof
  if ProofCase = 'update' then
  begin
    IsUpdate := True;
    OldVersion := '2026.11.15';
    SavedKiosk := 'khas';
  end;
  Exit;
#endif
  if not RegQueryStringValue(HKLM64, UninstallKey, 'DisplayVersion', Ver) then Exit;
  IsUpdate := True;
  OldVersion := CleanVersion(Ver);
  RootS := '';
  if RegQueryStringValue(HKLM64, UninstallKey, 'InstallLocation', Root) then RootS := Trim(Root);
  if (Length(RootS) < 4) or (Copy(RootS, 2, 2) <> ':\') or IsBadValue(RootS) then
    RootS := ExpandConstant('{commonpf64}\MAXCOM');
  if LoadStringFromFile(AddBackslash(RootS) + 'state\install.json', Text) then
    SavedKiosk := KioskFromStateText(String(Text));
end;

function InitializeSetup(): Boolean;
var
  Suffix: String;
begin
  RunDirCreated := False;
  SetupExitCode := 0;
  Suffix := RandomSuffix;
  RunDir := '';
  if Suffix = '' then
  begin
    SetupExitCode := 1;
    SuppressibleMsgBox(FmtMessage(CustomMessage('RunDirCreate'), ['GUID']), mbError, MB_OK, IDOK);
    Result := False;
    Exit;
  end;
#ifdef UiProof
  RunDir := RemoveBackslashUnlessRoot(GetTempDir) + '\MAXCOM-setup-proof-' + Suffix;
  ProofCase := LowerCase(ExpandConstant('{param:PROOF|ok}'));
  if not ((ProofCase = 'ok') or (ProofCase = 'warn') or (ProofCase = 'fail') or (ProofCase = 'update')) then ProofCase := 'ok';
#else
  RunDir := ExpandConstant('{commonappdata}') + '\MAXCOM-setup-' + Suffix;
#endif
  Result := CheckValue('/MIGRATEFROM', ExpandConstant('{param:MIGRATEFROM|}'))
        and CheckValue('/SURAU', ExpandConstant('{param:SURAU|}'))
        and CheckValue('/KIOSK', ExpandConstant('{param:KIOSK|}'))
        and CheckKiosk(ExpandConstant('{param:KIOSK|}'))
        and CheckValue('/KIOSKUSER', ExpandConstant('{param:KIOSKUSER|}'))
        and CheckValue('/DATADIR', ExpandConstant('{param:DATADIR|}'))
        and CheckValue('/CLOUDURL', ExpandConstant('{param:CLOUDURL|}'));
  if Result then DetectExisting;
end;

// ---------- small layout helpers ----------

function NewLabel(Parent: TWinControl; Left, Width: Integer): TNewStaticText;
begin
  Result := TNewStaticText.Create(WizardForm);
  Result.Parent := Parent;
  Result.Left := Left;
  Result.Top := 0;
  Result.Width := Width;
  Result.AutoSize := False;
  Result.WordWrap := True;
  Result.ShowAccelChar := False;
  Result.Visible := False;
end;

function NewGlyph(Parent: TWinControl; Left, Size: Integer): TNewStaticText;
begin
  Result := NewLabel(Parent, Left, ScaleX(Size + 10));
  Result.WordWrap := False;
  Result.Font.Name := GlyphFont;
  Result.Font.Size := Size;
end;

procedure StyleText(L: TNewStaticText; Bold: Boolean; Color: TColor);
begin
  if Bold then L.Font.Style := [fsBold] else L.Font.Style := [];
  L.Font.Color := Color;
end;

// Paragraph at the running FlowY from a pool; returns nothing, moves FlowY.
procedure FlowParaAdd(var Pool: TLabels; const Caption: String; Bold: Boolean; Color: TColor; Gap: Integer);
var
  L: TNewStaticText;
begin
  if FlowPara > GetArrayLength(Pool) - 1 then Exit;
  L := Pool[FlowPara];
  FlowPara := FlowPara + 1;
  StyleText(L, Bold, Color);
  L.Caption := Caption;
  L.Top := FlowY;
  L.AdjustHeight;
  L.Visible := True;
  FlowY := L.Top + L.Height + ScaleY(Gap);
end;

// One list item: a mark (glyph or number) and its text, indented.
procedure FlowItemAdd(var Marks, Items: TLabels; const Mark: String; GlyphMark: Boolean; MarkColor: TColor; const Caption: String; Gap: Integer);
var
  M, L: TNewStaticText;
  H: Integer;
begin
  if FlowItem > GetArrayLength(Items) - 1 then Exit;
  M := Marks[FlowItem];
  L := Items[FlowItem];
  FlowItem := FlowItem + 1;
  if GlyphMark then
  begin
    M.Font.Name := GlyphFont;
    M.Font.Size := 11;
    M.Font.Style := [];
    M.Top := FlowY + ScaleY(2);
  end else
  begin
    M.Font.Name := WizardForm.Font.Name;
    M.Font.Size := WizardForm.Font.Size;
    M.Font.Style := [fsBold];
    M.Top := FlowY;
  end;
  M.Font.Color := MarkColor;
  M.Caption := Mark;
  M.AdjustHeight;
  M.Visible := True;
  StyleText(L, False, ColText);
  L.Caption := Caption;
  L.Top := FlowY;
  L.AdjustHeight;
  L.Visible := True;
  H := L.Height;
  if M.Height > H then H := M.Height;
  FlowY := FlowY + H + ScaleY(Gap);
end;

procedure HidePool(var Pool: TLabels);
var
  I: Integer;
begin
  for I := 0 to GetArrayLength(Pool) - 1 do Pool[I].Visible := False;
end;

procedure MakePool(var Pool: TLabels; Count: Integer; Parent: TWinControl; Left, Width: Integer);
var
  I: Integer;
begin
  SetArrayLength(Pool, Count);
  for I := 0 to Count - 1 do Pool[I] := NewLabel(Parent, Left, Width);
end;

function KioskName(const K: String): String;
begin
  if K = 'khas' then Result := CustomMessage('QKhas')
  else if K = 'kongsi' then Result := CustomMessage('QKongsi')
  else if K = 'tiada' then Result := CustomMessage('KioskTiada')
  else Result := '';
end;

// ---------- welcome page ----------

procedure LayoutWelcome;
var
  X0, W: Integer;
begin
  FlowPara := 0;
  FlowItem := 0;
  HidePool(WelPara);
  HidePool(WelMark);
  HidePool(WelItem);
  X0 := WizardForm.WelcomeLabel2.Left;
  W := WizardForm.WelcomeLabel2.Width;
  if IsUpdate then
  begin
    WizardForm.WelcomeLabel1.Caption := CustomMessage('UpdTitle');
    if OldVersion <> '' then
      WizardForm.WelcomeLabel2.Caption := FmtMessage(CustomMessage('UpdLead'), [VerText(OldVersion), VerText('{#MyVersionText}')])
    else
      WizardForm.WelcomeLabel2.Caption := FmtMessage(CustomMessage('UpdLeadNoOld'), [VerText('{#MyVersionText}')]);
  end else
  begin
    WizardForm.WelcomeLabel1.Caption := CustomMessage('WelcomeTitle');
    WizardForm.WelcomeLabel2.Caption := CustomMessage('WelcomeLead');
  end;
  WizardForm.WelcomeLabel1.AdjustHeight;
  WizardForm.WelcomeLabel2.Top := WizardForm.WelcomeLabel1.Top + WizardForm.WelcomeLabel1.Height + ScaleY(12);
  WizardForm.WelcomeLabel2.AdjustHeight;
  FlowY := WizardForm.WelcomeLabel2.Top + WizardForm.WelcomeLabel2.Height + ScaleY(14);
  if IsUpdate then
  begin
    FlowItemAdd(WelMark, WelItem, #$EA18, True, ColTeal, CustomMessage('Upd1'), 8);
    FlowItemAdd(WelMark, WelItem, #$E823, True, ColTeal, CustomMessage('Upd2'), 8);
    FlowItemAdd(WelMark, WelItem, #$E7BA, True, ColAmber, CustomMessage('Upd3'), 14);
    if (SavedKiosk <> '') and (ExpandConstant('{param:KIOSK|}') = '') then
      FlowParaAdd(WelPara, FmtMessage(CustomMessage('Upd4'), [KioskName(SavedKiosk)]), False, ColText, 6);
    ChangeCheck.Top := FlowY;
    ChangeCheck.Visible := ExpandConstant('{param:KIOSK|}') = '';
  end else
  begin
    FlowItemAdd(WelMark, WelItem, #$E823, True, ColTeal, CustomMessage('Fact1'), 8);
    FlowItemAdd(WelMark, WelItem, #$E8A5, True, ColTeal, CustomMessage('Fact2'), 8);
    FlowItemAdd(WelMark, WelItem, #$E765, True, ColTeal, CustomMessage('Fact3'), 8);
    FlowItemAdd(WelMark, WelItem, #$E701, True, ColTeal, CustomMessage('Fact4'), 8);
    ChangeCheck.Visible := False;
  end;
  WelVersion.Caption := FmtMessage(CustomMessage('LangVersion'), [VerText('{#MyVersionText}')]);
  WelVersion.AdjustHeight;
  WelVersion.Top := WizardForm.WelcomePage.Height - WelVersion.Height - ScaleY(12);
  WelVersion.Visible := True;
end;

// ---------- usage question ----------

function QuestionShown: Boolean;
begin
  Result := (ExpandConstant('{param:KIOSK|}') = '') and ((not IsUpdate) or ChangeCheck.Checked);
end;

// 'khas' or 'kongsi' from the question page, '' when the page was not shown or nothing is chosen.
function ChosenKiosk: String;
begin
  Result := '';
  if WizardSilent or (not QuestionShown) then Exit;
  if RadioKhas.Checked then Result := 'khas'
  else if RadioKongsi.Checked then Result := 'kongsi';
end;

procedure UpdateNextCaption;
begin
  if WizardForm.CurPageID = wpWelcome then
  begin
    if IsUpdate and (not QuestionShown) then
      WizardForm.NextButton.Caption := CustomMessage('ButtonUpdate')
    else
      WizardForm.NextButton.Caption := SetupMessage(msgButtonNext);
  end else if (QPage <> nil) and (WizardForm.CurPageID = QPage.ID) then
  begin
    if IsUpdate then
      WizardForm.NextButton.Caption := CustomMessage('ButtonUpdate')
    else
      WizardForm.NextButton.Caption := SetupMessage(msgButtonInstall);
    WizardForm.NextButton.Enabled := RadioKhas.Checked or RadioKongsi.Checked;
  end;
end;

procedure ChangeCheckClick(Sender: TObject);
begin
  UpdateNextCaption;
end;

procedure RadioClick(Sender: TObject);
begin
  UpdateNextCaption;
end;

procedure DescKhasClick(Sender: TObject);
begin
  RadioKhas.Checked := True;
  UpdateNextCaption;
end;

procedure DescKongsiClick(Sender: TObject);
begin
  RadioKongsi.Checked := True;
  UpdateNextCaption;
end;

procedure BuildQuestionPage;
var
  W, Y, Ind: Integer;
begin
  QPage := CreateCustomPage(wpWelcome, CustomMessage('QTitle'), CustomMessage('QSub'));
  W := QPage.SurfaceWidth;
  Ind := ScaleX(22);
  Y := ScaleY(6);
  RadioKhas := TNewRadioButton.Create(WizardForm);
  RadioKhas.Parent := QPage.Surface;
  RadioKhas.Left := 0;
  RadioKhas.Top := Y;
  RadioKhas.Width := W - ScaleX(130);
  RadioKhas.Height := ScaleY(22);
  RadioKhas.Caption := CustomMessage('QKhas');
  RadioKhas.Font.Style := [fsBold];
  RadioKhas.OnClick := @RadioClick;
  RecLabel := NewLabel(QPage.Surface, W - ScaleX(124), ScaleX(124));
  RecLabel.Alignment := taRightJustify;
  RecLabel.Caption := CustomMessage('QRec');
  StyleText(RecLabel, True, ColAmber);
  RecLabel.Top := Y + ScaleY(3);
  RecLabel.AdjustHeight;
  RecLabel.Visible := True;
  DescKhas := NewLabel(QPage.Surface, Ind, W - Ind);
  DescKhas.Caption := CustomMessage('QKhasDesc');
  StyleText(DescKhas, False, ColMuted);
  DescKhas.Top := Y + ScaleY(24);
  DescKhas.AdjustHeight;
  DescKhas.Visible := True;
  DescKhas.OnClick := @DescKhasClick;
  Y := DescKhas.Top + DescKhas.Height + ScaleY(22);
  RadioKongsi := TNewRadioButton.Create(WizardForm);
  RadioKongsi.Parent := QPage.Surface;
  RadioKongsi.Left := 0;
  RadioKongsi.Top := Y;
  RadioKongsi.Width := W - ScaleX(130);
  RadioKongsi.Height := ScaleY(22);
  RadioKongsi.Caption := CustomMessage('QKongsi');
  RadioKongsi.Font.Style := [fsBold];
  RadioKongsi.OnClick := @RadioClick;
  DescKongsi := NewLabel(QPage.Surface, Ind, W - Ind);
  DescKongsi.Caption := CustomMessage('QKongsiDesc');
  StyleText(DescKongsi, False, ColMuted);
  DescKongsi.Top := Y + ScaleY(24);
  DescKongsi.AdjustHeight;
  DescKongsi.Visible := True;
  DescKongsi.OnClick := @DescKongsiClick;
  // new install: Dedicated preselected; update: the saved choice (tiada: nothing, the user picks)
  if IsUpdate then
  begin
    RadioKhas.Checked := SavedKiosk = 'khas';
    RadioKongsi.Checked := SavedKiosk = 'kongsi';
    if SavedKiosk = '' then RadioKhas.Checked := True;
  end else
    RadioKhas.Checked := True;
end;

// ---------- installing page ----------

function StageOfStep(N: Integer): Integer;
begin
  if N <= 0 then Result := 0
  else if N <= 6 then Result := 1
  else if N = 7 then Result := 2
  else if N = 8 then Result := 3
  else if N <= 10 then Result := 4
  else Result := 5;
end;

function LastStepOfStage(S: Integer): Integer;
begin
  case S of
    1: Result := 6;
    2: Result := 7;
    3: Result := 8;
    4: Result := 10;
  else
    Result := 11;
  end;
end;

// Progress in tenths of a percent at the end of step N (unpacking the files takes the first 8 percent).
function StepEndPm(N: Integer): Integer;
begin
  case N of
    0: Result := 80;
    1: Result := 120;
    2: Result := 160;
    3: Result := 240;
    4: Result := 280;
    5: Result := 320;
    6: Result := 360;
    7: Result := 440;
    8: Result := 500;
    9: Result := 580;
    10: Result := 640;
  else
    Result := 1000;
  end;
end;

procedure RenderInstall;
var
  I, Cur, Shown: Integer;
begin
  Cur := StageOfStep(CurStepNo);
  if Cur < 1 then Cur := 1;
  Shown := Cur;
  StepLabel.Caption := FmtMessage(CustomMessage('StepOf'), [IntToStr(Shown), '5']) + '      ' + IntToStr(ShownPm div 10) + '%';
  for I := 1 to 5 do
  begin
    if Failed and (I = StageOfStep(FailStepNo)) then
    begin
      StageMark[I - 1].Caption := #$E711;
      StageMark[I - 1].Font.Color := ColRed;
      StyleText(StageText[I - 1], True, ColRed);
    end else if DoneStepNo >= LastStepOfStage(I) then
    begin
      StageMark[I - 1].Caption := #$E930;
      StageMark[I - 1].Font.Color := ColGreen;
      StyleText(StageText[I - 1], False, ColText);
    end else if (I = Cur) and (not Failed) then
    begin
      StageMark[I - 1].Caption := #$E768;
      StageMark[I - 1].Font.Color := ColTeal;
      StyleText(StageText[I - 1], True, ColText);
    end else
    begin
      StageMark[I - 1].Caption := #$EA3A;
      StageMark[I - 1].Font.Color := ColPending;
      StyleText(StageText[I - 1], False, ColMuted);
    end;
  end;
  WizardForm.ProgressGauge.Min := 0;
  WizardForm.ProgressGauge.Max := 1000;
  WizardForm.ProgressGauge.Position := ShownPm;
  if Failed then WizardForm.ProgressGauge.State := npbsError;
end;

procedure ShowStages(Show: Boolean);
var
  I: Integer;
begin
  for I := 0 to 4 do
  begin
    StageMark[I].Visible := Show;
    StageText[I].Visible := Show;
  end;
  DetailsMemo.Visible := not Show;
end;

// The script lines are left-to-right text: keep the details box left aligned even on a right-to-left page
// (clears WS_EX_RIGHT, WS_EX_RTLREADING, WS_EX_LEFTSCROLLBAR and ES_RIGHT).
procedure ForceLtrMemo;
var
  H: LongWord;
begin
  H := DetailsMemo.Handle;
  SetWindowLong(H, -20, GetWindowLong(H, -20) and (not $7000));
  SetWindowLong(H, -16, GetWindowLong(H, -16) and (not 2));
  DetailsMemo.Invalidate;
end;

procedure DetailsClick(Sender: TObject; const Link: string; LinkType: TSysLinkType);
begin
  DetailsShown := not DetailsShown;
  ShowStages(not DetailsShown);
  if DetailsShown and (ActiveLanguage = 'ar') then ForceLtrMemo;
  if DetailsShown then
    DetailsLink.Caption := '<a>' + CustomMessage('HideDetails') + '</a>'
  else
    DetailsLink.Caption := '<a>' + CustomMessage('ShowDetails') + '</a>';
end;

procedure BuildInstallControls;
var
  P: TNewNotebookPage;
  X0, W, Y, I: Integer;
begin
  P := WizardForm.InstallingPage;
  X0 := WizardForm.ProgressGauge.Left;
  W := WizardForm.ProgressGauge.Width;
  Y := WizardForm.StatusLabel.Top;
  StepLabel := NewLabel(P, X0, W);
  StepLabel.WordWrap := False;
  StepLabel.Top := Y;
  StepLabel.Caption := 'X';
  StepLabel.AdjustHeight;
  StepLabel.Visible := True;
  SetArrayLength(StageMark, 5);
  SetArrayLength(StageText, 5);
  Y := Y + StepLabel.Height + ScaleY(6) + WizardForm.ProgressGauge.Height + ScaleY(16);
  for I := 0 to 4 do
  begin
    StageMark[I] := NewGlyph(P, X0, 11);
    StageMark[I].Top := Y + ScaleY(1);
    StageMark[I].Caption := #$EA3A;
    StageMark[I].AdjustHeight;
    StageMark[I].Visible := True;
    StageText[I] := NewLabel(P, X0 + ScaleX(26), W - ScaleX(26));
    StageText[I].WordWrap := False;
    StageText[I].Top := Y;
    StageText[I].Caption := CustomMessage('Stage' + IntToStr(I + 1));
    StageText[I].AdjustHeight;
    StageText[I].Visible := True;
    Y := Y + ScaleY(26);
  end;
  DetailsMemo := TNewMemo.Create(WizardForm);
  DetailsMemo.Parent := P;
  DetailsMemo.Left := X0;
  DetailsMemo.Top := StageText[0].Top;
  DetailsMemo.Width := W;
  DetailsMemo.Height := Y - StageText[0].Top;
  DetailsMemo.ReadOnly := True;
  DetailsMemo.ScrollBars := ssVertical;
  DetailsMemo.WordWrap := True;
  DetailsMemo.Font.Name := 'Consolas';
  DetailsMemo.Font.Size := 8;
  DetailsMemo.Visible := False;
  DetailsLink := TNewLinkLabel.Create(WizardForm);
  DetailsLink.Parent := P;
  DetailsLink.Left := X0;
  DetailsLink.Top := Y + ScaleY(6);
  DetailsLink.AutoSize := False;
  DetailsLink.Width := W;
  DetailsLink.Height := ScaleY(22);
  DetailsLink.Caption := '<a>' + CustomMessage('ShowDetails') + '</a>';
  DetailsLink.OnLinkClick := @DetailsClick;
  DetailsLink.Visible := True;
  DetailsShown := False;
end;

procedure PlaceGauge;
begin
  WizardForm.StatusLabel.Visible := False;
  WizardForm.FilenameLabel.Visible := False;
  WizardForm.ProgressGauge.Top := StepLabel.Top + StepLabel.Height + ScaleY(6);
end;

procedure AppendRunLog(const S: String);
var
  A: TArrayOfString;
begin
  if RunLog = '' then Exit;
  SetArrayLength(A, 1);
  A[0] := S;
  SaveStringsToUTF8FileWithoutBOM(RunLog, A, True);
end;

procedure TimerTick(Wnd: LongWord; Msg: LongWord; IdEvent: LongWord; Time: LongWord);
var
  Target, Stepn: Integer;
begin
  if Failed or SawEnd then Exit;
  Target := StepEndPm(CurStepNo) - 5;
  if ShownPm < Target then
  begin
    Stepn := (Target - ShownPm) div 40;
    if Stepn < 1 then Stepn := 1;
    ShownPm := ShownPm + Stepn;
    RenderInstall;
  end;
end;

// Marker lines from setup.ps1 (see the contract in the plan). Unknown verbs are ignored.
procedure HandleMarker(const S: String);
var
  Rest, Verb, Arg, First: String;
  P, N: Integer;
begin
  Rest := Trim(Copy(S, 10, Length(S)));
  P := Pos(' ', Rest);
  if P = 0 then
  begin
    Verb := Rest;
    Arg := '';
  end else
  begin
    Verb := Copy(Rest, 1, P - 1);
    Arg := Trim(Copy(Rest, P + 1, Length(Rest)));
  end;
  P := Pos(' ', Arg);
  if P = 0 then First := Arg else First := Copy(Arg, 1, P - 1);
  if Verb = 'step' then
  begin
    N := StrToIntDef(First, -1);
    if (N >= 1) and (N <= 11) then
    begin
      CurStepNo := N;
      if ShownPm < StepEndPm(N - 1) then ShownPm := StepEndPm(N - 1);
    end;
  end else if Verb = 'done' then
  begin
    N := StrToIntDef(First, -1);
    if (N >= 1) and (N <= 11) then
    begin
      if N > DoneStepNo then DoneStepNo := N;
      if N >= HomeStep then SawHomeDone := True;
      if ShownPm < StepEndPm(N) then ShownPm := StepEndPm(N);
    end;
  end else if Verb = 'warn' then
  begin
    if First = 'mic' then WarnMic := True;
  end else if Verb = 'info' then
  begin
    if Copy(Arg, 1, 6) = 'kiosk=' then
    begin
      if IsKioskWord(Copy(Arg, 7, 10)) then ResultKiosk := LowerCase(Copy(Arg, 7, 10));
    end else if Copy(Arg, 1, 8) = 'boxname=' then
      BoxName := Copy(Arg, 9, 80)
    else if Copy(Arg, 1, 11) = 'capability=' then
      ResultCapability := LowerCase(Copy(Arg, 12, 10));
  end else if Verb = 'fail' then
  begin
    N := StrToIntDef(First, -1);
    if (N >= 0) and (N <= 11) then FailStepNo := N else FailStepNo := CurStepNo;
    Failed := True;
  end else if Verb = 'reason' then
    FailReason := Copy(Arg, 1, 400)
  else if Verb = 'end' then
  begin
    SawEnd := True;
    if (First = 'ok') or (First = 'warn') or (First = 'fail') then EndState := First;
    if First = 'fail' then Failed := True;
    if First = 'warn' then WarnMic := True;
  end;
  RenderInstall;
end;

// A network name is shown only when it looks like one: letters, digits, dot and dash.
function CleanBoxName(const S: String): String;
var
  I: Integer;
begin
  Result := LowerCase(Trim(S));
  if (Length(Result) = 0) or (Length(Result) > 63) then begin Result := ''; Exit; end;
  for I := 1 to Length(Result) do
    if Pos(Result[I], 'abcdefghijklmnopqrstuvwxyz0123456789.-') = 0 then begin Result := ''; Exit; end;
end;

// The one line about what the Box can do, from the level the setup measured (basic, reencode, pip) or "not measured yet".
// The measurement never changes the result of the installation: this is information only.
function CapabilityLine: String;
begin
  if ResultCapability = 'basic' then Result := FmtMessage(CustomMessage('CapLine'), [CustomMessage('CapBasic')])
  else if ResultCapability = 'reencode' then Result := FmtMessage(CustomMessage('CapLine'), [CustomMessage('CapReencode')])
  else if ResultCapability = 'pip' then Result := FmtMessage(CustomMessage('CapLine'), [CustomMessage('CapPip')])
  else Result := CustomMessage('CapNone');
end;

procedure OnScriptLine(const S: String; const Error, FirstLine: Boolean);
begin
  if Error then
  begin
    AppendRunLog('[setup] ' + S);
    Exit;
  end;
  AppendRunLog(S);
  if Copy(S, 1, 9) = '@@MAXCOM ' then
    HandleMarker(S)
  else
  begin
    DetailsMemo.Lines.Add(S);
    DetailsMemo.SelStart := Length(DetailsMemo.Text);
  end;
end;

// ---------- run ----------

// Builds the setup.ps1 argument list from validated values and fixed words only.
function BuildArgs(var Err: String): String;
var
  Migrate, Surau, Kiosk, KioskUser, DataDir, CloudUrl, KeepRoot: String;
begin
  Err := '';
  Migrate := ExpandConstant('{param:MIGRATEFROM|}');
  Surau := ExpandConstant('{param:SURAU|}');
  Kiosk := ExpandConstant('{param:KIOSK|}');
  // the account that shows the screen, for a PC where setup cannot see it (installed over SSH or by a management tool)
  KioskUser := ExpandConstant('{param:KIOSKUSER|}');
  DataDir := ExpandConstant('{param:DATADIR|}');
  CloudUrl := ExpandConstant('{param:CLOUDURL|}');
  KeepRoot := ExpandConstant('{param:KEEPROOT|}');
  if (KeepRoot <> '') and not IsHex40(KeepRoot) then
  begin
    Err := CustomMessage('ArgBad');
    Result := '';
    Exit;
  end;
  if IsBadValue(Migrate) or IsBadValue(Surau) or IsBadValue(Kiosk) or IsBadValue(KioskUser) or IsBadValue(DataDir) or IsBadValue(CloudUrl) then
  begin
    Err := CustomMessage('ArgBad');
    Result := '';
    Exit;
  end;
  if not ((Kiosk = '') or (CompareText(Kiosk, 'khas') = 0) or (CompareText(Kiosk, 'kongsi') = 0) or (CompareText(Kiosk, 'tiada') = 0)) then
  begin
    Err := CustomMessage('ArgBadKiosk');
    Result := '';
    Exit;
  end;
  if Kiosk = '' then Kiosk := ChosenKiosk;
  PassedKiosk := LowerCase(Kiosk);
  Result := '-NoProfile -ExecutionPolicy Bypass -File ' + QuoteArg(GetRunDir('') + '\setup\setup.ps1') + ' -Wizard -Lang ' + WizardLangArg;
  if Migrate <> '' then Result := Result + ' -MigrateFrom ' + QuoteArg(Migrate);
  if Surau <> '' then Result := Result + ' -Surau ' + QuoteArg(Surau);
  if Kiosk <> '' then Result := Result + ' -Kiosk ' + QuoteArg(LowerCase(Kiosk));
  if KioskUser <> '' then Result := Result + ' -KioskUser ' + QuoteArg(KioskUser);
  // nobody is watching: setup must not take the installing account for the screen account
  if WizardSilent then Result := Result + ' -Silent';
  if DataDir <> '' then Result := Result + ' -DataDir ' + QuoteArg(DataDir);
  if CloudUrl <> '' then Result := Result + ' -CloudUrl ' + QuoteArg(CloudUrl);
  if SwitchGiven('YES') then Result := Result + ' -Yes';
  // kept or restored data whose root key is not on this PC: a new root, only when the person asks for it
  if SwitchGiven('NEWROOT') then Result := Result + ' -NewRoot';
  // the thumbprint of the root made on the old PC, confirmed once so its saved box certificate can be kept
  if KeepRoot <> '' then Result := Result + ' -KeepRoot ' + KeepRoot;
#ifdef UiProof
  Result := Result + ' -Proof ' + ProofCase;
#endif
end;

// Runs before the files are copied: makes the run folder fresh, locks it, and aborts on any doubt.
procedure PrepareRunDir;
var
  ResultCode: Integer;
begin
  if DirExists(RunDir) then
  begin
    FailRun(0);
    SuppressibleMsgBox(FmtMessage(CustomMessage('RunDirExists'), [RunDir]), mbError, MB_OK, IDOK);
    Abort;
  end;
  if not CreateDir(RunDir) then
  begin
    FailRun(0);
    SuppressibleMsgBox(FmtMessage(CustomMessage('RunDirCreate'), [RunDir]), mbError, MB_OK, IDOK);
    Abort;
  end;
  RunDirCreated := True;
  ResultCode := -1;
#ifdef UiProof
  ResultCode := 0;
#else
  if (not Exec(ExpandConstant('{sys}\icacls.exe'), '"' + RunDir + '" /inheritance:r /grant:r *S-1-5-18:(OI)(CI)F *S-1-5-32-544:(OI)(CI)F', '', SW_HIDE, ewWaitUntilTerminated, ResultCode)) or (ResultCode <> 0) then
  begin
    FailRun(ResultCode);
    SuppressibleMsgBox(FmtMessage(CustomMessage('RunDirLock'), [IntToStr(ResultCode)]), mbError, MB_OK, IDOK);
    Abort;
  end;
#endif
  if not FolderIsEmpty(RunDir) then
  begin
    FailRun(0);
    SuppressibleMsgBox(CustomMessage('RunDirNotEmpty'), mbError, MB_OK, IDOK);
    Abort;
  end;
end;

// Copies the run log to Dest only as a NEW file: nothing of that name may exist, and CopyFile with FailIfExists
// creates it fresh (it never writes through an existing file or link). Returns True when the copy was made.
function CopyLogNew(const Dest: String): Boolean;
begin
  Result := False;
  if FileExists(Dest) or DirExists(Dest) then Exit;
  Result := CopyFile(RunLog, Dest, True);
end;

// Keeps a copy of the run log after the run (the run folder is deleted when the wizard closes):
// 1. in C:\ProgramData\MAXCOM\logs, only when this run saw "done <HomeStep>" (setup.ps1 step 6 folder-data runs
//    Initialize-MaxcomHome, which creates and locks that folder and its logs\), and only through real folders
//    (never created here, never through a junction or link, never over an existing file);
// 2. only when the run failed or ended with a warning and copy 1 was not made: as one new file
//    C:\ProgramData\MAXCOM-setup-<time>.log (no folder made). Any problem: carry on without a kept copy.
procedure KeepRunLog;
var
  Root, Base, Stamp: String;
begin
  KeptLog := '';
  if (RunLog = '') or (not FileExists(RunLog)) then Exit;
#ifdef UiProof
  Root := RemoveBackslashUnlessRoot(GetTempDir);
#else
  Root := ExpandConstant('{commonappdata}');
#endif
  Stamp := GetDateTimeString('yyyymmdd-hhnnss', #0, #0);
  Base := Root + '\MAXCOM';
  if SawHomeDone and IsPlainDir(Base) and IsPlainDir(Base + '\logs') then
    if CopyLogNew(Base + '\logs\setup-' + Stamp + '.log') then
      KeptLog := Base + '\logs\setup-' + Stamp + '.log';
  if (KeptLog = '') and (Failed or WarnMic or (not RunOk)) and IsPlainDir(Root) then
    if CopyLogNew(Root + '\MAXCOM-setup-' + Stamp + '.log') then
      KeptLog := Root + '\MAXCOM-setup-' + Stamp + '.log';
end;

procedure RunSetupScript;
var
  Args, Err: String;
  ResultCode: Integer;
  Started: Boolean;
begin
  RunDone := True;
  RunOk := False;
  CurStepNo := 0;
  DoneStepNo := 0;
  FailStepNo := 0;
  Failed := False;
  WarnMic := False;
  SawEnd := False;
  SawHomeDone := False;
  EndState := '';
  FailReason := '';
  ResultKiosk := '';
  BoxName := '';
  ResultCapability := '';
  if ShownPm < 80 then ShownPm := 80;
  RunLog := RunDir + '\setup-wizard.log';
  WizardForm.CancelButton.Enabled := False;
  PlaceGauge;
  RenderInstall;
  Args := BuildArgs(Err);
  AppendRunLog('MAX Kiosk Server setup {#MyVersionText}, ' + GetDateTimeString('yyyy-mm-dd hh:nn:ss', '-', ':') + ', language ' + WizardLangArg);
  if Args = '' then
  begin
    FailRun(0);
    Failed := True;
    FailReason := Err;
    AppendRunLog('[setup] ' + Err);
    SuppressibleMsgBox(FmtMessage(CustomMessage('RunNoStart'), [Err]), mbError, MB_OK, IDOK);
    KeepRunLog;
    Exit;
  end;
  AppendRunLog('[setup] setup started');
  TimerId := SetTimer(0, 0, 500, CreateCallback(@TimerTick));
  ResultCode := -1;
  Started := False;
  try
    Started := ExecAndLogOutput(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'), Args, RunDir, SW_HIDE, ewWaitUntilTerminated, ResultCode, @OnScriptLine);
  except
    AppendRunLog('[setup] ' + GetExceptionMessage);
  end;
  if TimerId <> 0 then KillTimer(0, TimerId);
  TimerId := 0;
  if not Started then
  begin
    FailRun(0);
    Failed := True;
    FailStepNo := 0;
    FailReason := FmtMessage(CustomMessage('RunNoStart'), [SysErrorMessage(ResultCode)]);
    AppendRunLog('[setup] ' + FailReason);
  end else
  begin
    AppendRunLog('[setup] exit code ' + IntToStr(ResultCode));
    if (ResultCode <> 0) or (EndState = 'fail') then
    begin
      if ResultCode <> 0 then FailRun(ResultCode) else FailRun(1);
      if not Failed then
      begin
        Failed := True;
        FailStepNo := CurStepNo;
      end;
    end else
    begin
      RunOk := True;
      ShownPm := 1000;
      DoneStepNo := 11;
    end;
  end;
  RenderInstall;
  KeepRunLog;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssInstall then
  begin
    PrepareRunDir;
    Exit;
  end;
  if CurStep <> ssPostInstall then Exit;
  RunSetupScript;
end;

procedure CurInstallProgressChanged(CurProgress, MaxProgress: Integer);
begin
  if (MaxProgress > 0) and (not RunDone) and (StepLabel <> nil) then
  begin
    ShownPm := Round(80.0 * CurProgress / MaxProgress);
    StepLabel.Caption := FmtMessage(CustomMessage('StepOf'), ['1', '5']) + '      ' + IntToStr(ShownPm div 10) + '%';
  end;
end;

// Remove only the folder this run created.
procedure DeinitializeSetup();
begin
  if RunDirCreated and (RunDir <> '') then
    DelTree(RunDir, True, True, True);
end;

// ---------- finish page ----------

function FinalKiosk: String;
begin
  Result := ResultKiosk;
  if Result = '' then Result := PassedKiosk;
  if Result = '' then Result := SavedKiosk;
  if Result = '' then Result := 'kongsi';
end;

procedure MicClick(Sender: TObject);
var
  Code: Integer;
begin
  try
    ShellExecAsOriginalUser('open', 'ms-settings:privacy-microphone', '', '', SW_SHOWNORMAL, ewNoWait, Code);
  except
  end;
end;

// "Show the log": a read-only viewer inside the wizard (no other program is started). It shows the end of the
// run log: at most LogMaxLines lines and LogMaxChars characters.
// Opens the viewer at the end of the log, where a failure is (only possible once the box is on screen).
procedure LogFormShow(Sender: TObject);
begin
  LogMemo.SelStart := Length(LogMemo.Text);
  SendMessage(LogMemo.Handle, $B7, 0, 0);
  SendMessage(LogMemo.Handle, $115, 7, 0);
end;

procedure LogClick(Sender: TObject);
var
  F, Text: String;
  Lines: TArrayOfString;
  I, First, Total: Integer;
  Form: TSetupForm;
  Memo: TNewMemo;
  CloseBtn: TNewButton;
  H: LongWord;
begin
  F := RunLog;
  if (F = '') or (not FileExists(F)) then F := KeptLog;
  if (F = '') or (not FileExists(F)) then Exit;
  if not LoadStringsFromFile(F, Lines) then Exit;
  First := GetArrayLength(Lines) - LogMaxLines;
  if First < 0 then First := 0;
  Total := 0;
  I := GetArrayLength(Lines) - 1;
  while (I >= First) and (Total + Length(Lines[I]) + 2 <= LogMaxChars) do
  begin
    Total := Total + Length(Lines[I]) + 2;
    I := I - 1;
  end;
  First := I + 1;
  Text := '';
  for I := First to GetArrayLength(Lines) - 1 do Text := Text + Lines[I] + #13#10;
  // the form grows these sizes again (DPI and WizardSizePercent); measured: this ends a little smaller than the wizard
  Form := CreateCustomForm(WizardForm.ClientWidth * 53 div 100, WizardForm.ClientHeight * 54 div 100, False, False);
  try
    Form.Caption := CustomMessage('LogTitle');
    Memo := TNewMemo.Create(Form);
    Memo.Parent := Form;
    Memo.Left := ScaleX(10);
    Memo.Top := ScaleY(10);
    Memo.Width := Form.ClientWidth - ScaleX(20);
    Memo.Height := Form.ClientHeight - ScaleY(56);
    Memo.ReadOnly := True;
    Memo.WordWrap := False;
    Memo.ScrollBars := ssBoth;
    Memo.Font.Name := 'Consolas';
    Memo.Font.Size := 9;
    Memo.Text := Text;
    CloseBtn := TNewButton.Create(Form);
    CloseBtn.Parent := Form;
    CloseBtn.Caption := CustomMessage('LogClose');
    CloseBtn.Width := ScaleX(100);
    CloseBtn.Height := ScaleY(26);
    CloseBtn.Left := Form.ClientWidth - CloseBtn.Width - ScaleX(10);
    CloseBtn.Top := Form.ClientHeight - CloseBtn.Height - ScaleY(12);
    CloseBtn.ModalResult := mrOk;
    CloseBtn.Default := True;
    CloseBtn.Cancel := True;
    Form.ActiveControl := CloseBtn;
    Form.FlipAndCenterIfNeeded(True, WizardForm, False);
    // the log is left-to-right text: keep the box left aligned on a right-to-left page too
    H := Memo.Handle;
    SetWindowLong(H, -20, GetWindowLong(H, -20) and (not $7000));
    SetWindowLong(H, -16, GetWindowLong(H, -16) and (not 2));
    LogMemo := Memo;
    Form.OnActivate := @LogFormShow;
    Form.ShowModal;
  finally
    Form.Free;
  end;
end;

// The display, as the signed-in user (never elevated), through the Start menu shortcut setup.ps1 made.
procedure OpenDisplay;
var
  Dir, Lnk: String;
  Code: Integer;
begin
  Dir := ExpandConstant('{commonprograms}') + '\MAXCOM\';
  Lnk := Dir + CustomMessage('SmDisplay') + '.lnk';
  if not FileExists(Lnk) then Lnk := Dir + 'Skrin MAXCOM.lnk';
  if not FileExists(Lnk) then Lnk := Dir + 'MAXCOM display.lnk';
  if not FileExists(Lnk) then Exit;
#ifdef UiProof
  Exit;
#endif
  try
    ShellExecAsOriginalUser('open', Lnk, '', '', SW_SHOWNORMAL, ewNoWait, Code);
  except
  end;
end;

function StageName(S: Integer): String;
begin
  Result := CustomMessage('Stage' + IntToStr(S));
end;

procedure StartMenuList(const K: String);
begin
  FlowParaAdd(FinPara, CustomMessage('FinWhere'), True, ColTeal, 4);
  FlowItemAdd(FinMark, FinItem, #$E7F4, True, ColTeal, CustomMessage('SmDisplay'), 2);
  FlowItemAdd(FinMark, FinItem, #$E9D9, True, ColTeal, CustomMessage('SmCheck'), 2);
  if K = 'khas' then
    FlowItemAdd(FinMark, FinItem, #$E71A, True, ColTeal, CustomMessage('SmStop') + '  (' + CustomMessage('SmStopHint') + ')', 2);
  FlowItemAdd(FinMark, FinItem, #$E74D, True, ColTeal, CustomMessage('SmRemove') + '  (' + CustomMessage('SmRemoveHint') + ')', 8);
end;

procedure SetHeading(const Title: String; const Glyph: String; GlyphColor: TColor);
begin
  FinGlyph.Caption := Glyph;
  FinGlyph.Font.Color := GlyphColor;
  FinGlyph.AdjustHeight;
  FinGlyph.Visible := True;
  WizardForm.FinishedHeadingLabel.Caption := Title;
  WizardForm.FinishedHeadingLabel.AdjustHeight;
  FlowY := WizardForm.FinishedHeadingLabel.Top + WizardForm.FinishedHeadingLabel.Height + ScaleY(8);
end;

// "Log saved at: <path>" when a copy of the log was kept. In Arabic the path gets its own line, so a line break never
// lands inside it (the right-to-left line breaking would split and reorder it); elsewhere it is one line.
procedure AddLogLine(Gap: Integer);
begin
  if KeptLog = '' then Exit;
  if ActiveLanguage = 'ar' then
  begin
    FlowParaAdd(FinPara, Trim(FmtMessage(CustomMessage('LogSavedAt'), [''])), False, ColMuted, 1);
    FlowParaAdd(FinPara, Ltr(KeptLog), False, ColMuted, Gap);
  end else
    FlowParaAdd(FinPara, FmtMessage(CustomMessage('LogSavedAt'), [Ltr(KeptLog)]), False, ColMuted, Gap);
end;

procedure LayoutFinish;
var
  K: String;
  ShowOpen: Boolean;
begin
  FlowPara := 0;
  FlowItem := 0;
  HidePool(FinPara);
  HidePool(FinMark);
  HidePool(FinItem);
  WizardForm.FinishedLabel.Visible := False;
  WizardForm.RunList.Visible := False;
  MicButton.Visible := False;
  LogButton.Visible := False;
  OpenCheck.Visible := False;
  ShowOpen := False;
  K := FinalKiosk;
  if not RunOk then
  begin
    SetHeading(CustomMessage('FailTitle'), #$EA39, ColRed);
    FlowParaAdd(FinPara, CustomMessage('FailSub'), False, ColMuted, 12);
    FlowParaAdd(FinPara, CustomMessage('FailWhat'), True, ColTeal, 3);
    FlowParaAdd(FinPara, FmtMessage(CustomMessage('FailStage'), [StageName(StageOfStep(FailStepNo))]), False, ColText, 3);
    if FailReason <> '' then
    begin
      FlowParaAdd(FinPara, CustomMessage('TechDetail'), False, ColMuted, 1);
      FlowParaAdd(FinPara, Ltr(FailReason), False, ColMuted, 12);
    end
    else
      FlowParaAdd(FinPara, CustomMessage('FailNoReason'), False, ColText, 12);
    FlowParaAdd(FinPara, CustomMessage('FailDo'), True, ColTeal, 3);
    FlowParaAdd(FinPara, CustomMessage('FailTodo'), False, ColText, 8);
    FlowItemAdd(FinMark, FinItem, #$EA18, True, ColGreen, CustomMessage('FailSafe'), 8);
    FlowParaAdd(FinPara, CustomMessage('FailHelp'), False, ColMuted, 4);
    AddLogLine(4);
    LogButton.Visible := (KeptLog <> '') or ((RunLog <> '') and FileExists(RunLog));
  end else if WarnMic then
  begin
    SetHeading(CustomMessage('WarnTitle'), #$E7BA, ColAmber);
    FlowParaAdd(FinPara, CustomMessage('WarnSub'), False, ColMuted, 10);
    FlowItemAdd(FinMark, FinItem, #$E720, True, ColAmber, CustomMessage('WarnBody'), 10);
    FlowParaAdd(FinPara, CustomMessage('WarnFix'), True, ColTeal, 4);
    FlowItemAdd(FinMark, FinItem, '1', False, ColTeal, CustomMessage('Fix1'), 3);
    FlowItemAdd(FinMark, FinItem, '2', False, ColTeal, CustomMessage('Fix2'), 3);
    FlowItemAdd(FinMark, FinItem, '3', False, ColTeal, FmtMessage(CustomMessage('Fix3'), [CustomMessage('SmCheck')]), 10);
    FlowItemAdd(FinMark, FinItem, #$E73E, True, ColGreen, CustomMessage('WarnRest') + ' ' + CustomMessage('FinNoRestart'), 10);
    AddLogLine(6);
    MicButton.Visible := True;
    ShowOpen := K <> 'tiada';
  end else if IsUpdate then
  begin
    SetHeading(CustomMessage('UpdDone'), #$E930, ColGreen);
    if OldVersion <> '' then
      FlowParaAdd(FinPara, FmtMessage(CustomMessage('UpdFrom'), [VerText(OldVersion), VerText('{#MyVersionText}')]), False, ColMuted, 10)
    else
      FlowParaAdd(FinPara, FmtMessage(CustomMessage('UpdTo'), [VerText('{#MyVersionText}')]), False, ColMuted, 10);
    FlowItemAdd(FinMark, FinItem, #$E73E, True, ColGreen, CustomMessage('FinNoRestart'), 4);
    FlowItemAdd(FinMark, FinItem, #$EA18, True, ColTeal, CustomMessage('UpdKept'), 4);
    FlowParaAdd(FinPara, CapabilityLine, False, ColMuted, 8);
    if K = 'khas' then
      FlowItemAdd(FinMark, FinItem, #$E7F4, True, ColTeal, CustomMessage('UpdBack'), 12)
    else
    begin
      FlowItemAdd(FinMark, FinItem, #$E7F4, True, ColTeal, CustomMessage('UpdNothing'), 12);
      ShowOpen := K = 'kongsi';
    end;
    StartMenuList(K);
  end else
  begin
    SetHeading(CustomMessage('FinTitle'), #$E930, ColGreen);
    if K = 'khas' then
      FlowParaAdd(FinPara, CustomMessage('FinRun'), False, ColText, 3)
    else
      FlowParaAdd(FinPara, CustomMessage('FinRunBg'), False, ColText, 3);
    FlowParaAdd(FinPara, CustomMessage('FinNoRestart'), True, ColGreen, 8);
    if K = 'khas' then FlowParaAdd(FinPara, CustomMessage('FinPower'), False, ColMuted, 8);
    if K = 'kongsi' then FlowParaAdd(FinPara, FmtMessage(CustomMessage('FinShared'), [CustomMessage('SmDisplay')]), False, ColMuted, 8);
    if K = 'tiada' then FlowParaAdd(FinPara, FmtMessage(CustomMessage('FinServer'), [CustomMessage('SmDisplay')]), False, ColMuted, 8);
    FlowParaAdd(FinPara, CustomMessage('FinNext'), True, ColTeal, 4);
    FlowItemAdd(FinMark, FinItem, '1', False, ColTeal, CustomMessage('Phone1'), 2);
    FlowItemAdd(FinMark, FinItem, '2', False, ColTeal, CustomMessage('Phone2'), 2);
    if K = 'tiada' then
      FlowItemAdd(FinMark, FinItem, '3', False, ColTeal, FmtMessage(CustomMessage('Phone3Server'), [CustomMessage('SmDisplay')]), 2)
    else
      FlowItemAdd(FinMark, FinItem, '3', False, ColTeal, CustomMessage('Phone3'), 2);
    FlowItemAdd(FinMark, FinItem, '4', False, ColTeal, CustomMessage('Phone4'), 8);
    if K = 'khas' then
      FlowParaAdd(FinPara, FmtMessage(CustomMessage('FinWhereShortKhas'), [CustomMessage('SmDisplay'), CustomMessage('SmCheck'), CustomMessage('SmStop'), CustomMessage('SmRemove')]), False, ColMuted, 4)
    else
      FlowParaAdd(FinPara, FmtMessage(CustomMessage('FinWhereShort'), [CustomMessage('SmDisplay'), CustomMessage('SmCheck'), CustomMessage('SmRemove')]), False, ColMuted, 4);
    if CleanBoxName(BoxName) <> '' then
      FlowParaAdd(FinPara, FmtMessage(CustomMessage('FinNet'), [Ltr(CleanBoxName(BoxName))]), False, ColMuted, 4);
    FlowParaAdd(FinPara, CapabilityLine, False, ColMuted, 4);
    ShowOpen := True;
  end;
  if ShowOpen then
  begin
    if K = 'tiada' then OpenCheck.Caption := CustomMessage('FinOpenServer') else OpenCheck.Caption := CustomMessage('FinOpen');
    OpenCheck.Top := FlowY + ScaleY(4);
    OpenCheck.Checked := True;
    OpenCheck.Visible := True;
  end;
end;

// ---------- wizard events ----------

procedure InitializeWizard();
var
  X0, W, I: Integer;
  B: TNewButton;
begin
  RunDone := False;
  RunOk := False;
  ShownPm := 0;
  TimerId := 0;
  RunLog := '';
  KeptLog := '';
  PassedKiosk := '';
  // welcome page pools
  X0 := WizardForm.WelcomeLabel2.Left;
  W := WizardForm.WelcomeLabel2.Width;
  MakePool(WelPara, 3, WizardForm.WelcomePage, X0, W);
  SetArrayLength(WelMark, 5);
  SetArrayLength(WelItem, 5);
  for I := 0 to 4 do
  begin
    WelMark[I] := NewGlyph(WizardForm.WelcomePage, X0, 11);
    WelItem[I] := NewLabel(WizardForm.WelcomePage, X0 + ScaleX(26), W - ScaleX(26));
  end;
  WelVersion := NewLabel(WizardForm.WelcomePage, X0, W);
  StyleText(WelVersion, False, ColMuted);
  ChangeCheck := TNewCheckBox.Create(WizardForm);
  ChangeCheck.Parent := WizardForm.WelcomePage;
  ChangeCheck.Left := X0;
  ChangeCheck.Width := W;
  ChangeCheck.Height := ScaleY(20);
  ChangeCheck.Caption := CustomMessage('UpdChange');
  ChangeCheck.Checked := False;
  ChangeCheck.Visible := False;
  ChangeCheck.OnClick := @ChangeCheckClick;
  BuildQuestionPage;
  BuildInstallControls;
  // finish page: status glyph beside the heading, then pools
  X0 := WizardForm.FinishedHeadingLabel.Left;
  W := WizardForm.FinishedHeadingLabel.Width;
  FinGlyph := NewGlyph(WizardForm.FinishedPage, X0, 20);
  FinGlyph.Top := WizardForm.FinishedHeadingLabel.Top;
  WizardForm.FinishedHeadingLabel.Left := X0 + ScaleX(40);
  WizardForm.FinishedHeadingLabel.Width := W - ScaleX(40);
  MakePool(FinPara, 12, WizardForm.FinishedPage, X0, W);
  SetArrayLength(FinMark, 8);
  SetArrayLength(FinItem, 8);
  for I := 0 to 7 do
  begin
    FinMark[I] := NewGlyph(WizardForm.FinishedPage, X0, 11);
    FinItem[I] := NewLabel(WizardForm.FinishedPage, X0 + ScaleX(24), W - ScaleX(24));
  end;
  OpenCheck := TNewCheckBox.Create(WizardForm);
  OpenCheck.Parent := WizardForm.FinishedPage;
  OpenCheck.Left := X0;
  OpenCheck.Width := W;
  OpenCheck.Height := ScaleY(20);
  OpenCheck.Visible := False;
  // footer buttons on the left (failure: the log; warning: microphone settings)
  B := WizardForm.CancelButton;
  MicButton := TNewButton.Create(WizardForm);
  MicButton.Parent := WizardForm;
  MicButton.Caption := CustomMessage('MicButton');
  MicButton.Width := ScaleX(190);
  MicButton.Height := B.Height;
  MicButton.Top := B.Top;
  MicButton.Left := WizardForm.ClientWidth - (B.Left + B.Width);
  MicButton.Visible := False;
  MicButton.OnClick := @MicClick;
  LogButton := TNewButton.Create(WizardForm);
  LogButton.Parent := WizardForm;
  LogButton.Caption := CustomMessage('LogButton');
  LogButton.Width := ScaleX(140);
  LogButton.Height := B.Height;
  LogButton.Top := B.Top;
  LogButton.Left := WizardForm.ClientWidth - (B.Left + B.Width);
  LogButton.Visible := False;
  LogButton.OnClick := @LogClick;
end;

function ShouldSkipPage(PageID: Integer): Boolean;
begin
  Result := False;
  if (QPage <> nil) and (PageID = QPage.ID) then
    Result := not QuestionShown;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  MicButton.Visible := False;
  LogButton.Visible := False;
  if CurPageID = wpWelcome then
  begin
    LayoutWelcome;
    UpdateNextCaption;
  end else if (QPage <> nil) and (CurPageID = QPage.ID) then
    UpdateNextCaption
  else if CurPageID = wpInstalling then
  begin
    if IsUpdate then
    begin
      WizardForm.PageNameLabel.Caption := CustomMessage('InstTitleUpd');
      WizardForm.PageDescriptionLabel.Caption := CustomMessage('InstSubUpd');
    end else
    begin
      WizardForm.PageNameLabel.Caption := CustomMessage('InstTitle');
      WizardForm.PageDescriptionLabel.Caption := CustomMessage('InstSub');
    end;
    PlaceGauge;
    RenderInstall;
  end else if CurPageID = wpFinished then
    LayoutFinish;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if (QPage <> nil) and (CurPageID = QPage.ID) then
    Result := RadioKhas.Checked or RadioKongsi.Checked;
  if (CurPageID = wpFinished) and RunOk and OpenCheck.Visible and OpenCheck.Checked then
    OpenDisplay;
end;
