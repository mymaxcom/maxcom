// Plain-language labels for every setting name in the feature registry
// (the key of a leaf in a feature's defaults, nested names included), and
// the group headings, in Bahasa Malaysia and English (the Arabic maps are in
// labels_ar.dart; labels.dart picks one by AppLang). No dashes or arrows in
// the text.

/// Headings of the settings list, by registry group.
const Map<String, String> groupLabelsMs = {
  'solat': 'Solat',
  'skrin': 'Skrin',
  'kandungan': 'Kandungan',
  'quran': 'Al-Quran',
  'audio': 'Audio',
  'live': 'Siaran langsung',
  'kewangan': 'Kewangan',
  'jemaah': 'Jemaah',
  'awan': 'Awan',
  'keselamatan': 'Keselamatan',
};

/// Group order in the list.
const List<String> groupOrder = [
  'solat',
  'skrin',
  'kandungan',
  'quran',
  'audio',
  'live',
  'kewangan',
  'jemaah',
  'awan',
  'keselamatan',
];

/// Features listed first in the settings list, above every group (operator
/// 2026-11-20: Bahasa skrin TV is the first item). They are drawn in one card
/// of their own, in this order, and are left out of their registry group.
const List<String> pinnedFeatures = ['language'];

/// A sentence under a feature's switch on its settings page, by feature
/// key (BM). Only features that need more than their name have one.
const Map<String, String> featureHelpMs = {
  'finance':
      'Data kewangan disimpan dan tidak dipadam apabila dimatikan. Hidupkan semula untuk melihat catatan dan laporan.',
  'appLock':
      'Apabila dimatikan (lalai), MAXCOM dibuka terus dengan kunci peranti yang '
      'didaftarkan: sesiapa yang memegang peranti itu boleh masuk. Hidupkan '
      'jika ada peranti yang dikongsi, atau MAXCOM dibuka dalam pelayar di '
      'iPad atau komputer yang dikongsi. Apabila dihidupkan, setiap pengguna '
      'diminta menetapkan PIN pada bukaan seterusnya; cap jari boleh digunakan '
      'di Android.',
};

const Map<String, String> settingLabelsMs = {
  // tvProfiles (the TV editor draws its own rows)
  'tvs': 'TV',
  // liveCamera (the Kamera luaran form draws its own rows; these name the leaves)
  'transport': 'Protokol rangkaian',
  'brightness': 'Kecerahan gambar',
  'avOffsetMs': 'Imbangan masa bunyi',
  'deviceMic': 'Mikrofon peranti',
  'boxInput': 'Mikrofon MAXCOM',
  // days and prayers (WeekTable and minutesBefore cells)
  'ahad': 'Ahad',
  'isnin': 'Isnin',
  'selasa': 'Selasa',
  'rabu': 'Rabu',
  'khamis': 'Khamis',
  'jumaat': 'Jumaat',
  'sabtu': 'Sabtu',
  'subuh': 'Subuh',
  'zohor': 'Zohor',
  'asar': 'Asar',
  'maghrib': 'Maghrib',
  'isyak': 'Isyak',
  'imsak': 'Imsak',
  'syuruk': 'Syuruk',
  // solat
  'showImsak': 'Papar waktu Imsak',
  'showSyuruk': 'Papar waktu Syuruk',
  'timeFormat': 'Format waktu',
  'showSeconds': 'Papar saat',
  'zone': 'Zon waktu solat',
  'country': 'Negara',
  'timezone': 'Zon waktu',
  'latitude': 'Latitud',
  'longitude': 'Longitud',
  'city': 'Bandar',
  'method': 'Kaedah kiraan',
  'madhab': 'Mazhab Asar',
  'highLatitude': 'Peraturan latitud tinggi',
  'adjustMinutes': 'Laras minit',
  'imsakMinutes': 'Imsak sebelum Subuh (minit)',
  'sourceOrder': 'Susunan sumber',
  'crossCheck': 'Semak silang dengan kiraan',
  'minutesBefore': 'Minit sebelum waktu',
  'fullScreen': 'Skrin penuh',
  'beep': 'Bunyi amaran',
  'screenSeconds': 'Tempoh skrin (saat)',
  'minutes': 'Minit',
  'endWarningSeconds': 'Amaran akhir (saat)',
  'message': 'Mesej di skrin',
  'khutbahMinutes': 'Tempoh khutbah (minit)',
  'iqamahMinutes': 'Tempoh iqamah (minit)',
  'solatMinutes': 'Tempoh solat (minit)',
  'hijriMonth': 'Bulan Hijrah',
  'gapMinutes': 'Jarak antara rakaat (minit)',
  'minutesAfterSyuruk': 'Minit selepas syuruk',
  'durationMinutes': 'Tempoh (minit)',
  'audioFile': 'Fail audio',
  // skrin
  'name': 'Nama surau',
  'shortName': 'Nama pendek (ikon skrin utama)',
  'kind': 'Jenis',
  'shortAddress': 'Alamat ringkas',
  'website': 'Alamat laman web',
  'helpName': 'Nama untuk bantuan',
  'helpPhone': 'Telefon untuk bantuan',
  'helpEmail': 'E-mel untuk bantuan',
  'logo': 'Logo surau/masjid',
  'showName': 'Paparkan nama surau juga',
  'adjustDays': 'Laras hari Hijrah',
  'switchAt': 'Tukar tarikh Hijrah pada',
  'images': 'Gambar latar',
  'rotate': 'Tukar gambar',
  'override': 'Warna teks',
  'lang': 'Bahasa skrin TV',
  'mode': 'Orientasi',
  'templateId': 'Templat',
  'styles': 'Gaya tema',
  'packs': 'Tema dimuat naik',
  // kandungan
  'durationSeconds': 'Tempoh paparan (saat)',
  'order': 'Susunan',
  'daysAhead': 'Hari ke hadapan',
  'shape': 'Bentuk',
  'maxItems': 'Bilangan maksimum',
  'speed': 'Kelajuan',
  'hideAfterMinutes': 'Sembunyikan selepas (minit)',
  'count': 'Bilangan',
  'pick': 'Ayat yang dipaparkan',
  // hadis
  'source': 'Sumber hadis',
  'mix': 'Susunan',
  'changeEvery': 'Tukar hadis',
  'perDay': 'Bilangan hadis sehari',
  'showArabic': 'Teks Arab',
  'showMalay': 'Terjemahan Bahasa Melayu',
  'showAttribution': 'Atribusi',
  'showGrade': 'Darjat',
  'fontSize': 'Saiz tulisan',
  'allowedGrades': 'Darjat yang dibenarkan di TV',
  'sahih': 'Sahih',
  'hasan': 'Hasan',
  'sahih_lighairihi': 'Sahih li ghairihi',
  'hasan_lighairihi': 'Hasan li ghairihi',
  // al-quran
  'surah': 'Surah',
  'ayatFrom': 'Mula dari ayat',
  'ayatTo': 'Hingga ayat',
  'showTranslation': 'Papar terjemahan',
  'textSize': 'Saiz teks',
  'minutesAfterSolat': 'Minit selepas solat',
  'startAfterMinutes': 'Mula selepas solat (minit)',
  'showClock': 'Papar jam',
  'showTimeLeft': 'Papar masa berbaki',
  'look': 'Rupa skrin zikir',
  'reciter': 'Qari',
  'cacheMaxMb': 'Ruang simpanan (MB)',
  // kewangan dan kad tabung
  'penceramahFundId': 'Tabung lalai bayaran penceramah',
  'bigAmountSen': 'Sahkan jumlah melebihi (sen)',
  'startedOn': 'Mula digunakan pada',
  'figure': 'Angka dipaparkan',
  'highlightSeconds': 'Serlahkan tabung selepas catatan (saat)',
  'showTarget': 'Tunjuk bar sasaran',
  'qrAssetId': 'Kod QR DuitNow',
  'featured': 'Tonjolkan tabung pertama',
  'manualTitle': 'Tajuk kad',
  'row1Label': 'Baris 1',
  'row1Sen': 'Baris 1 jumlah (sen)',
  'row2Label': 'Baris 2',
  'row2Sen': 'Baris 2 jumlah (sen)',
  'row3Label': 'Baris 3',
  'row3Sen': 'Baris 3 jumlah (sen)',
  'autoFetch': 'Muat turun automatik dari e-Solat',
  // siaran langsung
  'audio': 'Bunyi di TV surau',
  'showStrip': 'Maklumat semasa siaran',
  'fit': 'Isi skrin',
  'privacy': 'Keterlihatan YouTube',
  'relayFrom': 'Siarkan ke YouTube dari',
  'relayVideo': 'Video ke YouTube',
  'titleTemplate': 'Templat tajuk',
  'descriptionTemplate': 'Templat keterangan',
  'maxBitrateKbps': 'Kadar bit maksimum (kbps)',
  'nextLiveOn': 'YouTube untuk siaran seterusnya',
  'autoQuality': 'Kualiti automatik',
  'segmentMinutes': 'Panjang setiap fail rakaman (minit)',
  'keepOnDevice': 'Simpan rakaman di peranti',
  // audio
  'volume': 'Kelantangan',
  // sumber data internet (dataSources): one {name, url} per source
  'esolat': 'Waktu solat (e-Solat)',
  'esolatZones': 'Senarai zon (e-Solat)',
  'nominatim': 'Carian lokasi (Nominatim)',
  'quranText': 'Teks Al-Quran',
  'quranAudio': 'Audio tilawah',
  'hadeethenc': 'Hadis (HadeethEnc)',
  'url': 'Alamat (https)',
  // awan
  'dirtyCheckSeconds': 'Selang semak perubahan awan (saat)',
  'cloudUrl': 'Alamat awan',
  'wifiOnly': 'Wi-Fi sahaja',
  'joinSegments': 'Gabungkan fail rakaman sebelum muat naik',
  'replaceGappyLive': 'Siaran langsung yang terputus',
  'keepDays': 'Simpan selepas disahkan di YouTube',
  'importGapMinutes': 'Jarak selepas waktu solat',
  'importRoundMinutes': 'Bundarkan masa',
  // sistem (Lanjutan)
  'noVideoSeconds': 'Amaran tiada video (saat)',
  'cloudWakeSeconds': 'Tunggu awan bangun (saat)',
  'syncHistoryDays': 'Simpan sejarah penyelarasan (hari)',
  'suspendedAt': 'Digantung pada',
};

