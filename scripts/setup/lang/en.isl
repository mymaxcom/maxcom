; MAXCOM installer, English. Loaded after compiler:Default.isl (see maxcom-setup.iss [Languages]).
; Wording rules: short plain sentences, "this computer" and "MAXCOM", product names in English, no dashes or arrows.

[Messages]
SetupAppTitle=MAX Kiosk Server Setup
SetupWindowTitle=%1 Setup
SelectLanguageTitle=Choose a language
SelectLanguageLabel=Choose the language for this setup. Every page will use it.
ExitSetupTitle=Exit setup
ExitSetupMessage=Setup is not complete. If you exit now, MAX Kiosk Server will not be installed.%n%nYou can run this setup again at any time.%n%nExit setup?
WizardInstalling=Installing MAX Kiosk Server
InstallingLabel=This takes about 3 to 5 minutes. Please do not switch off the computer.
StatusExtractFiles=Copying files...
FinishedHeadingLabel=MAX Kiosk Server is ready
FinishedLabelNoIcons=MAX Kiosk Server is ready.
FinishedLabel=MAX Kiosk Server is ready.
ClickFinish=Click Finish to close setup.
SetupAborted=Setup did not finish.%n%nYour surau data was not removed. Run this setup again.

[CustomMessages]
BadValue=The value for %1 is not valid: it must not contain quotation marks or line breaks, or start with a dash (-).
BadKiosk=The value for /KIOSK is not valid. Use khas, kongsi or tiada.
RunNoStart=MAX Kiosk Server setup could not start (%1). Run this setup again.
RunDirExists=The setup work folder already exists: %1.%n%nSetup stopped to keep this computer safe. Run this setup again.
RunDirCreate=The setup work folder could not be made: %1.%n%nSetup stopped. Run this setup again.
RunDirLock=The setup work folder could not be locked to administrators (%1).%n%nSetup stopped to keep this computer safe. Run this setup again.
RunDirNotEmpty=The setup work folder was not empty after it was locked.%n%nSetup stopped to keep this computer safe. Run this setup again.

LangVersion=Version %1
WelcomeTitle=Set up MAX Kiosk Server on this computer
WelcomeLead=This computer becomes the MAXCOM display for your surau: prayer times and surau information on the screen, managed from the MAX Admin Client app on your phone.
Fact1=Takes about 3 to 5 minutes.
Fact2=No internet needed. Everything is inside this file.
Fact3=Nothing to type. You answer one question.
Fact4=Keep this computer connected to the surau network (Wi-Fi or cable).

UpdTitle=Update MAX Kiosk Server
UpdLead=MAX Kiosk Server is already on this computer. This setup will update it from version %1 to version %2.
UpdLeadNoOld=MAX Kiosk Server is already on this computer. This setup will update it to version %1.
Upd1=Surau data, settings and linked phones stay as they are.
Upd2=The display and any live broadcast stop for about 5 minutes.
Upd3=Do not update during a live broadcast.
Upd4=Your earlier choice is kept: %1.
UpdChange=Change how this computer is used
ButtonUpdate=&Update

QTitle=How is this computer used?
QSub=Choose one. You can change it later by running this setup again.
QKhas=Dedicated to MAXCOM
QKhasDesc=The MAXCOM display starts by itself every time this computer is switched on. The computer will not go to sleep.
QKongsi=Shared computer
QKongsiDesc=Also used for other work. Open the MAXCOM display from the Start menu when you want it.
QRec=Recommended
KioskTiada=Server only, no display

InstTitle=Installing MAX Kiosk Server
InstSub=This takes about 3 to 5 minutes. Please do not switch off the computer.
InstTitleUpd=Updating MAX Kiosk Server
InstSubUpd=This takes about 5 minutes. Please do not switch off the computer.
StepOf=Step %1 of %2
Stage0=Checking this computer
Stage1=Copying files
Stage2=Preparing the secure connection
Stage3=Opening the network port for phones
Stage4=Setting up automatic start
Stage5=Starting and checking MAXCOM
ShowDetails=Show details
HideDetails=Hide details

FinTitle=MAX Kiosk Server is ready
FinRun=Running now. It starts by itself every time this computer is switched on.
FinRunBg=Running now in the background. It starts by itself every time this computer is switched on.
FinNoRestart=No restart needed.
FinPower=After a power cut, the MAXCOM display comes back once Windows has signed in. Set this computer to sign in to Windows by itself.
FinShared=The MAXCOM display does not open by itself on this computer. Open it from the Start menu when you want it: %1.
FinServer=This computer shows no display. To link the first phone, open %1 from the Start menu once and scan its code.
FinNext=Next: link your phone
Phone1=On your phone, install MAX Admin Client from Google Play.
Phone2=Keep the phone on the same Wi-Fi as this computer (not the guest Wi-Fi).
Phone3=Open the app, choose Scan QR code and scan the code on the MAXCOM display.
Phone3Server=Open %1 from the Start menu. In the app, choose Scan QR code and scan the code.
Phone4=Follow the steps in the app. You become the first Administrator.
FinWhere=In the Start menu, MAXCOM folder:
FinWhereShort=Later, in the Start menu, MAXCOM folder: %1, %2, %3.
SmDisplay=MAXCOM display
SmCheck=MAXCOM health check
SmRemove=Remove MAXCOM
SmStop=Stop MAXCOM display
SmRemoveHint=surau data is kept
SmStopHint=until the next sign-in
FinNet=Network name of this computer: %1
CapLine=MAXCOM capability level: %1.
CapBasic=Basic
CapReencode=Re-encode
CapPip=Two pictures
CapNone=MAXCOM capability level: not measured yet.
FinOpen=Open the MAXCOM display now
FinOpenServer=Open the MAXCOM display now, to link the first phone

UpdDone=MAX Kiosk Server is updated
UpdFrom=Updated from version %1 to %2.
UpdTo=Updated to version %1.
UpdKept=Surau data, settings and linked phones are kept.
UpdBack=The display is back on. There is nothing else to do.
UpdNothing=There is nothing else to do.

WarnTitle=Installed. One thing needs attention.
WarnSub=MAXCOM is running and the display works.
WarnBody=Windows does not let MAXCOM use the microphone, so the microphone plugged into this computer would be silent in a live broadcast.
WarnFix=To fix it:
Fix1=Click Open microphone settings below.
Fix2=Turn on microphone access for this computer.
Fix3=Then open %1 from the Start menu to check again.
WarnRest=Everything else passed the check.
MicButton=Open microphone settings

FailTitle=Setup did not finish
FailSub=Nothing is broken. You can run this setup again.
FailWhat=What happened
FailStage=It stopped at: %1.
FailNoReason=No reason was given. The log has the details.
FailDo=What to do
FailTodo=Fix the problem above if you can, then run this setup again. It continues from where it stopped.
FailSafe=Your surau data was not removed.
FailHelp=Still stuck? Send the log to the person who helps you, or see mymaxcom.my.
LogButton=Show the log
FinWhereShortKhas=Later, in the Start menu, MAXCOM folder: %1, %2, %3, %4.
LogSavedAt=Log saved at: %1
ArgBad=a value given on the command line is not valid
ArgBadKiosk=the /KIOSK value is not valid
LogTitle=Setup log
LogClose=Close
TechDetail=Technical detail:
