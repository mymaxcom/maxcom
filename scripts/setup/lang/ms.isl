; MAXCOM installer, Bahasa Melayu (Malaysia). Loaded after compiler:Default.isl, so every message below replaces the
; English one. Wording rules: ayat pendek dan mudah, "komputer ini" dan "MAXCOM" sahaja, nama produk dalam
; bahasa Inggeris, Bahasa Melayu Malaysia (boleh, muat turun, muat naik, perlukan), tiada sengkang panjang atau anak panah.
; Note: messages that had no full stop in English must not get one here (Setup adds it).

[LangOptions]
LanguageName=Bahasa Melayu
LanguageID=$043E
LanguageCodePage=0

[Messages]

; *** Application titles
SetupAppTitle=Pemasangan MAX Kiosk Server
SetupWindowTitle=Pemasangan %1
UninstallAppTitle=Nyahpasang
UninstallAppFullTitle=Nyahpasang %1

; *** Misc. common
InformationTitle=Maklumat
ConfirmTitle=Sahkan
ErrorTitle=Ralat

; *** SetupLdr messages
SetupLdrStartupMessage=Ini akan memasang %1. Teruskan?
LdrCannotCreateTemp=Fail sementara tidak dapat dibuat. Pemasangan dihentikan
LdrCannotExecTemp=Fail dalam folder sementara tidak dapat dijalankan. Pemasangan dihentikan
HelpTextNote=

; *** Startup error messages
LastErrorMessage=%1.%n%nRalat %2: %3
SetupFileMissing=Fail %1 tiada dalam folder pemasangan. Betulkan masalah ini atau dapatkan salinan baharu program ini.
SetupFileCorrupt=Fail pemasangan rosak. Dapatkan salinan baharu program ini.
SetupFileCorruptOrWrongVer=Fail pemasangan rosak, atau tidak sepadan dengan versi pemasang ini. Betulkan masalah ini atau dapatkan salinan baharu program ini.
InvalidParameter=Parameter yang tidak sah diberi pada baris arahan:%n%n%1
SetupAlreadyRunning=Pemasangan sudah sedang berjalan.
WindowsVersionNotSupported=Program ini tidak menyokong versi Windows pada komputer ini.
WindowsServicePackRequired=Program ini perlukan %1 Service Pack %2 atau lebih baharu.
NotOnThisPlatform=Program ini tidak boleh berjalan pada %1.
OnlyOnThisPlatform=Program ini mesti dijalankan pada %1.
OnlyOnTheseArchitectures=Program ini hanya boleh dipasang pada versi Windows untuk seni bina pemproses berikut:%n%n%1
WinVersionTooLowError=Program ini perlukan %1 versi %2 atau lebih baharu.
WinVersionTooHighError=Program ini tidak boleh dipasang pada %1 versi %2 atau lebih baharu.
AdminPrivilegesRequired=Anda mesti log masuk sebagai pentadbir untuk memasang program ini.
PowerUserPrivilegesRequired=Anda mesti log masuk sebagai pentadbir atau ahli kumpulan Power Users untuk memasang program ini.
SetupAppRunningError=Pemasang mendapati %1 sedang berjalan.%n%nTutup semuanya sekarang, kemudian klik OK untuk meneruskan, atau Batal untuk keluar.
UninstallAppRunningError=Nyahpasang mendapati %1 sedang berjalan.%n%nTutup semuanya sekarang, kemudian klik OK untuk meneruskan, atau Batal untuk keluar.

; *** Startup questions
PrivilegesRequiredOverrideTitle=Pilih mod pemasangan
PrivilegesRequiredOverrideInstruction=Pilih mod pemasangan
PrivilegesRequiredOverrideText1=%1 boleh dipasang untuk semua pengguna (perlukan hak pentadbir), atau untuk anda sahaja.
PrivilegesRequiredOverrideText2=%1 boleh dipasang untuk anda sahaja, atau untuk semua pengguna (perlukan hak pentadbir).
PrivilegesRequiredOverrideAllUsers=Pasang untuk &semua pengguna
PrivilegesRequiredOverrideAllUsersRecommended=Pasang untuk &semua pengguna (disyorkan)
PrivilegesRequiredOverrideCurrentUser=Pasang untuk &saya sahaja
PrivilegesRequiredOverrideCurrentUserRecommended=Pasang untuk &saya sahaja (disyorkan)