/// Inside a data source (`esolat`, `quranText`, `quranAudio`) the leaf
/// `name` is the source's name, not the surau's: these win over
/// [settingLabelsMs] there.
const Map<String, String> sourceLeafLabelsMs = {
  'name': 'Nama sumber',
  'url': 'Alamat (https)',
};

const Map<String, String> sourceLeafLabelsEn = {
  'name': 'Source name',
  'url': 'Address (https)',
};

/// Label for a leaf of a data source.
String sourceLeafLabelMs(String name) =>
    sourceLeafLabelsMs[name] ?? settingLabelMs(name);

/// English labels for the same names.
const Map<String, String> settingLabelsEn = {
  'tvs': 'TVs',
  'transport': 'Network protocol',
  'brightness': 'Picture brightness',
  'avOffsetMs': 'Sound timing offset',
  'deviceMic': 'Device microphone',
  'boxInput': 'Box microphone input',
  'ahad': 'Sunday',
  'isnin': 'Monday',
  'selasa': 'Tuesday',
  'rabu': 'Wednesday',
  'khamis': 'Thursday',
  'jumaat': 'Friday',
  'sabtu': 'Saturday',
  'subuh': 'Fajr',
  'zohor': 'Dhuhr',
  'asar': 'Asr',
  'maghrib': 'Maghrib',
  'isyak': 'Isha',
  'imsak': 'Imsak',
  'syuruk': 'Sunrise',
  'showImsak': 'Show Imsak time',
  'showSyuruk': 'Show Sunrise time',
  'timeFormat': 'Time format',
  'showSeconds': 'Show seconds',
  'zone': 'Prayer time zone',
  'country': 'Country',
  'timezone': 'Time zone',
  'latitude': 'Latitude',
  'longitude': 'Longitude',
  'city': 'City',
  'method': 'Calculation method',
  'madhab': 'Asr madhab',
  'highLatitude': 'High latitude rule',
  'adjustMinutes': 'Adjust minutes',
  'imsakMinutes': 'Imsak before Fajr (minutes)',
  'sourceOrder': 'Source order',
  'crossCheck': 'Cross-check with the calculation',
  'minutesBefore': 'Minutes before',
  'fullScreen': 'Full screen',
  'beep': 'Warning beep',
  'screenSeconds': 'Screen time (seconds)',
  'minutes': 'Minutes',
  'endWarningSeconds': 'Final warning (seconds)',
  'message': 'Message on screen',
  'khutbahMinutes': 'Khutbah length (minutes)',
  'iqamahMinutes': 'Iqamah length (minutes)',
  'solatMinutes': 'Prayer length (minutes)',
  'hijriMonth': 'Hijri month',
  'gapMinutes': 'Gap between rakaat (minutes)',
  'minutesAfterSyuruk': 'Minutes after sunrise',
  'durationMinutes': 'Length (minutes)',
  'audioFile': 'Audio file',
  'name': 'Musalla name',
  'shortName': 'Short name (home screen icon)',
  'kind': 'Kind',
  'shortAddress': 'Short address',
  'website': 'Website address',
  'helpName': 'Help contact name',
  'helpPhone': 'Help contact phone',
  'helpEmail': 'Help contact email',
  'logo': 'Musalla or masjid logo',
  'showName': 'Also show the musalla name',
  'adjustDays': 'Hijri day adjustment',
  'switchAt': 'Change Hijri date at',
  'images': 'Background images',
  'rotate': 'Change image',
  'override': 'Text colour',
  'lang': 'TV screen language',
  'mode': 'Orientation',
  'templateId': 'Template',
  'styles': 'Theme styles',
  'packs': 'Uploaded themes',
  'durationSeconds': 'Display time (seconds)',
  'order': 'Order',
  'daysAhead': 'Days ahead',
  'shape': 'Shape',
  'maxItems': 'Maximum items',
  'speed': 'Speed',
  'hideAfterMinutes': 'Hide after (minutes)',
  'count': 'Count',
  'pick': 'Verses to show',
  'source': 'Hadith source',
  'mix': 'Order',
  'changeEvery': 'Change hadith',
  'perDay': 'Hadith per day',
  'showArabic': 'Arabic text',
  'showMalay': 'Malay translation',
  'showAttribution': 'Attribution',
  'showGrade': 'Grade',
  'fontSize': 'Text size',
  'allowedGrades': 'Grades allowed on the TV',
  'sahih': 'Sahih',
  'hasan': 'Hasan',
  'sahih_lighairihi': 'Sahih li ghairihi',
  'hasan_lighairihi': 'Hasan li ghairihi',
  'surah': 'Surah',
  'ayatFrom': 'Start at verse',
  'ayatTo': 'End at verse',
  'showTranslation': 'Show translation',
  'textSize': 'Text size',
  'minutesAfterSolat': 'Minutes after prayer',
  'startAfterMinutes': 'Start after the prayer (minutes)',
  'showClock': 'Show the clock',
  'showTimeLeft': 'Show the time left',
  'look': 'Zikir screen look',
  'reciter': 'Reciter',
  'cacheMaxMb': 'Storage (MB)',
  // finance and donation card
  'penceramahFundId': 'Default fund for speaker payments',
  'bigAmountSen': 'Confirm amounts above (sen)',
  'startedOn': 'In use since',
  'figure': 'Figure shown',
  'highlightSeconds': 'Highlight a fund after an entry (seconds)',
  'showTarget': 'Show target bar',
  'qrAssetId': 'DuitNow QR code',
  'featured': 'Feature the first fund',
  'manualTitle': 'Card title',
  'row1Label': 'Row 1',
  'row1Sen': 'Row 1 amount (sen)',
  'row2Label': 'Row 2',
  'row2Sen': 'Row 2 amount (sen)',
  'row3Label': 'Row 3',
  'row3Sen': 'Row 3 amount (sen)',
  'autoFetch': 'Automatic download from e-Solat',
  'audio': 'Sound on the musalla TV',
  'showStrip': 'Information during the live',
  'fit': 'Fill the screen',
  'privacy': 'YouTube visibility',
  'relayFrom': 'Stream to YouTube from',
  'relayVideo': 'Video to YouTube',
  'titleTemplate': 'Title template',
  'descriptionTemplate': 'Description template',
  'maxBitrateKbps': 'Maximum bitrate (kbps)',
  'nextLiveOn': 'YouTube for the next live',
  'autoQuality': 'Automatic quality',
  'segmentMinutes': 'Length of each recording file (minutes)',
  'keepOnDevice': 'Keep the recording on the device',
  'volume': 'Volume',
  'esolat': 'Prayer times (e-Solat)',
  'esolatZones': 'Zone list (e-Solat)',
  'nominatim': 'Location search (Nominatim)',
  'quranText': 'Quran text',
  'quranAudio': 'Recitation audio',
  'hadeethenc': 'Hadith (HadeethEnc)',
  'url': 'Address (https)',
  'dirtyCheckSeconds': 'Cloud change check interval (seconds)',
  'cloudUrl': 'Cloud address',
  'wifiOnly': 'Wi-Fi only',
  'joinSegments': 'Join recording files before upload',
  'replaceGappyLive': 'Live broadcast with gaps',
  'keepDays': 'Keep after YouTube has verified it',
  'importGapMinutes': 'Gap after the prayer time',
  'importRoundMinutes': 'Round the time',
  'noVideoSeconds': 'No-video warning (seconds)',
  'cloudWakeSeconds': 'Wait for the cloud to wake (seconds)',
  'syncHistoryDays': 'Keep sync history (days)',
  'suspendedAt': 'Suspended at',
};

