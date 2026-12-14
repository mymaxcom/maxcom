// The external camera form and the live screen's words (plan 4.2 to 4.7, task C2)
// in the three languages of the app: each function takes the app language and
// answers BM, English or Arabic from one line, so a language can never be left
// out. BM is word for word what the box-side wording tests expect. Product names
// stay Latin (MAXCOM, YouTube, iPad, RTSP, ONVIF, H.264). Digits stay 0-9. No
// dashes or arrows (labels_test checks this file's text).

import '../app/app_lang.dart';
import '../l10n/s_lookup.dart';

String _t(AppLang l, String ms, String en, String ar) => switch (l) {
      AppLang.ms => ms,
      AppLang.en => en,
      AppLang.ar => ar,
    };

// ---- Kamera luaran: the form (plan 4.2, 4.3, mockups 07 to 16) ----

String cameraUseTitle(AppLang l) => sFor(l).cameraUseTitle;
String cameraUseOn(AppLang l) => sFor(l).cameraUseOn;
String cameraUseOff(AppLang l) => sFor(l).cameraUseOff;












String cameraUrlLabel(AppLang l) => sFor(l).cameraUrlLabel;
String cameraUrlHint(AppLang l) => 'rtsp://10.168.1.50:554/stream1';
String cameraUrlHelp(AppLang l) => sFor(l).cameraUrlHelp;

String cameraDiscover(AppLang l) => sFor(l).cameraDiscover;
String cameraDiscoverTitle(AppLang l) => sFor(l).cameraDiscoverTitle;
String cameraDiscoverSearching(AppLang l) => sFor(l).cameraDiscoverSearching;
String cameraDiscoverHelp(AppLang l) => sFor(l).cameraDiscoverHelp;
String cameraDiscoverNone(AppLang l) => sFor(l).cameraDiscoverNone;
String cameraDiscoverNoneHelp(AppLang l) => sFor(l).cameraDiscoverNoneHelp;
String cameraDiscoverAgain(AppLang l) => sFor(l).cameraDiscoverAgain;
String cameraDiscoverClose(AppLang l) => sFor(l).cameraDiscoverClose;
String cameraDiscoverNoName(AppLang l) => sFor(l).cameraDiscoverNoName;
String cameraLoginTitle(AppLang l) => sFor(l).cameraLoginTitle;
String cameraLoginHelp(AppLang l) => sFor(l).cameraLoginHelp;
String cameraLoginFill(AppLang l) => sFor(l).cameraLoginFill;
String cameraLoginBack(AppLang l) => sFor(l).cameraLoginBack;
String cameraLoginFilling(AppLang l) => sFor(l).cameraLoginFilling;


String cameraUserLabel(AppLang l) => sFor(l).cameraUserLabel;
String cameraOptional(AppLang l) => sFor(l).cameraOptional;

String cameraPassLabel(AppLang l) => sFor(l).cameraPassLabel;
String cameraPassAgain(AppLang l) => sFor(l).cameraPassAgain;
String cameraUserMissing(AppLang l) => sFor(l).cameraUserMissing;
String externalMixFailedMessage(AppLang l) => sFor(l).externalMixFailedMessage;


String cameraPassShow(AppLang l) => sFor(l).cameraPassShow;
String cameraPassHide(AppLang l) => sFor(l).cameraPassHide;

String cameraPassHelpKept(AppLang l) => sFor(l).cameraPassHelpKept;
String cameraPassHelpNew(AppLang l) => sFor(l).cameraPassHelpNew;





String cameraAudioHas(AppLang l, String codec) => codec.isEmpty
    ? _t(l, 'Ada', 'Yes', 'نعم')
    : _t(l, 'Ada, $codec', 'Yes, $codec', 'نعم، $codec');


String cameraTest(AppLang l) => sFor(l).cameraTest;

String cameraTestRunning(AppLang l) => sFor(l).cameraTestRunning;
String cameraTestRunningDetail(AppLang l, String host) => sFor(l).cameraTestRunningDetail(host);
String cameraTestOk(AppLang l) => sFor(l).cameraTestOk;
String cameraTestUnreachable(AppLang l) => sFor(l).cameraTestUnreachable;
String cameraTestUnreachableDetail(AppLang l, String host) => sFor(l).cameraTestUnreachableDetail(host);
String cameraTestLogin(AppLang l) => sFor(l).cameraTestLogin;
String cameraTestLoginDetail(AppLang l) => sFor(l).cameraTestLoginDetail;
String cameraTestPath(AppLang l) => sFor(l).cameraTestPath;
String cameraTestPathDetail(AppLang l) => sFor(l).cameraTestPathDetail;
String cameraTestCodec(AppLang l) => sFor(l).cameraTestCodec;
String cameraTestCodecDetail(AppLang l) => sFor(l).cameraTestCodecDetail;
String cameraTestNeedUrl(AppLang l) => sFor(l).cameraTestNeedUrl;
String cameraTestOther(AppLang l) => sFor(l).cameraTestOther;
String cameraTestBoxAway(AppLang l) => sFor(l).cameraTestBoxAway;





String cameraTransportHelp(AppLang l) => sFor(l).cameraTransportHelp;
String cameraBrightnessHelp(AppLang l) => sFor(l).cameraBrightnessHelp;

/// The camera routes live only on the box (the sealed login is there): over the cloud, or on a 404, this is shown.
String cameraAtSurauOnly(AppLang l) => _t(
      l,
      'Tetapan kamera hanya boleh dibuat di surau. Sambung telefon ke Wi-Fi surau, kemudian buka halaman ini semula. Di sini anda boleh masukkan alamat RTSP kamera atau guna ${cameraDiscover(l)} (ONVIF).',
      "Camera settings can only be made at the musalla. Connect the phone to the musalla Wi-Fi, then open this page again. There you can enter the camera's RTSP address or use ${cameraDiscover(l)} (ONVIF).",
      'يمكن ضبط إعدادات الكاميرا في المصلى فقط. صِل الهاتف بشبكة Wi-Fi الخاصة بالمصلى، ثم افتح هذه الصفحة مرة أخرى. هناك يمكنك إدخال عنوان RTSP للكاميرا أو استخدام «${cameraDiscover(l)}» (ONVIF).',
    );


/// Over the cloud: the test needs the box next to the camera.
String cameraTestSurauOnly(AppLang l) => sFor(l).cameraTestSurauOnly;
/// Over the cloud with no box linked to it: there is nobody to send the setting to.
String cameraCloudNoBox(AppLang l) => sFor(l).cameraCloudNoBox;
/// The box looked at a change sent through the cloud and did not use it: a fixed code in, the person's words out.
String cameraCloudRefused(AppLang l, String? code) => switch (code) {
      'bad_address' => _t(
          l,
          'MAXCOM tidak menerima alamat itu. Gunakan alamat rtsp:// dengan alamat IPv4 persendirian di rangkaian surau.',
          'MAXCOM did not accept that address. Use an rtsp:// address with a private IPv4 address on the musalla network.',
          'لم يقبل MAXCOM هذا العنوان. استخدم عنوان rtsp:// بعنوان IPv4 خاص في شبكة المصلى.',
        ),
      'bad_login' => _t(
          l,
          'MAXCOM tidak menerima nama pengguna atau kata laluan itu. Semak aksara yang digunakan.',
          'MAXCOM did not accept that user name or password. Check the characters used.',
          'لم يقبل MAXCOM اسم المستخدم أو كلمة المرور. تحقق من الأحرف المستخدمة.',
        ),
      'password_again' => cameraPassAgain(l),
      'unsigned' => cameraCloudUnsigned(l),
      _ => _t(
          l,
          'MAXCOM tidak dapat menggunakan tetapan itu. Cuba hantar semula.',
          'MAXCOM could not use that setting. Try sending it again.',
          'تعذّر على MAXCOM استخدام هذا الإعداد. حاول إرساله مرة أخرى.',
        ),
    };
/// The box refused a relayed change that this phone's signature did not prove (code `unsigned`), or this phone has no
/// device key to sign one. The box gives one code for every reason (a removed phone, a lost role, an old app), so the
/// text names none of them.
String cameraCloudUnsigned(AppLang l) => sFor(l).cameraCloudUnsigned;
String cameraLoadFailed(AppLang l) => sFor(l).cameraLoadFailed;



// ---- Siaran langsung: before the live (plan 4.4) and health messages (4.7), for the live screen ----

