import { SURAHS, dateOf, klWeekday } from '@surau/core';
export type Lang = 'ms' | 'en' | 'ar';

export const STRINGS: Record<Lang, Record<string, string>> = {
  ms: {
    nextIn: '{prayer} dalam',
    // The next-prayer chip for three minutes after a prayer time (theme round 2, rule 6).
    chipNow: 'Masuk waktu',
    factTime: 'Masa',
    factAfter: 'Selepas',
    factAfterPrayer: 'Solat {prayer}',
    factBook: 'Kitab',
    azanIn: 'Azan {prayer} dalam',
    masukWaktu: 'Telah masuk waktu {prayer}',
    iqamahIn: 'Iqamah dalam',
    solatNow: 'Solat sedang didirikan',
    silentPhone: 'Sila senyapkan telefon bimbit',
    khutbahNow: 'Khutbah Jumaat sedang disampaikan',
    khutbahCalm: 'Sila dengar dengan tenang',
    syurukIn: 'Syuruk dalam',
    subuhEnding: 'Waktu Subuh hampir tamat',
    isyraq: 'Waktu Isyraq',
    dhuha: 'Waktu Dhuha',
    tarawih: 'Solat Tarawih',
    noData: 'Tiada data waktu solat. Tetapkan lokasi surau dalam aplikasi MAX Admin Client.',
    'kiosk.emergency': 'Waktu kiraan sementara; data rasmi JAKIM tiada untuk hari ini',
    surauName: 'Surau',
    // The prayer bar's accessible name (also the printed caption of the Klasik Lama jadual).
    barCaption: 'Waktu solat',
    // The tag under the highlighted prayer of a theme with a bar tag: the next prayer, or the one in progress.
    barNext: 'Seterusnya',
    barNow: 'Sekarang',
    // Content cards (Plan 2).
    kuliahWhenToday: 'Hari ini',
    kuliahWhenTomorrow: 'Esok',
    pengumuman: 'Pengumuman',
    programKhas: 'Program khas',
    takwim: 'Takwim',
    tabungTitle: 'Tabung surau',
    tabungUpdated: 'Dikemas kini {date}',
    tabungOfTarget: 'daripada sasaran {target}',
    tabungOfTargetLeft: 'daripada sasaran {target}, baki {left}',
    tabungDone: 'Sasaran tercapai',
    tabungReached: 'tercapai',
    tabungNeeded: 'Baki diperlukan {amount}',
    tabungQrTitle: 'Imbas untuk menderma',
    tabungQrName: 'DuitNow QR',
    tabungQrHint: 'Boleh guna mana-mana aplikasi bank atau e-dompet',
    tabungNew: 'Baharu',
    tabungNewTitle: 'Sumbangan baharu diterima',
    tabungThanks: 'Terima kasih. Semoga Allah membalas kebaikan anda.',
    tabungOthers: 'Tabung lain',
    tabungAll: 'Semua tabung ({n})',
    tabungTotal: 'Jumlah semua tabung',
    tabungPages: 'Halaman',
    batal: 'DIBATALKAN',
    today: 'Hari ini',
    daysLeftWord: 'hari lagi',
    daysLeftOne: 'hari lagi',
    daysLeftTwo: 'hari lagi',
    daysLeftMany: 'hari lagi',
    // Plan 2 Task 10: hadis, world times, tugasan, ayat, zikir, ticker.
    hadis: 'Hadis',
    bahagian: 'Bahagian',
    daripada: 'daripada',
    sumber: 'Sumber',
    worldTimes: 'Waktu dunia',
    tugasan: 'Tugasan',
    ayatToday: 'Ayat hari ini',
    surahLine: 'Surah {name} ({n}): {range}',
    arabSurahLine: 'Surah {name}, ayat {range}',
    translation: 'Terjemahan',
    zikirAfter: 'Zikir selepas solat {prayer}',
    zikirTimeLeft: 'Masa berbaki',
    previewRibbon: 'PRATONTON',
    qrCode: 'Kod QR',
    roleImam: 'Imam',
    roleBilal: 'Bilal',
    roleKhatib: 'Khatib',
    roleAjk: 'AJK bertugas',
    hourShort: 'j',
    tomorrowWord: 'esok',
    yesterdayWord: 'semalam',
    tickerCap: 'Makluman',
    timesWord: 'kali',
    timesTwo: 'kali',
    timesFew: 'kali',
    // Plan 3 Task 6: kiosk pairing screen and the not-paired badge.
    pairTitle: 'Padankan skrin TV ini',
    // No-break spaces inside the menu path: it must never split across two lines on the TV.
    pairInstruction: 'Buka aplikasi MAX Admin Client, pilih Lagi > Pengguna & peranti > Skrin TV, dan masukkan kod ini',
    pairExpiresIn: 'Kod tamat dalam {mmss}',
    pairRenewing: 'Meminta kod baharu...',
    pairUnreachable: 'Tidak dapat menghubungi MAXCOM',
    pairRetrying: 'Mencuba semula secara automatik',
    pairDone: 'Skrin dipadankan',
    pairBadge: 'Belum dipadankan',
    // Plan 5 Task 6: the live layer. The badge reads LIVE in every language and the state word is the phone's.
    liveNow: 'LIVE',
    liveRunning: 'Bersiaran',
    liveResuming: 'Siaran akan bersambung sebentar lagi',
    liveEnded: 'Siaran telah tamat',
    previewNoContent: 'Tiada kandungan untuk skrin ini lagi',
    // Plan 14 Tasks 8 and 9: the box states and the network check.
    setupSub: 'Persediaan pertama',
    boxLangLabel: 'Bahasa',
    setupTitle: 'Sediakan MAXCOM ini',
    setupLead: 'Imbas dengan aplikasi MAX Admin Client untuk menjadi Pentadbir pertama.',
    setupLead2: 'Internet tidak diperlukan. Telefon dan MAXCOM ini mesti berada dalam rangkaian yang sama.',
    setupStep1: 'Pastikan telefon di Wi-Fi utama surau (bukan Wi-Fi tetamu).',
    setupStep2: 'Buka aplikasi MAX Admin Client dan pilih Imbas kod QR.',
    setupStep3: 'Imbas kod di sebelah, kemudian isi nama surau dan nama anda.',
    setupCodeOnce: 'Kod persediaan, sekali guna',
    setupNewCodeIn: 'Kod baharu dalam {mmss}',
    setupFingerprint: 'Cap jari',
    setupAddress: 'Alamat',
    setupBoxName: 'Nama',
    setupBoxId: 'ID',
    setupNoHttps: 'MAXCOM ini belum ada sijil HTTPS: pemasang perlu melengkapkan pemasangan',
    setupNeedsCamera: 'Persediaan memerlukan telefon atau iPad dengan kamera',
    setupNetCheck: 'Semakan rangkaian',
    setupNetHint: 'Tekan OK',
    setupApp: 'Aplikasi MAX Admin Client: {url}',
    setupHttpsOn: 'HTTPS aktif',
    recoveryTitleNoAdmin: 'Surau ini memerlukan Pentadbir baharu',
    recoveryTitleDamaged: 'Data surau perlu dipulihkan',
    recoveryWhyNoAdmin: 'Tiada Pentadbir aktif lagi untuk {surau}.',
    recoveryWhyDamaged: 'Pangkalan data di MAXCOM ini rosak dan tidak dapat dibaca.',
    recoveryHowLinked: 'MAXCOM ini dipautkan ke awan MAXCOM',
    recoveryHowUnlinked: 'MAXCOM ini tidak dipautkan ke awan',
    recoveryLinked1: 'Bakal Pentadbir mengimbas kod ini dengan aplikasi MAX Admin Client.',
    recoveryLinked2: 'Masukkan kod pemulihan di telefon, atau minta Pentadbir MAXCOM meluluskan Pentadbir baharu.',
    recoveryLinked3: 'Skrin kembali seperti biasa selepas selesai.',
    recoveryUnlinked1: 'Imbas kod ini dengan aplikasi MAX Admin Client.',
    recoveryUnlinked2: 'Masukkan kod pemulihan yang ditulis di atas kertas semasa persediaan.',
    recoveryUnlinked3: 'Telefon itu menjadi Pentadbir baharu surau ini.',
    recoveryNoCode: 'Tiada kod pemulihan? MAXCOM ini perlu dipasang semula dan data dipulihkan daripada sandaran setempat.',
    recoveryNoCodeMade: 'Tiada kod pemulihan dibuat untuk MAXCOM ini.',
    recoveryNoCodeContact: 'Sila hubungi pemasang MAXCOM anda.',
    recoveryDamagedLinked1: 'Hubungi Pentadbir MAXCOM anda.',
    recoveryDamagedLinked2: 'Pentadbir MAXCOM memulihkan data daripada sandaran awan.',
    recoveryDamagedLinked3: 'Skrin kembali seperti biasa selepas data dipulihkan.',
    recoveryDamagedUnlinked1: 'Hubungi pemasang MAXCOM anda.',
    recoveryDamagedUnlinked2: 'Sediakan pemacu USB sandaran jika ada.',
    recoveryDamagedUnlinked3: 'Skrin kembali seperti biasa selepas data dipulihkan.',
    recoveryPill: 'Mod pemulihan',
    recoveryNoPrayer: 'Waktu solat tidak dapat dibaca',
    recoveryCodeOnce: 'Kod pemulihan, sekali guna',
    lockedTitle: 'Perkhidmatan dihentikan',
    lockedBody: 'Hubungi Pentadbir MAXCOM.',
    lockedId: 'ID: {id}',
    netTitle: 'Semakan rangkaian',
    netEthernet: 'Ethernet',
    netWifi: 'Wi-Fi',
    netConnected: 'Disambung, {address}',
    netNotUsed: 'Tidak digunakan',
    netInternet: 'Internet',
    netInternetNotNeeded: 'Tidak perlu untuk persediaan',
    netServer: 'Pelayan MAXCOM',
    netServerOn: 'Berjalan di {url}',
    netServerOff: 'HTTPS tidak aktif',
    netPhone: 'Telefon',
    netPhoneSeen: 'Telefon sampai ke MAXCOM ini pada {time}',
    netPhoneNone: 'Tiada telefon sampai dalam 10 minit terakhir',
    netCloud: 'Awan MAXCOM',
    netLinked: 'Dipautkan, diselaraskan {time}',
    netLinkedNever: 'Dipautkan, belum diselaraskan',
    netLinkedShort: 'Dipautkan',
    netUnlinked: 'Tidak dipautkan',
    netOk: 'Telefon boleh sampai ke MAXCOM ini',
    netOkHint: 'Cuba imbas kod pendaftaran sekali lagi dalam aplikasi MAX Admin Client.',
    netIsolation: 'Kemungkinan punca: Wi-Fi tetamu atau pengasingan pelanggan',
    netIsolation1: 'Pastikan telefon dan MAXCOM ini di Wi-Fi yang sama (bukan tetamu).',
    netIsolation2: 'Matikan "client isolation" atau "AP isolation" pada penghala Wi-Fi surau.',
    netUnlinkedHint: 'MAXCOM ini tidak dipautkan ke awan, jadi tiada jalan lain selain rangkaian yang sama.',
    netProbeTitle: 'Uji sambungan dari telefon',
    netProbeHint: 'Imbas dengan aplikasi MAX Admin Client. Jika telefon sampai, baris Telefon bertukar hijau.',
    netBack: 'Kembali',
    netRetry: 'Uji semula',
    netLoading: 'Menyemak...',
    netUnavailable: 'Semakan rangkaian tidak tersedia pada skrin ini',
    cloudOnline: 'Dalam talian',
    cloudOffline: 'Luar talian',
    cloudSyncedAt: 'Diselaraskan {time}',
    mainBoxOk: 'Box utama: bersambung',
    mainBoxLost: 'Box utama: terputus',
    pairConnectedTo: 'Disambung ke {name}',
    // Tetapan build 2026-11-16: the whole-screen azan countdown.
    azanAt: 'Azan pada {time}',
  },
  en: {
    nextIn: '{prayer} in',
    chipNow: 'Prayer time',
    factTime: 'Time',
    factAfter: 'After',
    factAfterPrayer: '{prayer} prayer',
    factBook: 'Book',
    azanIn: '{prayer} azan in',
    masukWaktu: 'It is now time for {prayer}',
    iqamahIn: 'Iqamah in',
    solatNow: 'Prayer in progress',
    silentPhone: 'Please silence your phones',
    khutbahNow: 'Friday sermon in progress',
    khutbahCalm: 'Please listen quietly',
    syurukIn: 'Sunrise in',
    subuhEnding: 'Fajr time is ending soon',
    isyraq: 'Ishraq time',
    dhuha: 'Dhuha time',
    tarawih: 'Tarawih prayer',
    noData: 'No prayer time data. Set the musalla location in the MAX Admin Client app.',
    'kiosk.emergency': 'Temporary calculated times; no official JAKIM data for today',
    surauName: 'Musalla',
    barCaption: 'Prayer times',
    barNext: 'Next',
    barNow: 'Now',
    kuliahWhenToday: 'Today',
    kuliahWhenTomorrow: 'Tomorrow',
    pengumuman: 'Announcement',
    programKhas: 'Special programme',
    takwim: 'Calendar',
    tabungTitle: 'Donation funds',
    tabungUpdated: 'Updated {date}',
    tabungOfTarget: 'of the {target} target',
    tabungOfTargetLeft: 'of the {target} target, {left} to go',
    tabungDone: 'Target reached',
    tabungReached: 'reached',
    tabungNeeded: 'Still needed {amount}',
    tabungQrTitle: 'Scan to donate',
    tabungQrName: 'DuitNow QR',
    tabungQrHint: 'Works with any banking or e-wallet app',
    tabungNew: 'New',
    tabungNewTitle: 'New donation received',
    tabungThanks: 'Thank you. May Allah reward your kindness.',
    tabungOthers: 'Other funds',
    tabungAll: 'All funds ({n})',
    tabungTotal: 'Total of all funds',
    tabungPages: 'Page',
    batal: 'CANCELLED',
    today: 'Today',
    daysLeftWord: 'days to go',
    daysLeftOne: 'day to go',
    daysLeftTwo: 'days to go',
    daysLeftMany: 'days to go',
    hadis: 'Hadith',
    bahagian: 'Part',
    daripada: 'of',
    sumber: 'Source',
    worldTimes: 'World times',
    tugasan: 'Duty roster',
    ayatToday: 'Verse of the day',
    surahLine: 'Surah {name} ({n}): {range}',
    arabSurahLine: 'Surah {name}, verses {range}',
    translation: 'Translation',
    zikirAfter: 'Zikir after {prayer} prayer',
    zikirTimeLeft: 'Time left',
    previewRibbon: 'PREVIEW',
    qrCode: 'QR code',
    roleImam: 'Imam',
    roleBilal: 'Bilal',
    roleKhatib: 'Khatib',
    roleAjk: 'Committee on duty',
    hourShort: 'h',
    tomorrowWord: 'tomorrow',
    yesterdayWord: 'yesterday',
    tickerCap: 'Notice',
    timesWord: 'times',
    timesTwo: 'times',
    timesFew: 'times',
    pairTitle: 'Pair this TV screen',
    pairInstruction: 'Open the MAX Admin Client app, choose More > Users & devices > TV screens, and enter this code',
    pairExpiresIn: 'Code expires in {mmss}',
    pairRenewing: 'Requesting a new code...',
    pairUnreachable: 'Cannot reach MAXCOM',
    pairRetrying: 'Retrying automatically',
    pairDone: 'Screen paired',
    pairBadge: 'Not paired yet',
    liveNow: 'LIVE',
    liveRunning: 'On air',
    liveResuming: 'The broadcast will resume shortly',
    liveEnded: 'The broadcast has ended',
    previewNoContent: 'No content for this screen yet',
    setupSub: 'First setup',
    boxLangLabel: 'Language',
    setupTitle: 'Set up this MAXCOM',
    setupLead: 'Scan with the MAX Admin Client app to become the first Admin.',
    setupLead2: 'No internet needed. The phone and this MAXCOM must be on the same network.',
    setupStep1: 'Make sure the phone is on the main musalla Wi-Fi (not the guest Wi-Fi).',
    setupStep2: 'Open MAX Admin Client and choose Scan QR code.',
    setupStep3: 'Scan the code on the right, then enter the musalla name and your name.',
    setupCodeOnce: 'One-time setup code',
    setupNewCodeIn: 'New code in {mmss}',
    setupFingerprint: 'Fingerprint',
    setupAddress: 'Address',
    setupBoxName: 'Name',
    setupBoxId: 'ID',
    setupNoHttps: 'This MAXCOM has no HTTPS certificate yet: the installer needs to finish setting it up',
    setupNeedsCamera: 'Setup needs a phone or iPad with a camera',
    setupNetCheck: 'Network check',
    setupNetHint: 'Press OK',
    setupApp: 'MAX Admin Client: {url}',
    setupHttpsOn: 'HTTPS active',
    recoveryTitleNoAdmin: 'This musalla needs a new Admin',
    recoveryTitleDamaged: 'The musalla data needs to be restored',
    recoveryWhyNoAdmin: '{surau} no longer has an active Admin.',
    recoveryWhyDamaged: 'The database on this MAXCOM is damaged and cannot be read.',
    recoveryHowLinked: 'This MAXCOM is linked to the MAXCOM cloud',
    recoveryHowUnlinked: 'This MAXCOM is not linked to the cloud',
    recoveryLinked1: 'The new Admin scans this code with the MAX Admin Client app.',
    recoveryLinked2: 'Enter the recovery code on the phone, or ask the MAXCOM Administrator to approve them.',
    recoveryLinked3: 'The screen goes back to normal once this is done.',
    recoveryUnlinked1: 'Scan this code with the MAX Admin Client app.',
    recoveryUnlinked2: 'Enter the recovery code that was written down on paper at setup.',
    recoveryUnlinked3: 'That phone becomes the new Admin of this musalla.',
    recoveryNoCode: 'No recovery code? This MAXCOM must be reinstalled and its data restored from a local backup.',
    recoveryNoCodeMade: 'No recovery code was made for this MAXCOM.',
    recoveryNoCodeContact: 'Please contact your MAXCOM installer.',
    recoveryDamagedLinked1: 'Contact your MAXCOM Administrator.',
    recoveryDamagedLinked2: 'The MAXCOM Administrator restores the data from the cloud backup.',
    recoveryDamagedLinked3: 'The screen goes back to normal once the data is restored.',
    recoveryDamagedUnlinked1: 'Contact your MAXCOM installer.',
    recoveryDamagedUnlinked2: 'Have the backup USB drive ready, if there is one.',
    recoveryDamagedUnlinked3: 'The screen goes back to normal once the data is restored.',
    recoveryPill: 'Recovery mode',
    recoveryNoPrayer: 'Prayer times cannot be read',
    recoveryCodeOnce: 'One-time recovery code',
    lockedTitle: 'Service stopped',
    lockedBody: 'Contact the MAXCOM Administrator.',
    lockedId: 'ID: {id}',
    netTitle: 'Network check',
    netEthernet: 'Ethernet',
    netWifi: 'Wi-Fi',
    netConnected: 'Connected, {address}',
    netNotUsed: 'Not in use',
    netInternet: 'Internet',
    netInternetNotNeeded: 'Not needed for setup',
    netServer: 'MAXCOM server',
    netServerOn: 'Running at {url}',
    netServerOff: 'HTTPS is not active',
    netPhone: 'Phone',
    netPhoneSeen: 'A phone reached this MAXCOM at {time}',
    netPhoneNone: 'No phone has reached this MAXCOM in the last 10 minutes',
    netCloud: 'MAXCOM cloud',
    netLinked: 'Linked, last synced {time}',
    netLinkedNever: 'Linked, not synced yet',
    netLinkedShort: 'Linked',
    netUnlinked: 'Not linked',
    netOk: 'The phone can reach this MAXCOM',
    netOkHint: 'Scan the enrolment code again in the MAX Admin Client app.',
    netIsolation: 'Possible cause: guest Wi-Fi or client isolation',
    netIsolation1: 'Make sure the phone is on the same Wi-Fi as this MAXCOM (not the guest Wi-Fi).',
    netIsolation2: 'Turn off "client isolation" or "AP isolation" on the musalla Wi-Fi router.',
    netUnlinkedHint: 'This MAXCOM is not linked to the cloud, so the phone can only reach it over the same network.',
    netProbeTitle: 'Test the connection from a phone',
    netProbeHint: 'Scan with the MAX Admin Client app. If the phone gets through, the Phone row turns green.',
    netBack: 'Back',
    netRetry: 'Test again',
    netLoading: 'Checking...',
    netUnavailable: 'The network check is not available on this screen',
    cloudOnline: 'Online',
    cloudOffline: 'Offline',
    cloudSyncedAt: 'Synced {time}',
    mainBoxOk: 'Main box: connected',
    mainBoxLost: 'Main box: disconnected',
    pairConnectedTo: 'Connected to {name}',
    // Tetapan build 2026-11-16: the whole-screen azan countdown.
    azanAt: 'Azan at {time}',
  },
  // Arabic (W14, operator 2026-11-20): formal Modern Standard Arabic, the terms of the box screens and mymaxcom.my
  // (المصلى، المسؤول، امسح، رمز QR، السحابة). Product names stay Latin; digits stay Western (0-9), as on the box
  // screens. It still wants a native speaker's check.
  ar: {
    nextIn: '{prayer} بعد',
    chipNow: 'حان الوقت',
    factTime: 'الوقت',
    factAfter: 'بعد',
    factAfterPrayer: 'صلاة {prayer}',
    factBook: 'الكتاب',
    azanIn: 'أذان {prayer} بعد',
    masukWaktu: 'حان الآن وقت صلاة {prayer}',
    iqamahIn: 'الإقامة بعد',
    solatNow: 'الصلاة قائمة',
    silentPhone: 'يُرجى إغلاق صوت الهواتف',
    khutbahNow: 'خطبة الجمعة جارية',
    khutbahCalm: 'يُرجى الإنصات بهدوء',
    syurukIn: 'الشروق بعد',
    subuhEnding: 'وقت الفجر يوشك على الانتهاء',
    isyraq: 'وقت الإشراق',
    dhuha: 'وقت الضحى',
    tarawih: 'صلاة التراويح',
    noData: 'لا توجد بيانات لمواقيت الصلاة. اضبط موقع المصلى في تطبيق MAX Admin Client.',
    'kiosk.emergency': 'مواقيت محسوبة مؤقتًا؛ لا تتوفر بيانات JAKIM الرسمية لهذا اليوم',
    surauName: 'المصلى',
    barCaption: 'مواقيت الصلاة',
    barNext: 'التالية',
    barNow: 'الآن',
    kuliahWhenToday: 'اليوم',
    kuliahWhenTomorrow: 'غدًا',
    pengumuman: 'إعلان',
    programKhas: 'برنامج خاص',
    takwim: 'التقويم',
    tabungTitle: 'صندوق المصلى',
    tabungUpdated: 'آخر تحديث {date}',
    tabungOfTarget: 'من الهدف {target}',
    tabungOfTargetLeft: 'من الهدف {target}، والمتبقي {left}',
    tabungDone: 'تم بلوغ الهدف',
    tabungReached: 'تحقق',
    tabungNeeded: 'المبلغ المتبقي {amount}',
    tabungQrTitle: 'امسح للتبرع',
    tabungQrName: 'DuitNow QR',
    tabungQrHint: 'يعمل مع أي تطبيق مصرفي أو محفظة إلكترونية',
    tabungNew: 'جديد',
    tabungNewTitle: 'وصل تبرع جديد',
    tabungThanks: 'شكرًا لكم. جزاكم الله خيرًا.',
    tabungOthers: 'صناديق أخرى',
    tabungAll: 'جميع الصناديق ({n})',
    tabungTotal: 'مجموع جميع الصناديق',
    tabungPages: 'الصفحة',
    batal: 'ملغى',
    today: 'اليوم',
    daysLeftWord: 'أيام متبقية',
    daysLeftOne: 'يوم متبقٍّ',
    daysLeftTwo: 'يومان متبقيان',
    daysLeftMany: 'يومًا متبقيًا',
    hadis: 'حديث',
    bahagian: 'الجزء',
    daripada: 'من',
    sumber: 'المصدر',
    worldTimes: 'توقيت العالم',
    tugasan: 'جدول المناوبات',
    ayatToday: 'آية اليوم',
    surahLine: 'سورة {name} ({n}): {range}',
    arabSurahLine: 'سورة {name}، الآيات {range}',
    translation: 'الترجمة',
    zikirAfter: 'الأذكار بعد صلاة {prayer}',
    zikirTimeLeft: 'الوقت المتبقي',
    previewRibbon: 'معاينة',
    qrCode: 'رمز QR',
    roleImam: 'الإمام',
    roleBilal: 'المؤذن',
    roleKhatib: 'الخطيب',
    roleAjk: 'عضو اللجنة المناوب',
    hourShort: 'س',
    tomorrowWord: 'غدًا',
    yesterdayWord: 'أمس',
    tickerCap: 'إشعار',
    timesWord: 'مرة',
    timesTwo: 'مرتان',
    timesFew: 'مرات',
    pairTitle: 'اربط شاشة التلفاز هذه',
    // The app's menu path is a value here ({path}, PAIR_MENU_PATH in i18n-box.ts), in the app's Arabic words.
    pairInstruction: 'افتح تطبيق MAX Admin Client، واختر {path}، ثم أدخل هذا الرمز',
    pairExpiresIn: 'ينتهي الرمز بعد {mmss}',
    pairRenewing: 'جارٍ طلب رمز جديد…',
    pairUnreachable: 'تعذّر الاتصال بجهاز MAXCOM',
    pairRetrying: 'تتم إعادة المحاولة تلقائيًا',
    pairDone: 'تم ربط الشاشة',
    pairBadge: 'لم تُربط بعد',
    liveNow: 'LIVE',
    liveRunning: 'على الهواء',
    liveResuming: 'سيُستأنف البث بعد قليل',
    liveEnded: 'انتهى البث',
    previewNoContent: 'لا يوجد محتوى لهذه الشاشة بعد',
    setupSub: 'الإعداد الأول',
    boxLangLabel: 'اللغة',
    setupTitle: 'إعداد جهاز MAXCOM هذا',
    setupLead: 'امسح الرمز بتطبيق MAX Admin Client لتصبح المسؤول الأول.',
    setupLead2: 'لا حاجة إلى الإنترنت، لكن يجب أن يكون الهاتف وجهاز MAXCOM هذا على الشبكة نفسها.',
    setupStep1: 'تأكد من اتصال الهاتف بشبكة Wi-Fi الرئيسية للمصلى (لا شبكة الضيوف).',
    setupStep2: 'افتح تطبيق MAX Admin Client واختر مسح رمز QR.',
    setupStep3: 'امسح الرمز المجاور، ثم أدخل اسم المصلى واسمك.',
    setupCodeOnce: 'رمز الإعداد، للاستخدام مرة واحدة',
    setupNewCodeIn: 'رمز جديد بعد {mmss}',
    setupFingerprint: 'البصمة',
    setupAddress: 'العنوان',
    setupBoxName: 'الاسم',
    setupBoxId: 'المعرّف',
    setupNoHttps: 'لا توجد شهادة HTTPS على جهاز MAXCOM هذا بعد: على المُركِّب إكمال التركيب',
    setupNeedsCamera: 'يتطلب الإعداد هاتفًا أو جهاز iPad مزوّدًا بكاميرا',
    setupNetCheck: 'فحص الشبكة',
    setupNetHint: 'اضغط OK',
    setupApp: 'تطبيق MAX Admin Client: {url}',
    setupHttpsOn: 'HTTPS مفعّل',
    recoveryTitleNoAdmin: 'يحتاج هذا المصلى إلى مسؤول جديد',
    recoveryTitleDamaged: 'يجب استعادة بيانات المصلى',
    recoveryWhyNoAdmin: 'لم يعد هناك مسؤول نشط في {surau}.',
    recoveryWhyDamaged: 'قاعدة البيانات في جهاز MAXCOM هذا تالفة ولا يمكن قراءتها.',
    recoveryHowLinked: 'جهاز MAXCOM هذا مرتبط بسحابة MAXCOM',
    recoveryHowUnlinked: 'جهاز MAXCOM هذا غير مرتبط بالسحابة',
    recoveryLinked1: 'يمسح المسؤول الجديد هذا الرمز بتطبيق MAX Admin Client.',
    recoveryLinked2: 'أدخل رمز الاسترداد في الهاتف، أو اطلب من مسؤول MAXCOM الموافقة على المسؤول الجديد.',
    recoveryLinked3: 'تعود الشاشة إلى وضعها المعتاد بعد الانتهاء.',
    recoveryUnlinked1: 'امسح هذا الرمز بتطبيق MAX Admin Client.',
    recoveryUnlinked2: 'أدخل رمز الاسترداد المكتوب على الورق عند الإعداد.',
    recoveryUnlinked3: 'يصبح ذلك الهاتف المسؤول الجديد لهذا المصلى.',
    recoveryNoCode: 'لا يوجد رمز استرداد؟ يجب إعادة تثبيت جهاز MAXCOM هذا واستعادة البيانات من النسخة الاحتياطية المحلية.',
    recoveryNoCodeMade: 'لم يُنشأ رمز استرداد لجهاز MAXCOM هذا.',
    recoveryNoCodeContact: 'يُرجى التواصل مع مُركِّب MAXCOM.',
    recoveryDamagedLinked1: 'تواصل مع مسؤول MAXCOM.',
    recoveryDamagedLinked2: 'يستعيد مسؤول MAXCOM البيانات من النسخة الاحتياطية السحابية.',
    recoveryDamagedLinked3: 'تعود الشاشة إلى وضعها المعتاد بعد استعادة البيانات.',
    recoveryDamagedUnlinked1: 'تواصل مع مُركِّب MAXCOM.',
    recoveryDamagedUnlinked2: 'جهّز ذاكرة USB التي تحمل النسخة الاحتياطية إن وُجدت.',
    recoveryDamagedUnlinked3: 'تعود الشاشة إلى وضعها المعتاد بعد استعادة البيانات.',
    recoveryPill: 'وضع الاسترداد',
    recoveryNoPrayer: 'تعذّرت قراءة مواقيت الصلاة',
    recoveryCodeOnce: 'رمز الاسترداد، للاستخدام مرة واحدة',
    lockedTitle: 'تم إيقاف الخدمة',
    lockedBody: 'تواصل مع مسؤول MAXCOM.',
    lockedId: 'المعرّف: {id}',
    netTitle: 'فحص الشبكة',
    netEthernet: 'Ethernet',
    netWifi: 'Wi-Fi',
    netConnected: 'متصل، {address}',
    netNotUsed: 'غير مستخدم',
    netInternet: 'الإنترنت',
    netInternetNotNeeded: 'غير مطلوب للإعداد',
    netServer: 'خادم MAXCOM',
    netServerOn: 'يعمل على {url}',
    netServerOff: 'HTTPS غير مفعّل',
    netPhone: 'الهاتف',
    netPhoneSeen: 'وصل هاتف إلى جهاز MAXCOM هذا الساعة {time}',
    netPhoneNone: 'لم يصل أي هاتف خلال آخر 10 دقائق',
    netCloud: 'سحابة MAXCOM',
    netLinked: 'مرتبط، آخر مزامنة {time}',
    netLinkedNever: 'مرتبط، لم تتم المزامنة بعد',
    netLinkedShort: 'مرتبط',
    netUnlinked: 'غير مرتبط',
    netOk: 'يستطيع الهاتف الوصول إلى جهاز MAXCOM هذا',
    netOkHint: 'أعد مسح رمز التسجيل في تطبيق MAX Admin Client.',
    netIsolation: 'السبب المحتمل: شبكة Wi-Fi للضيوف أو عزل الأجهزة',
    netIsolation1: 'تأكد من أن الهاتف وجهاز MAXCOM هذا على شبكة Wi-Fi نفسها (لا شبكة الضيوف).',
    netIsolation2: 'أوقف خيار "client isolation" أو "AP isolation" في موجّه Wi-Fi الخاص بالمصلى.',
    netUnlinkedHint: 'جهاز MAXCOM هذا غير مرتبط بالسحابة، فلا سبيل للاتصال به إلا عبر الشبكة نفسها.',
    netProbeTitle: 'اختبر الاتصال من الهاتف',
    netProbeHint: 'امسح الرمز بتطبيق MAX Admin Client. إذا وصل الهاتف، يتحول سطر الهاتف إلى الأخضر.',
    netBack: 'رجوع',
    netRetry: 'أعد الفحص',
    netLoading: 'جارٍ الفحص…',
    netUnavailable: 'فحص الشبكة غير متاح على هذه الشاشة',
    cloudOnline: 'متصل',
    cloudOffline: 'غير متصل',
    cloudSyncedAt: 'آخر مزامنة {time}',
    mainBoxOk: 'Box الرئيسي: متصل',
    mainBoxLost: 'Box الرئيسي: غير متصل',
    pairConnectedTo: 'متصل بـ {name}',
    azanAt: 'الأذان الساعة {time}',
  },
};