; *** Misc. errors
ErrorCreatingDir=Pemasang tidak dapat membuat folder "%1"
ErrorTooManyFilesInDir=Fail tidak dapat dibuat dalam folder "%1" kerana folder itu mengandungi terlalu banyak fail

; *** Setup common messages
ExitSetupTitle=Keluar daripada pemasangan
ExitSetupMessage=Pemasangan belum selesai. Jika anda keluar sekarang, MAX Kiosk Server tidak akan dipasang.%n%nAnda boleh jalankan pemasangan ini sekali lagi bila-bila masa.%n%nKeluar daripada pemasangan?
AboutSetupMenuItem=&Mengenai pemasang...
AboutSetupTitle=Mengenai pemasang
AboutSetupMessage=%1 versi %2%n%3%n%nLaman utama %1:%n%4
AboutSetupNote=
TranslatorNote=

; *** Buttons
ButtonBack=&Kembali
ButtonNext=&Seterusnya
ButtonInstall=&Pasang
ButtonOK=OK
ButtonCancel=Batal
ButtonYes=&Ya
ButtonYesToAll=Ya untuk &semua
ButtonNo=&Tidak
ButtonNoToAll=T&idak untuk semua
ButtonFinish=&Selesai
ButtonBrowse=&Pilih...
ButtonWizardBrowse=P&ilih...
ButtonNewFolder=&Buat folder baharu

; *** "Select Language" dialog messages
SelectLanguageTitle=Pilih bahasa
SelectLanguageLabel=Pilih bahasa untuk pemasangan ini. Semua halaman akan menggunakan bahasa ini.

; *** Common wizard text
ClickNext=Klik Seterusnya untuk meneruskan, atau Batal untuk keluar daripada pemasangan.
BeveledLabel=
BrowseDialogTitle=Pilih folder
BrowseDialogLabel=Pilih folder dalam senarai di bawah, kemudian klik OK.
NewFolderName=Folder baharu

; *** "Welcome" wizard page
WelcomeLabel1=Selamat datang ke pemasangan [name]
WelcomeLabel2=Ini akan memasang [name/ver] pada komputer ini.%n%nTutup program lain sebelum meneruskan.

; *** "Password" wizard page
WizardPassword=Kata laluan
PasswordLabel1=Pemasangan ini dilindungi dengan kata laluan.
PasswordLabel3=Masukkan kata laluan, kemudian klik Seterusnya. Huruf besar dan kecil dibezakan.
PasswordEditLabel=&Kata laluan:
IncorrectPassword=Kata laluan yang dimasukkan tidak betul. Cuba lagi.

; *** "License Agreement" wizard page
WizardLicense=Perjanjian lesen
LicenseLabel=Baca maklumat penting berikut sebelum meneruskan.
LicenseLabel3=Baca perjanjian lesen berikut. Anda mesti menerima syaratnya sebelum meneruskan pemasangan.
LicenseAccepted=Saya &terima perjanjian ini
LicenseNotAccepted=Saya &tidak terima perjanjian ini

; *** "Information" wizard pages
WizardInfoBefore=Maklumat
InfoBeforeLabel=Baca maklumat penting berikut sebelum meneruskan.
InfoBeforeClickLabel=Apabila sudah sedia untuk meneruskan pemasangan, klik Seterusnya.
WizardInfoAfter=Maklumat
InfoAfterLabel=Baca maklumat penting berikut sebelum meneruskan.
InfoAfterClickLabel=Apabila sudah sedia untuk meneruskan pemasangan, klik Seterusnya.

; *** "User Information" wizard page
WizardUserInfo=Maklumat pengguna
UserInfoDesc=Masukkan maklumat anda.
UserInfoName=&Nama pengguna:
UserInfoOrg=&Organisasi:
UserInfoSerial=&Nombor siri:
UserInfoNameRequired=Anda mesti memasukkan nama.