/// Label for a setting name; falls back to the name itself so a new core
/// setting never renders blank (labels_test catches the gap first).
String settingLabelMs(String name) => settingLabelsMs[name] ?? name;

/// BM names of the choices of an enum setting, by setting name then value.
const Map<String, Map<String, String>> choiceLabelsMs = {
  'transport': {'auto': 'Automatik', 'tcp': 'TCP', 'udp': 'UDP'},
  'brightness': {'auto': 'Automatik', 'normal': 'Biasa', 'bright': 'Cerah', 'brighter': 'Lebih cerah'},
  'timeFormat': {'12h': '12 jam', '24h': '24 jam'},
  'switchAt': {'maghrib': 'Waktu Maghrib', 'midnight': 'Tengah malam'},
  'lang': {'auto': 'Automatik', 'ms': 'Bahasa Melayu', 'en': 'English', 'ar': 'العربية'},
  'mode': {'landscape': 'Mendatar', 'portrait': 'Menegak'},
  // The theme names are one English name in every language (spec 6.10.2).
  'templateId': {
    'default': 'Default',
    'colourful': 'Colourful',
    'creative': 'Creative',
    'oldschool': 'Old School',
    'minimal': 'Minimal',
    'arabic': 'Arabic Art',
    'bar': 'Bar',
    'flipboard': 'Flipboard',
  },
  'rotate': {
    'daily': 'Setiap hari',
    'hourly': 'Setiap jam',
    'off': 'Tidak bertukar',
  },
  'pick': {
    'daily': 'Pilihan harian',
    'random': 'Rawak',
    'manual': 'Pilih sendiri',
  },
  'source': {
    'own': 'Senarai sendiri',
    'hadeethenc': 'HadeethEnc',
    'both': 'Kedua-dua',
  },
  'mix': {
    'list': 'Ikut senarai',
    'alternate': 'Berselang-seli',
    'random': 'Rawak',
  },
  'changeEvery': {'day': 'Satu set sehari', 'card': 'Setiap paparan'},
  'fontSize': {
    'auto': 'Auto ikut panjang',
    's': 'Kecil',
    'm': 'Sederhana',
    'l': 'Besar',
  },
  'speed': {'slow': 'Perlahan', 'normal': 'Biasa', 'fast': 'Pantas'},
  'shape': {'round': 'Bulat', 'square': 'Segi empat'},
  'textSize': {'s': 'Kecil', 'm': 'Sederhana', 'l': 'Besar'},
  'look': {'theme': 'Ikut tema', 'plain': 'Biasa', 'arab': 'Arab utama'},
  'kind': {'surau': 'Surau', 'masjid': 'Masjid'},
  'method': {
    'auto': 'Auto (ikut negara)',
    'mwl': 'Liga Dunia Islam',
    'egyptian': 'Mesir',
    'karachi': 'Karachi',
    'ummAlQura': 'Umm al-Qura',
    'dubai': 'Dubai',
    'qatar': 'Qatar',
    'kuwait': 'Kuwait',
    'moonsighting': 'Jawatankuasa Moonsighting',
    'singapore': 'Singapura',
    'tehran': 'Tehran',
    'turkey': 'Turki (Diyanet)',
    'northAmerica': 'Amerika Utara (ISNA)',
    'jakim': 'JAKIM 18/18',
    'kemenag': 'Kemenag Indonesia 20/18',
    'uoif': 'UOIF Perancis 12/12',
    'morocco': 'Maghribi 19/17',
    'algeria': 'Algeria 18/17',
    'russia': 'Rusia 16/15',
  },
  'madhab': {'auto': 'Auto (ikut negara)', 'shafi': 'Syafie', 'hanafi': 'Hanafi'},
  'highLatitude': {
    'auto': 'Auto',
    'middleOfNight': 'Pertengahan malam',
    'seventhOfNight': 'Satu pertujuh malam',
    'twilightAngle': 'Sudut senja',
  },
  'fit': {'cover': 'Penuhkan skrin', 'contain': 'Muat tanpa potong'},
  'figure': {'balance': 'Baki', 'month': 'Bulan ini', 'lastEntry': 'Catatan terakhir'},
  'privacy': {
    'public': 'Awam',
    'unlisted': 'Tidak disenaraikan',
    'private': 'Peribadi',
  },
  'relayFrom': {'box': 'MAXCOM (lalai)', 'phone': 'Telefon terus'},
  'relayVideo': {'copy': 'Salin terus', 'reencode': 'Kod semula'},
  'cacheMaxMb': {'100': '100 MB', '300': '300 MB (lalai)', '500': '500 MB', '1000': '1 GB'},
  'syncHistoryDays': {'180': '180 hari (lalai)', '365': '365 hari'},
  'dirtyCheckSeconds': {
    '60': '1 minit',
    '120': '2 minit (lalai)',
    '300': '5 minit',
    '600': '10 minit',
    '900': '15 minit',
  },
  'keepDays': {
    '0': 'Padam serta-merta',
    '1': '1 hari',
    '3': '3 hari',
    '7': '7 hari',
    '30': '30 hari',
  },
  'importRoundMinutes': {'0': 'Tidak', '5': '5 minit', '10': '10 minit'},
  'replaceGappyLive': {
    'ask': 'Tanya dahulu',
    'never': 'Jangan ganti',
    'always': 'Sentiasa ganti',
  },
};