/** Text direction of a TV language: right to left for Arabic. */
export function dirOfLang(lang: Lang): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

/**
 * The surau name shown on screen: `settings.surauInfo.name`, falling back to the built-in
 * `surauName` string. CSS keeps the uppercase, letter-spaced look. Never throws.
 */
export function surauNameOf(settings: { surauInfo?: { name?: unknown } } | null | undefined, lang: Lang): string {
  try {
    const n = settings?.surauInfo?.name;
    if (typeof n === 'string' && n.trim() !== '') return n.trim();
  } catch {
    /* fall through */
  }
  return t('surauName', lang);
}

/** Arabic names of the prayers (the Arabic Art theme shows them; every theme carries them hidden). */
export const PRAYER_AR: Readonly<Record<'imsak' | 'subuh' | 'syuruk' | 'zohor' | 'asar' | 'maghrib' | 'isyak' | 'jumaat', string>> = {
  imsak: 'الإمساك',
  subuh: 'الفجر',
  syuruk: 'الشروق',
  zohor: 'الظهر',
  asar: 'العصر',
  maghrib: 'المغرب',
  isyak: 'العشاء',
  jumaat: 'الجمعة',
};

export const WEEKDAY_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const HIJRI_MONTH_AR = [
  'محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر',
  'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان',
  'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة',
];
/** Gregorian month names in standard Arabic (the names used in the Gulf, Egypt and Malaysia's Arabic press). */
export const GREG_MONTH_AR = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];
const arDigits = (n: number): string => String(n).replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)));

/** The date line in Arabic: weekday, day, Hijri month, year (Arabic-Indic digits), then the Hijri mark. */
export function fmtHijriAr(now: Date, hijri: { d: number; m: number; y: number }, tz: string): string {
  const wd = klWeekday(dateOf(now, tz));
  return `${WEEKDAY_AR[wd]}، ${arDigits(hijri.d)} ${HIJRI_MONTH_AR[hijri.m - 1] ?? ''} ${arDigits(hijri.y)} هـ`;
}

/** A surah's name on screen: its Arabic name on an Arabic screen, else the name the content carries (Malay). */
export function surahNameFor(surah: number, nameMs: string, lang: Lang): string {
  return lang === 'ar' ? (SURAHS[surah - 1]?.nameAr ?? nameMs) : nameMs;
}

/** The old stored default of the silent-phone message (before the default became empty): it counts as untouched. */
const OLD_SILENT_DEFAULT = 'Sila senyapkan telefon bimbit';

/** The message under "prayer in progress": the surau's own words, else the TV-language default. */
export function silentPhoneText(stored: unknown, lang: Lang): string {
  const own = typeof stored === 'string' ? stored.trim() : '';
  return own === '' || own === OLD_SILENT_DEFAULT ? t('silentPhone', lang) : own;
}