String liveSourceVideoTitle(AppLang l) => sFor(l).liveSourceVideoTitle;
String liveSourcePhoneCamera(AppLang l) => sFor(l).liveSourcePhoneCamera;
String liveSourceIpadCamera(AppLang l) => sFor(l).liveSourceIpadCamera;
String liveSourceExternalCamera(AppLang l) => sFor(l).liveSourceExternalCamera;


String liveAudioTitle(AppLang l) => sFor(l).liveAudioTitle;
String liveAudioCameraRow(AppLang l) => sFor(l).liveAudioCameraRow;
String liveAudioPhoneMicRow(AppLang l) => sFor(l).liveAudioPhoneMicRow;
String liveAudioIpadMicRow(AppLang l) => sFor(l).liveAudioIpadMicRow;
String liveAudioPhoneMicShort(AppLang l) => sFor(l).liveAudioPhoneMicShort;
String liveAudioIpadMicShort(AppLang l) => sFor(l).liveAudioIpadMicShort;
String liveAudioBoxInputRow(AppLang l) => sFor(l).liveAudioBoxInputRow;


String liveAudioVolume(AppLang l) => sFor(l).liveAudioVolume;
String liveAudioBoxInputMissing(AppLang l) => sFor(l).liveAudioBoxInputMissing;
String liveAudioCameraNone(AppLang l) => sFor(l).liveAudioCameraNone;




String liveAudioPhoneNearSpeaker(AppLang l) => sFor(l).liveAudioPhoneNearSpeaker;

String liveAudioCameraVolumeHint(AppLang l) => sFor(l).liveAudioCameraVolumeHint;
String liveAudioAllMuted(AppLang l) => sFor(l).liveAudioAllMuted;
String liveAudioBoxInputInPhoneLive(AppLang l) => sFor(l).liveAudioBoxInputInPhoneLive;
String liveAudioNoCameraNoneAdded(AppLang l) => sFor(l).liveAudioNoCameraNoneAdded;





String liveAudioSourceLostAudible(AppLang l, String source) => sFor(l).liveAudioSourceLostAudible(source);
String liveAudioSourceLostMuted(AppLang l, String source) => sFor(l).liveAudioSourceLostMuted(source);

/// Two or more source names in one sentence: `A dan B`.
String liveAudioJoin(AppLang l, List<String> names) => names.join(_t(l, ' dan ', ' and ', ' و'));

// ---- Siaran langsung: the screen's rows, chips, sections and sheets (task C2) ----

String liveSourceSwitchFailed(AppLang l) => sFor(l).liveSourceSwitchFailed;
String liveSoundChangeFailed(AppLang l) => sFor(l).liveSoundChangeFailed;
String liveCameraSourceFailed(AppLang l) => sFor(l).liveCameraSourceFailed;
String liveAudioStatusReceived(AppLang l) => sFor(l).liveAudioStatusReceived;
String liveMicNewToast(AppLang l, String name) => sFor(l).liveMicNewToast(name);
String liveMicUnplugged(AppLang l, String name) => sFor(l).liveMicUnplugged(name);
/// The system gave no product name: the microphone is named by its kind, in the app language (F12).
String liveMicBuiltinName(AppLang l) => sFor(l).liveMicBuiltinName;
String liveMicExternalName(AppLang l) => sFor(l).liveMicExternalName;
String liveMicUnavailable(AppLang l, String name) => sFor(l).liveMicUnavailable(name);
String liveMicTrrsHint(AppLang l) => sFor(l).liveMicTrrsHint;
String liveMicUndo(AppLang l) => sFor(l).liveMicUndo;

// ---- Phone inputs as rows, the loudness lift, Bluetooth (2026.11.15, lane P1) ----

/// The per-source switch that raises quiet speech to a comfortable level.
String liveAudioLift(AppLang l) => sFor(l).liveAudioLift;
String liveAudioInputUse(AppLang l) => sFor(l).liveAudioInputUse;
String liveAudioStatusOff(AppLang l) => sFor(l).liveAudioStatusOff;
String liveAudioInputGone(AppLang l) => sFor(l).liveAudioInputGone;
String liveAudioOnePhoneInput(AppLang l) => sFor(l).liveAudioOnePhoneInput;
String liveAudioBluetoothQuality(AppLang l) => sFor(l).liveAudioBluetoothQuality;
String liveAudioBluetoothDenied(AppLang l) => sFor(l).liveAudioBluetoothDenied;
String liveMicBluetoothName(AppLang l) => sFor(l).liveMicBluetoothName;
String liveAudioMuteSource(AppLang l) => sFor(l).liveAudioMuteSource;
String liveAudioUnmuteSource(AppLang l) => sFor(l).liveAudioUnmuteSource;
String liveAudioStatusReady(AppLang l) => sFor(l).liveAudioStatusReady;
String liveCameraUnreachableShort(AppLang l) => sFor(l).liveCameraUnreachableShort;
String liveAudioStatusCameraLost(AppLang l) => sFor(l).liveAudioStatusCameraLost;
String liveAudioStatusCameraBack(AppLang l) => sFor(l).liveAudioStatusCameraBack;
String liveAudioStatusMuted(AppLang l) => sFor(l).liveAudioStatusMuted;