; *** "Select Destination Location" wizard page
WizardSelectDir=Pilih lokasi pemasangan
SelectDirDesc=Di mana [name] patut dipasang?
SelectDirLabel3=Pemasang akan memasang [name] dalam folder berikut.
SelectDirBrowseLabel=Untuk meneruskan, klik Seterusnya. Untuk memilih folder lain, klik Pilih.
DiskSpaceGBLabel=Sekurang-kurangnya [gb] GB ruang cakera kosong diperlukan.
DiskSpaceMBLabel=Sekurang-kurangnya [mb] MB ruang cakera kosong diperlukan.
CannotInstallToNetworkDrive=Pemasang tidak boleh memasang pada pemacu rangkaian.
CannotInstallToUNCPath=Pemasang tidak boleh memasang pada laluan UNC.
InvalidPath=Anda mesti memasukkan laluan penuh dengan huruf pemacu, contohnya:%n%nC:\APP%n%natau laluan UNC dalam bentuk:%n%n\\server\share
InvalidDrive=Pemacu atau perkongsian UNC yang dipilih tidak wujud atau tidak boleh dicapai. Pilih yang lain.
DiskSpaceWarningTitle=Ruang cakera tidak cukup
DiskSpaceWarning=Pemasang perlukan sekurang-kurangnya %1 KB ruang kosong, tetapi pemacu yang dipilih hanya ada %2 KB.%n%nTeruskan juga?
DirNameTooLong=Nama folder atau laluan terlalu panjang.
InvalidDirName=Nama folder tidak sah.
BadDirName32=Nama folder tidak boleh mengandungi aksara berikut:%n%n%1
DirExistsTitle=Folder sudah wujud
DirExists=Folder:%n%n%1%n%nsudah wujud. Pasang dalam folder itu juga?
DirDoesntExistTitle=Folder tidak wujud
DirDoesntExist=Folder:%n%n%1%n%ntidak wujud. Buat folder itu?

; *** "Select Components" wizard page
WizardSelectComponents=Pilih komponen
SelectComponentsDesc=Komponen mana yang patut dipasang?
SelectComponentsLabel2=Tandakan komponen yang mahu dipasang dan kosongkan yang tidak mahu dipasang. Klik Seterusnya apabila sudah sedia.
FullInstallation=Pemasangan penuh
CompactInstallation=Pemasangan padat
CustomInstallation=Pemasangan pilihan sendiri
NoUninstallWarningTitle=Komponen sudah ada
NoUninstallWarning=Pemasang mendapati komponen berikut sudah dipasang pada komputer ini:%n%n%1%n%nMembuang tanda komponen ini tidak akan menyahpasangnya.%n%nTeruskan juga?
ComponentSize1=%1 KB
ComponentSize2=%1 MB
ComponentsDiskSpaceGBLabel=Pilihan semasa perlukan sekurang-kurangnya [gb] GB ruang cakera.
ComponentsDiskSpaceMBLabel=Pilihan semasa perlukan sekurang-kurangnya [mb] MB ruang cakera.

; *** "Select Additional Tasks" wizard page
WizardSelectTasks=Pilih tugas tambahan
SelectTasksDesc=Tugas tambahan mana yang patut dibuat?
SelectTasksLabel2=Pilih tugas tambahan yang mahu dibuat semasa memasang [name], kemudian klik Seterusnya.

; *** "Select Start Menu Folder" wizard page
WizardSelectProgramGroup=Pilih folder menu Start
SelectStartMenuFolderDesc=Di mana pintasan program patut diletakkan?
SelectStartMenuFolderLabel3=Pemasang akan membuat pintasan program dalam folder menu Start berikut.
SelectStartMenuFolderBrowseLabel=Untuk meneruskan, klik Seterusnya. Untuk memilih folder lain, klik Pilih.
MustEnterGroupName=Anda mesti memasukkan nama folder.
GroupNameTooLong=Nama folder atau laluan terlalu panjang.
InvalidGroupName=Nama folder tidak sah.
BadGroupName=Nama folder tidak boleh mengandungi aksara berikut:%n%n%1
NoProgramGroupCheck2=&Jangan buat folder menu Start

; *** "Ready to Install" wizard page
WizardReady=Sedia untuk memasang
ReadyLabel1=Pemasang sudah sedia untuk memasang [name] pada komputer ini.
ReadyLabel2a=Klik Pasang untuk meneruskan, atau klik Kembali untuk menyemak atau mengubah tetapan.
ReadyLabel2b=Klik Pasang untuk meneruskan.
ReadyMemoUserInfo=Maklumat pengguna:
ReadyMemoDir=Lokasi pemasangan:
ReadyMemoType=Jenis pemasangan:
ReadyMemoComponents=Komponen yang dipilih:
ReadyMemoGroup=Folder menu Start:
ReadyMemoTasks=Tugas tambahan:

; *** TDownloadWizardPage wizard page and DownloadTemporaryFile
DownloadingLabel2=Memuat turun fail...
ButtonStopDownload=&Henti muat turun
StopDownload=Hentikan muat turun?
ErrorDownloadAborted=Muat turun dihentikan
ErrorDownloadFailed=Muat turun gagal: %1 %2
ErrorDownloadSizeFailed=Saiz tidak dapat diperoleh: %1 %2
ErrorProgress=Kemajuan tidak sah: %1 daripada %2
ErrorFileSize=Saiz fail tidak sah: sepatutnya %1, didapati %2

; *** TExtractionWizardPage wizard page and ExtractArchive
ExtractingLabel=Mengeluarkan fail...
ButtonStopExtraction=&Henti pengeluaran
StopExtraction=Hentikan pengeluaran fail?
ErrorExtractionAborted=Pengeluaran fail dihentikan
ErrorExtractionFailed=Pengeluaran fail gagal: %1

; *** Archive extraction failure details
ArchiveIncorrectPassword=Kata laluan tidak betul
ArchiveIsCorrupted=Arkib rosak
ArchiveUnsupportedFormat=Format arkib tidak disokong

; *** "Preparing to Install" wizard page
WizardPreparing=Menyediakan pemasangan
PreparingDesc=Pemasang sedang bersedia untuk memasang [name] pada komputer ini.
PreviousInstallNotCompleted=Pemasangan atau pembuangan program sebelum ini belum selesai. Mulakan semula komputer untuk menyelesaikannya.%n%nSelepas komputer dimulakan semula, jalankan pemasangan ini sekali lagi untuk memasang [name].
CannotContinue=Pemasangan tidak dapat diteruskan. Klik Batal untuk keluar.
ApplicationsFound=Aplikasi berikut sedang menggunakan fail yang perlu dikemas kini oleh pemasang. Disyorkan supaya pemasang menutup aplikasi ini dengan sendiri.
ApplicationsFound2=Aplikasi berikut sedang menggunakan fail yang perlu dikemas kini oleh pemasang. Disyorkan supaya pemasang menutup aplikasi ini dengan sendiri. Selepas pemasangan selesai, pemasang akan cuba memulakannya semula.
CloseApplications=&Tutup aplikasi ini dengan sendiri
DontCloseApplications=&Jangan tutup aplikasi ini
ErrorCloseApplications=Pemasang tidak dapat menutup semua aplikasi. Disyorkan supaya anda menutup semua aplikasi yang menggunakan fail yang perlu dikemas kini sebelum meneruskan.
PrepareToInstallNeedsRestart=Pemasang perlu memulakan semula komputer ini. Selepas itu, jalankan pemasangan ini sekali lagi untuk menyelesaikan pemasangan [name].%n%nMulakan semula sekarang?

; *** "Installing" wizard page
WizardInstalling=Memasang MAX Kiosk Server
InstallingLabel=Ini mengambil masa kira-kira 3 hingga 5 minit. Jangan tutup komputer.

; *** "Setup Completed" wizard page
FinishedHeadingLabel=MAX Kiosk Server sudah sedia
FinishedLabelNoIcons=MAX Kiosk Server sudah sedia.
FinishedLabel=MAX Kiosk Server sudah sedia.
ClickFinish=Klik Selesai untuk menutup pemasang.
FinishedRestartLabel=Untuk menyelesaikan pemasangan [name], pemasang perlu memulakan semula komputer ini. Mulakan semula sekarang?
FinishedRestartMessage=Untuk menyelesaikan pemasangan [name], pemasang perlu memulakan semula komputer ini.%n%nMulakan semula sekarang?
ShowReadmeCheck=Ya, saya mahu melihat fail README
YesRadio=&Ya, mulakan semula komputer sekarang
NoRadio=&Tidak, saya akan mulakan semula kemudian
RunEntryExec=Jalankan %1
RunEntryShellExec=Lihat %1

; *** "Setup Needs the Next Disk" stuff
ChangeDiskTitle=Pemasang perlukan cakera seterusnya
SelectDiskLabel2=Masukkan cakera %1 dan klik OK.%n%nJika fail pada cakera ini ada dalam folder lain daripada yang ditunjukkan di bawah, masukkan laluan yang betul atau klik Pilih.
PathLabel=&Laluan:
FileNotInDir2=Fail "%1" tidak dijumpai dalam "%2". Masukkan cakera yang betul atau pilih folder lain.
SelectDirectoryLabel=Nyatakan lokasi cakera seterusnya.