export function t(key: string, lang: Lang, vars?: Record<string, string | number>): string {
  const s = STRINGS[lang]?.[key];
  if (s === undefined) return key;
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}

// ---- Date and time words for the content cards (appended by Plan 2) ----------------------------
// Pure string helpers: a 'YYYY-MM-DD' KL date and an 'HH:mm' KL time in, Malay (or English) words out.

const DAYS_SHORT: Record<Lang, string[]> = {
  ms: ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  // Arabic has no short weekday names in common use: the full names.
  ar: WEEKDAY_AR,
};
const DAYS_LONG: Record<Lang, string[]> = {
  ms: ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  ar: WEEKDAY_AR,
};
const MONTHS_SHORT: Record<Lang, string[]> = {
  ms: ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ar: GREG_MONTH_AR,
};
const MONTHS_LONG: Record<Lang, string[]> = {
  ms: ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  ar: GREG_MONTH_AR,
};

/**
 * The word shown after the day count on the Takwim card, in the form the number needs. Malay has one form; English
 * has a singular; Arabic has singular (1), dual (2), plural (3 to 10) and accusative singular (11 and up).
 */
export function daysLeftLabel(n: number, lang: Lang): string {
  if (lang === 'ar') {
    // The noun follows the last part of the number: 100, 101 and 102 take the singular, singular and dual (100 يوم,
    // 101 يوم, 102 يومان), 3 to 10 the plural, 11 to 99 the accusative singular. Zero reads as a plural.
    if (n === 0) return t('daysLeftWord', lang);
    const r = n % 100;
    if (r === 1 || r === 0) return t('daysLeftOne', lang);
    if (r === 2) return t('daysLeftTwo', lang);
    return t(r >= 3 && r <= 10 ? 'daysLeftWord' : 'daysLeftMany', lang);
  }
  return t(n === 1 ? 'daysLeftOne' : 'daysLeftWord', lang);
}