String liveAudioStatusBoxSignal(AppLang l) => sFor(l).liveAudioStatusBoxSignal;

String liveAudioOffsetChip(AppLang l, int ms) => sFor(l).liveAudioOffsetChip(ms);
String liveAudioStatusAlone(AppLang l) => sFor(l).liveAudioStatusAlone;
String liveAudioStatusMicLost(AppLang l) => sFor(l).liveAudioStatusMicLost;









String liveAudioAllMutedBody(AppLang l) => sFor(l).liveAudioAllMutedBody;


String liveBoxLateNote(AppLang l) => sFor(l).liveBoxLateNote;
String liveBoxPullNote(AppLang l, String cameraName) => sFor(l).liveBoxPullNote(cameraName);
String livePhonePullNote(AppLang l, String cameraName, {required bool mic}) => _t(
      l,
      'Telefon ini menarik gambar dan bunyi dari $cameraName dan menghantar siaran ke MAXCOM. ${mic ? liveAudioPhoneNearSpeaker(l) : 'Kekalkan skrin terbuka.'}',
      'This phone pulls the picture and sound from $cameraName and sends the broadcast to MAXCOM. ${mic ? liveAudioPhoneNearSpeaker(l) : 'Keep the screen on.'}',
      'يسحب هذا الهاتف الصورة والصوت من $cameraName ويرسل البث إلى MAXCOM. ${mic ? liveAudioPhoneNearSpeaker(l) : 'أبقِ الشاشة مفتوحة.'}',
    );
String liveAudioSummaryMuted(AppLang l) => sFor(l).liveAudioSummaryMuted;
String liveAudioSummaryCamera(AppLang l) => sFor(l).liveAudioSummaryCamera;
String liveAudioSummaryNoCameraAudio(AppLang l) => sFor(l).liveAudioSummaryNoCameraAudio;



String liveAudioSummaryNone(AppLang l) => sFor(l).liveAudioSummaryNone;
String liveAudioMute(AppLang l) => sFor(l).liveAudioMute;
String liveAudioUnmute(AppLang l) => sFor(l).liveAudioUnmute;






String liveAudioMicHint(AppLang l, bool ipad) => _t(
      l,
      '${ipad ? 'Mikrofon iPad' : 'Mikrofon telefon'} atau mikrofon luaran yang dipasang padanya.',
      '${ipad ? 'The iPad microphone' : 'The phone microphone'} or an external microphone plugged into it.',
      '${ipad ? 'ميكروفون iPad' : 'ميكروفون الهاتف'} أو ميكروفون خارجي موصول به.',
    );

String liveAudioOffsetValue(AppLang l, int ms) => '+$ms ms';

/// The summary of the fold "Ke mana siaran pergi": the destinations that are chosen, joined with ", " and the first
/// letter capital ("TV surau, YouTube, rakaman di telefon ini"). [recording] is true only when a recording is
/// available AND chosen; an unavailable recording is told apart by [liveSectionOutputsNoRecording].
String liveSectionOutputsSummary(
  AppLang l, {
  required bool screen,
  required bool youtube,
  required bool recording,
  required bool ipad,
}) {
  final parts = <String>[
    if (screen) _t(l, 'TV surau', 'Musalla TV', 'تلفاز المصلى'),
    if (youtube) 'YouTube',
    if (recording)
      ipad
          ? _t(l, 'rakaman di iPad ini', 'recording on this iPad', 'التسجيل على هذا الـ iPad')
          : _t(l, 'rakaman di telefon ini', 'recording on this phone', 'التسجيل على هذا الهاتف'),
  ];
  if (parts.isEmpty) return _t(l, 'Tiada destinasi dipilih', 'No destination chosen', 'لم تُختر أي وجهة');
  final joined = parts.join(l == AppLang.ar ? '، ' : ', ');
  return l == AppLang.ar ? joined : joined[0].toUpperCase() + joined.substring(1);
}