/// A sentence under a setting, by setting name (BM).
const Map<String, String> settingHelpMs = {
  'keepOnDevice':
      'Jika dihidupkan (lalai), salinan di peranti disimpan selama bilangan hari '
      'yang ditetapkan di Pembersihan rakaman, kemudian dipadam. Jika dimatikan, '
      'salinan dipadam sebaik YouTube mengesahkannya.',
  'relayVideo':
      'Untuk siaran dari pelayar sahaja; siaran dari aplikasi Android tidak '
      'melalui MAXCOM. Salin terus menggunakan CPU MAXCOM paling sedikit. Kod semula '
      'untuk telefon yang menghantar kadar bit terlalu tinggi.',
  'maxBitrateKbps':
      'Ikut kelajuan muat naik internet surau. Biarkan sekurang-kurangnya 30% '
      'kelajuan muat naik untuk kegunaan lain. Julat 1000 hingga 8000 kbps. '
      'Berkuat kuasa pada siaran seterusnya.',
  'nextLiveOn': 'Pilihan bersama untuk semua pentadbir: siaran seterusnya ke YouTube atau tidak.',
  'autoQuality': 'Jika internet perlahan, gambar diturunkan ke 480p supaya siaran tidak terputus. Kembali sendiri apabila internet pulih.',
  'cacheMaxMb':
      'Muat turun audio berhenti apabila had dicapai; audio lama tidak dipadam. '
      'Satu juzuk lebih kurang 40 MB.',
  'fontSize': 'Saiz asas teks. Saiz teks di Ubah suai menambah skala di atasnya.',
  'textSize': 'Saiz asas teks. Saiz teks di Ubah suai menambah skala di atasnya.',
  'minutesAfterSolat': 'Paling lama zikir dipaparkan, dikira dari mula zikir.',
  'startAfterMinutes': 'Zikir bermula sekian minit selepas solat tamat. 0 bermaksud terus selepas solat.',
  'showClock': 'Jam kekal di bahagian atas skrin semasa zikir.',
  'showStrip': 'Nama surau, logo, jam, waktu solat seterusnya dan tajuk kuliah dipaparkan di atas video siaran langsung.',
  'showTimeLeft': 'Kiraan kecil masa berbaki sehingga zikir tamat.',
  'look': 'Ikut tema memilih rupa yang dipadankan dengan tema. Arab utama memaparkan teks Arab besar dalam bulatan tasbih.',
  'segmentMinutes': 'Fail pendek lebih selamat jika telefon terputus.',
  'noVideoSeconds':
      'Berapa lama tiada gambar dari telefon sebelum amaran muncul di aplikasi.',
  'cloudWakeSeconds':
      'Berapa lama MAXCOM menunggu awan bangun sebelum siaran YouTube '
      'diteruskan tanpa awan.',
  'syncHistoryDays':
      'Peranti yang tidak diselaraskan lebih lama daripada ini perlu dimuat semula sepenuhnya.',
  'importGapMinutes':
      'Untuk kuliah yang diimport dari jadual tanpa masa. Antara 5 dan 45 minit. '
      'Masa yang ditulis di poster sentiasa digunakan.',
  'importRoundMinutes':
      'Masa dibundarkan ke atas supaya jarak tidak kurang daripada tetapan.',
  'dirtyCheckSeconds':
      'Semakan yang lebih kerap membawa perubahan dari rumah lebih cepat, tetapi awan lebih kerap dibangunkan.',
  'lang':
      'Bahasa skrin TV, bukan bahasa aplikasi di telefon. Automatik ikut '
      'lokasi: BM di Malaysia, Inggeris di negara lain.',
};