; *** Installation phase messages
SetupAborted=Pemasangan tidak selesai.%n%nData surau anda tidak dibuang. Jalankan pemasangan ini sekali lagi.
AbortRetryIgnoreSelectAction=Pilih tindakan
AbortRetryIgnoreRetry=&Cuba lagi
AbortRetryIgnoreIgnore=&Abaikan ralat dan teruskan
AbortRetryIgnoreCancel=Batalkan pemasangan
RetryCancelSelectAction=Pilih tindakan
RetryCancelRetry=&Cuba lagi
RetryCancelCancel=Batal

; *** Installation status messages
StatusClosingApplications=Menutup aplikasi...
StatusCreateDirs=Membuat folder...
StatusExtractFiles=Menyalin fail...
StatusDownloadFiles=Memuat turun fail...
StatusCreateIcons=Membuat pintasan...
StatusCreateIniEntries=Membuat entri INI...
StatusCreateRegistryEntries=Membuat entri pendaftaran...
StatusRegisterFiles=Mendaftar fail...
StatusSavingUninstall=Menyimpan maklumat nyahpasang...
StatusRunProgram=Menyelesaikan pemasangan...
StatusRestartingApplications=Memulakan semula aplikasi...
StatusRollback=Membatalkan perubahan...

; *** Misc. errors
ErrorInternal2=Ralat dalaman: %1
ErrorFunctionFailedNoCode=%1 gagal
ErrorFunctionFailed=%1 gagal; kod %2
ErrorFunctionFailedWithMessage=%1 gagal; kod %2.%n%3
ErrorExecutingProgram=Fail tidak dapat dijalankan:%n%1

; *** Registry errors
ErrorRegOpenKey=Ralat semasa membuka kunci pendaftaran:%n%1\%2
ErrorRegCreateKey=Ralat semasa membuat kunci pendaftaran:%n%1\%2
ErrorRegWriteKey=Ralat semasa menulis kunci pendaftaran:%n%1\%2

; *** INI errors
ErrorIniEntry=Ralat semasa membuat entri INI dalam fail "%1".

; *** File copying errors
FileAbortRetryIgnoreSkipNotRecommended=&Langkau fail ini (tidak disyorkan)
FileAbortRetryIgnoreIgnoreNotRecommended=&Abaikan ralat dan teruskan (tidak disyorkan)
SourceIsCorrupted=Fail sumber rosak
SourceDoesntExist=Fail sumber "%1" tidak wujud
SourceVerificationFailed=Pengesahan fail sumber gagal: %1
VerificationSignatureDoesntExist=Fail tandatangan "%1" tidak wujud
VerificationSignatureInvalid=Fail tandatangan "%1" tidak sah
VerificationKeyNotFound=Fail tandatangan "%1" menggunakan kunci yang tidak dikenali
VerificationFileNameIncorrect=Nama fail tidak betul
VerificationFileTagIncorrect=Tag fail tidak betul
VerificationFileSizeIncorrect=Saiz fail tidak betul
VerificationFileHashIncorrect=Cincangan fail tidak betul
ExistingFileReadOnly2=Fail sedia ada tidak dapat diganti kerana ia ditanda baca sahaja.
ExistingFileReadOnlyRetry=&Buang tanda baca sahaja dan cuba lagi
ExistingFileReadOnlyKeepExisting=&Kekalkan fail sedia ada
ErrorReadingExistingDest=Ralat berlaku semasa membaca fail sedia ada:
FileExistsSelectAction=Pilih tindakan
FileExists2=Fail itu sudah wujud.
FileExistsOverwriteExisting=&Tulis ganti fail sedia ada
FileExistsKeepExisting=&Kekalkan fail sedia ada
FileExistsOverwriteOrKeepAll=&Buat perkara sama untuk percanggahan seterusnya
ExistingFileNewerSelectAction=Pilih tindakan
ExistingFileNewer2=Fail sedia ada lebih baharu daripada fail yang cuba dipasang.
ExistingFileNewerOverwriteExisting=&Tulis ganti fail sedia ada
ExistingFileNewerKeepExisting=&Kekalkan fail sedia ada (disyorkan)
ExistingFileNewerOverwriteOrKeepAll=&Buat perkara sama untuk percanggahan seterusnya
ErrorChangingAttr=Ralat berlaku semasa mengubah atribut fail sedia ada:
ErrorCreatingTemp=Ralat berlaku semasa membuat fail dalam folder destinasi:
ErrorReadingSource=Ralat berlaku semasa membaca fail sumber:
ErrorCopying=Ralat berlaku semasa menyalin fail:
ErrorDownloading=Ralat berlaku semasa memuat turun fail:
ErrorExtracting=Ralat berlaku semasa mengeluarkan arkib:
ErrorReplacingExistingFile=Ralat berlaku semasa mengganti fail sedia ada:
ErrorRestartReplace=RestartReplace gagal:
ErrorRenamingTemp=Ralat berlaku semasa menamakan semula fail dalam folder destinasi:
ErrorRegisterServer=DLL/OCX tidak dapat didaftarkan: %1
ErrorRegSvr32Failed=RegSvr32 gagal dengan kod keluar %1
ErrorRegisterTypeLib=Pustaka jenis tidak dapat didaftarkan: %1