/// The second line of that summary when this device cannot record (the MAXCOM Kiosk Box takes the video).
String liveSectionOutputsNoRecording(AppLang l) => sFor(l).liveSectionOutputsNoRecording;
String liveSectionSettings(AppLang l) => sFor(l).liveSectionSettings;
/// Konfigurasi's one pointer row (and its search hit): the four live features moved to the Siaran langsung page.
String liveSettingsMovedRow(AppLang l) => sFor(l).liveSettingsMovedRow;
String liveSettingsMovedHint(AppLang l) => sFor(l).liveSettingsMovedHint;
/// Words that find the pointer row besides the feature names and hints.
const List<String> liveSettingsMovedWords = [
  'kamera', 'camera', 'rtsp', 'onvif', 'youtube', 'rakaman', 'recording', 'siaran', 'live', 'cctv', 'ip cam',
  'البث', 'كاميرا', 'الكاميرا', 'تسجيل', 'يوتيوب',
];
String liveSectionSettingsSummary(AppLang l, bool cameraOn) => _t(
      l,
      'Kamera luaran ${cameraOn ? 'ditawarkan' : 'tidak ditawarkan'}, TV surau, YouTube, rakaman',
      'External camera ${cameraOn ? 'offered' : 'not offered'}, musalla TV, YouTube, recording',
      'الكاميرا الخارجية ${cameraOn ? 'معروضة كخيار' : 'غير معروضة'}، تلفاز المصلى، YouTube، التسجيل',
    );
String liveSettingsCameraRow(AppLang l) => sFor(l).liveSettingsCameraRow;
String liveSettingsKioskRow(AppLang l) => sFor(l).liveSettingsKioskRow;
/// The page of the microphone and the loudness lift behind the gear (the live screen's old "Audio" extras).
String liveSettingsAudioRow(AppLang l) => sFor(l).liveSettingsAudioRow;
String liveSettingsAudioHint(AppLang l) => sFor(l).liveSettingsAudioHint;
String liveAudioSetupMicTitle(AppLang l) => sFor(l).liveAudioSetupMicTitle;
String liveAudioSetupNoMic(AppLang l) => sFor(l).liveAudioSetupNoMic;
String liveAudioSetupLiftHelp(AppLang l) => sFor(l).liveAudioSetupLiftHelp;
/// The line under the entries of the live settings page: who a change reaches.
String liveSetupAllAdmins(AppLang l) => sFor(l).liveSetupAllAdmins;
String liveSettingsKioskHint(AppLang l) => sFor(l).liveSettingsKioskHint;
String liveSettingsYoutubeRow(AppLang l) => sFor(l).liveSettingsYoutubeRow;
String liveSettingsYoutubeHint(AppLang l) => sFor(l).liveSettingsYoutubeHint;
String liveSettingsRecordingRow(AppLang l) => sFor(l).liveSettingsRecordingRow;
String liveSettingsRecordingHint(AppLang l) => sFor(l).liveSettingsRecordingHint;
String liveSettingsCameraOn(AppLang l) => sFor(l).liveSettingsCameraOn;
/// The short forms, for a summary line that also says other things.
String liveSettingsCameraShort(AppLang l, bool on) => on
    ? _t(l, 'ditawarkan', 'offered', 'معروضة')
    : _t(l, 'tidak ditawarkan', 'not offered', 'غير معروضة');
String liveSettingsCameraOff(AppLang l) => sFor(l).liveSettingsCameraOff;

String liveSourcesRemembered(AppLang l) => sFor(l).liveSourcesRemembered;
String liveSourcePhoneCameraHint(AppLang l) => sFor(l).liveSourcePhoneCameraHint;
String liveSourceIpadCameraHint(AppLang l) => sFor(l).liveSourceIpadCameraHint;
String liveSourceExternalHint(AppLang l) => sFor(l).liveSourceExternalHint;
String liveSourceExternalOffTitle(AppLang l) => sFor(l).liveSourceExternalOffTitle;
String liveSourceExternalOffBody(AppLang l, String name) => sFor(l).liveSourceExternalOffBody(name);
String liveSourceOpenCamera(AppLang l) => sFor(l).liveSourceOpenCamera;
String liveSourceCameraUnreachableNote(AppLang l, String name) => sFor(l).liveSourceCameraUnreachableNote(name);
String liveSourceCameraReady(AppLang l) => sFor(l).liveSourceCameraReady;
String liveSourceCameraUnreachable(AppLang l) => sFor(l).liveSourceCameraUnreachable;
String liveSourceCameraUntested(AppLang l) => sFor(l).liveSourceCameraUntested;


/// The chip over the preview: the name of the one sound on air.
/// It is the full name the audio rows use for the same source, never a third name.
String liveSoundChipName(AppLang l, String id, {required String micName}) => switch (id) {
      'boxInput' => liveAudioBoxInputRow(l),
      'camera' => liveAudioCameraRow(l),
      _ => micName,
    };
String liveNoSound(AppLang l) => sFor(l).liveNoSound;



String liveCameraLostTitle(AppLang l) => sFor(l).liveCameraLostTitle;

String liveSwitchToPhone(AppLang l) => sFor(l).liveSwitchToPhone;
String liveSwitchToPhoneHint(AppLang l) => sFor(l).liveSwitchToPhoneHint;
String liveSwitchToIpad(AppLang l) => sFor(l).liveSwitchToIpad;
String liveSwitchToExternal(AppLang l) => sFor(l).liveSwitchToExternal;
String liveEmergencyStop(AppLang l) => sFor(l).liveEmergencyStop;
String liveEmergencyTitle(AppLang l, String starter) => sFor(l).liveEmergencyTitle(starter);
String liveEmergencyBody(AppLang l, String starter) => sFor(l).liveEmergencyBody(starter);
String liveOtherDeviceTitle(AppLang l, String starter) => sFor(l).liveOtherDeviceTitle(starter);
String liveOtherDeviceBody(AppLang l) => sFor(l).liveOtherDeviceBody;
String liveOnlyStarterStops(AppLang l, String starter) => sFor(l).liveOnlyStarterStops(starter);


String liveAudioUseOnlyNote(AppLang l) => sFor(l).liveAudioUseOnlyNote;
/// "N minute(s)" in English: one for 1, the plural otherwise (the count is a number placeholder).
String _minutesEn(int n) => n == 1 ? '1 minute' : '$n minutes';

/// "N minute(s)" in Arabic by number: 1 singular, 2 dual, 3 to 10 plural, 11 and up singular accusative.
String _minutesAr(int n) {
  if (n == 1) return 'دقيقة واحدة';
  if (n == 2) return 'دقيقتين';
  if (n >= 3 && n <= 10) return '$n دقائق';
  return '$n دقيقة';
}
String liveCameraLostSeconds(AppLang l, String name, int minutes) => _t(
      l,
      '$name tidak dapat dihubungi selama $minutes minit',
      '$name has been unreachable for ${_minutesEn(minutes)}',
      'تعذّر الوصول إلى $name منذ ${_minutesAr(minutes)}',
    );
String liveCameraReconnectBody(AppLang l, {required bool mic, required String source}) => _t(
      l,
      'TV surau dan YouTube memaparkan gambar terakhir${mic ? ' dengan bunyi $source' : ''}. Bunyi kamera terputus bersama gambarnya. Telefon ini sedang menyambung semula; tiada tindakan diperlukan.',
      'The musalla TV and YouTube show the last picture${mic ? ' with the sound of $source' : ''}. The camera sound is cut off together with its picture. This phone is reconnecting; no action is needed.',
      'يعرض تلفاز المصلى وYouTube آخر صورة${mic ? ' مع صوت $source' : ''}. انقطع صوت الكاميرا مع صورتها. يعيد هذا الهاتف الاتصال؛ ولا حاجة إلى أي إجراء.',
    );