/// A sentence under each choice, for the settings drawn as cards (BM).
const Map<String, Map<String, String>> choiceHelpMs = {
  'pick': {
    'daily': 'Membaca Al-Quran mengikut turutan, hingga 3 ayat sehari, bersambung esok.',
    'random': 'Satu ayat rawak daripada seluruh Al-Quran, bertukar setiap hari.',
    'manual': 'Ayat yang anda pilih dipaparkan setiap hari sehingga anda menukarnya.',
  },
  'relayFrom': {
    'box': 'Telefon menghantar gambar ke MAXCOM di surau; MAXCOM yang menyiarkannya ke YouTube.',
    'phone':
        'Telefon menyiarkan terus ke YouTube, untuk MAXCOM yang lemah atau '
        'internet surau yang perlahan.',
  },
};

/// English names of the choices of an enum setting, by setting name then value.
const Map<String, Map<String, String>> choiceLabelsEn = {
  'transport': {'auto': 'Automatic', 'tcp': 'TCP', 'udp': 'UDP'},
  'brightness': {'auto': 'Automatic', 'normal': 'Normal', 'bright': 'Bright', 'brighter': 'Brighter'},
  'timeFormat': {'12h': '12 hours', '24h': '24 hours'},
  'switchAt': {'maghrib': 'At Maghrib', 'midnight': 'At midnight'},
  'lang': {'auto': 'Automatic', 'ms': 'Bahasa Melayu', 'en': 'English', 'ar': 'العربية'},
  'mode': {'landscape': 'Landscape', 'portrait': 'Portrait'},
  // The theme names are one English name in every language (spec 6.10.2).
  'templateId': {
    'default': 'Default',
    'colourful': 'Colourful',
    'creative': 'Creative',
    'oldschool': 'Old School',
    'minimal': 'Minimal',
    'arabic': 'Arabic Art',
    'bar': 'Bar',
    'flipboard': 'Flipboard',
  },
  'rotate': {
    'daily': 'Every day',
    'hourly': 'Every hour',
    'off': 'No change',
  },
  'pick': {
    'daily': 'Daily selection',
    'random': 'Random',
    'manual': 'Choose your own',
  },
  'source': {
    'own': 'Own list',
    'hadeethenc': 'HadeethEnc',
    'both': 'Both',
  },
  'mix': {
    'list': 'Follow the list',
    'alternate': 'Alternate',
    'random': 'Random',
  },
  'changeEvery': {'day': 'One set a day', 'card': 'Every display'},
  'fontSize': {
    'auto': 'Auto by length',
    's': 'Small',
    'm': 'Medium',
    'l': 'Large',
  },
  'speed': {'slow': 'Slow', 'normal': 'Normal', 'fast': 'Fast'},
  'shape': {'round': 'Round', 'square': 'Square'},
  'textSize': {'s': 'Small', 'm': 'Medium', 'l': 'Large'},
  'look': {'theme': 'Follow the theme', 'plain': 'Plain', 'arab': 'Arabic first'},
  'kind': {'surau': 'Musalla', 'masjid': 'Masjid'},
  'method': {
    'auto': 'Auto (by country)',
    'mwl': 'Muslim World League',
    'egyptian': 'Egyptian General Authority',
    'karachi': 'University of Islamic Sciences, Karachi',
    'ummAlQura': 'Umm al-Qura, Makkah',
    'dubai': 'Dubai',
    'qatar': 'Qatar',
    'kuwait': 'Kuwait',
    'moonsighting': 'Moonsighting Committee',
    'singapore': 'Singapore',
    'tehran': 'Tehran',
    'turkey': 'Turkey (Diyanet)',
    'northAmerica': 'North America (ISNA)',
    'jakim': 'JAKIM 18/18',
    'kemenag': 'Kemenag Indonesia 20/18',
    'uoif': 'UOIF France 12/12',
    'morocco': 'Morocco 19/17',
    'algeria': 'Algeria 18/17',
    'russia': 'Russia 16/15',
  },
  'madhab': {'auto': 'Auto (by country)', 'shafi': "Shafi'i", 'hanafi': 'Hanafi'},
  'highLatitude': {
    'auto': 'Auto',
    'middleOfNight': 'Middle of the night',
    'seventhOfNight': 'One seventh of the night',
    'twilightAngle': 'Twilight angle',
  },
  'fit': {'cover': 'Fill the screen', 'contain': 'Fit without cropping'},
  'figure': {'balance': 'Balance', 'month': 'This month', 'lastEntry': 'Last entry'},
  'privacy': {
    'public': 'Public',
    'unlisted': 'Unlisted',
    'private': 'Private',
  },
  'relayFrom': {'box': 'MAXCOM (default)', 'phone': 'Phone directly'},
  'relayVideo': {'copy': 'Copy as is', 'reencode': 'Re-encode'},
  'cacheMaxMb': {'100': '100 MB', '300': '300 MB (default)', '500': '500 MB', '1000': '1 GB'},
  'syncHistoryDays': {'180': '180 days (default)', '365': '365 days'},
  'dirtyCheckSeconds': {
    '60': '1 minute',
    '120': '2 minutes (default)',
    '300': '5 minutes',
    '600': '10 minutes',
    '900': '15 minutes',
  },
  'keepDays': {
    '0': 'Delete at once',
    '1': '1 day',
    '3': '3 days',
    '7': '7 days',
    '30': '30 days',
  },
  'importRoundMinutes': {'0': 'No', '5': '5 minutes', '10': '10 minutes'},
  'replaceGappyLive': {
    'ask': 'Ask first',
    'never': 'Do not replace',
    'always': 'Always replace',
  },
};