; *** Uninstall display name markings
UninstallDisplayNameMark=%1 (%2)
UninstallDisplayNameMarks=%1 (%2, %3)
UninstallDisplayNameMark32Bit=32-bit
UninstallDisplayNameMark64Bit=64-bit
UninstallDisplayNameMarkAllUsers=Semua pengguna
UninstallDisplayNameMarkCurrentUser=Pengguna semasa

; *** Post-installation errors
ErrorOpeningReadme=Ralat berlaku semasa membuka fail README.
ErrorRestartingComputer=Pemasang tidak dapat memulakan semula komputer. Mulakan semula sendiri.

; *** Uninstaller messages
UninstallNotFound=Fail "%1" tidak wujud. Nyahpasang tidak dapat dibuat.
UninstallOpenError=Fail "%1" tidak dapat dibuka. Nyahpasang tidak dapat dibuat
UninstallUnsupportedVer=Format fail log nyahpasang "%1" tidak dikenali oleh versi ini. Nyahpasang tidak dapat dibuat
UninstallUnknownEntry=Entri yang tidak dikenali (%1) dijumpai dalam log nyahpasang
ConfirmUninstall=Buang %1 dan semua komponennya sepenuhnya?
UninstallOnlyOnWin64=Pemasangan ini hanya boleh dinyahpasang pada Windows 64-bit.
OnlyAdminCanUninstall=Pemasangan ini hanya boleh dinyahpasang oleh pengguna dengan hak pentadbir.
UninstallStatusLabel=Sila tunggu, %1 sedang dibuang daripada komputer ini.
UninstalledAll=%1 sudah dibuang daripada komputer ini.
UninstalledMost=Nyahpasang %1 selesai.%n%nSesetengah bahagian tidak dapat dibuang. Bahagian itu boleh dibuang sendiri.
UninstalledAndNeedsRestart=Untuk menyelesaikan nyahpasang %1, komputer ini perlu dimulakan semula.%n%nMulakan semula sekarang?
UninstallDataCorrupted=Fail "%1" rosak. Nyahpasang tidak dapat dibuat

; *** Uninstallation phase messages
ConfirmDeleteSharedFileTitle=Buang fail kongsi?
ConfirmDeleteSharedFile2=Sistem menunjukkan fail kongsi berikut tidak lagi digunakan oleh mana-mana program. Buang fail kongsi ini?%n%nJika ada program yang masih menggunakannya dan fail ini dibuang, program itu mungkin tidak berfungsi dengan betul. Jika tidak pasti, pilih Tidak. Membiarkan fail ini tidak membawa sebarang masalah.
SharedFileNameLabel=Nama fail:
SharedFileLocationLabel=Lokasi:
WizardUninstalling=Status nyahpasang
StatusUninstalling=Menyahpasang %1...

; *** Shutdown block reasons
ShutdownBlockReasonInstallingApp=Memasang %1.
ShutdownBlockReasonUninstallingApp=Menyahpasang %1.

[CustomMessages]
NameAndVersion=%1 versi %2
AdditionalIcons=Pintasan tambahan:
CreateDesktopIcon=Buat pintasan di &desktop
CreateQuickLaunchIcon=Buat pintasan &Quick Launch
ProgramOnTheWeb=%1 di web
UninstallProgram=Nyahpasang %1
LaunchProgram=Jalankan %1
AssocFileExtension=&Kaitkan %1 dengan sambungan fail %2
AssocingFileExtension=Mengaitkan %1 dengan sambungan fail %2...
AutoStartProgramGroupDescription=Permulaan:
AutoStartProgram=Mulakan %1 dengan sendiri
AddonHostProgramNotFound=%1 tidak dijumpai dalam folder yang dipilih.%n%nTeruskan juga?