/**
 * The word after a repeat count ("×N"): Arabic has a dual (2), a plural (3 to 10) and the singular for the rest
 * (مرة), like `daysLeftLabel`. Malay and English have one form.
 */
export function timesLabel(n: number, lang: Lang): string {
  if (lang !== 'ar') return t('timesWord', lang);
  const r = n % 100;
  if (r === 2) return t('timesTwo', lang);
  return t(r >= 3 && r <= 10 ? 'timesFew' : 'timesWord', lang);
}

/** The comma between two parts of a line: the Arabic comma in Arabic. */
export function commaOf(lang: Lang): string {
  return lang === 'ar' ? '، ' : ', ';
}

/** Parts of a 'YYYY-MM-DD' date, or null when malformed. `utc` is the day's UTC midnight (calendar math only). */
export function ymdParts(date: string): { y: number; m: number; d: number; wd: number; utc: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const utc = Date.UTC(y, mo - 1, d);
  const back = new Date(utc);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return { y, m: mo, d, wd: back.getUTCDay(), utc };
}

/** 'Rab 5 Nov'. A malformed date is returned as given. */
export function fmtDateShort(date: string, lang: Lang): string {
  const p = ymdParts(date);
  if (!p) return date;
  return `${DAYS_SHORT[lang][p.wd]} ${p.d} ${MONTHS_SHORT[lang][p.m - 1]}`;
}