/// Label for one choice of an enum setting; the raw value when unknown.
String choiceLabelMs(String name, String value) =>
    choiceLabelsMs[name]?[value] ?? value;

/// The same sentences in English, by setting name.
const Map<String, String> settingHelpEn = {
  'keepOnDevice':
      'When on (the default), the copy on this device is kept for the days set in '
      'Recording clean-up, then deleted. When off, it is deleted as soon as YouTube '
      'confirms it.',
  'relayVideo':
      'For broadcasts from the browser only; a broadcast from the Android app does '
      'not go through MAXCOM. Copy as is uses the least MAXCOM CPU. Re-encode is for '
      'phones that send too high a bit rate.',
  'maxBitrateKbps':
      'Match the upload speed of the musalla internet. Leave at least 30% of the upload '
      'speed for other use. Range 1000 to 8000 kbps. Takes effect from the next '
      'live.',
  'nextLiveOn': 'Shared by all admins: whether the next live goes to YouTube.',
  'autoQuality': 'When the internet is slow the picture drops to 480p so the broadcast does not cut out. It returns automatically when the internet recovers.',
  'cacheMaxMb':
      'The audio download stops when the limit is reached; old audio is not deleted. '
      'One juz is about 40 MB.',
  'segmentMinutes': 'Short files are safer if the phone loses connection.',
  'noVideoSeconds':
      'How long without a picture from the phone before the warning shows in the app.',
  'cloudWakeSeconds':
      'How long MAXCOM waits for the cloud to wake before the YouTube broadcast '
      'carries on without it.',
  'syncHistoryDays':
      'A device that has not synced for longer than this must reload everything.',
  'importGapMinutes':
      'For lectures imported from a timetable that shows no time. Between 5 and 45 minutes. '
      'A time printed on the poster is always used.',
  'importRoundMinutes':
      'The time is rounded up so the gap is never shorter than the setting.',
  'dirtyCheckSeconds':
      'More often means changes from home arrive sooner, but the cloud is woken more often.',
  'fontSize': 'The base text size. Text size in Customise adds a scale on top of it.',
  'textSize': 'The base text size. Text size in Customise adds a scale on top of it.',
  'minutesAfterSolat': 'The longest the zikir shows, counted from its start.',
  'startAfterMinutes': 'The zikir starts this many minutes after the prayer ends. 0 means right after the prayer.',
  'showClock': 'The clock stays at the top of the screen during the zikir.',
  'showStrip': 'The surau name, logo, clock, next prayer time and lecture title are shown over the live video.',
  'showTimeLeft': 'A small count of the time left until the zikir ends.',
  'look': 'Follow the theme uses the look that goes with the theme. Arabic first shows the Arabic text large inside a ring of prayer beads.',
  'lang':
      'The language of the TV screen, not of the app on the phone. Automatic follows location: '
      'Bahasa Melayu in Malaysia, English in other countries.',
};