BadValue=Nilai untuk %1 tidak sah: tidak boleh mengandungi tanda petikan atau baris baharu, atau bermula dengan tanda sempang (-).
BadKiosk=Nilai untuk /KIOSK tidak sah. Gunakan khas, kongsi atau tiada.
RunNoStart=Pemasangan MAX Kiosk Server tidak dapat dimulakan (%1). Jalankan pemasangan ini sekali lagi.
RunDirExists=Folder kerja pemasangan sudah wujud: %1.%n%nPemasangan dihentikan demi keselamatan. Jalankan pemasangan ini sekali lagi.
RunDirCreate=Folder kerja pemasangan tidak dapat dibuat: %1.%n%nPemasangan dihentikan. Jalankan pemasangan ini sekali lagi.
RunDirLock=Folder kerja pemasangan tidak dapat dikunci kepada pentadbir (%1).%n%nPemasangan dihentikan demi keselamatan. Jalankan pemasangan ini sekali lagi.
RunDirNotEmpty=Folder kerja pemasangan tidak kosong selepas dikunci.%n%nPemasangan dihentikan demi keselamatan. Jalankan pemasangan ini sekali lagi.

LangVersion=Versi %1
WelcomeTitle=Pasang MAX Kiosk Server pada komputer ini
WelcomeLead=Komputer ini akan menjadi skrin MAXCOM untuk surau anda: waktu solat dan maklumat surau di skrin, diurus melalui aplikasi MAX Admin Client di telefon anda.
Fact1=Mengambil masa kira-kira 3 hingga 5 minit.
Fact2=Tidak perlukan internet. Semuanya sudah ada dalam fail ini.
Fact3=Tiada apa yang perlu ditaip. Anda hanya perlu menjawab satu soalan.
Fact4=Pastikan komputer ini disambung ke rangkaian surau (Wi-Fi atau kabel).

UpdTitle=Kemas kini MAX Kiosk Server
UpdLead=MAX Kiosk Server sudah ada pada komputer ini. Pemasangan ini akan mengemas kininya dari versi %1 ke versi %2.
UpdLeadNoOld=MAX Kiosk Server sudah ada pada komputer ini. Pemasangan ini akan mengemas kininya ke versi %1.
Upd1=Data surau, tetapan dan telefon yang dipautkan kekal seperti biasa.
Upd2=Skrin dan siaran langsung (jika ada) berhenti kira-kira 5 minit.
Upd3=Jangan kemas kini semasa siaran langsung.
Upd4=Pilihan anda sebelum ini dikekalkan: %1.
UpdChange=Ubah cara komputer ini digunakan
ButtonUpdate=&Kemas kini

QTitle=Bagaimana komputer ini digunakan?
QSub=Pilih satu. Anda boleh mengubahnya kemudian dengan menjalankan pemasangan ini sekali lagi.
QKhas=Khas untuk MAXCOM
QKhasDesc=Skrin MAXCOM bermula sendiri setiap kali komputer ini dihidupkan. Komputer tidak akan tidur.
QKongsi=Komputer dikongsi
QKongsiDesc=Turut digunakan untuk kerja lain. Buka skrin MAXCOM dari menu Start bila perlu.
QRec=Disyorkan
KioskTiada=Pelayan sahaja, tanpa skrin

InstTitle=Memasang MAX Kiosk Server
InstSub=Ini mengambil masa kira-kira 3 hingga 5 minit. Jangan tutup komputer.
InstTitleUpd=Mengemas kini MAX Kiosk Server
InstSubUpd=Ini mengambil masa kira-kira 5 minit. Jangan tutup komputer.
StepOf=Langkah %1 daripada %2
Stage0=Menyemak komputer ini
Stage1=Menyalin fail
Stage2=Menyediakan sambungan selamat
Stage3=Membuka laluan rangkaian untuk telefon
Stage4=Menetapkan mula automatik
Stage5=Memulakan dan menyemak MAXCOM
ShowDetails=Tunjuk butiran
HideDetails=Sembunyi butiran