/** 'Sabtu, 7 November 2026'. A malformed date is returned as given. */
export function fmtDateLong(date: string, lang: Lang): string {
  const p = ymdParts(date);
  if (!p) return date;
  return `${DAYS_LONG[lang][p.wd]}${commaOf(lang)}${p.d} ${MONTHS_LONG[lang][p.m - 1]} ${p.y}`;
}

/** 'Khamis'. A malformed date is returned as given. */
export function fmtWeekday(date: string, lang: Lang): string {
  const p = ymdParts(date);
  return p ? DAYS_LONG[lang][p.wd]! : date;
}

/** '5 November'. A malformed date is returned as given. */
export function fmtDayMonth(date: string, lang: Lang): string {
  const p = ymdParts(date);
  return p ? `${p.d} ${MONTHS_LONG[lang][p.m - 1]}` : date;
}

/** Whole calendar days from `from` to `to` ('YYYY-MM-DD' each), or null when either is malformed. */
export function daysBetween(from: string, to: string): number | null {
  const a = ymdParts(from);
  const b = ymdParts(to);
  if (!a || !b) return null;
  return Math.round((b.utc - a.utc) / 86_400_000);
}

/**
 * '7:15 malam' (ms, 12h), '7:15 PM' (en, 12h), '7:15 م' (ar, 12h) or '19:15' (24h). Malay time-of-day words follow Malaysian
 * usage: pagi before noon, tengah hari 12-13, petang 14-18, malam from 19. A malformed time is returned as given.
 */
export function fmtTimeOfDay(hhmm: string, lang: Lang, timeFormat: '12h' | '24h' = '12h'): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return hhmm;
  const h = Number(m[1]);
  if (h > 23 || Number(m[2]) > 59) return hhmm;
  if (timeFormat === '24h') return `${String(h).padStart(2, '0')}:${m[2]}`;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  let word: string;
  if (lang === 'en') word = h < 12 ? 'AM' : 'PM';
  // Arabic: the morning and evening marks of the box screens.
  else if (lang === 'ar') word = h < 12 ? 'ص' : 'م';
  else word = h < 12 ? 'pagi' : h < 14 ? 'tengah hari' : h < 19 ? 'petang' : 'malam';
  return `${h12}:${m[2]} ${word}`;
}