String liveCameraLostBody(AppLang l, {required bool mic, required String source, required int minutesLeft}) => _t(
      l,
      'Penonton melihat gambar terakhir dan "Siaran akan bersambung sebentar lagi". ${mic ? 'Bunyi $source diteruskan.' : 'Siaran tiada bunyi sehingga kamera kembali.'} Siaran berhenti sendiri dalam $minutesLeft minit jika kamera tidak kembali. Semak kuasa dan Wi-Fi kamera, atau tukar ke kamera telefon.',
      'Viewers see the last picture and "The broadcast will resume shortly". ${mic ? 'The sound of $source continues.' : 'The broadcast has no sound until the camera is back.'} The broadcast stops by itself in ${_minutesEn(minutesLeft)} if the camera does not come back. Check the camera power and Wi-Fi, or switch to the phone camera.',
      'يرى المشاهدون آخر صورة وعبارة «سيُستأنف البث بعد قليل». ${mic ? 'يستمر صوت $source.' : 'لا يوجد صوت في البث حتى تعود الكاميرا.'} يتوقف البث من تلقاء نفسه خلال ${_minutesAr(minutesLeft)} إذا لم تعد الكاميرا. تحقق من كهرباء الكاميرا وشبكة Wi-Fi، أو بدّل إلى كاميرا الهاتف.',
    );
String liveCameraBackTitle(AppLang l, String name) => sFor(l).liveCameraBackTitle(name);
String liveCameraBackBody(AppLang l, String source) => sFor(l).liveCameraBackBody(source);

// ---- the sources card during a live (were hardcoded BM in the screen, G7) ----

String liveCamLinkLost(AppLang l) => sFor(l).liveCamLinkLost;
String liveCamLinkReconnecting(AppLang l) => sFor(l).liveCamLinkReconnecting;
String liveCamLinkBack(AppLang l) => sFor(l).liveCamLinkBack;
String liveCamLinkReceived(AppLang l) => sFor(l).liveCamLinkReceived;
String liveCamPulledByBox(AppLang l) => sFor(l).liveCamPulledByBox;
String liveCamLastPicture(AppLang l) => sFor(l).liveCamLastPicture;

// ---- Kawalan kamera: when the camera was last checked (2026.12.1 b2) ----

const List<String> _monthsMs = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
const List<String> _monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const List<String> _monthsAr = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

/// The clock as the person reads it: 12 hours, no leading zero on the hour, with the day-part word of the language
/// (BM pg / tgh / ptg / mlm, English am / pm, Arabic ص / م). Digits stay 0-9.
String cameraClock(AppLang l, DateTime t) {
  final h = t.hour % 12 == 0 ? 12 : t.hour % 12;
  final m = t.minute.toString().padLeft(2, '0');
  final part = switch (l) {
    AppLang.ms => t.hour < 12 ? 'pg' : (t.hour < 14 ? 'tgh' : (t.hour < 19 ? 'ptg' : 'mlm')),
    AppLang.en => t.hour < 12 ? 'am' : 'pm',
    AppLang.ar => t.hour < 12 ? 'ص' : 'م',
  };
  return '$h:$m $part';
}

/// "Disemak 9:42 pg" for a check made today, "Disemak 8 Dis, 9:42 pg" for another day. [now] is passed for tests.
String cameraCheckedLabel(AppLang l, DateTime at, DateTime now) {
  final a = at.toLocal();
  final n = now.toLocal();
  final clock = cameraClock(l, a);
  final today = a.year == n.year && a.month == n.month && a.day == n.day;
  final month = switch (l) {
    AppLang.ms => _monthsMs[a.month - 1],
    AppLang.en => _monthsEn[a.month - 1],
    AppLang.ar => _monthsAr[a.month - 1],
  };
  return today
      ? _t(l, 'Disemak $clock', 'Checked $clock', 'فُحصت الساعة $clock')
      : _t(l, 'Disemak ${a.day} $month, $clock', 'Checked ${a.day} $month, $clock', 'فُحصت ${a.day} $month، $clock');
}

/// The word of a control protocol, as the small chip shows it (Latin in every language).
String cameraProtocolWord(String protocol) => switch (protocol) {
      'http' => 'HTTP',
      'visca' => 'VISCA',
      'onvif' => 'ONVIF',
      'osc' => 'OSC',
      _ => protocol.toUpperCase(),
    };

// ---- the sound against the picture, two buttons (package N6): no number is asked or shown ----

String liveLipSyncTitle(AppLang l) => sFor(l).liveLipSyncTitle;
String liveLipSyncHelp(AppLang l) => sFor(l).liveLipSyncHelp;
String liveLipSyncEarly(AppLang l) => sFor(l).liveLipSyncEarly;
String liveLipSyncLate(AppLang l) => sFor(l).liveLipSyncLate;