/// English sentence under each choice.
const Map<String, Map<String, String>> choiceHelpEn = {
  'pick': {
    'daily': 'Reads the Quran in order, up to 3 verses a day, continuing tomorrow.',
    'random': 'One random verse from the whole Quran, changing every day.',
    'manual': 'The verses you choose are shown every day until you change them.',
  },
  'relayFrom': {
    'box': 'The phone sends the picture to MAXCOM at the musalla; MAXCOM streams to YouTube.',
    'phone':
        'The phone streams to YouTube itself, for a weak MAXCOM or a slow '
        'internet connection at the musalla.',
  },
};

/// Headings of the settings list, in English.
const Map<String, String> groupLabelsEn = {
  'solat': 'Prayer',
  'skrin': 'Screen',
  'kandungan': 'Content',
  'quran': 'Quran',
  'audio': 'Audio',
  'live': 'Live broadcast',
  'kewangan': 'Finance',
  'jemaah': 'Congregation',
  'awan': 'Cloud',
  'keselamatan': 'Security',
};

/// The sentence under a feature's switch, in English.
const Map<String, String> featureHelpEn = {
  'finance':
      'Finance data is kept and is not deleted when switched off. Switch it on again '
      'to see the entries and reports.',
  'appLock':
      'When off (the default), MAXCOM opens straight away with the lock of the '
      'registered device: anyone holding that device can get in. Switch it on if a '
      'device is shared, or MAXCOM is opened in a browser on a shared iPad or '
      'computer. When on, each user is asked to set a PIN at the next opening; a '
      'fingerprint can be used on Android.',
};