FinTitle=MAX Kiosk Server sudah sedia
FinRun=Sedang berjalan. Ia bermula sendiri setiap kali komputer ini dihidupkan.
FinRunBg=Sedang berjalan di latar belakang. Ia bermula sendiri setiap kali komputer ini dihidupkan.
FinNoRestart=Tidak perlu memulakan semula komputer.
FinPower=Selepas bekalan elektrik terputus, skrin MAXCOM dipaparkan semula setelah Windows log masuk. Tetapkan komputer ini supaya log masuk ke Windows dengan sendiri.
FinShared=Skrin MAXCOM tidak dibuka sendiri pada komputer ini. Buka dari menu Start bila perlu: %1.
FinServer=Komputer ini tidak memaparkan skrin. Untuk memautkan telefon pertama, buka %1 dari menu Start sekali dan imbas kodnya.
FinNext=Seterusnya: pautkan telefon anda
Phone1=Di telefon anda, pasang MAX Admin Client dari Google Play.
Phone2=Pastikan telefon di Wi-Fi yang sama dengan komputer ini (bukan Wi-Fi tetamu).
Phone3=Buka aplikasi, pilih Imbas kod QR dan imbas kod pada skrin MAXCOM.
Phone3Server=Buka %1 dari menu Start. Dalam aplikasi, pilih Imbas kod QR dan imbas kod itu.
Phone4=Ikut langkah dalam aplikasi. Anda akan menjadi Pentadbir pertama.
FinWhere=Dalam menu Start, folder MAXCOM:
FinWhereShort=Kemudian, dalam menu Start, folder MAXCOM: %1, %2, %3.
SmDisplay=Skrin MAXCOM
SmCheck=Semak MAXCOM
SmRemove=Buang MAXCOM
SmStop=Henti skrin MAXCOM
SmRemoveHint=data surau dikekalkan
SmStopHint=sehingga log masuk seterusnya
FinNet=Nama rangkaian komputer ini: %1
CapLine=Tahap keupayaan MAXCOM: %1.
CapBasic=Asas
CapReencode=Kod semula
CapPip=Dua gambar
CapNone=Tahap keupayaan MAXCOM: belum diukur.
FinOpen=Buka skrin MAXCOM sekarang
FinOpenServer=Buka skrin MAXCOM sekarang, untuk memautkan telefon pertama

UpdDone=MAX Kiosk Server sudah dikemas kini
UpdFrom=Dikemas kini dari versi %1 ke versi %2.
UpdTo=Dikemas kini ke versi %1.
UpdKept=Data surau, tetapan dan telefon yang dipautkan dikekalkan.
UpdBack=Skrin sudah dipaparkan semula. Tiada apa lagi yang perlu dibuat.
UpdNothing=Tiada apa lagi yang perlu dibuat.

WarnTitle=Sudah dipasang. Satu perkara memerlukan perhatian.
WarnSub=MAXCOM sedang berjalan dan skrin berfungsi.
WarnBody=Windows tidak membenarkan MAXCOM menggunakan mikrofon, jadi mikrofon yang disambung ke komputer ini akan senyap semasa siaran langsung.
WarnFix=Cara membetulkan:
Fix1=Klik Buka tetapan mikrofon di bawah.
Fix2=Hidupkan akses mikrofon untuk komputer ini.
Fix3=Kemudian buka %1 dari menu Start untuk menyemak semula.
WarnRest=Semua semakan lain lulus.
MicButton=Buka tetapan mikrofon

FailTitle=Pemasangan tidak selesai
FailSub=Tiada apa yang rosak. Anda boleh jalankan pemasangan ini sekali lagi.
FailWhat=Apa yang berlaku
FailStage=Ia berhenti pada: %1.
FailNoReason=Tiada sebab diberi. Butirannya ada dalam log.
FailDo=Apa yang perlu dibuat
FailTodo=Betulkan masalah di atas jika boleh, kemudian jalankan pemasangan ini sekali lagi. Ia akan menyambung dari tempat ia berhenti.
FailSafe=Data surau anda tidak dibuang.
FailHelp=Masih tidak berjaya? Hantar log kepada orang yang membantu anda, atau lihat mymaxcom.my.
LogButton=Tunjuk log
FinWhereShortKhas=Kemudian, dalam menu Start, folder MAXCOM: %1, %2, %3, %4.
LogSavedAt=Log disimpan di: %1
ArgBad=nilai yang diberi pada baris arahan tidak sah
ArgBadKiosk=nilai /KIOSK tidak sah
LogTitle=Log pemasangan
LogClose=Tutup
TechDetail=Butiran teknikal:
