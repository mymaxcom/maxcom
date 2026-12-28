import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 's_ar.dart';
import 's_en.dart';
import 's_ms.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of S
/// returned by `S.of(context)`.
///
/// Applications need to include `S.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'generated/s.dart';
///
/// return MaterialApp(
///   localizationsDelegates: S.localizationsDelegates,
///   supportedLocales: S.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the S.supportedLocales
/// property.
abstract class S {
  S(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static S of(BuildContext context) {
    return Localizations.of<S>(context, S)!;
  }

  static const LocalizationsDelegate<S> delegate = _SDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('en'),
    Locale('ms'),
  ];

  /// No description provided for @appTitle.
  ///
  /// In ms, this message translates to:
  /// **'MAX Admin Client'**
  String get appTitle;

  /// No description provided for @actionSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan perubahan'**
  String get actionSave;

  /// No description provided for @actionCancel.
  ///
  /// In ms, this message translates to:
  /// **'Batal'**
  String get actionCancel;

  /// No description provided for @actionBack.
  ///
  /// In ms, this message translates to:
  /// **'Kembali'**
  String get actionBack;

  /// No description provided for @actionRetry.
  ///
  /// In ms, this message translates to:
  /// **'Cuba lagi'**
  String get actionRetry;

  /// No description provided for @actionDelete.
  ///
  /// In ms, this message translates to:
  /// **'Padam'**
  String get actionDelete;

  /// No description provided for @actionClose.
  ///
  /// In ms, this message translates to:
  /// **'Tutup'**
  String get actionClose;

  /// No description provided for @actionContinue.
  ///
  /// In ms, this message translates to:
  /// **'Teruskan'**
  String get actionContinue;

  /// No description provided for @actionAdd.
  ///
  /// In ms, this message translates to:
  /// **'Tambah'**
  String get actionAdd;

  /// No description provided for @actionEdit.
  ///
  /// In ms, this message translates to:
  /// **'Sunting'**
  String get actionEdit;

  /// No description provided for @actionUpload.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik'**
  String get actionUpload;

  /// No description provided for @actionDownload.
  ///
  /// In ms, this message translates to:
  /// **'Muat turun'**
  String get actionDownload;

  /// No description provided for @actionLogout.
  ///
  /// In ms, this message translates to:
  /// **'Log keluar'**
  String get actionLogout;

  /// No description provided for @actionEnrolAgain.
  ///
  /// In ms, this message translates to:
  /// **'Daftar semula'**
  String get actionEnrolAgain;

  /// No description provided for @savedToast.
  ///
  /// In ms, this message translates to:
  /// **'Perubahan disimpan'**
  String get savedToast;

  /// No description provided for @navDashboard.
  ///
  /// In ms, this message translates to:
  /// **'Papan pemuka'**
  String get navDashboard;

  /// No description provided for @navSettings.
  ///
  /// In ms, this message translates to:
  /// **'Konfigurasi'**
  String get navSettings;

  /// No description provided for @navContent.
  ///
  /// In ms, this message translates to:
  /// **'Kandungan'**
  String get navContent;

  /// No description provided for @navPreview.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton'**
  String get navPreview;

  /// No description provided for @navIslamic.
  ///
  /// In ms, this message translates to:
  /// **'Kandungan Islamik'**
  String get navIslamic;

  /// No description provided for @navPrayerData.
  ///
  /// In ms, this message translates to:
  /// **'Waktu solat'**
  String get navPrayerData;

  /// No description provided for @navUsers.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna'**
  String get navUsers;

  /// No description provided for @navDevices.
  ///
  /// In ms, this message translates to:
  /// **'Peranti'**
  String get navDevices;

  /// No description provided for @navPairing.
  ///
  /// In ms, this message translates to:
  /// **'Padanan skrin TV'**
  String get navPairing;

  /// No description provided for @navAudit.
  ///
  /// In ms, this message translates to:
  /// **'Log perubahan'**
  String get navAudit;

  /// No description provided for @navFinance.
  ///
  /// In ms, this message translates to:
  /// **'Kewangan'**
  String get navFinance;

  /// No description provided for @navLive.
  ///
  /// In ms, this message translates to:
  /// **'Siaran langsung'**
  String get navLive;

  /// No description provided for @navJemaah.
  ///
  /// In ms, this message translates to:
  /// **'Jemaah'**
  String get navJemaah;

  /// No description provided for @navThisDevice.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini'**
  String get navThisDevice;

  /// No description provided for @navMore.
  ///
  /// In ms, this message translates to:
  /// **'Lagi'**
  String get navMore;

  /// No description provided for @dashboardTitle.
  ///
  /// In ms, this message translates to:
  /// **'Papan pemuka'**
  String get dashboardTitle;

  /// No description provided for @settingsTitle.
  ///
  /// In ms, this message translates to:
  /// **'Konfigurasi'**
  String get settingsTitle;

  /// No description provided for @enrolTitle.
  ///
  /// In ms, this message translates to:
  /// **'Daftar peranti ini'**
  String get enrolTitle;

  /// No description provided for @unlockTitle.
  ///
  /// In ms, this message translates to:
  /// **'Buka kunci'**
  String get unlockTitle;

  /// No description provided for @previewRibbon.
  ///
  /// In ms, this message translates to:
  /// **'PRATONTON'**
  String get previewRibbon;

  /// No description provided for @enrolScanHint.
  ///
  /// In ms, this message translates to:
  /// **'Imbas kod QR yang ditunjukkan oleh pentadbir'**
  String get enrolScanHint;

  /// No description provided for @enrolManualHint.
  ///
  /// In ms, this message translates to:
  /// **'Atau tampal kod pendaftaran di sini'**
  String get enrolManualHint;

  /// No description provided for @enrolPinHaveOne.
  ///
  /// In ms, this message translates to:
  /// **'Saya sudah ada PIN'**
  String get enrolPinHaveOne;

  /// No description provided for @enrolPinCreate.
  ///
  /// In ms, this message translates to:
  /// **'Cipta PIN baharu'**
  String get enrolPinCreate;

  /// No description provided for @pinLabel.
  ///
  /// In ms, this message translates to:
  /// **'PIN'**
  String get pinLabel;

  /// No description provided for @pinHint.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan PIN'**
  String get pinHint;

  /// No description provided for @pinConfirmHint.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan PIN sekali lagi'**
  String get pinConfirmHint;

  /// No description provided for @pinMismatch.
  ///
  /// In ms, this message translates to:
  /// **'PIN tidak sepadan'**
  String get pinMismatch;

  /// No description provided for @biometricUse.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan cap jari'**
  String get biometricUse;

  /// No description provided for @unlockButton.
  ///
  /// In ms, this message translates to:
  /// **'Buka kunci'**
  String get unlockButton;

  /// No description provided for @errorForbidden.
  ///
  /// In ms, this message translates to:
  /// **'Tiada kebenaran untuk tindakan ini'**
  String get errorForbidden;

  /// No description provided for @errorBoxUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat menghubungi MAXCOM'**
  String get errorBoxUnreachable;

  /// No description provided for @errorDeviceRevoked.
  ///
  /// In ms, this message translates to:
  /// **'Peranti telah dibatalkan'**
  String get errorDeviceRevoked;

  /// No description provided for @errorCaMismatch.
  ///
  /// In ms, this message translates to:
  /// **'Sijil akar tidak sepadan'**
  String get errorCaMismatch;

  /// No description provided for @errorDeviceKeyMissing.
  ///
  /// In ms, this message translates to:
  /// **'Kunci peranti tiada'**
  String get errorDeviceKeyMissing;

  /// No description provided for @errorSessionExpired.
  ///
  /// In ms, this message translates to:
  /// **'Sesi telah tamat. Buka kunci semula.'**
  String get errorSessionExpired;

  /// No description provided for @errorUnknown.
  ///
  /// In ms, this message translates to:
  /// **'Sesuatu tidak kena. Cuba lagi.'**
  String get errorUnknown;

  /// No description provided for @offlineBanner.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat dihubungi. Menunjukkan data terakhir.'**
  String get offlineBanner;

  /// No description provided for @offlineWriteRefused.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat dihubungi. Cuba lagi di surau.'**
  String get offlineWriteRefused;

  /// No description provided for @loading.
  ///
  /// In ms, this message translates to:
  /// **'Memuatkan'**
  String get loading;

  /// No description provided for @emptyList.
  ///
  /// In ms, this message translates to:
  /// **'Tiada rekod lagi'**
  String get emptyList;

  /// No description provided for @readOnlyHint.
  ///
  /// In ms, this message translates to:
  /// **'Paparan sahaja'**
  String get readOnlyHint;

  /// No description provided for @featureOn.
  ///
  /// In ms, this message translates to:
  /// **'Hidup'**
  String get featureOn;

  /// No description provided for @featureOff.
  ///
  /// In ms, this message translates to:
  /// **'Mati'**
  String get featureOff;

  /// No description provided for @featureLocked.
  ///
  /// In ms, this message translates to:
  /// **'Sentiasa hidup'**
  String get featureLocked;

  /// No description provided for @deviceLockAlwaysOn.
  ///
  /// In ms, this message translates to:
  /// **'Kunci di peranti ini'**
  String get deviceLockAlwaysOn;

  /// No description provided for @roleSuperadmin.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir MAXCOM'**
  String get roleSuperadmin;

  /// No description provided for @roleSuperadminHint.
  ///
  /// In ms, this message translates to:
  /// **'Semua kuasa Pentadbir, serta tetapan sistem MAXCOM (Lanjutan). Diurus melalui awan MAXCOM sahaja'**
  String get roleSuperadminHint;

  /// No description provided for @superadminBadgeTooltip.
  ///
  /// In ms, this message translates to:
  /// **'Anda Pentadbir MAXCOM'**
  String get superadminBadgeTooltip;

  /// No description provided for @roleAdmin.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir'**
  String get roleAdmin;

  /// No description provided for @roleTreasurer.
  ///
  /// In ms, this message translates to:
  /// **'Bendahari'**
  String get roleTreasurer;

  /// No description provided for @roleMedia.
  ///
  /// In ms, this message translates to:
  /// **'Media'**
  String get roleMedia;

  /// No description provided for @roleAjk.
  ///
  /// In ms, this message translates to:
  /// **'AJK'**
  String get roleAjk;

  /// No description provided for @enrolScanButton.
  ///
  /// In ms, this message translates to:
  /// **'Imbas kod QR'**
  String get enrolScanButton;

  /// No description provided for @enrolManualButton.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan kod secara manual'**
  String get enrolManualButton;

  /// No description provided for @enrolPasteLabel.
  ///
  /// In ms, this message translates to:
  /// **'Kod pendaftaran'**
  String get enrolPasteLabel;

  /// No description provided for @enrolPasteHint.
  ///
  /// In ms, this message translates to:
  /// **'surau1:...'**
  String get enrolPasteHint;

  /// No description provided for @enrolCodeShow.
  ///
  /// In ms, this message translates to:
  /// **'Tunjukkan kod'**
  String get enrolCodeShow;

  /// No description provided for @enrolCodeHide.
  ///
  /// In ms, this message translates to:
  /// **'Sembunyikan kod'**
  String get enrolCodeHide;

  /// No description provided for @enrolCameraUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Kamera tidak tersedia di sini. Tampal kod pendaftaran yang diberikan pentadbir.'**
  String get enrolCameraUnavailable;

  /// No description provided for @enrolCameraStarting.
  ///
  /// In ms, this message translates to:
  /// **'Membuka kamera'**
  String get enrolCameraStarting;

  /// No description provided for @enrolBoxLabel.
  ///
  /// In ms, this message translates to:
  /// **'Alamat MAXCOM'**
  String get enrolBoxLabel;

  /// No description provided for @enrolUserLabel.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna'**
  String get enrolUserLabel;

  /// No description provided for @enrolCaLabel.
  ///
  /// In ms, this message translates to:
  /// **'Cap jari sijil'**
  String get enrolCaLabel;

  /// No description provided for @enrolCaCompare.
  ///
  /// In ms, this message translates to:
  /// **'Bandingkan dengan cetakan pentadbir sebelum meneruskan.'**
  String get enrolCaCompare;

  /// No description provided for @enrolCaNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada sijil (sambungan ujian setempat)'**
  String get enrolCaNone;

  /// No description provided for @enrolDeviceNameLabel.
  ///
  /// In ms, this message translates to:
  /// **'Nama peranti'**
  String get enrolDeviceNameLabel;

  /// No description provided for @enrolDeviceNameHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: Telefon Ali'**
  String get enrolDeviceNameHint;

  /// No description provided for @enrolDeviceNameRequired.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan nama peranti'**
  String get enrolDeviceNameRequired;

  /// No description provided for @enrolPinChoiceTitle.
  ///
  /// In ms, this message translates to:
  /// **'PIN anda'**
  String get enrolPinChoiceTitle;

  /// No description provided for @enrolPinHaveOneHint.
  ///
  /// In ms, this message translates to:
  /// **'PIN yang sama seperti di peranti anda yang lain'**
  String get enrolPinHaveOneHint;

  /// No description provided for @enrolPinCreateHint.
  ///
  /// In ms, this message translates to:
  /// **'6 digit. Bukan digit yang sama dan bukan turutan.'**
  String get enrolPinCreateHint;

  /// No description provided for @enrolPinNewHint.
  ///
  /// In ms, this message translates to:
  /// **'PIN baharu'**
  String get enrolPinNewHint;

  /// No description provided for @enrolPinAgainLabel.
  ///
  /// In ms, this message translates to:
  /// **'Sekali lagi'**
  String get enrolPinAgainLabel;

  /// No description provided for @enrolSubmit.
  ///
  /// In ms, this message translates to:
  /// **'Daftar peranti'**
  String get enrolSubmit;

  /// No description provided for @enrolWorking.
  ///
  /// In ms, this message translates to:
  /// **'Mendaftar'**
  String get enrolWorking;

  /// No description provided for @enrolDone.
  ///
  /// In ms, this message translates to:
  /// **'Peranti didaftarkan'**
  String get enrolDone;

  /// No description provided for @enrolExpired.
  ///
  /// In ms, this message translates to:
  /// **'Kod pendaftaran telah tamat. Minta kod baharu daripada pentadbir.'**
  String get enrolExpired;

  /// No description provided for @enrolPinExists.
  ///
  /// In ms, this message translates to:
  /// **'Anda sudah ada PIN. Pilih \"Saya sudah ada PIN\".'**
  String get enrolPinExists;

  /// No description provided for @enrolPinKnownSet.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan PIN yang sama seperti di peranti anda yang lain'**
  String get enrolPinKnownSet;

  /// No description provided for @enrolPinKnownNew.
  ///
  /// In ms, this message translates to:
  /// **'Cipta PIN 6 digit untuk akaun anda'**
  String get enrolPinKnownNew;

  /// No description provided for @enrolAlreadyEnrolled.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini sudah didaftarkan. Untuk mendaftar semula, pilih \"Daftar semula\" di skrin buka kunci.'**
  String get enrolAlreadyEnrolled;

  /// No description provided for @enrolPinPending.
  ///
  /// In ms, this message translates to:
  /// **'PIN belum ditetapkan. Anda akan diminta menetapkan PIN baharu semasa membuka kunci.'**
  String get enrolPinPending;

  /// No description provided for @enrolAnother.
  ///
  /// In ms, this message translates to:
  /// **'Imbas kod lain'**
  String get enrolAnother;

  /// No description provided for @pinTooWeak.
  ///
  /// In ms, this message translates to:
  /// **'PIN terlalu mudah. Elakkan digit yang sama atau berturutan.'**
  String get pinTooWeak;

  /// No description provided for @pinNewTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tetapkan PIN baharu'**
  String get pinNewTitle;

  /// No description provided for @pinNewHint.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir telah menetapkan semula PIN anda. Pilih 6 digit baharu.'**
  String get pinNewHint;

  /// No description provided for @pinConfirmTitle.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan PIN sekali lagi'**
  String get pinConfirmTitle;

  /// No description provided for @pinDeleteDigit.
  ///
  /// In ms, this message translates to:
  /// **'Padam digit'**
  String get pinDeleteDigit;

  /// No description provided for @unlockHint.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan PIN untuk meneruskan'**
  String get unlockHint;

  /// No description provided for @unlockChecking.
  ///
  /// In ms, this message translates to:
  /// **'Menyemak'**
  String get unlockChecking;

  /// No description provided for @unlockRevokedHint.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini tidak lagi dibenarkan. Daftar semula dengan kod baharu daripada pentadbir.'**
  String get unlockRevokedHint;

  /// No description provided for @unlockNoKeyHint.
  ///
  /// In ms, this message translates to:
  /// **'Kunci peranti ini tiada. Daftar semula dengan kod baharu daripada pentadbir.'**
  String get unlockNoKeyHint;

  /// No description provided for @biometricFailed.
  ///
  /// In ms, this message translates to:
  /// **'Cap jari tidak dikenali. Masukkan PIN.'**
  String get biometricFailed;

  /// No description provided for @biometricLocked.
  ///
  /// In ms, this message translates to:
  /// **'Cap jari dikunci sementara. Gunakan PIN.'**
  String get biometricLocked;

  /// No description provided for @unlockNotVerified.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat mengesahkan peranti ini. Cuba lagi.'**
  String get unlockNotVerified;

  /// No description provided for @biometricChecking.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu cap jari'**
  String get biometricChecking;

  /// No description provided for @productName.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM'**
  String get productName;

  /// No description provided for @greeting.
  ///
  /// In ms, this message translates to:
  /// **'Assalamualaikum, {name}'**
  String greeting(String name);

  /// No description provided for @rolesJoin.
  ///
  /// In ms, this message translates to:
  /// **'{head} dan {last}'**
  String rolesJoin(String head, String last);

  /// No description provided for @invitedByUntil.
  ///
  /// In ms, this message translates to:
  /// **'Dijemput oleh {admin}. Jemputan sah hingga {when}.'**
  String invitedByUntil(String admin, String when);

  /// No description provided for @validUntil.
  ///
  /// In ms, this message translates to:
  /// **'Jemputan sah hingga {when}.'**
  String validUntil(String when);

  /// No description provided for @enrolStepScan.
  ///
  /// In ms, this message translates to:
  /// **'Imbas kod'**
  String get enrolStepScan;

  /// No description provided for @enrolStepReview.
  ///
  /// In ms, this message translates to:
  /// **'Semak'**
  String get enrolStepReview;

  /// No description provided for @enrolStepPin.
  ///
  /// In ms, this message translates to:
  /// **'Tetapkan PIN'**
  String get enrolStepPin;

  /// No description provided for @enrolReviewHint.
  ///
  /// In ms, this message translates to:
  /// **'Semak nama anda dan surau ini sebelum meneruskan.'**
  String get enrolReviewHint;

  /// No description provided for @enrolDoneHint.
  ///
  /// In ms, this message translates to:
  /// **'Lain kali, buka aplikasi ini dan masukkan PIN anda.'**
  String get enrolDoneHint;

  /// No description provided for @helpTitle.
  ///
  /// In ms, this message translates to:
  /// **'Perlu bantuan?'**
  String get helpTitle;

  /// No description provided for @helpContact.
  ///
  /// In ms, this message translates to:
  /// **'Hubungi {name}'**
  String helpContact(String name);

  /// No description provided for @helpContactAnyone.
  ///
  /// In ms, this message translates to:
  /// **'Hubungi pentadbir surau'**
  String get helpContactAnyone;

  /// No description provided for @helpNoContact.
  ///
  /// In ms, this message translates to:
  /// **'Minta bantuan pentadbir surau anda.'**
  String get helpNoContact;

  /// No description provided for @helpCall.
  ///
  /// In ms, this message translates to:
  /// **'Telefon'**
  String get helpCall;

  /// No description provided for @helpWhatsApp.
  ///
  /// In ms, this message translates to:
  /// **'WhatsApp'**
  String get helpWhatsApp;

  /// No description provided for @helpEmail.
  ///
  /// In ms, this message translates to:
  /// **'E-mel'**
  String get helpEmail;

  /// No description provided for @techDetailsTitle.
  ///
  /// In ms, this message translates to:
  /// **'Butiran teknikal'**
  String get techDetailsTitle;

  /// No description provided for @unlockForgotPin.
  ///
  /// In ms, this message translates to:
  /// **'Lupa PIN?'**
  String get unlockForgotPin;

  /// No description provided for @unlockForgotPinBody.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir boleh menetapkan semula PIN anda. Selepas itu, buka aplikasi ini dan tetapkan PIN baharu.'**
  String get unlockForgotPinBody;

  /// No description provided for @unlockNotYou.
  ///
  /// In ms, this message translates to:
  /// **'Bukan anda? Daftar peranti ini semula'**
  String get unlockNotYou;

  /// No description provided for @unlockNotYouTitle.
  ///
  /// In ms, this message translates to:
  /// **'Daftar peranti ini semula?'**
  String get unlockNotYouTitle;

  /// No description provided for @unlockNotYouBody.
  ///
  /// In ms, this message translates to:
  /// **'Anda memerlukan kod QR baharu daripada pentadbir. Pendaftaran semasa di peranti ini akan diganti.'**
  String get unlockNotYouBody;

  /// No description provided for @unlockLockedTitle.
  ///
  /// In ms, this message translates to:
  /// **'PIN dikunci sementara'**
  String get unlockLockedTitle;

  /// No description provided for @unlockLockedUntil.
  ///
  /// In ms, this message translates to:
  /// **'Cuba lagi pada {when}'**
  String unlockLockedUntil(String when);

  /// No description provided for @errorUnreachableNamed.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat menghubungi {name}'**
  String errorUnreachableNamed(String name);

  /// No description provided for @errorUnreachableHint.
  ///
  /// In ms, this message translates to:
  /// **'Pastikan anda berada di rangkaian Wi-Fi surau.'**
  String get errorUnreachableHint;

  /// No description provided for @navPeople.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna & peranti'**
  String get navPeople;

  /// No description provided for @offlineBannerAt.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat dihubungi. Menunjukkan data terakhir ({when}).'**
  String offlineBannerAt(String when);

  /// No description provided for @offlineNoData.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat dihubungi. Belum ada data untuk ditunjukkan.'**
  String get offlineNoData;

  /// No description provided for @statusTitle.
  ///
  /// In ms, this message translates to:
  /// **'Keadaan MAXCOM'**
  String get statusTitle;

  /// No description provided for @statusReachedAt.
  ///
  /// In ms, this message translates to:
  /// **'Dihubungi {when}'**
  String statusReachedAt(String when);

  /// No description provided for @statusChecking.
  ///
  /// In ms, this message translates to:
  /// **'Menghubungi MAXCOM'**
  String get statusChecking;

  /// No description provided for @statusUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat dihubungi'**
  String get statusUnreachable;

  /// No description provided for @statusPrayerData.
  ///
  /// In ms, this message translates to:
  /// **'Data waktu solat'**
  String get statusPrayerData;

  /// No description provided for @statusLockedUsers.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna dikunci'**
  String get statusLockedUsers;

  /// No description provided for @statusDataVersion.
  ///
  /// In ms, this message translates to:
  /// **'Versi data'**
  String get statusDataVersion;

  /// No description provided for @daysLeft.
  ///
  /// In ms, this message translates to:
  /// **'{n} hari lagi'**
  String daysLeft(int n);

  /// No description provided for @statusPrayerDataWarning.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik data waktu solat tahun baharu sebelum habis.'**
  String get statusPrayerDataWarning;

  /// No description provided for @statusUnknown.
  ///
  /// In ms, this message translates to:
  /// **'Belum diketahui'**
  String get statusUnknown;

  /// No description provided for @techCheckLine.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM memerlukan semakan teknikal. Hubungi {contact}.'**
  String techCheckLine(String contact);

  /// No description provided for @techCheckContactAnyone.
  ///
  /// In ms, this message translates to:
  /// **'pentadbir surau'**
  String get techCheckContactAnyone;

  /// No description provided for @techCheckDaysLeft.
  ///
  /// In ms, this message translates to:
  /// **'Sijil MAXCOM tamat dalam'**
  String get techCheckDaysLeft;

  /// No description provided for @techCheckLastRenew.
  ///
  /// In ms, this message translates to:
  /// **'Pembaharuan automatik terakhir'**
  String get techCheckLastRenew;

  /// No description provided for @techCheckRenewFailed.
  ///
  /// In ms, this message translates to:
  /// **'Gagal {when}'**
  String techCheckRenewFailed(String when);

  /// No description provided for @techCheckRenewNever.
  ///
  /// In ms, this message translates to:
  /// **'Belum pernah berjaya'**
  String get techCheckRenewNever;

  /// No description provided for @techCheckExplain.
  ///
  /// In ms, this message translates to:
  /// **'Pembaharuan berjalan sendiri setiap hari. Jika ia terus gagal, MAXCOM perlu disemak sebelum tarikh di atas.'**
  String get techCheckExplain;

  /// No description provided for @previewShortcut.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton skrin'**
  String get previewShortcut;

  /// No description provided for @previewShortcutHint.
  ///
  /// In ms, this message translates to:
  /// **'Lihat apa yang dipaparkan di TV surau sekarang.'**
  String get previewShortcutHint;

  /// No description provided for @dashAttention.
  ///
  /// In ms, this message translates to:
  /// **'Perlu perhatian'**
  String get dashAttention;

  /// No description provided for @dashPrayerDaysLeft.
  ///
  /// In ms, this message translates to:
  /// **'Data waktu solat tinggal {n} hari'**
  String dashPrayerDaysLeft(int n);

  /// No description provided for @dashPrayerNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada data waktu solat'**
  String get dashPrayerNone;

  /// No description provided for @dashLockedUsers.
  ///
  /// In ms, this message translates to:
  /// **'{n} pengguna dikunci'**
  String dashLockedUsers(int n);

  /// No description provided for @dashLockedHint.
  ///
  /// In ms, this message translates to:
  /// **'Buka kunci mereka di Pengguna & peranti.'**
  String get dashLockedHint;

  /// No description provided for @dashOnTv.
  ///
  /// In ms, this message translates to:
  /// **'Di skrin TV sekarang'**
  String get dashOnTv;

  /// No description provided for @dashSeeTv.
  ///
  /// In ms, this message translates to:
  /// **'Lihat skrin TV'**
  String get dashSeeTv;

  /// No description provided for @dashSystem.
  ///
  /// In ms, this message translates to:
  /// **'Butiran sistem'**
  String get dashSystem;

  /// No description provided for @dashAppVersion.
  ///
  /// In ms, this message translates to:
  /// **'Versi aplikasi'**
  String get dashAppVersion;

  /// No description provided for @comingBody.
  ///
  /// In ms, this message translates to:
  /// **'Bahagian ini sedang dibina dan akan tersedia dalam kemas kini akan datang.'**
  String get comingBody;

  /// No description provided for @comingPlanned.
  ///
  /// In ms, this message translates to:
  /// **'Dijadualkan: {plan}'**
  String comingPlanned(String plan);

  /// No description provided for @backHome.
  ///
  /// In ms, this message translates to:
  /// **'Kembali ke papan pemuka'**
  String get backHome;

  /// No description provided for @comingSettings.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan atau matikan setiap ciri MAXCOM dan laraskan tetapannya: waktu iqamah, latar belakang, kandungan, audio dan lain-lain.'**
  String get comingSettings;

  /// No description provided for @comingContent.
  ///
  /// In ms, this message translates to:
  /// **'Urus kuliah, penceramah, pengumuman, poster, takwim dan kandungan lain yang dipaparkan di TV.'**
  String get comingContent;

  /// No description provided for @comingPreview.
  ///
  /// In ms, this message translates to:
  /// **'Lihat paparan TV surau secara langsung dari peranti ini.'**
  String get comingPreview;

  /// No description provided for @comingIslamic.
  ///
  /// In ms, this message translates to:
  /// **'Semak dan kemas kini kandungan Islamik yang disimpan di MAXCOM: ayat, hadis, zikir dan tilawah.'**
  String get comingIslamic;

  /// No description provided for @comingPrayerData.
  ///
  /// In ms, this message translates to:
  /// **'Import data waktu solat JAKIM untuk zon surau ini.'**
  String get comingPrayerData;

  /// No description provided for @comingUsers.
  ///
  /// In ms, this message translates to:
  /// **'Tambah AJK, tetapkan peranan mereka, set semula PIN dan urus peranti serta padanan skrin TV.'**
  String get comingUsers;

  /// No description provided for @comingDevices.
  ///
  /// In ms, this message translates to:
  /// **'Lihat peranti yang didaftarkan dan batalkan peranti yang hilang.'**
  String get comingDevices;

  /// No description provided for @comingPairing.
  ///
  /// In ms, this message translates to:
  /// **'Luluskan TV baharu yang meminta dipadankan dengan MAXCOM.'**
  String get comingPairing;

  /// No description provided for @comingAudit.
  ///
  /// In ms, this message translates to:
  /// **'Lihat siapa mengubah apa dan bila.'**
  String get comingAudit;

  /// No description provided for @comingFinance.
  ///
  /// In ms, this message translates to:
  /// **'Rekod tabung, derma dan perbelanjaan surau, dengan kad tabung di TV.'**
  String get comingFinance;

  /// No description provided for @finTotalAll.
  ///
  /// In ms, this message translates to:
  /// **'Jumlah semua tabung'**
  String get finTotalAll;

  /// No description provided for @finAsOf.
  ///
  /// In ms, this message translates to:
  /// **'Setakat {date}, {n} tabung'**
  String finAsOf(String date, int n);

  /// No description provided for @finMonthIn.
  ///
  /// In ms, this message translates to:
  /// **'Masuk bulan ini'**
  String get finMonthIn;

  /// No description provided for @finMonthOut.
  ///
  /// In ms, this message translates to:
  /// **'Keluar bulan ini'**
  String get finMonthOut;

  /// No description provided for @finActionKutipan.
  ///
  /// In ms, this message translates to:
  /// **'Kutipan'**
  String get finActionKutipan;

  /// No description provided for @finActionBayaran.
  ///
  /// In ms, this message translates to:
  /// **'Bayaran'**
  String get finActionBayaran;

  /// No description provided for @finActionPembetulan.
  ///
  /// In ms, this message translates to:
  /// **'Pembetulan'**
  String get finActionPembetulan;

  /// No description provided for @finActionLaporan.
  ///
  /// In ms, this message translates to:
  /// **'Laporan'**
  String get finActionLaporan;

  /// No description provided for @finActionLaporanBulanan.
  ///
  /// In ms, this message translates to:
  /// **'Laporan bulanan'**
  String get finActionLaporanBulanan;

  /// No description provided for @finActionTetapan.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan tabung'**
  String get finActionTetapan;

  /// No description provided for @finFundsTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tabung'**
  String get finFundsTitle;

  /// No description provided for @finOnTv.
  ///
  /// In ms, this message translates to:
  /// **'Di skrin TV'**
  String get finOnTv;

  /// No description provided for @finSyncTitle.
  ///
  /// In ms, this message translates to:
  /// **'Penyelarasan'**
  String get finSyncTitle;

  /// No description provided for @finPendingTv.
  ///
  /// In ms, this message translates to:
  /// **'{n} catatan belum di skrin TV'**
  String finPendingTv(int n);

  /// No description provided for @finPendingHelp.
  ///
  /// In ms, this message translates to:
  /// **'Disimpan di peranti ini. Dipaparkan di skrin TV selepas sampai ke MAXCOM di surau.'**
  String get finPendingHelp;

  /// No description provided for @finAllOnTv.
  ///
  /// In ms, this message translates to:
  /// **'Semua catatan sudah sampai. Skrin TV sudah dikemas kini.'**
  String get finAllOnTv;

  /// No description provided for @finRecent.
  ///
  /// In ms, this message translates to:
  /// **'Catatan terkini'**
  String get finRecent;

  /// No description provided for @finNoEntries.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada catatan.'**
  String get finNoEntries;

  /// No description provided for @finViewOnly.
  ///
  /// In ms, this message translates to:
  /// **'Lihat sahaja. Kutipan, bayaran dan pembetulan dimasukkan oleh Bendahari.'**
  String get finViewOnly;

  /// No description provided for @finSuperBanner.
  ///
  /// In ms, this message translates to:
  /// **'Anda melihat Kewangan sebagai Pentadbir MAXCOM, akses penuh. Setiap paparan dan tindakan direkodkan dalam sejarah audit surau ini.'**
  String get finSuperBanner;

  /// No description provided for @finCorrectionsTitle.
  ///
  /// In ms, this message translates to:
  /// **'Semua pembetulan'**
  String get finCorrectionsTitle;

  /// No description provided for @finCorrectionLine.
  ///
  /// In ms, this message translates to:
  /// **'{ref} bagi {orig}, {fund}'**
  String finCorrectionLine(String ref, String orig, String fund);

  /// No description provided for @finTagCorrected.
  ///
  /// In ms, this message translates to:
  /// **'Dibetulkan'**
  String get finTagCorrected;

  /// No description provided for @finTagPending.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu'**
  String get finTagPending;

  /// No description provided for @finCorrectionOf.
  ///
  /// In ms, this message translates to:
  /// **'Pembetulan bagi {ref}'**
  String finCorrectionOf(String ref);

  /// No description provided for @finUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Kewangan belum dapat dibuka. Cuba lagi sebentar.'**
  String get finUnavailable;

  /// No description provided for @finKutipanTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kutipan baharu'**
  String get finKutipanTitle;

  /// No description provided for @finKutipanIntro.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan kutipan selepas tabung dibuka dan dikira. Berfungsi tanpa internet; disimpan di peranti dan diselaraskan kemudian.'**
  String get finKutipanIntro;

  /// No description provided for @finDate.
  ///
  /// In ms, this message translates to:
  /// **'Tarikh'**
  String get finDate;

  /// No description provided for @finToday.
  ///
  /// In ms, this message translates to:
  /// **'Hari ini'**
  String get finToday;

  /// No description provided for @finLastFriday.
  ///
  /// In ms, this message translates to:
  /// **'Jumaat lepas'**
  String get finLastFriday;

  /// No description provided for @finPrevMonthWarn.
  ///
  /// In ms, this message translates to:
  /// **'Tarikh ini dalam bulan lepas. Pastikan laporan bulan itu belum dimuktamadkan.'**
  String get finPrevMonthWarn;

  /// No description provided for @finDateFuture.
  ///
  /// In ms, this message translates to:
  /// **'Tarikh tidak boleh lewat daripada hari ini.'**
  String get finDateFuture;

  /// No description provided for @finFund.
  ///
  /// In ms, this message translates to:
  /// **'Tabung'**
  String get finFund;

  /// No description provided for @finNoFunds.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada tabung. Pentadbir perlu menetapkan tabung dahulu.'**
  String get finNoFunds;

  /// No description provided for @finPerihal.
  ///
  /// In ms, this message translates to:
  /// **'Perihal'**
  String get finPerihal;

  /// No description provided for @finNoPerihal.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada perihal. Pentadbir perlu menetapkannya dahulu.'**
  String get finNoPerihal;

  /// No description provided for @finMethod.
  ///
  /// In ms, this message translates to:
  /// **'Cara diterima'**
  String get finMethod;

  /// No description provided for @finMethodTunai.
  ///
  /// In ms, this message translates to:
  /// **'Tunai'**
  String get finMethodTunai;

  /// No description provided for @finMethodBank.
  ///
  /// In ms, this message translates to:
  /// **'Pindahan bank'**
  String get finMethodBank;

  /// No description provided for @finMethodDuitnow.
  ///
  /// In ms, this message translates to:
  /// **'DuitNow'**
  String get finMethodDuitnow;

  /// No description provided for @finMethodCek.
  ///
  /// In ms, this message translates to:
  /// **'Cek'**
  String get finMethodCek;

  /// No description provided for @finAmount.
  ///
  /// In ms, this message translates to:
  /// **'Jumlah'**
  String get finAmount;

  /// No description provided for @finAmountInvalid.
  ///
  /// In ms, this message translates to:
  /// **'Jumlah tidak sah. Contoh: 1,356.80'**
  String get finAmountInvalid;

  /// No description provided for @finAmountZero.
  ///
  /// In ms, this message translates to:
  /// **'Jumlah mesti lebih daripada RM 0.00'**
  String get finAmountZero;

  /// No description provided for @finDenomOpen.
  ///
  /// In ms, this message translates to:
  /// **'Kira mengikut pecahan wang (pilihan)'**
  String get finDenomOpen;

  /// No description provided for @finDenomClose.
  ///
  /// In ms, this message translates to:
  /// **'Sembunyikan pecahan wang'**
  String get finDenomClose;

  /// No description provided for @finDenomCoins.
  ///
  /// In ms, this message translates to:
  /// **'Syiling (RM)'**
  String get finDenomCoins;

  /// No description provided for @finDenomSum.
  ///
  /// In ms, this message translates to:
  /// **'Jumlah pecahan'**
  String get finDenomSum;

  /// No description provided for @finDenomMismatch.
  ///
  /// In ms, this message translates to:
  /// **'Pecahan wang berjumlah {sum}, tidak sama dengan jumlah {amount}.'**
  String finDenomMismatch(String sum, String amount);

  /// No description provided for @finCounters.
  ///
  /// In ms, this message translates to:
  /// **'Dikira oleh (2 orang)'**
  String get finCounters;

  /// No description provided for @finCountersCount.
  ///
  /// In ms, this message translates to:
  /// **'{n} daripada 2 dipilih'**
  String finCountersCount(int n);

  /// No description provided for @finCounterYou.
  ///
  /// In ms, this message translates to:
  /// **'anda'**
  String get finCounterYou;

  /// No description provided for @finCounterOther.
  ///
  /// In ms, this message translates to:
  /// **'Nama lain...'**
  String get finCounterOther;

  /// No description provided for @finCounterOtherLabel.
  ///
  /// In ms, this message translates to:
  /// **'Nama orang yang mengira'**
  String get finCounterOtherLabel;

  /// No description provided for @finCounterAdd.
  ///
  /// In ms, this message translates to:
  /// **'Tambah'**
  String get finCounterAdd;

  /// No description provided for @finReference.
  ///
  /// In ms, this message translates to:
  /// **'Nombor rujukan'**
  String get finReference;

  /// No description provided for @finReferenceHelp.
  ///
  /// In ms, this message translates to:
  /// **'Saksi tidak diperlukan untuk wang yang masuk terus ke akaun bank surau.'**
  String get finReferenceHelp;

  /// No description provided for @finReferenceShort.
  ///
  /// In ms, this message translates to:
  /// **'Nombor rujukan mesti sekurang-kurangnya 3 aksara.'**
  String get finReferenceShort;

  /// No description provided for @finPhotoCount.
  ///
  /// In ms, this message translates to:
  /// **'Foto helaian kiraan'**
  String get finPhotoCount;

  /// No description provided for @finPhotoReceipt.
  ///
  /// In ms, this message translates to:
  /// **'Resit atau invois'**
  String get finPhotoReceipt;

  /// No description provided for @finPhotoVoucher.
  ///
  /// In ms, this message translates to:
  /// **'Akuan terima atau baucar'**
  String get finPhotoVoucher;

  /// No description provided for @finOptional.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan'**
  String get finOptional;

  /// No description provided for @finPhotoPick.
  ///
  /// In ms, this message translates to:
  /// **'Ambil foto atau pilih gambar'**
  String get finPhotoPick;

  /// No description provided for @finPhotoRemove.
  ///
  /// In ms, this message translates to:
  /// **'Buang foto'**
  String get finPhotoRemove;

  /// No description provided for @finPhotoReady.
  ///
  /// In ms, this message translates to:
  /// **'Foto sedia, {kb} KB'**
  String finPhotoReady(int kb);

  /// No description provided for @finPhotoNotImage.
  ///
  /// In ms, this message translates to:
  /// **'Fail itu bukan gambar yang boleh dibaca.'**
  String get finPhotoNotImage;

  /// No description provided for @finPhotoTooBig.
  ///
  /// In ms, this message translates to:
  /// **'Foto masih terlalu besar selepas dikecilkan.'**
  String get finPhotoTooBig;

  /// No description provided for @finNote.
  ///
  /// In ms, this message translates to:
  /// **'Catatan'**
  String get finNote;

  /// No description provided for @finLockedInfo.
  ///
  /// In ms, this message translates to:
  /// **'Selepas disimpan, catatan ini tidak boleh dipadam atau diubah. Kesilapan dibetulkan dengan pembetulan bersebab.'**
  String get finLockedInfo;

  /// No description provided for @finReview.
  ///
  /// In ms, this message translates to:
  /// **'Semak dan simpan'**
  String get finReview;

  /// No description provided for @finConfirmTitle.
  ///
  /// In ms, this message translates to:
  /// **'Simpan kutipan ini?'**
  String get finConfirmTitle;

  /// No description provided for @finConfirmPayTitle.
  ///
  /// In ms, this message translates to:
  /// **'Simpan bayaran ini?'**
  String get finConfirmPayTitle;

  /// No description provided for @finConfirmHelp.
  ///
  /// In ms, this message translates to:
  /// **'Semak sekali lagi. Selepas disimpan, catatan tidak boleh diubah.'**
  String get finConfirmHelp;

  /// No description provided for @finBigTitle.
  ///
  /// In ms, this message translates to:
  /// **'Jumlah besar'**
  String get finBigTitle;

  /// No description provided for @finBigWarn.
  ///
  /// In ms, this message translates to:
  /// **'Jumlah ini lebih daripada {limit}. Semak sekali lagi supaya tiada salah taip.'**
  String finBigWarn(String limit);

  /// No description provided for @finConfirmSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan'**
  String get finConfirmSave;

  /// No description provided for @finCountedBy.
  ///
  /// In ms, this message translates to:
  /// **'Dikira oleh'**
  String get finCountedBy;

  /// No description provided for @finPhoto.
  ///
  /// In ms, this message translates to:
  /// **'Foto'**
  String get finPhoto;

  /// No description provided for @finPhotoOne.
  ///
  /// In ms, this message translates to:
  /// **'1 foto'**
  String get finPhotoOne;

  /// No description provided for @finNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada'**
  String get finNone;

  /// No description provided for @finSavedTitle.
  ///
  /// In ms, this message translates to:
  /// **'Disimpan di peranti ini'**
  String get finSavedTitle;

  /// No description provided for @finSavedRef.
  ///
  /// In ms, this message translates to:
  /// **'Nombor rujukan {ref}'**
  String finSavedRef(String ref);

  /// No description provided for @finSavedWaiting.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu penyelarasan. Akan dihantar sendiri apabila MAXCOM di surau atau awan dapat dihubungi.'**
  String get finSavedWaiting;

  /// No description provided for @finNotOnTv.
  ///
  /// In ms, this message translates to:
  /// **'Belum di skrin TV'**
  String get finNotOnTv;

  /// No description provided for @finAnotherKutipan.
  ///
  /// In ms, this message translates to:
  /// **'Kutipan lain'**
  String get finAnotherKutipan;

  /// No description provided for @finAnotherBayaran.
  ///
  /// In ms, this message translates to:
  /// **'Bayaran lain'**
  String get finAnotherBayaran;

  /// No description provided for @finToHome.
  ///
  /// In ms, this message translates to:
  /// **'Ke Kewangan'**
  String get finToHome;

  /// No description provided for @finSaveFailed.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat menyimpan catatan. Semak semula maklumat.'**
  String get finSaveFailed;

  /// No description provided for @finBayaranTitle.
  ///
  /// In ms, this message translates to:
  /// **'Bayaran baharu'**
  String get finBayaranTitle;

  /// No description provided for @finPayPenceramah.
  ///
  /// In ms, this message translates to:
  /// **'Penceramah'**
  String get finPayPenceramah;

  /// No description provided for @finPayOther.
  ///
  /// In ms, this message translates to:
  /// **'Perbelanjaan lain'**
  String get finPayOther;

  /// No description provided for @finKuliahLabel.
  ///
  /// In ms, this message translates to:
  /// **'Kuliah dari takwim'**
  String get finKuliahLabel;

  /// No description provided for @finKuliahPick.
  ///
  /// In ms, this message translates to:
  /// **'Pilih kuliah'**
  String get finKuliahPick;

  /// No description provided for @finKuliahNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada kuliah untuk dibayar.'**
  String get finKuliahNone;

  /// No description provided for @finKuliahPaid.
  ///
  /// In ms, this message translates to:
  /// **'Dibayar'**
  String get finKuliahPaid;

  /// No description provided for @finKuliahDue.
  ///
  /// In ms, this message translates to:
  /// **'Belum dibayar'**
  String get finKuliahDue;

  /// No description provided for @finKuliahTonight.
  ///
  /// In ms, this message translates to:
  /// **'Malam ini'**
  String get finKuliahTonight;

  /// No description provided for @finKuliahFuture.
  ///
  /// In ms, this message translates to:
  /// **'Akan datang'**
  String get finKuliahFuture;

  /// No description provided for @finKuliahCancelled.
  ///
  /// In ms, this message translates to:
  /// **'Dibatalkan'**
  String get finKuliahCancelled;

  /// No description provided for @finKuliahCancelledWarn.
  ///
  /// In ms, this message translates to:
  /// **'Kuliah ini dibatalkan. Pastikan bayaran ini memang perlu.'**
  String get finKuliahCancelledWarn;

  /// No description provided for @finKuliahTonightInfo.
  ///
  /// In ms, this message translates to:
  /// **'Kuliah ini belum berlangsung (malam ini).'**
  String get finKuliahTonightInfo;

  /// No description provided for @finKuliahAlreadyPaid.
  ///
  /// In ms, this message translates to:
  /// **'Kuliah ini sudah dibayar. Bayaran kedua memerlukan sebab yang jelas dalam catatan.'**
  String get finKuliahAlreadyPaid;

  /// No description provided for @finPenceramahName.
  ///
  /// In ms, this message translates to:
  /// **'Penceramah'**
  String get finPenceramahName;

  /// No description provided for @finNoPenceramahPerihal.
  ///
  /// In ms, this message translates to:
  /// **'Perihal Penceramah belum ada. Hubungi Pentadbir.'**
  String get finNoPenceramahPerihal;

  /// No description provided for @finSuggestFee.
  ///
  /// In ms, this message translates to:
  /// **'Dicadangkan daripada bayaran terakhir kepada penceramah ini: {amount}'**
  String finSuggestFee(String amount);

  /// No description provided for @finPaidFrom.
  ///
  /// In ms, this message translates to:
  /// **'Dibayar daripada'**
  String get finPaidFrom;

  /// No description provided for @finBalanceAfter.
  ///
  /// In ms, this message translates to:
  /// **'Baki {fund}: {balance}. Selepas bayaran ini: {after}'**
  String finBalanceAfter(String fund, String balance, String after);

  /// No description provided for @finOverdraw.
  ///
  /// In ms, this message translates to:
  /// **'Bayaran ini melebihi baki tabung. Anda masih boleh menyimpannya.'**
  String get finOverdraw;

  /// No description provided for @finPayee.
  ///
  /// In ms, this message translates to:
  /// **'Dibayar kepada'**
  String get finPayee;

  /// No description provided for @finPayeeRequired.
  ///
  /// In ms, this message translates to:
  /// **'Isi nama penerima bayaran.'**
  String get finPayeeRequired;

  /// No description provided for @finPayMethod.
  ///
  /// In ms, this message translates to:
  /// **'Kaedah bayaran'**
  String get finPayMethod;

  /// No description provided for @finCorTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pembetulan'**
  String get finCorTitle;

  /// No description provided for @finCorIntro.
  ///
  /// In ms, this message translates to:
  /// **'Pilih catatan yang hendak dibetulkan. Catatan asal tidak diubah atau dipadam; pembetulan ditambah sebagai catatan baharu.'**
  String get finCorIntro;

  /// No description provided for @finCorSearch.
  ///
  /// In ms, this message translates to:
  /// **'Cari nombor, tabung atau perihal'**
  String get finCorSearch;

  /// No description provided for @finCorLocked.
  ///
  /// In ms, this message translates to:
  /// **'Catatan asal, dikunci'**
  String get finCorLocked;

  /// No description provided for @finCorKind.
  ///
  /// In ms, this message translates to:
  /// **'Jenis pembetulan'**
  String get finCorKind;

  /// No description provided for @finCorKindAmount.
  ///
  /// In ms, this message translates to:
  /// **'Laras jumlah'**
  String get finCorKindAmount;

  /// No description provided for @finCorKindVoid.
  ///
  /// In ms, this message translates to:
  /// **'Batalkan catatan'**
  String get finCorKindVoid;

  /// No description provided for @finCorKindFund.
  ///
  /// In ms, this message translates to:
  /// **'Tukar tabung'**
  String get finCorKindFund;

  /// No description provided for @finCorRightAmount.
  ///
  /// In ms, this message translates to:
  /// **'Jumlah yang betul'**
  String get finCorRightAmount;

  /// No description provided for @finCorDelta.
  ///
  /// In ms, this message translates to:
  /// **'Pelarasan'**
  String get finCorDelta;

  /// No description provided for @finCorVoidInfo.
  ///
  /// In ms, this message translates to:
  /// **'Catatan {ref} akan dikira sifar dengan pembetulan {delta}. Catatan asal masih kelihatan dalam sejarah dan laporan.'**
  String finCorVoidInfo(String ref, String delta);

  /// No description provided for @finCorRightFund.
  ///
  /// In ms, this message translates to:
  /// **'Tabung yang betul'**
  String get finCorRightFund;

  /// No description provided for @finCorReason.
  ///
  /// In ms, this message translates to:
  /// **'Sebab pembetulan'**
  String get finCorReason;

  /// No description provided for @finCorRequired.
  ///
  /// In ms, this message translates to:
  /// **'Wajib'**
  String get finCorRequired;

  /// No description provided for @finCorReasonHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: kiraan semula oleh 2 AJK mendapati ...'**
  String get finCorReasonHint;

  /// No description provided for @finCorReasonCount.
  ///
  /// In ms, this message translates to:
  /// **'{n} / sekurang-kurangnya 15 aksara'**
  String finCorReasonCount(int n);

  /// No description provided for @finCorReasonOk.
  ///
  /// In ms, this message translates to:
  /// **'{n} aksara'**
  String finCorReasonOk(int n);

  /// No description provided for @finPresetRecount.
  ///
  /// In ms, this message translates to:
  /// **'Kiraan semula'**
  String get finPresetRecount;

  /// No description provided for @finPresetRecountText.
  ///
  /// In ms, this message translates to:
  /// **'Kiraan semula: '**
  String get finPresetRecountText;

  /// No description provided for @finPresetTypo.
  ///
  /// In ms, this message translates to:
  /// **'Salah taip'**
  String get finPresetTypo;

  /// No description provided for @finPresetTypoText.
  ///
  /// In ms, this message translates to:
  /// **'Salah taip jumlah: '**
  String get finPresetTypoText;

  /// No description provided for @finPresetWrongFund.
  ///
  /// In ms, this message translates to:
  /// **'Salah tabung'**
  String get finPresetWrongFund;

  /// No description provided for @finPresetWrongFundText.
  ///
  /// In ms, this message translates to:
  /// **'Salah tabung: '**
  String get finPresetWrongFundText;

  /// No description provided for @finCorNote.
  ///
  /// In ms, this message translates to:
  /// **'Pembetulan ialah catatan baharu. Ia tidak boleh dipadam, dan semua Pentadbir boleh melihatnya bersama sebabnya.'**
  String get finCorNote;

  /// No description provided for @finCorSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan pembetulan'**
  String get finCorSave;

  /// No description provided for @finCorFillReason.
  ///
  /// In ms, this message translates to:
  /// **'Isi sebab untuk menyimpan.'**
  String get finCorFillReason;

  /// No description provided for @finCorSaved.
  ///
  /// In ms, this message translates to:
  /// **'Pembetulan disimpan di peranti ini ({ref}).'**
  String finCorSaved(String ref);

  /// No description provided for @finCorNoEntries.
  ///
  /// In ms, this message translates to:
  /// **'Tiada catatan untuk dibetulkan.'**
  String get finCorNoEntries;

  /// No description provided for @finCorCurrent.
  ///
  /// In ms, this message translates to:
  /// **'Nilai semasa {amount}'**
  String finCorCurrent(String amount);

  /// No description provided for @finCorSameFund.
  ///
  /// In ms, this message translates to:
  /// **'Pilih tabung yang berbeza.'**
  String get finCorSameFund;

  /// No description provided for @finHistTitle.
  ///
  /// In ms, this message translates to:
  /// **'Sejarah catatan'**
  String get finHistTitle;

  /// No description provided for @finHistOriginal.
  ///
  /// In ms, this message translates to:
  /// **'Asal: {what}'**
  String finHistOriginal(String what);

  /// No description provided for @finHistCorrection.
  ///
  /// In ms, this message translates to:
  /// **'Pembetulan {ref}'**
  String finHistCorrection(String ref);

  /// No description provided for @finHistCurrent.
  ///
  /// In ms, this message translates to:
  /// **'Nilai semasa {amount}'**
  String finHistCurrent(String amount);

  /// No description provided for @finHistAfter.
  ///
  /// In ms, this message translates to:
  /// **'Nilai semasa selepas {n} pembetulan. Asal {amount}.'**
  String finHistAfter(int n, String amount);

  /// No description provided for @finHistBy.
  ///
  /// In ms, this message translates to:
  /// **'Oleh'**
  String get finHistBy;

  /// No description provided for @finHistDevice.
  ///
  /// In ms, this message translates to:
  /// **'Peranti'**
  String get finHistDevice;

  /// No description provided for @finHistEntered.
  ///
  /// In ms, this message translates to:
  /// **'Dimasukkan'**
  String get finHistEntered;

  /// No description provided for @finHistPhoto.
  ///
  /// In ms, this message translates to:
  /// **'Foto helaian kiraan'**
  String get finHistPhoto;

  /// No description provided for @finHistPhotoNote.
  ///
  /// In ms, this message translates to:
  /// **'Dilihat melalui MAXCOM di surau'**
  String get finHistPhotoNote;

  /// No description provided for @finHistFixAgain.
  ///
  /// In ms, this message translates to:
  /// **'Betulkan lagi'**
  String get finHistFixAgain;

  /// No description provided for @finHistLocked.
  ///
  /// In ms, this message translates to:
  /// **'Tidak boleh dipadam atau diubah. Sejarah ini sama di telefon, MAXCOM di surau dan awan.'**
  String get finHistLocked;

  /// No description provided for @finUnknownUser.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna tidak dikenali'**
  String get finUnknownUser;

  /// No description provided for @finKindIn.
  ///
  /// In ms, this message translates to:
  /// **'Kutipan'**
  String get finKindIn;

  /// No description provided for @finKindOut.
  ///
  /// In ms, this message translates to:
  /// **'Bayaran'**
  String get finKindOut;

  /// No description provided for @finKindAdjust.
  ///
  /// In ms, this message translates to:
  /// **'Pembetulan'**
  String get finKindAdjust;

  /// No description provided for @finKindOpening.
  ///
  /// In ms, this message translates to:
  /// **'Baki pembukaan'**
  String get finKindOpening;

  /// No description provided for @finFundChanged.
  ///
  /// In ms, this message translates to:
  /// **'Tabung ditukar kepada {fund}'**
  String finFundChanged(String fund);

  /// No description provided for @finVoided.
  ///
  /// In ms, this message translates to:
  /// **'Dibatalkan'**
  String get finVoided;

  /// No description provided for @finKuliahOn.
  ///
  /// In ms, this message translates to:
  /// **'{title}, {date}'**
  String finKuliahOn(String title, String date);

  /// No description provided for @comingLive.
  ///
  /// In ms, this message translates to:
  /// **'Siarkan kuliah secara langsung ke TV surau dan YouTube.'**
  String get comingLive;

  /// No description provided for @comingJemaah.
  ///
  /// In ms, this message translates to:
  /// **'Halaman jemaah dan suapan takwim untuk dikongsi dengan kariah.'**
  String get comingJemaah;

  /// No description provided for @comingThisDevice.
  ///
  /// In ms, this message translates to:
  /// **'Nama peranti ini, cap jari untuk buka kunci dan sijil MAXCOM.'**
  String get comingThisDevice;

  /// No description provided for @accountSheetHint.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini didaftarkan atas nama anda.'**
  String get accountSheetHint;

  /// No description provided for @loadFailed.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat memuatkan. Cuba lagi.'**
  String get loadFailed;

  /// No description provided for @errorTooMany.
  ///
  /// In ms, this message translates to:
  /// **'Terlalu banyak percubaan. Tunggu sebentar dan cuba lagi.'**
  String get errorTooMany;

  /// No description provided for @peopleTabUsers.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna'**
  String get peopleTabUsers;

  /// No description provided for @peopleTabDevices.
  ///
  /// In ms, this message translates to:
  /// **'Peranti'**
  String get peopleTabDevices;

  /// No description provided for @peopleTabPairing.
  ///
  /// In ms, this message translates to:
  /// **'Skrin TV'**
  String get peopleTabPairing;

  /// No description provided for @usersAdd.
  ///
  /// In ms, this message translates to:
  /// **'Tambah pengguna'**
  String get usersAdd;

  /// No description provided for @usersEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada pengguna.'**
  String get usersEmpty;

  /// No description provided for @usersInactive.
  ///
  /// In ms, this message translates to:
  /// **'Tidak aktif'**
  String get usersInactive;

  /// No description provided for @usersLocked.
  ///
  /// In ms, this message translates to:
  /// **'PIN dikunci'**
  String get usersLocked;

  /// No description provided for @usersPinPending.
  ///
  /// In ms, this message translates to:
  /// **'PIN belum ditetapkan'**
  String get usersPinPending;

  /// No description provided for @userNameLabel.
  ///
  /// In ms, this message translates to:
  /// **'Nama'**
  String get userNameLabel;

  /// No description provided for @userNameHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: Aminah binti Yusof'**
  String get userNameHint;

  /// No description provided for @userNameRequired.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan nama pengguna'**
  String get userNameRequired;

  /// No description provided for @userRolesTitle.
  ///
  /// In ms, this message translates to:
  /// **'Peranan'**
  String get userRolesTitle;

  /// No description provided for @userRolesHint.
  ///
  /// In ms, this message translates to:
  /// **'Seorang boleh memegang lebih daripada satu peranan.'**
  String get userRolesHint;

  /// No description provided for @userRoleRequired.
  ///
  /// In ms, this message translates to:
  /// **'Pilih sekurang-kurangnya satu peranan.'**
  String get userRoleRequired;

  /// No description provided for @roleAdminHint.
  ///
  /// In ms, this message translates to:
  /// **'Semua tetapan, pengguna, peranti dan log perubahan'**
  String get roleAdminHint;

  /// No description provided for @roleTreasurerHint.
  ///
  /// In ms, this message translates to:
  /// **'Kewangan dan tabung surau'**
  String get roleTreasurerHint;

  /// No description provided for @roleMediaHint.
  ///
  /// In ms, this message translates to:
  /// **'Kandungan dan poster'**
  String get roleMediaHint;

  /// No description provided for @roleLive.
  ///
  /// In ms, this message translates to:
  /// **'Siaran Langsung'**
  String get roleLive;

  /// No description provided for @roleLiveHint.
  ///
  /// In ms, this message translates to:
  /// **'Membuka menu Siaran langsung dan tetapannya: kamera luaran, sumber bunyi, TV surau, YouTube dan rakaman'**
  String get roleLiveHint;

  /// No description provided for @usersMediaNoLiveHint.
  ///
  /// In ms, this message translates to:
  /// **'Peranan Media tidak lagi boleh membuat siaran langsung. Beri peranan Siaran Langsung kepada pengguna yang perlu.'**
  String get usersMediaNoLiveHint;

  /// No description provided for @roleAjkHint.
  ///
  /// In ms, this message translates to:
  /// **'Lihat sahaja: tetapan, kandungan dan Kewangan'**
  String get roleAjkHint;

  /// No description provided for @userCreated.
  ///
  /// In ms, this message translates to:
  /// **'{name} ditambah. Seterusnya, daftar peranti mereka.'**
  String userCreated(String name);

  /// No description provided for @userRolesSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan peranan'**
  String get userRolesSave;

  /// No description provided for @userRolesSaved.
  ///
  /// In ms, this message translates to:
  /// **'Peranan disimpan'**
  String get userRolesSaved;

  /// No description provided for @userEnrolDevice.
  ///
  /// In ms, this message translates to:
  /// **'Daftar peranti'**
  String get userEnrolDevice;

  /// No description provided for @userEnrolDeviceHint.
  ///
  /// In ms, this message translates to:
  /// **'Jana kod QR untuk telefon atau iPad {name}.'**
  String userEnrolDeviceHint(String name);

  /// No description provided for @userResetPin.
  ///
  /// In ms, this message translates to:
  /// **'Set semula PIN'**
  String get userResetPin;

  /// No description provided for @userResetPinHint.
  ///
  /// In ms, this message translates to:
  /// **'{name} akan menetapkan PIN baharu semasa membuka kunci seterusnya.'**
  String userResetPinHint(String name);

  /// No description provided for @userResetPinTitle.
  ///
  /// In ms, this message translates to:
  /// **'Set semula PIN {name}?'**
  String userResetPinTitle(String name);

  /// No description provided for @userResetPinLost.
  ///
  /// In ms, this message translates to:
  /// **'Adakah telefon ini hilang?'**
  String get userResetPinLost;

  /// No description provided for @userResetPinLostHint.
  ///
  /// In ms, this message translates to:
  /// **'Tandakan peranti yang hilang. Peranti itu dibatalkan serentak dan tidak boleh menetapkan PIN baharu.'**
  String get userResetPinLostHint;

  /// No description provided for @userResetPinNoDevices.
  ///
  /// In ms, this message translates to:
  /// **'{name} belum ada peranti.'**
  String userResetPinNoDevices(String name);

  /// No description provided for @userResetPinDone.
  ///
  /// In ms, this message translates to:
  /// **'PIN {name} diset semula.'**
  String userResetPinDone(String name);

  /// No description provided for @userResetPinDoneRevoked.
  ///
  /// In ms, this message translates to:
  /// **'PIN {name} diset semula. {n} peranti dibatalkan.'**
  String userResetPinDoneRevoked(String name, int n);

  /// No description provided for @userDeactivate.
  ///
  /// In ms, this message translates to:
  /// **'Nyahaktifkan'**
  String get userDeactivate;

  /// No description provided for @userDeactivateHint.
  ///
  /// In ms, this message translates to:
  /// **'Semua peranti dan kod {name} dibatalkan. Nama kekal dalam log dan rekod kewangan.'**
  String userDeactivateHint(String name);

  /// No description provided for @userDeactivateTitle.
  ///
  /// In ms, this message translates to:
  /// **'Nyahaktifkan {name}?'**
  String userDeactivateTitle(String name);

  /// No description provided for @userDeactivated.
  ///
  /// In ms, this message translates to:
  /// **'{name} dinyahaktifkan.'**
  String userDeactivated(String name);

  /// No description provided for @userNotFound.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna tidak dijumpai.'**
  String get userNotFound;

  /// No description provided for @enrolBoxOnly.
  ///
  /// In ms, this message translates to:
  /// **'Kod peranti mesti dibuat oleh MAXCOM di surau. Gunakan telefon Pentadbir Surau di Wi-Fi surau.'**
  String get enrolBoxOnly;

  /// No description provided for @enrolQrTitle.
  ///
  /// In ms, this message translates to:
  /// **'Daftar peranti'**
  String get enrolQrTitle;

  /// No description provided for @enrolQrFor.
  ///
  /// In ms, this message translates to:
  /// **'Peranti untuk {name}'**
  String enrolQrFor(String name);

  /// No description provided for @enrolQrNameHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: Telefon {name}'**
  String enrolQrNameHint(String name);

  /// No description provided for @enrolQrGenerate.
  ///
  /// In ms, this message translates to:
  /// **'Jana kod QR'**
  String get enrolQrGenerate;

  /// No description provided for @enrolQrScanHint.
  ///
  /// In ms, this message translates to:
  /// **'Minta {name} membuka MAX Admin Client di peranti mereka dan mengimbas kod ini.'**
  String enrolQrScanHint(String name);

  /// No description provided for @enrolQrCodeLabel.
  ///
  /// In ms, this message translates to:
  /// **'Kod semakan'**
  String get enrolQrCodeLabel;

  /// No description provided for @enrolQrExpiresIn.
  ///
  /// In ms, this message translates to:
  /// **'Tamat dalam {time}'**
  String enrolQrExpiresIn(String time);

  /// No description provided for @enrolQrExpired.
  ///
  /// In ms, this message translates to:
  /// **'Kod telah tamat. Jana kod baharu.'**
  String get enrolQrExpired;

  /// No description provided for @enrolQrNew.
  ///
  /// In ms, this message translates to:
  /// **'Jana kod baharu'**
  String get enrolQrNew;

  /// No description provided for @enrolQrCopy.
  ///
  /// In ms, this message translates to:
  /// **'Salin kod'**
  String get enrolQrCopy;

  /// No description provided for @enrolQrCopied.
  ///
  /// In ms, this message translates to:
  /// **'Kod disalin'**
  String get enrolQrCopied;

  /// No description provided for @enrolQrCaHint.
  ///
  /// In ms, this message translates to:
  /// **'Minta mereka bandingkan cap jari sijil ini dengan yang di skrin mereka.'**
  String get enrolQrCaHint;

  /// No description provided for @devicesEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada peranti didaftarkan.'**
  String get devicesEmpty;

  /// No description provided for @devicesPair.
  ///
  /// In ms, this message translates to:
  /// **'Padankan skrin TV'**
  String get devicesPair;

  /// No description provided for @devicesRevoke.
  ///
  /// In ms, this message translates to:
  /// **'Padam'**
  String get devicesRevoke;

  /// No description provided for @devicesRevokeTitle.
  ///
  /// In ms, this message translates to:
  /// **'Padam {name}?'**
  String devicesRevokeTitle(String name);

  /// No description provided for @devicesRevokeBody.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini tidak lagi boleh membuka kunci. Untuk menggunakannya semula, daftar dengan kod QR baharu.'**
  String get devicesRevokeBody;

  /// No description provided for @devicesRevoked.
  ///
  /// In ms, this message translates to:
  /// **'Dipadam'**
  String get devicesRevoked;

  /// No description provided for @devicesRevokedToast.
  ///
  /// In ms, this message translates to:
  /// **'{name} dipadam.'**
  String devicesRevokedToast(String name);

  /// No description provided for @devicesKioskGroup.
  ///
  /// In ms, this message translates to:
  /// **'Skrin TV'**
  String get devicesKioskGroup;

  /// No description provided for @platformAndroid.
  ///
  /// In ms, this message translates to:
  /// **'Android'**
  String get platformAndroid;

  /// No description provided for @platformIosWeb.
  ///
  /// In ms, this message translates to:
  /// **'iPad (Safari)'**
  String get platformIosWeb;

  /// No description provided for @platformWeb.
  ///
  /// In ms, this message translates to:
  /// **'Pelayar web'**
  String get platformWeb;

  /// No description provided for @platformKiosk.
  ///
  /// In ms, this message translates to:
  /// **'Skrin TV'**
  String get platformKiosk;

  /// No description provided for @pairingTitle.
  ///
  /// In ms, this message translates to:
  /// **'Padankan skrin TV'**
  String get pairingTitle;

  /// No description provided for @pairingIntro.
  ///
  /// In ms, this message translates to:
  /// **'Semasa pertama kali dihidupkan, TV menunjukkan kod 6 digit. Masukkan kod itu di sini untuk meluluskan skrin tersebut.'**
  String get pairingIntro;

  /// No description provided for @pairingPendingTitle.
  ///
  /// In ms, this message translates to:
  /// **'Skrin yang menunggu'**
  String get pairingPendingTitle;

  /// No description provided for @pairingPendingNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada skrin sedang menunggu kelulusan.'**
  String get pairingPendingNone;

  /// No description provided for @pairingPendingRow.
  ///
  /// In ms, this message translates to:
  /// **'Dari {ip}, {age} yang lalu'**
  String pairingPendingRow(String ip, String age);

  /// No description provided for @pairingUnknownIp.
  ///
  /// In ms, this message translates to:
  /// **'alamat tidak diketahui'**
  String get pairingUnknownIp;

  /// No description provided for @pairingCodeLabel.
  ///
  /// In ms, this message translates to:
  /// **'Kod di TV'**
  String get pairingCodeLabel;

  /// No description provided for @pairingCodeRequired.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan 6 digit yang ditunjukkan di TV.'**
  String get pairingCodeRequired;

  /// No description provided for @pairingNameLabel.
  ///
  /// In ms, this message translates to:
  /// **'Nama skrin (pilihan)'**
  String get pairingNameLabel;

  /// No description provided for @pairingNameHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: Skrin utama'**
  String get pairingNameHint;

  /// No description provided for @pairingApprove.
  ///
  /// In ms, this message translates to:
  /// **'Luluskan'**
  String get pairingApprove;

  /// No description provided for @pairingDone.
  ///
  /// In ms, this message translates to:
  /// **'Skrin dipadankan: {name}'**
  String pairingDone(String name);

  /// No description provided for @pairingDoneDetail.
  ///
  /// In ms, this message translates to:
  /// **'Permintaan dari {ip}, kod berumur {age}.'**
  String pairingDoneDetail(String ip, String age);

  /// No description provided for @pairingStrangerHint.
  ///
  /// In ms, this message translates to:
  /// **'Pastikan alamat itu TV surau anda, bukan peranti asing.'**
  String get pairingStrangerHint;

  /// No description provided for @ageSeconds.
  ///
  /// In ms, this message translates to:
  /// **'{n} saat'**
  String ageSeconds(int n);

  /// No description provided for @ageMinutes.
  ///
  /// In ms, this message translates to:
  /// **'{n} minit'**
  String ageMinutes(int n);

  /// No description provided for @auditEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada perubahan direkodkan.'**
  String get auditEmpty;

  /// No description provided for @auditFilterAll.
  ///
  /// In ms, this message translates to:
  /// **'Semua'**
  String get auditFilterAll;

  /// No description provided for @auditLoadMore.
  ///
  /// In ms, this message translates to:
  /// **'Muat lagi'**
  String get auditLoadMore;

  /// No description provided for @auditBefore.
  ///
  /// In ms, this message translates to:
  /// **'Sebelum'**
  String get auditBefore;

  /// No description provided for @auditAfter.
  ///
  /// In ms, this message translates to:
  /// **'Selepas'**
  String get auditAfter;

  /// No description provided for @auditNoDetail.
  ///
  /// In ms, this message translates to:
  /// **'Tiada butiran'**
  String get auditNoDetail;

  /// No description provided for @auditEmptyValue.
  ///
  /// In ms, this message translates to:
  /// **'kosong'**
  String get auditEmptyValue;

  /// No description provided for @auditKeyEnabled.
  ///
  /// In ms, this message translates to:
  /// **'Dihidupkan'**
  String get auditKeyEnabled;

  /// No description provided for @auditKeyName.
  ///
  /// In ms, this message translates to:
  /// **'Nama'**
  String get auditKeyName;

  /// No description provided for @auditKeyRoles.
  ///
  /// In ms, this message translates to:
  /// **'Peranan'**
  String get auditKeyRoles;

  /// No description provided for @auditKeyActive.
  ///
  /// In ms, this message translates to:
  /// **'Aktif'**
  String get auditKeyActive;

  /// No description provided for @auditKeyPinRequired.
  ///
  /// In ms, this message translates to:
  /// **'PIN perlu ditetapkan'**
  String get auditKeyPinRequired;

  /// No description provided for @auditKeyPlatform.
  ///
  /// In ms, this message translates to:
  /// **'Jenis peranti'**
  String get auditKeyPlatform;

  /// No description provided for @auditKeyRevoked.
  ///
  /// In ms, this message translates to:
  /// **'Dibatalkan'**
  String get auditKeyRevoked;

  /// No description provided for @auditKeyUser.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna'**
  String get auditKeyUser;

  /// No description provided for @auditKeyId.
  ///
  /// In ms, this message translates to:
  /// **'ID'**
  String get auditKeyId;

  /// No description provided for @auditEntityUsers.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna'**
  String get auditEntityUsers;

  /// No description provided for @auditEntityDevices.
  ///
  /// In ms, this message translates to:
  /// **'Peranti'**
  String get auditEntityDevices;

  /// No description provided for @auditEntitySettings.
  ///
  /// In ms, this message translates to:
  /// **'Konfigurasi'**
  String get auditEntitySettings;

  /// No description provided for @auditEntityContent.
  ///
  /// In ms, this message translates to:
  /// **'Kandungan'**
  String get auditEntityContent;

  /// No description provided for @auditEntityPrayer.
  ///
  /// In ms, this message translates to:
  /// **'Waktu solat'**
  String get auditEntityPrayer;

  /// No description provided for @auditEntityIslamic.
  ///
  /// In ms, this message translates to:
  /// **'Kandungan Islamik'**
  String get auditEntityIslamic;

  /// No description provided for @auditEntityAssets.
  ///
  /// In ms, this message translates to:
  /// **'Fail'**
  String get auditEntityAssets;

  /// No description provided for @auditEntityPrayerDays.
  ///
  /// In ms, this message translates to:
  /// **'Data waktu solat'**
  String get auditEntityPrayerDays;

  /// No description provided for @auditKeyCount.
  ///
  /// In ms, this message translates to:
  /// **'Bilangan hari'**
  String get auditKeyCount;

  /// No description provided for @auditKeyFrom.
  ///
  /// In ms, this message translates to:
  /// **'Dari'**
  String get auditKeyFrom;

  /// No description provided for @auditKeyTo.
  ///
  /// In ms, this message translates to:
  /// **'Hingga'**
  String get auditKeyTo;

  /// No description provided for @auditKeySummary.
  ///
  /// In ms, this message translates to:
  /// **'Ringkasan'**
  String get auditKeySummary;

  /// No description provided for @auditKeyDetail.
  ///
  /// In ms, this message translates to:
  /// **'Butiran'**
  String get auditKeyDetail;

  /// No description provided for @auditActionIslamicFetch.
  ///
  /// In ms, this message translates to:
  /// **'Muat turun'**
  String get auditActionIslamicFetch;

  /// No description provided for @auditSystem.
  ///
  /// In ms, this message translates to:
  /// **'Sistem'**
  String get auditSystem;

  /// No description provided for @thisDevicePlatform.
  ///
  /// In ms, this message translates to:
  /// **'Jenis'**
  String get thisDevicePlatform;

  /// No description provided for @thisDeviceUser.
  ///
  /// In ms, this message translates to:
  /// **'Didaftarkan atas nama'**
  String get thisDeviceUser;

  /// No description provided for @thisDeviceChangePin.
  ///
  /// In ms, this message translates to:
  /// **'Tukar PIN'**
  String get thisDeviceChangePin;

  /// No description provided for @thisDeviceChangePinHint.
  ///
  /// In ms, this message translates to:
  /// **'PIN yang sama digunakan di semua peranti anda.'**
  String get thisDeviceChangePinHint;

  /// No description provided for @pinCurrentLabel.
  ///
  /// In ms, this message translates to:
  /// **'PIN semasa'**
  String get pinCurrentLabel;

  /// No description provided for @pinChanged.
  ///
  /// In ms, this message translates to:
  /// **'PIN ditukar'**
  String get pinChanged;

  /// No description provided for @thisDeviceBiometricHint.
  ///
  /// In ms, this message translates to:
  /// **'Buka kunci dengan cap jari, tanpa menaip PIN.'**
  String get thisDeviceBiometricHint;

  /// No description provided for @thisDeviceBiometricOnTitle.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan PIN anda'**
  String get thisDeviceBiometricOnTitle;

  /// No description provided for @thisDeviceBiometricOnBody.
  ///
  /// In ms, this message translates to:
  /// **'PIN disimpan dengan selamat di peranti ini dan dibuka dengan cap jari anda sahaja.'**
  String get thisDeviceBiometricOnBody;

  /// No description provided for @thisDeviceBiometricOn.
  ///
  /// In ms, this message translates to:
  /// **'Cap jari dihidupkan'**
  String get thisDeviceBiometricOn;

  /// No description provided for @thisDeviceBiometricOff.
  ///
  /// In ms, this message translates to:
  /// **'Cap jari dimatikan'**
  String get thisDeviceBiometricOff;

  /// No description provided for @thisDeviceLogoutHint.
  ///
  /// In ms, this message translates to:
  /// **'Kunci aplikasi ini. Pendaftaran peranti kekal.'**
  String get thisDeviceLogoutHint;

  /// No description provided for @thisDeviceForget.
  ///
  /// In ms, this message translates to:
  /// **'Lupakan peranti ini'**
  String get thisDeviceForget;

  /// No description provided for @thisDeviceForgetHint.
  ///
  /// In ms, this message translates to:
  /// **'Padam kunci dan pendaftaran di peranti ini. Anda memerlukan kod QR baharu untuk menggunakannya semula.'**
  String get thisDeviceForgetHint;

  /// No description provided for @thisDeviceForgetTitle.
  ///
  /// In ms, this message translates to:
  /// **'Lupakan peranti ini?'**
  String get thisDeviceForgetTitle;

  /// No description provided for @thisDeviceForgetConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Lupakan'**
  String get thisDeviceForgetConfirm;

  /// No description provided for @settingsListHint.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan atau matikan setiap ciri dan laraskan tetapannya.'**
  String get settingsListHint;

  /// No description provided for @settingsReadOnlyHint.
  ///
  /// In ms, this message translates to:
  /// **'Anda boleh melihat tetapan tetapi tidak mengubahnya.'**
  String get settingsReadOnlyHint;

  /// No description provided for @settingsLockedHint.
  ///
  /// In ms, this message translates to:
  /// **'Ciri asas ini sentiasa hidup dan tidak boleh dimatikan.'**
  String get settingsLockedHint;

  /// No description provided for @settingsFeatureOffHint.
  ///
  /// In ms, this message translates to:
  /// **'Ciri ini dimatikan. Tetapannya disimpan dan digunakan semula apabila dihidupkan.'**
  String get settingsFeatureOffHint;

  /// No description provided for @settingsNoSettings.
  ///
  /// In ms, this message translates to:
  /// **'Ciri ini tiada tetapan lain. Hidupkan atau matikan sahaja.'**
  String get settingsNoSettings;

  /// No description provided for @settingsSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan'**
  String get settingsSave;

  /// No description provided for @settingsSaved.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan disimpan'**
  String get settingsSaved;

  /// No description provided for @settingsChangedElsewhere.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan ini telah diubah di peranti lain. Menyimpan sekarang akan menggantikannya.'**
  String get settingsChangedElsewhere;

  /// No description provided for @settingsReset.
  ///
  /// In ms, this message translates to:
  /// **'Set semula kepada tetapan asal'**
  String get settingsReset;

  /// No description provided for @settingsResetTitle.
  ///
  /// In ms, this message translates to:
  /// **'Set semula {feature}?'**
  String settingsResetTitle(String feature);

  /// No description provided for @settingsResetBody.
  ///
  /// In ms, this message translates to:
  /// **'Semua tetapan ciri ini kembali kepada nilai asal MAXCOM.'**
  String get settingsResetBody;

  /// No description provided for @settingsResetDone.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan asal dipulihkan'**
  String get settingsResetDone;

  /// No description provided for @settingsCopyToAllDays.
  ///
  /// In ms, this message translates to:
  /// **'Salin ke semua hari'**
  String get settingsCopyToAllDays;

  /// No description provided for @settingsCopiedToAllDays.
  ///
  /// In ms, this message translates to:
  /// **'Nilai {day} disalin ke semua hari'**
  String settingsCopiedToAllDays(String day);

  /// No description provided for @settingsOptionalHint.
  ///
  /// In ms, this message translates to:
  /// **'Biarkan kosong untuk tetapan asal.'**
  String get settingsOptionalHint;

  /// No description provided for @settingsShortNameHint.
  ///
  /// In ms, this message translates to:
  /// **'cth. SDM'**
  String get settingsShortNameHint;

  /// No description provided for @settingsShortNameHelper.
  ///
  /// In ms, this message translates to:
  /// **'Kosongkan untuk menggunakan nama surau.'**
  String get settingsShortNameHelper;

  /// No description provided for @settingsDecrease.
  ///
  /// In ms, this message translates to:
  /// **'Kurang'**
  String get settingsDecrease;

  /// No description provided for @settingsIncrease.
  ///
  /// In ms, this message translates to:
  /// **'Tambah'**
  String get settingsIncrease;

  /// No description provided for @settingsNotFound.
  ///
  /// In ms, this message translates to:
  /// **'Ciri tidak dijumpai.'**
  String get settingsNotFound;

  /// No description provided for @settingsSwitchedOn.
  ///
  /// In ms, this message translates to:
  /// **'{feature} dihidupkan'**
  String settingsSwitchedOn(String feature);

  /// No description provided for @settingsSwitchedOff.
  ///
  /// In ms, this message translates to:
  /// **'{feature} dimatikan'**
  String settingsSwitchedOff(String feature);

  /// No description provided for @settingsBackgroundsBuiltIn.
  ///
  /// In ms, this message translates to:
  /// **'Gambar sedia ada'**
  String get settingsBackgroundsBuiltIn;

  /// No description provided for @settingsBackgroundsUploaded.
  ///
  /// In ms, this message translates to:
  /// **'Gambar dimuat naik'**
  String get settingsBackgroundsUploaded;

  /// No description provided for @settingsBackgroundsHint.
  ///
  /// In ms, this message translates to:
  /// **'Gambar yang ditanda bergilir di TV mengikut tetapan Tukar gambar.'**
  String get settingsBackgroundsHint;

  /// No description provided for @settingsBackgroundsEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Tiada gambar dipilih. TV menggunakan gambar pertama sedia ada.'**
  String get settingsBackgroundsEmpty;

  /// No description provided for @settingsBackgroundsNone.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada gambar dimuat naik.'**
  String get settingsBackgroundsNone;

  /// No description provided for @settingsBackgroundsOffline.
  ///
  /// In ms, this message translates to:
  /// **'Senarai gambar dimuat naik tidak dapat dibaca sekarang. Gambar sedia ada masih boleh dipilih.'**
  String get settingsBackgroundsOffline;

  /// No description provided for @settingsBackgroundsOrder.
  ///
  /// In ms, this message translates to:
  /// **'Nombor pada gambar ialah susunan giliran di TV. Ketik gambar mengikut susunan yang dikehendaki.'**
  String get settingsBackgroundsOrder;

  /// No description provided for @settingsBackgroundsUpload.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik gambar latar'**
  String get settingsBackgroundsUpload;

  /// No description provided for @settingsBackgroundsShowOthers.
  ///
  /// In ms, this message translates to:
  /// **'Tunjuk gambar lain ({n})'**
  String settingsBackgroundsShowOthers(int n);

  /// No description provided for @settingsBackgroundsHideOthers.
  ///
  /// In ms, this message translates to:
  /// **'Sembunyikan gambar lain'**
  String get settingsBackgroundsHideOthers;

  /// No description provided for @settingsBackgroundsOthersHint.
  ///
  /// In ms, this message translates to:
  /// **'Gambar penceramah, poster dan kandungan lain, serta gambar yang tidak sesuai dengan bentuk skrin TV. Gambar ini masih boleh dipilih sebagai latar.'**
  String get settingsBackgroundsOthersHint;

  /// No description provided for @settingsBackgroundUploaded.
  ///
  /// In ms, this message translates to:
  /// **'Gambar latar disimpan, akan dimuat naik'**
  String get settingsBackgroundUploaded;

  /// No description provided for @settingsBackgroundTile.
  ///
  /// In ms, this message translates to:
  /// **'Gambar dimuat naik {n}'**
  String settingsBackgroundTile(int n);

  /// No description provided for @settingsBackgroundRemove.
  ///
  /// In ms, this message translates to:
  /// **'Buang {name}'**
  String settingsBackgroundRemove(String name);

  /// No description provided for @settingsBuiltInImage.
  ///
  /// In ms, this message translates to:
  /// **'Gambar {n}'**
  String settingsBuiltInImage(int n);

  /// No description provided for @contentKindsHint.
  ///
  /// In ms, this message translates to:
  /// **'Pilih jenis kandungan untuk dilihat atau disunting.'**
  String get contentKindsHint;

  /// No description provided for @contentAdd.
  ///
  /// In ms, this message translates to:
  /// **'Tambah {kind}'**
  String contentAdd(String kind);

  /// No description provided for @contentEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada {kind}.'**
  String contentEmpty(String kind);

  /// No description provided for @contentSearchHint.
  ///
  /// In ms, this message translates to:
  /// **'Cari'**
  String get contentSearchHint;

  /// No description provided for @contentZikirSettings.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan paparan zikir'**
  String get contentZikirSettings;

  /// No description provided for @contentZikirSettingsHint.
  ///
  /// In ms, this message translates to:
  /// **'Masa zikir bermula, tempoh setiap zikir, jam dan rupa skrin'**
  String get contentZikirSettingsHint;

  /// No description provided for @contentNoMatch.
  ///
  /// In ms, this message translates to:
  /// **'Tiada padanan.'**
  String get contentNoMatch;

  /// No description provided for @contentCount.
  ///
  /// In ms, this message translates to:
  /// **'{n} rekod'**
  String contentCount(int n);

  /// No description provided for @contentNew.
  ///
  /// In ms, this message translates to:
  /// **'{kind} baharu'**
  String contentNew(String kind);

  /// No description provided for @contentEdit.
  ///
  /// In ms, this message translates to:
  /// **'Sunting {kind}'**
  String contentEdit(String kind);

  /// No description provided for @contentSaved.
  ///
  /// In ms, this message translates to:
  /// **'{kind} disimpan.'**
  String contentSaved(String kind);

  /// No description provided for @contentDeleteTitle.
  ///
  /// In ms, this message translates to:
  /// **'Padam {kind} ini?'**
  String contentDeleteTitle(String kind);

  /// No description provided for @contentDeleteBody.
  ///
  /// In ms, this message translates to:
  /// **'Ia akan dibuang dari TV serta-merta dan tidak boleh dipulihkan.'**
  String get contentDeleteBody;

  /// No description provided for @contentDeleted.
  ///
  /// In ms, this message translates to:
  /// **'{kind} dipadam.'**
  String contentDeleted(String kind);

  /// No description provided for @contentNotFound.
  ///
  /// In ms, this message translates to:
  /// **'Rekod tidak dijumpai.'**
  String get contentNotFound;

  /// No description provided for @contentCancelledBadge.
  ///
  /// In ms, this message translates to:
  /// **'Batal'**
  String get contentCancelledBadge;

  /// No description provided for @contentCancelledHint.
  ///
  /// In ms, this message translates to:
  /// **'Kuliah yang dibatalkan ditanda Batal di TV dan tidak dipadam.'**
  String get contentCancelledHint;

  /// No description provided for @contentRefMissing.
  ///
  /// In ms, this message translates to:
  /// **'{what} tidak dijumpai'**
  String contentRefMissing(String what);

  /// No description provided for @contentRefUnknown.
  ///
  /// In ms, this message translates to:
  /// **'{what} tidak diketahui'**
  String contentRefUnknown(String what);

  /// No description provided for @contentPickRef.
  ///
  /// In ms, this message translates to:
  /// **'Pilih {what}'**
  String contentPickRef(String what);

  /// No description provided for @contentNoRefItems.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada {what}. Tambah dahulu di bahagian {what}.'**
  String contentNoRefItems(String what);

  /// No description provided for @contentDateHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: 2026-11-05'**
  String get contentDateHint;

  /// No description provided for @contentTimeHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: 19:15'**
  String get contentTimeHint;

  /// No description provided for @contentDateTimeHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: 2026-11-20T20:30'**
  String get contentDateTimeHint;

  /// No description provided for @contentPickDate.
  ///
  /// In ms, this message translates to:
  /// **'Pilih tarikh'**
  String get contentPickDate;

  /// No description provided for @contentPickTime.
  ///
  /// In ms, this message translates to:
  /// **'Pilih masa'**
  String get contentPickTime;

  /// No description provided for @contentDaysHint.
  ///
  /// In ms, this message translates to:
  /// **'Pilih hari ia dipaparkan.'**
  String get contentDaysHint;

  /// No description provided for @contentEveryDay.
  ///
  /// In ms, this message translates to:
  /// **'Setiap hari'**
  String get contentEveryDay;

  /// No description provided for @contentOptional.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan'**
  String get contentOptional;

  /// No description provided for @contentNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada'**
  String get contentNone;

  /// No description provided for @contentUntil.
  ///
  /// In ms, this message translates to:
  /// **'hingga'**
  String get contentUntil;

  /// No description provided for @contentShownFromTo.
  ///
  /// In ms, this message translates to:
  /// **'{from} hingga {to}'**
  String contentShownFromTo(String from, String to);

  /// No description provided for @contentSurah.
  ///
  /// In ms, this message translates to:
  /// **'Surah {n} · {name}'**
  String contentSurah(int n, String name);

  /// No description provided for @contentMinutesBefore.
  ///
  /// In ms, this message translates to:
  /// **'{n} minit sebelum {slot}'**
  String contentMinutesBefore(int n, String slot);

  /// No description provided for @contentOff.
  ///
  /// In ms, this message translates to:
  /// **'Dimatikan'**
  String get contentOff;

  /// No description provided for @contentOrder.
  ///
  /// In ms, this message translates to:
  /// **'Susunan {n}'**
  String contentOrder(int n);

  /// No description provided for @contentRepeat.
  ///
  /// In ms, this message translates to:
  /// **'{n} kali'**
  String contentRepeat(int n);

  /// No description provided for @contentCharsLeft.
  ///
  /// In ms, this message translates to:
  /// **'{n} aksara lagi'**
  String contentCharsLeft(int n);

  /// No description provided for @contentPhoneHint.
  ///
  /// In ms, this message translates to:
  /// **'Nombor ini untuk AJK sahaja dan tidak dipaparkan di TV.'**
  String get contentPhoneHint;

  /// No description provided for @contentAssetHint.
  ///
  /// In ms, this message translates to:
  /// **'Gambar dikecilkan secara automatik sebelum dimuat naik.'**
  String get contentAssetHint;

  /// No description provided for @imagePick.
  ///
  /// In ms, this message translates to:
  /// **'Pilih gambar'**
  String get imagePick;

  /// No description provided for @imageChange.
  ///
  /// In ms, this message translates to:
  /// **'Tukar gambar'**
  String get imageChange;

  /// No description provided for @imageRemove.
  ///
  /// In ms, this message translates to:
  /// **'Buang gambar'**
  String get imageRemove;

  /// No description provided for @imagePreparing.
  ///
  /// In ms, this message translates to:
  /// **'Menyediakan gambar'**
  String get imagePreparing;

  /// No description provided for @imageUploading.
  ///
  /// In ms, this message translates to:
  /// **'Menyimpan gambar'**
  String get imageUploading;

  /// No description provided for @imageQueued.
  ///
  /// In ms, this message translates to:
  /// **'Memuat naik…'**
  String get imageQueued;

  /// No description provided for @imageLost.
  ///
  /// In ms, this message translates to:
  /// **'Gagal dimuat naik'**
  String get imageLost;

  /// No description provided for @imageChooseAgain.
  ///
  /// In ms, this message translates to:
  /// **'Pilih semula gambar'**
  String get imageChooseAgain;

  /// No description provided for @imageUploaded.
  ///
  /// In ms, this message translates to:
  /// **'Gambar dimuat naik'**
  String get imageUploaded;

  /// No description provided for @imageSaved.
  ///
  /// In ms, this message translates to:
  /// **'Gambar disimpan, akan dimuat naik'**
  String get imageSaved;

  /// No description provided for @imagePickFailed.
  ///
  /// In ms, this message translates to:
  /// **'Gambar tidak dapat dibaca. Cuba gambar lain.'**
  String get imagePickFailed;

  /// No description provided for @imageFailed.
  ///
  /// In ms, this message translates to:
  /// **'Gambar tidak dapat dimuat naik.'**
  String get imageFailed;

  /// No description provided for @imageNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada gambar'**
  String get imageNone;

  /// No description provided for @imageSize.
  ///
  /// In ms, this message translates to:
  /// **'{w} x {h} piksel'**
  String imageSize(int w, int h);

  /// No description provided for @imageAdjust.
  ///
  /// In ms, this message translates to:
  /// **'Laraskan gambar'**
  String get imageAdjust;

  /// No description provided for @imageAdjustLogo.
  ///
  /// In ms, this message translates to:
  /// **'Laraskan logo'**
  String get imageAdjustLogo;

  /// No description provided for @imageAdjusted.
  ///
  /// In ms, this message translates to:
  /// **'Gambar dilaraskan'**
  String get imageAdjusted;

  /// No description provided for @imageAdjustHint.
  ///
  /// In ms, this message translates to:
  /// **'Seret untuk mengalih, cubit atau gulung tetikus untuk zum. Papan kekunci: anak panah mengalih, tambah dan tolak zum, R putar.'**
  String get imageAdjustHint;

  /// No description provided for @imageFrameHint.
  ///
  /// In ms, this message translates to:
  /// **'Seret tepi bingkai untuk mengubah kawasan yang dipaparkan.'**
  String get imageFrameHint;

  /// No description provided for @imageZoomIn.
  ///
  /// In ms, this message translates to:
  /// **'Zum masuk'**
  String get imageZoomIn;

  /// No description provided for @imageZoomOut.
  ///
  /// In ms, this message translates to:
  /// **'Zum keluar'**
  String get imageZoomOut;

  /// No description provided for @imageRotate.
  ///
  /// In ms, this message translates to:
  /// **'Putar 90 darjah'**
  String get imageRotate;

  /// No description provided for @imageReset.
  ///
  /// In ms, this message translates to:
  /// **'Set semula'**
  String get imageReset;

  /// No description provided for @imageStep.
  ///
  /// In ms, this message translates to:
  /// **'Langkah {n} daripada {total}'**
  String imageStep(int n, int total);

  /// No description provided for @imageStepCrop.
  ///
  /// In ms, this message translates to:
  /// **'Potong dan latar'**
  String get imageStepCrop;

  /// No description provided for @imageStepSquare.
  ///
  /// In ms, this message translates to:
  /// **'Ikon segi empat'**
  String get imageStepSquare;

  /// No description provided for @imageStepNext.
  ///
  /// In ms, this message translates to:
  /// **'Seterusnya'**
  String get imageStepNext;

  /// No description provided for @imageStepBack.
  ///
  /// In ms, this message translates to:
  /// **'Kembali'**
  String get imageStepBack;

  /// No description provided for @imageBgTitle.
  ///
  /// In ms, this message translates to:
  /// **'Latar belakang'**
  String get imageBgTitle;

  /// No description provided for @imageBgRemove.
  ///
  /// In ms, this message translates to:
  /// **'Buang latar putih'**
  String get imageBgRemove;

  /// No description provided for @imageBgRemoveColour.
  ///
  /// In ms, this message translates to:
  /// **'Buang warna latar'**
  String get imageBgRemoveColour;

  /// No description provided for @imageBgCard.
  ///
  /// In ms, this message translates to:
  /// **'Letak atas kad cerah'**
  String get imageBgCard;

  /// No description provided for @imageBgKeep.
  ///
  /// In ms, this message translates to:
  /// **'Kekalkan'**
  String get imageBgKeep;

  /// No description provided for @imageBgNotPlain.
  ///
  /// In ms, this message translates to:
  /// **'Latar gambar ini tidak sekata. Membuang latar mungkin tidak kemas.'**
  String get imageBgNotPlain;

  /// No description provided for @imageBgTransparent.
  ///
  /// In ms, this message translates to:
  /// **'Latar gambar ini sudah lutsinar.'**
  String get imageBgTransparent;

  /// No description provided for @imageBefore.
  ///
  /// In ms, this message translates to:
  /// **'Sebelum'**
  String get imageBefore;

  /// No description provided for @imageAfter.
  ///
  /// In ms, this message translates to:
  /// **'Selepas'**
  String get imageAfter;

  /// No description provided for @imageSquareHint.
  ///
  /// In ms, this message translates to:
  /// **'Bahagian ini menjadi ikon aplikasi dan ikon pelayar.'**
  String get imageSquareHint;

  /// No description provided for @imageAppIcon.
  ///
  /// In ms, this message translates to:
  /// **'Ikon aplikasi'**
  String get imageAppIcon;

  /// No description provided for @imageFavicon.
  ///
  /// In ms, this message translates to:
  /// **'Ikon pelayar'**
  String get imageFavicon;

  /// No description provided for @logoHeaderPreview.
  ///
  /// In ms, this message translates to:
  /// **'Rupa di skrin TV dan aplikasi'**
  String get logoHeaderPreview;

  /// No description provided for @previewPhaseBiasa.
  ///
  /// In ms, this message translates to:
  /// **'Biasa'**
  String get previewPhaseBiasa;

  /// No description provided for @previewPhaseAzan.
  ///
  /// In ms, this message translates to:
  /// **'Azan'**
  String get previewPhaseAzan;

  /// No description provided for @previewPhaseIqamah.
  ///
  /// In ms, this message translates to:
  /// **'Iqamah'**
  String get previewPhaseIqamah;

  /// No description provided for @previewPhaseSolat.
  ///
  /// In ms, this message translates to:
  /// **'Solat'**
  String get previewPhaseSolat;

  /// No description provided for @previewPhaseJumaat.
  ///
  /// In ms, this message translates to:
  /// **'Jumaat'**
  String get previewPhaseJumaat;

  /// No description provided for @previewPhaseNoData.
  ///
  /// In ms, this message translates to:
  /// **'Tiada data'**
  String get previewPhaseNoData;

  /// No description provided for @previewIntro.
  ///
  /// In ms, this message translates to:
  /// **'Paparan sebenar skrin TV surau. Pilih keadaan untuk melihat rupanya; pratonton ini tidak mengubah apa-apa di MAXCOM.'**
  String get previewIntro;

  /// No description provided for @previewPhaseNeedsData.
  ///
  /// In ms, this message translates to:
  /// **'Butang keadaan memerlukan data waktu solat dari MAXCOM.'**
  String get previewPhaseNeedsData;

  /// No description provided for @previewLive.
  ///
  /// In ms, this message translates to:
  /// **'Masa sebenar'**
  String get previewLive;

  /// No description provided for @previewClockFrom.
  ///
  /// In ms, this message translates to:
  /// **'Jam skrin bermula {when}'**
  String previewClockFrom(String when);

  /// No description provided for @previewReload.
  ///
  /// In ms, this message translates to:
  /// **'Muat semula'**
  String get previewReload;

  /// No description provided for @previewNoSession.
  ///
  /// In ms, this message translates to:
  /// **'Buka kunci semula untuk melihat pratonton.'**
  String get previewNoSession;

  /// No description provided for @previewTlsFailed.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton tidak dapat disambung dengan selamat. Cuba lagi.'**
  String get previewTlsFailed;

  /// No description provided for @previewLoadFailed.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton tidak dapat dipaparkan. Semak sambungan rangkaian, kemudian cuba lagi.'**
  String get previewLoadFailed;

  /// No description provided for @previewTlsExpected.
  ///
  /// In ms, this message translates to:
  /// **'Sijil dijangka (SHA-256)'**
  String get previewTlsExpected;

  /// No description provided for @previewTlsPresented.
  ///
  /// In ms, this message translates to:
  /// **'Sijil yang diberikan (SHA-256)'**
  String get previewTlsPresented;

  /// No description provided for @posterPreviewButton.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton di TV'**
  String get posterPreviewButton;

  /// No description provided for @posterPreviewTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton poster'**
  String get posterPreviewTitle;

  /// No description provided for @posterPreviewHint.
  ///
  /// In ms, this message translates to:
  /// **'Beginilah rupa poster ini di TV surau. Tiada apa yang berubah pada TV sebenar.'**
  String get posterPreviewHint;

  /// No description provided for @posterPreviewNeedsImage.
  ///
  /// In ms, this message translates to:
  /// **'Pilih gambar poster dahulu.'**
  String get posterPreviewNeedsImage;

  /// No description provided for @logoHint.
  ///
  /// In ms, this message translates to:
  /// **'PNG atau JPEG. Logo lebar atau segi empat sama; latar putih boleh dibuang selepas dipilih.'**
  String get logoHint;

  /// No description provided for @logoNotImage.
  ///
  /// In ms, this message translates to:
  /// **'Logo mesti gambar PNG atau JPEG.'**
  String get logoNotImage;

  /// No description provided for @logoMissing.
  ///
  /// In ms, this message translates to:
  /// **'Gambar logo tidak dijumpai di MAXCOM. Pilih semula.'**
  String get logoMissing;

  /// No description provided for @settingsPrayerDataHint.
  ///
  /// In ms, this message translates to:
  /// **'Muat turun dari e-Solat atau muat naik CSV'**
  String get settingsPrayerDataHint;

  /// No description provided for @settingsIslamicRow.
  ///
  /// In ms, this message translates to:
  /// **'Al-Quran & audio tilawah'**
  String get settingsIslamicRow;

  /// No description provided for @settingsIslamicHint.
  ///
  /// In ms, this message translates to:
  /// **'Teks Al-Quran dan audio tilawah untuk skrin TV'**
  String get settingsIslamicHint;

  /// No description provided for @islamicIntro.
  ///
  /// In ms, this message translates to:
  /// **'Kandungan yang disimpan di MAXCOM supaya skrin TV boleh memaparkannya tanpa internet.'**
  String get islamicIntro;

  /// No description provided for @islamicQuranTitle.
  ///
  /// In ms, this message translates to:
  /// **'Teks Al-Quran'**
  String get islamicQuranTitle;

  /// No description provided for @islamicQuranPresent.
  ///
  /// In ms, this message translates to:
  /// **'Teks Al-Quran tersedia'**
  String get islamicQuranPresent;

  /// No description provided for @islamicQuranAbsent.
  ///
  /// In ms, this message translates to:
  /// **'Teks Al-Quran belum dimuat turun'**
  String get islamicQuranAbsent;

  /// No description provided for @islamicQuranDetail.
  ///
  /// In ms, this message translates to:
  /// **'{ayat} ayat, versi {version}'**
  String islamicQuranDetail(int ayat, String version);

  /// No description provided for @islamicQuranCount.
  ///
  /// In ms, this message translates to:
  /// **'{ayat} ayat'**
  String islamicQuranCount(int ayat);

  /// No description provided for @islamicQuranHint.
  ///
  /// In ms, this message translates to:
  /// **'Dipaparkan pada kad ayat dan pembaca Al-Quran di skrin TV.'**
  String get islamicQuranHint;

  /// No description provided for @islamicAudioTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tilawah (audio)'**
  String get islamicAudioTitle;

  /// No description provided for @islamicReciter.
  ///
  /// In ms, this message translates to:
  /// **'Qari: {reciter}'**
  String islamicReciter(String reciter);

  /// No description provided for @islamicSurahsStored.
  ///
  /// In ms, this message translates to:
  /// **'{n} surah tersimpan'**
  String islamicSurahsStored(int n);

  /// No description provided for @islamicNoSurahs.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada surah tersimpan'**
  String get islamicNoSurahs;

  /// No description provided for @islamicCacheUsage.
  ///
  /// In ms, this message translates to:
  /// **'{used} MB daripada {max} MB digunakan'**
  String islamicCacheUsage(int used, int max);

  /// No description provided for @islamicSurahPick.
  ///
  /// In ms, this message translates to:
  /// **'Pilih surah'**
  String get islamicSurahPick;

  /// No description provided for @islamicSurahSearch.
  ///
  /// In ms, this message translates to:
  /// **'Cari nama atau nombor surah'**
  String get islamicSurahSearch;

  /// No description provided for @islamicSurahStored.
  ///
  /// In ms, this message translates to:
  /// **'Tersimpan'**
  String get islamicSurahStored;

  /// No description provided for @islamicBusy.
  ///
  /// In ms, this message translates to:
  /// **'Sedang memuat turun'**
  String get islamicBusy;

  /// No description provided for @islamicJobQuran.
  ///
  /// In ms, this message translates to:
  /// **'Memuat turun teks Al-Quran'**
  String get islamicJobQuran;

  /// No description provided for @islamicJobSurah.
  ///
  /// In ms, this message translates to:
  /// **'Memuat turun surah {surah}'**
  String islamicJobSurah(String surah);

  /// No description provided for @islamicJobDone.
  ///
  /// In ms, this message translates to:
  /// **'Selesai'**
  String get islamicJobDone;

  /// No description provided for @islamicJobDoneQuran.
  ///
  /// In ms, this message translates to:
  /// **'Teks Al-Quran sudah disimpan di MAXCOM.'**
  String get islamicJobDoneQuran;

  /// No description provided for @islamicJobDoneSurah.
  ///
  /// In ms, this message translates to:
  /// **'Surah {surah} sudah disimpan di MAXCOM.'**
  String islamicJobDoneSurah(String surah);

  /// No description provided for @islamicJobFailed.
  ///
  /// In ms, this message translates to:
  /// **'Muat turun gagal'**
  String get islamicJobFailed;

  /// No description provided for @islamicReadOnly.
  ///
  /// In ms, this message translates to:
  /// **'Hanya pentadbir yang boleh memuat turun kandungan.'**
  String get islamicReadOnly;

  /// No description provided for @prayerDataDaysAhead.
  ///
  /// In ms, this message translates to:
  /// **'hari data waktu solat ke hadapan'**
  String get prayerDataDaysAhead;

  /// No description provided for @prayerDataDaysUnknown.
  ///
  /// In ms, this message translates to:
  /// **'Belum diketahui'**
  String get prayerDataDaysUnknown;

  /// No description provided for @prayerDataZone.
  ///
  /// In ms, this message translates to:
  /// **'Zon {zone}'**
  String prayerDataZone(String zone);

  /// No description provided for @prayerDataZoneUnknown.
  ///
  /// In ms, this message translates to:
  /// **'Zon waktu solat belum diketahui.'**
  String get prayerDataZoneUnknown;

  /// No description provided for @prayerDataLow.
  ///
  /// In ms, this message translates to:
  /// **'Data hampir habis. Muat turun tahun seterusnya sekarang.'**
  String get prayerDataLow;

  /// No description provided for @prayerDataNoYear.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada data waktu solat untuk tahun {year}.'**
  String prayerDataNoYear(int year);

  /// No description provided for @prayerDataYearChoose.
  ///
  /// In ms, this message translates to:
  /// **'Pilih tahun'**
  String get prayerDataYearChoose;

  /// No description provided for @prayerDataReplaceNote.
  ///
  /// In ms, this message translates to:
  /// **'Data sedia ada untuk tahun {year} akan diganti.'**
  String prayerDataReplaceNote(int year);

  /// No description provided for @prayerDataReplaceTitle.
  ///
  /// In ms, this message translates to:
  /// **'Ganti data sedia ada?'**
  String get prayerDataReplaceTitle;

  /// No description provided for @prayerDataReplaceAction.
  ///
  /// In ms, this message translates to:
  /// **'Ganti'**
  String get prayerDataReplaceAction;

  /// No description provided for @prayerDataPickFile.
  ///
  /// In ms, this message translates to:
  /// **'Pilih fail CSV'**
  String get prayerDataPickFile;

  /// No description provided for @prayerDataFileTooBig.
  ///
  /// In ms, this message translates to:
  /// **'Fail terlalu besar. Had ialah 1 MB.'**
  String get prayerDataFileTooBig;

  /// No description provided for @prayerDataFileUnreadable.
  ///
  /// In ms, this message translates to:
  /// **'Fail tidak dapat dibaca.'**
  String get prayerDataFileUnreadable;

  /// No description provided for @statusPrayerDataNone.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada data waktu solat. Muat turun atau muat naik sekarang.'**
  String get statusPrayerDataNone;

  /// No description provided for @prayerDataUpdateTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kemas kini data'**
  String get prayerDataUpdateTitle;

  /// No description provided for @prayerDataYearLine.
  ///
  /// In ms, this message translates to:
  /// **'Data tahun {year}'**
  String prayerDataYearLine(int year);

  /// No description provided for @fetchFromSource.
  ///
  /// In ms, this message translates to:
  /// **'Muat turun dari {source} ke dalam MAXCOM'**
  String fetchFromSource(String source);

  /// No description provided for @refetchFromSource.
  ///
  /// In ms, this message translates to:
  /// **'Muat turun semula dari {source}'**
  String refetchFromSource(String source);

  /// No description provided for @prayerDataFetchHint.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM memuat turun terus dari e-Solat JAKIM. Perlu internet di surau.'**
  String get prayerDataFetchHint;

  /// No description provided for @prayerDataUploadCsv.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik CSV'**
  String get prayerDataUploadCsv;

  /// No description provided for @prayerDataUploadHint.
  ///
  /// In ms, this message translates to:
  /// **'Fail CSV tahunan dari laman e-Solat untuk zon ini.'**
  String get prayerDataUploadHint;

  /// No description provided for @prayerDataPasteTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tampal kandungan CSV'**
  String get prayerDataPasteTitle;

  /// No description provided for @prayerDataPasteHint.
  ///
  /// In ms, this message translates to:
  /// **'Buka fail CSV e-Solat, salin semua kandungannya dan tampal di sini.'**
  String get prayerDataPasteHint;

  /// No description provided for @prayerDataPasteLabel.
  ///
  /// In ms, this message translates to:
  /// **'Kandungan CSV'**
  String get prayerDataPasteLabel;

  /// No description provided for @prayerDataPasteEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Tampal kandungan CSV dahulu.'**
  String get prayerDataPasteEmpty;

  /// No description provided for @prayerDataWorkingFetch.
  ///
  /// In ms, this message translates to:
  /// **'Sedang memuat turun dari e-Solat'**
  String get prayerDataWorkingFetch;

  /// No description provided for @prayerDataWorkingUpload.
  ///
  /// In ms, this message translates to:
  /// **'Sedang memuat naik'**
  String get prayerDataWorkingUpload;

  /// No description provided for @prayerDataResultTitle.
  ///
  /// In ms, this message translates to:
  /// **'Data waktu solat dikemas kini'**
  String get prayerDataResultTitle;

  /// No description provided for @prayerDataResult.
  ///
  /// In ms, this message translates to:
  /// **'Ditambah {n}, diganti {m}'**
  String prayerDataResult(int n, int m);

  /// No description provided for @liveTitle.
  ///
  /// In ms, this message translates to:
  /// **'Siaran langsung'**
  String get liveTitle;

  /// No description provided for @liveStart.
  ///
  /// In ms, this message translates to:
  /// **'Mula siaran'**
  String get liveStart;

  /// No description provided for @liveStop.
  ///
  /// In ms, this message translates to:
  /// **'Berhenti'**
  String get liveStop;

  /// No description provided for @liveStopConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Hentikan siaran?'**
  String get liveStopConfirm;

  /// No description provided for @liveStopConfirmBody.
  ///
  /// In ms, this message translates to:
  /// **'TV surau dan YouTube akan berhenti menerima siaran ini.'**
  String get liveStopConfirmBody;

  /// No description provided for @liveStopConfirmAction.
  ///
  /// In ms, this message translates to:
  /// **'Hentikan'**
  String get liveStopConfirmAction;

  /// No description provided for @liveStarting.
  ///
  /// In ms, this message translates to:
  /// **'Sedang bermula'**
  String get liveStarting;

  /// No description provided for @liveStopping.
  ///
  /// In ms, this message translates to:
  /// **'Sedang berhenti'**
  String get liveStopping;

  /// No description provided for @livePreparing.
  ///
  /// In ms, this message translates to:
  /// **'Menyediakan kamera'**
  String get livePreparing;

  /// No description provided for @liveKiosk.
  ///
  /// In ms, this message translates to:
  /// **'TV surau'**
  String get liveKiosk;

  /// No description provided for @liveKioskHint.
  ///
  /// In ms, this message translates to:
  /// **'Melalui Wi-Fi surau'**
  String get liveKioskHint;

  /// No description provided for @liveYoutube.
  ///
  /// In ms, this message translates to:
  /// **'YouTube'**
  String get liveYoutube;

  /// No description provided for @liveYoutubeHint.
  ///
  /// In ms, this message translates to:
  /// **'Saluran YouTube surau'**
  String get liveYoutubeHint;

  /// No description provided for @liveRecording.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman'**
  String get liveRecording;

  /// No description provided for @liveRecordingOn.
  ///
  /// In ms, this message translates to:
  /// **'Merakam'**
  String get liveRecordingOn;

  /// No description provided for @liveRecordingOff.
  ///
  /// In ms, this message translates to:
  /// **'Dimatikan'**
  String get liveRecordingOff;

  /// No description provided for @liveRecordingWithLive.
  ///
  /// In ms, this message translates to:
  /// **'Bermula bersama siaran'**
  String get liveRecordingWithLive;

  /// No description provided for @liveRecordingParts.
  ///
  /// In ms, this message translates to:
  /// **'{n} bahagian, {size}'**
  String liveRecordingParts(int n, String size);

  /// No description provided for @liveReady.
  ///
  /// In ms, this message translates to:
  /// **'Sedia'**
  String get liveReady;

  /// No description provided for @liveNotUsed.
  ///
  /// In ms, this message translates to:
  /// **'Tidak digunakan'**
  String get liveNotUsed;

  /// No description provided for @liveConnecting.
  ///
  /// In ms, this message translates to:
  /// **'Sedang bermula'**
  String get liveConnecting;

  /// No description provided for @liveOn.
  ///
  /// In ms, this message translates to:
  /// **'Bersiaran'**
  String get liveOn;

  /// No description provided for @liveRetry.
  ///
  /// In ms, this message translates to:
  /// **'Menyambung semula dalam {n} s'**
  String liveRetry(int n);

  /// No description provided for @liveDown.
  ///
  /// In ms, this message translates to:
  /// **'Terputus'**
  String get liveDown;

  /// No description provided for @liveDuration.
  ///
  /// In ms, this message translates to:
  /// **'Tempoh'**
  String get liveDuration;

  /// No description provided for @liveBitrate.
  ///
  /// In ms, this message translates to:
  /// **'Kadar bit'**
  String get liveBitrate;

  /// No description provided for @liveFps.
  ///
  /// In ms, this message translates to:
  /// **'Bingkai sesaat'**
  String get liveFps;

  /// No description provided for @liveKuliahToday.
  ///
  /// In ms, this message translates to:
  /// **'Hari ini'**
  String get liveKuliahToday;

  /// No description provided for @liveKuliahUpcoming.
  ///
  /// In ms, this message translates to:
  /// **'Akan datang'**
  String get liveKuliahUpcoming;

  /// No description provided for @liveKuliahPick.
  ///
  /// In ms, this message translates to:
  /// **'Pilih kuliah'**
  String get liveKuliahPick;

  /// No description provided for @liveKuliahChange.
  ///
  /// In ms, this message translates to:
  /// **'Tukar'**
  String get liveKuliahChange;

  /// No description provided for @liveNoKuliah.
  ///
  /// In ms, this message translates to:
  /// **'Tiada kuliah hari ini'**
  String get liveNoKuliah;

  /// No description provided for @liveNoKuliahOption.
  ///
  /// In ms, this message translates to:
  /// **'Tanpa kuliah'**
  String get liveNoKuliahOption;

  /// No description provided for @liveNoKuliahHint.
  ///
  /// In ms, this message translates to:
  /// **'Siaran tanpa tajuk kuliah'**
  String get liveNoKuliahHint;

  /// No description provided for @liveFlip.
  ///
  /// In ms, this message translates to:
  /// **'Tukar kamera'**
  String get liveFlip;

  /// No description provided for @liveMinimise.
  ///
  /// In ms, this message translates to:
  /// **'Kecilkan tetapan'**
  String get liveMinimise;

  /// No description provided for @liveExpand.
  ///
  /// In ms, this message translates to:
  /// **'Tunjuk tetapan'**
  String get liveExpand;

  /// No description provided for @liveMute.
  ///
  /// In ms, this message translates to:
  /// **'Senyapkan mikrofon'**
  String get liveMute;

  /// No description provided for @liveUnmute.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan mikrofon'**
  String get liveUnmute;

  /// No description provided for @liveMuted.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon senyap'**
  String get liveMuted;

  /// No description provided for @liveWarnBattery.
  ///
  /// In ms, this message translates to:
  /// **'Bateri rendah'**
  String get liveWarnBattery;

  /// No description provided for @liveWarnHot.
  ///
  /// In ms, this message translates to:
  /// **'Telefon panas'**
  String get liveWarnHot;

  /// No description provided for @liveWarnScreen.
  ///
  /// In ms, this message translates to:
  /// **'Kekalkan skrin terbuka. Mengunci skrin akan menghentikan kamera.'**
  String get liveWarnScreen;

  /// No description provided for @liveWarnStorage.
  ///
  /// In ms, this message translates to:
  /// **'Storan hampir penuh'**
  String get liveWarnStorage;

  /// No description provided for @liveWarnNoInternet.
  ///
  /// In ms, this message translates to:
  /// **'Tiada internet: YouTube dimatikan'**
  String get liveWarnNoInternet;

  /// No description provided for @liveYoutubeNeedsSignIn.
  ///
  /// In ms, this message translates to:
  /// **'Log masuk YouTube dahulu'**
  String get liveYoutubeNeedsSignIn;

  /// No description provided for @liveYoutubeAskAdmin.
  ///
  /// In ms, this message translates to:
  /// **'Minta Pentadbir log masuk YouTube'**
  String get liveYoutubeAskAdmin;

  /// No description provided for @liveEnded.
  ///
  /// In ms, this message translates to:
  /// **'Siaran tamat'**
  String get liveEnded;

  /// No description provided for @liveYoutubeShort.
  ///
  /// In ms, this message translates to:
  /// **'YouTube menerima {got} minit daripada {total} minit'**
  String liveYoutubeShort(int got, int total);

  /// No description provided for @liveSaveRecording.
  ///
  /// In ms, this message translates to:
  /// **'Simpan rakaman'**
  String get liveSaveRecording;

  /// No description provided for @liveRecordingSaved.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman disimpan di Movies/MAXCOM'**
  String get liveRecordingSaved;

  /// No description provided for @liveWatch.
  ///
  /// In ms, this message translates to:
  /// **'Lihat di YouTube'**
  String get liveWatch;

  /// No description provided for @liveYoutubeAccount.
  ///
  /// In ms, this message translates to:
  /// **'Akaun YouTube surau'**
  String get liveYoutubeAccount;

  /// No description provided for @liveSignInHint.
  ///
  /// In ms, this message translates to:
  /// **'Sambungkan saluran YouTube surau kepada MAXCOM sekali sahaja. Selepas itu setiap kuliah boleh disiarkan ke YouTube.'**
  String get liveSignInHint;

  /// No description provided for @liveSignIn.
  ///
  /// In ms, this message translates to:
  /// **'Log masuk YouTube'**
  String get liveSignIn;

  /// No description provided for @liveSignInCode.
  ///
  /// In ms, this message translates to:
  /// **'Buka google.com/device di telefon anda dan masukkan kod ini'**
  String get liveSignInCode;

  /// No description provided for @liveSignInOpen.
  ///
  /// In ms, this message translates to:
  /// **'Buka google.com/device'**
  String get liveSignInOpen;

  /// No description provided for @liveSignInWaiting.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu anda log masuk'**
  String get liveSignInWaiting;

  /// No description provided for @errcVideoBusy.
  ///
  /// In ms, this message translates to:
  /// **'Video lain sedang dimuat naik ke MAXCOM. Cuba sebentar lagi.'**
  String get errcVideoBusy;

  /// No description provided for @errcCameraStale.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan kamera telah berubah. Cuba lagi.'**
  String get errcCameraStale;

  /// No description provided for @errcCameraPasswordAgain.
  ///
  /// In ms, this message translates to:
  /// **'Taip semula kata laluan kamera.'**
  String get errcCameraPasswordAgain;

  /// No description provided for @liveSignInByAdmin.
  ///
  /// In ms, this message translates to:
  /// **'Log masuk YouTube sedang dibuat oleh pentadbir.'**
  String get liveSignInByAdmin;

  /// No description provided for @liveSignedInAs.
  ///
  /// In ms, this message translates to:
  /// **'Disambungkan kepada {channel}'**
  String liveSignedInAs(String channel);

  /// No description provided for @liveSignOut.
  ///
  /// In ms, this message translates to:
  /// **'Log keluar YouTube'**
  String get liveSignOut;

  /// No description provided for @liveYoutubeConnected.
  ///
  /// In ms, this message translates to:
  /// **'YouTube disambungkan'**
  String get liveYoutubeConnected;

  /// No description provided for @liveYoutubeConnectedSnack.
  ///
  /// In ms, this message translates to:
  /// **'YouTube disambungkan: {channel}'**
  String liveYoutubeConnectedSnack(String channel);

  /// No description provided for @liveYoutubeAtSurauOnly.
  ///
  /// In ms, this message translates to:
  /// **'Log masuk / tukar saluran YouTube hanya di Wi-Fi surau.'**
  String get liveYoutubeAtSurauOnly;

  /// No description provided for @liveYoutubeNotConnected.
  ///
  /// In ms, this message translates to:
  /// **'YouTube belum disambungkan'**
  String get liveYoutubeNotConnected;

  /// No description provided for @liveDestOn.
  ///
  /// In ms, this message translates to:
  /// **'YouTube: Ya, {channel}'**
  String liveDestOn(String channel);

  /// No description provided for @liveDestOff.
  ///
  /// In ms, this message translates to:
  /// **'YouTube: Tidak'**
  String get liveDestOff;

  /// No description provided for @liveDestSkip.
  ///
  /// In ms, this message translates to:
  /// **'YouTube tidak dipilih: siaran hanya ke TV surau.'**
  String get liveDestSkip;

  /// No description provided for @liveDestNone.
  ///
  /// In ms, this message translates to:
  /// **'YouTube belum disambungkan'**
  String get liveDestNone;

  /// No description provided for @liveYoutubeUnknown.
  ///
  /// In ms, this message translates to:
  /// **'YouTube: tidak dapat disemak sekarang (kali terakhir: {channel})'**
  String liveYoutubeUnknown(String channel);

  /// No description provided for @liveYoutubeUnknownNoLast.
  ///
  /// In ms, this message translates to:
  /// **'YouTube: tidak dapat disemak sekarang'**
  String get liveYoutubeUnknownNoLast;

  /// No description provided for @liveYoutubeAskTitle.
  ///
  /// In ms, this message translates to:
  /// **'YouTube tidak dapat digunakan'**
  String get liveYoutubeAskTitle;

  /// No description provided for @liveYoutubeAskBody.
  ///
  /// In ms, this message translates to:
  /// **'YouTube tidak dapat digunakan sekarang: {reason}. Mulakan siaran ke TV surau sahaja?'**
  String liveYoutubeAskBody(String reason);

  /// No description provided for @liveYoutubeWhyNoInternet.
  ///
  /// In ms, this message translates to:
  /// **'tiada internet'**
  String get liveYoutubeWhyNoInternet;

  /// No description provided for @liveYoutubeWhyRevoked.
  ///
  /// In ms, this message translates to:
  /// **'sambungan perlu dibuat semula'**
  String get liveYoutubeWhyRevoked;

  /// No description provided for @liveYoutubeWhyNeedsSignIn.
  ///
  /// In ms, this message translates to:
  /// **'belum log masuk'**
  String get liveYoutubeWhyNeedsSignIn;

  /// No description provided for @liveYoutubeWhyAskAdmin.
  ///
  /// In ms, this message translates to:
  /// **'belum log masuk, minta Pentadbir log masuk'**
  String get liveYoutubeWhyAskAdmin;

  /// No description provided for @liveYoutubeWhyUnknownNoLast.
  ///
  /// In ms, this message translates to:
  /// **'akaun tidak dapat disemak sekarang'**
  String get liveYoutubeWhyUnknownNoLast;

  /// No description provided for @liveYoutubeWhyUnknown.
  ///
  /// In ms, this message translates to:
  /// **'akaun tidak dapat disemak sekarang (kali terakhir: {channel})'**
  String liveYoutubeWhyUnknown(String channel);

  /// No description provided for @tvLangArNeedsUpdate.
  ///
  /// In ms, this message translates to:
  /// **'Kemas kini MAXCOM untuk bahasa Arab'**
  String get tvLangArNeedsUpdate;

  /// No description provided for @tvLangArAskTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tukar bahasa skrin TV kepada bahasa Arab?'**
  String get tvLangArAskTitle;

  /// No description provided for @tvLangArAskBody.
  ///
  /// In ms, this message translates to:
  /// **'Tema Arabic Art paling sesuai dengan skrin TV berbahasa Arab. Anda boleh menukarnya semula di Bahasa skrin TV.'**
  String get tvLangArAskBody;

  /// No description provided for @tvLangArAskYes.
  ///
  /// In ms, this message translates to:
  /// **'Ya'**
  String get tvLangArAskYes;

  /// No description provided for @tvLangArAskNo.
  ///
  /// In ms, this message translates to:
  /// **'Tidak'**
  String get tvLangArAskNo;

  /// No description provided for @liveYoutubeAskYes.
  ///
  /// In ms, this message translates to:
  /// **'Ya'**
  String get liveYoutubeAskYes;

  /// No description provided for @liveYoutubeChoiceFailed.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan YouTube tidak dapat disimpan. Cuba lagi.'**
  String get liveYoutubeChoiceFailed;

  /// No description provided for @liveYoutubeRevoked.
  ///
  /// In ms, this message translates to:
  /// **'YouTube perlu disambung semula'**
  String get liveYoutubeRevoked;

  /// No description provided for @liveDestOnPlain.
  ///
  /// In ms, this message translates to:
  /// **'YouTube: Ya'**
  String get liveDestOnPlain;

  /// No description provided for @liveDestLink.
  ///
  /// In ms, this message translates to:
  /// **'Sambung'**
  String get liveDestLink;

  /// No description provided for @liveDestLive2.
  ///
  /// In ms, this message translates to:
  /// **'Ke TV surau dan YouTube'**
  String get liveDestLive2;

  /// No description provided for @liveDestLive1.
  ///
  /// In ms, this message translates to:
  /// **'Ke TV surau sahaja'**
  String get liveDestLive1;

  /// No description provided for @liveDestRec.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman: Ya'**
  String get liveDestRec;

  /// No description provided for @liveDestRecOff.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman: Tidak'**
  String get liveDestRecOff;

  /// No description provided for @liveDestShortKiosk.
  ///
  /// In ms, this message translates to:
  /// **'Skrin'**
  String get liveDestShortKiosk;

  /// No description provided for @liveDestShortYoutube.
  ///
  /// In ms, this message translates to:
  /// **'YouTube'**
  String get liveDestShortYoutube;

  /// No description provided for @liveDestShortRecording.
  ///
  /// In ms, this message translates to:
  /// **'Rakam'**
  String get liveDestShortRecording;

  /// No description provided for @liveDestSheetTitle.
  ///
  /// In ms, this message translates to:
  /// **'Destinasi siaran'**
  String get liveDestSheetTitle;

  /// No description provided for @liveDestTapHint.
  ///
  /// In ms, this message translates to:
  /// **'Ketik untuk butiran.'**
  String get liveDestTapHint;

  /// No description provided for @liveSignInOpenGoogle.
  ///
  /// In ms, this message translates to:
  /// **'Buka halaman Google'**
  String get liveSignInOpenGoogle;

  /// No description provided for @liveSignInWaitingMin.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu pengesahan… (tamat dalam {minutes} min)'**
  String liveSignInWaitingMin(int minutes);

  /// No description provided for @liveSignInDenied.
  ///
  /// In ms, this message translates to:
  /// **'Log masuk dibatalkan'**
  String get liveSignInDenied;

  /// No description provided for @liveSignInExpired.
  ///
  /// In ms, this message translates to:
  /// **'Kod tamat tempoh. Cuba lagi.'**
  String get liveSignInExpired;

  /// No description provided for @liveSignInRevoked.
  ///
  /// In ms, this message translates to:
  /// **'Akses YouTube telah ditarik balik atau tamat. Sila log masuk semula.'**
  String get liveSignInRevoked;

  /// No description provided for @liveSignOutChange.
  ///
  /// In ms, this message translates to:
  /// **'Tukar saluran / Log keluar'**
  String get liveSignOutChange;

  /// No description provided for @liveSignOutConfirmTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tukar saluran atau log keluar?'**
  String get liveSignOutConfirmTitle;

  /// No description provided for @liveSignOutConfirmBody.
  ///
  /// In ms, this message translates to:
  /// **'Siaran langsung seterusnya tidak akan sampai ke YouTube sehingga seseorang log masuk semula.'**
  String get liveSignOutConfirmBody;

  /// No description provided for @liveSignOutConfirmAction.
  ///
  /// In ms, this message translates to:
  /// **'Log keluar'**
  String get liveSignOutConfirmAction;

  /// No description provided for @liveSettingsSummaryConnected.
  ///
  /// In ms, this message translates to:
  /// **'YouTube disambungkan: {channel}. Kamera luaran {camera}'**
  String liveSettingsSummaryConnected(String channel, String camera);

  /// No description provided for @liveRecordingsPending.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman belum disimpan'**
  String get liveRecordingsPending;

  /// No description provided for @liveRecordingsPendingBody.
  ///
  /// In ms, this message translates to:
  /// **'{n} bahagian daripada siaran lepas masih dalam peranti ini.'**
  String liveRecordingsPendingBody(int n);

  /// No description provided for @liveBoxUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat dihubungi. Siaran ke TV surau tidak boleh dimulakan.'**
  String get liveBoxUnreachable;

  /// No description provided for @liveMediaPortsBlocked.
  ///
  /// In ms, this message translates to:
  /// **'Port media disekat oleh tembok api komputer MAXCOM. Video tidak sampai ke TV surau atau YouTube. Jalankan pemasangan sebagai pentadbir.'**
  String get liveMediaPortsBlocked;

  /// No description provided for @liveNoVideo.
  ///
  /// In ms, this message translates to:
  /// **'Video belum sampai ke MAXCOM. Pastikan telefon dan komputer MAXCOM berada pada rangkaian Wi-Fi yang sama.'**
  String get liveNoVideo;

  /// No description provided for @liveBusy.
  ///
  /// In ms, this message translates to:
  /// **'Siaran sedang berjalan dari {device}'**
  String liveBusy(String device);

  /// No description provided for @appLockTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kunci aplikasi'**
  String get appLockTitle;

  /// No description provided for @appLockOffLine.
  ///
  /// In ms, this message translates to:
  /// **'Kunci aplikasi dimatikan'**
  String get appLockOffLine;

  /// No description provided for @appLockOffHint.
  ///
  /// In ms, this message translates to:
  /// **'Sesiapa yang memegang peranti ini boleh membuka MAXCOM. Pentadbir boleh menghidupkan kunci di Konfigurasi.'**
  String get appLockOffHint;

  /// No description provided for @appLockEnrolHint.
  ///
  /// In ms, this message translates to:
  /// **'Kunci aplikasi dimatikan oleh pentadbir. Peranti ini membuka MAXCOM tanpa PIN.'**
  String get appLockEnrolHint;

  /// No description provided for @appLockOnTitle.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan kunci aplikasi?'**
  String get appLockOnTitle;

  /// No description provided for @appLockOnBody.
  ///
  /// In ms, this message translates to:
  /// **'Setiap pengguna akan diminta menetapkan PIN.'**
  String get appLockOnBody;

  /// No description provided for @appLockOnConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan'**
  String get appLockOnConfirm;

  /// No description provided for @appLockStatusOn.
  ///
  /// In ms, this message translates to:
  /// **'Dihidupkan'**
  String get appLockStatusOn;

  /// No description provided for @appLockStatusOff.
  ///
  /// In ms, this message translates to:
  /// **'Dimatikan'**
  String get appLockStatusOff;

  /// No description provided for @enrolDoneHintNoLock.
  ///
  /// In ms, this message translates to:
  /// **'Lain kali, aplikasi ini terus terbuka tanpa PIN.'**
  String get enrolDoneHintNoLock;

  /// No description provided for @unlockAuto.
  ///
  /// In ms, this message translates to:
  /// **'Membuka kunci'**
  String get unlockAuto;

  /// No description provided for @unlockAutoUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat dihubungi'**
  String get unlockAutoUnreachable;

  /// No description provided for @unlockPinMissing.
  ///
  /// In ms, this message translates to:
  /// **'PIN diperlukan'**
  String get unlockPinMissing;

  /// No description provided for @unlockPinRequiredByAdmin.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir telah menghidupkan kunci aplikasi. Pilih 6 digit baharu.'**
  String get unlockPinRequiredByAdmin;

  /// No description provided for @auditKeyAppLock.
  ///
  /// In ms, this message translates to:
  /// **'Kunci aplikasi'**
  String get auditKeyAppLock;

  /// No description provided for @syncSynced.
  ///
  /// In ms, this message translates to:
  /// **'Diselaraskan'**
  String get syncSynced;

  /// No description provided for @syncSyncedAt.
  ///
  /// In ms, this message translates to:
  /// **'Diselaraskan {time}'**
  String syncSyncedAt(String time);

  /// No description provided for @syncPending.
  ///
  /// In ms, this message translates to:
  /// **'{n} perubahan menunggu'**
  String syncPending(int n);

  /// No description provided for @syncPendingShort.
  ///
  /// In ms, this message translates to:
  /// **'{n} menunggu'**
  String syncPendingShort(int n);

  /// No description provided for @syncWakingShort.
  ///
  /// In ms, this message translates to:
  /// **'Menyambung...'**
  String get syncWakingShort;

  /// No description provided for @syncOffline.
  ///
  /// In ms, this message translates to:
  /// **'Luar talian, akan diselaraskan kemudian'**
  String get syncOffline;

  /// No description provided for @syncOfflineShort.
  ///
  /// In ms, this message translates to:
  /// **'Luar talian'**
  String get syncOfflineShort;

  /// No description provided for @syncWaking.
  ///
  /// In ms, this message translates to:
  /// **'Menyambung ke awan...'**
  String get syncWaking;

  /// No description provided for @syncRunning.
  ///
  /// In ms, this message translates to:
  /// **'Sedang menyelaraskan'**
  String get syncRunning;

  /// No description provided for @syncViaCloud.
  ///
  /// In ms, this message translates to:
  /// **'Melalui awan'**
  String get syncViaCloud;

  /// No description provided for @syncViaBox.
  ///
  /// In ms, this message translates to:
  /// **'Melalui MAXCOM di surau'**
  String get syncViaBox;

  /// No description provided for @syncConflicts.
  ///
  /// In ms, this message translates to:
  /// **'Konflik: {n}'**
  String syncConflicts(int n);

  /// No description provided for @linkCloudConnected.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM: bersambung'**
  String get linkCloudConnected;

  /// No description provided for @linkCloudConnecting.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM: sedang menyambung'**
  String get linkCloudConnecting;

  /// No description provided for @linkCloudSyncing.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM: sedang menghantar perubahan'**
  String get linkCloudSyncing;

  /// No description provided for @linkCloudDisconnected.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM: tidak bersambung'**
  String get linkCloudDisconnected;

  /// No description provided for @linkBoxConnected.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM di surau: bersambung'**
  String get linkBoxConnected;

  /// No description provided for @linkBoxConnecting.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM di surau: sedang menyambung'**
  String get linkBoxConnecting;

  /// No description provided for @linkBoxSyncing.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM di surau: sedang menghantar perubahan'**
  String get linkBoxSyncing;

  /// No description provided for @linkBoxDisconnected.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM di surau: tidak dapat dihubungi'**
  String get linkBoxDisconnected;

  /// No description provided for @syncNow.
  ///
  /// In ms, this message translates to:
  /// **'Selaraskan sekarang'**
  String get syncNow;

  /// No description provided for @syncSheetTitle.
  ///
  /// In ms, this message translates to:
  /// **'Penyelarasan'**
  String get syncSheetTitle;

  /// No description provided for @syncConnection.
  ///
  /// In ms, this message translates to:
  /// **'Sambungan'**
  String get syncConnection;

  /// No description provided for @syncNoConnection.
  ///
  /// In ms, this message translates to:
  /// **'Tiada sambungan'**
  String get syncNoConnection;

  /// No description provided for @syncLastSync.
  ///
  /// In ms, this message translates to:
  /// **'Diselaraskan terakhir'**
  String get syncLastSync;

  /// No description provided for @syncNever.
  ///
  /// In ms, this message translates to:
  /// **'Belum pernah'**
  String get syncNever;

  /// No description provided for @syncWaitingLabel.
  ///
  /// In ms, this message translates to:
  /// **'Perubahan menunggu'**
  String get syncWaitingLabel;

  /// No description provided for @syncErrorLabel.
  ///
  /// In ms, this message translates to:
  /// **'Ralat'**
  String get syncErrorLabel;

  /// No description provided for @syncErrUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM dan awan tidak dapat dihubungi'**
  String get syncErrUnreachable;

  /// No description provided for @syncCloudUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'Awan tidak dapat dihubungi'**
  String get syncCloudUnreachable;

  /// No description provided for @syncErrNeedsUnlock.
  ///
  /// In ms, this message translates to:
  /// **'Buka kunci semula untuk menyelaraskan'**
  String get syncErrNeedsUnlock;

  /// No description provided for @syncErrFailed.
  ///
  /// In ms, this message translates to:
  /// **'Penyelarasan tidak berjaya. Akan dicuba lagi.'**
  String get syncErrFailed;

  /// No description provided for @syncDeviceRevoked.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini telah dibatalkan'**
  String get syncDeviceRevoked;

  /// No description provided for @syncDeviceRevokedHint.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir telah membatalkan peranti ini. Salinan tempatan telah dipadam. Daftar semula dengan kod QR baharu daripada pentadbir.'**
  String get syncDeviceRevokedHint;

  /// No description provided for @syncSeeConflicts.
  ///
  /// In ms, this message translates to:
  /// **'Lihat konflik'**
  String get syncSeeConflicts;

  /// No description provided for @syncOfflineHelp.
  ///
  /// In ms, this message translates to:
  /// **'Perubahan anda disimpan dalam peranti ini dan dihantar apabila ada sambungan.'**
  String get syncOfflineHelp;

  /// No description provided for @conflictsTitle.
  ///
  /// In ms, this message translates to:
  /// **'Konflik'**
  String get conflictsTitle;

  /// No description provided for @conflictsIntro.
  ///
  /// In ms, this message translates to:
  /// **'Perubahan di bawah tidak digunakan. Gunakan versi anda semula, atau buang.'**
  String get conflictsIntro;

  /// No description provided for @conflictMine.
  ///
  /// In ms, this message translates to:
  /// **'Perubahan anda pada {time}'**
  String conflictMine(String time);

  /// No description provided for @conflictWinner.
  ///
  /// In ms, this message translates to:
  /// **'Menang: {name} pada {time}'**
  String conflictWinner(String name, String time);

  /// No description provided for @conflictSomeoneElse.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna lain'**
  String get conflictSomeoneElse;

  /// No description provided for @conflictRefusedForbidden.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak: tiada kebenaran'**
  String get conflictRefusedForbidden;

  /// No description provided for @conflictRefusedLiveOnly.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak: perlu sambungan'**
  String get conflictRefusedLiveOnly;

  /// No description provided for @conflictRefusedTooLarge.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak: fail terlalu besar'**
  String get conflictRefusedTooLarge;

  /// No description provided for @conflictRefusedInvalid.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak: data tidak sah'**
  String get conflictRefusedInvalid;

  /// No description provided for @conflictRefusedOther.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak oleh pelayan'**
  String get conflictRefusedOther;

  /// No description provided for @conflictReapply.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan versi saya semula'**
  String get conflictReapply;

  /// No description provided for @conflictDiscard.
  ///
  /// In ms, this message translates to:
  /// **'Buang'**
  String get conflictDiscard;

  /// No description provided for @conflictReapplied.
  ///
  /// In ms, this message translates to:
  /// **'Versi anda dihantar semula'**
  String get conflictReapplied;

  /// No description provided for @conflictDeleted.
  ///
  /// In ms, this message translates to:
  /// **'Anda memadam item ini'**
  String get conflictDeleted;

  /// No description provided for @conflictEntitySettings.
  ///
  /// In ms, this message translates to:
  /// **'Konfigurasi'**
  String get conflictEntitySettings;

  /// No description provided for @conflictEntityUser.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna'**
  String get conflictEntityUser;

  /// No description provided for @conflictEntityAsset.
  ///
  /// In ms, this message translates to:
  /// **'Gambar'**
  String get conflictEntityAsset;

  /// No description provided for @conflictEntityDevice.
  ///
  /// In ms, this message translates to:
  /// **'Peranti'**
  String get conflictEntityDevice;

  /// No description provided for @conflictsEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Tiada konflik'**
  String get conflictsEmpty;

  /// No description provided for @conflictsEmptyHint.
  ///
  /// In ms, this message translates to:
  /// **'Semua perubahan anda telah diterima.'**
  String get conflictsEmptyHint;

  /// No description provided for @liveOnlyTitle.
  ///
  /// In ms, this message translates to:
  /// **'Perlu sambungan'**
  String get liveOnlyTitle;

  /// No description provided for @liveOnlyBody.
  ///
  /// In ms, this message translates to:
  /// **'Tindakan ini memerlukan sambungan ke MAXCOM di surau atau awan: {action}. Cuba lagi apabila ada rangkaian.'**
  String liveOnlyBody(String action);

  /// No description provided for @liveOnlyNeedsConnection.
  ///
  /// In ms, this message translates to:
  /// **'Perlu sambungan ke MAXCOM atau awan'**
  String get liveOnlyNeedsConnection;

  /// No description provided for @liveOnlyOk.
  ///
  /// In ms, this message translates to:
  /// **'Faham'**
  String get liveOnlyOk;

  /// No description provided for @assetTooLarge.
  ///
  /// In ms, this message translates to:
  /// **'Gambar terlalu besar. Pilih gambar yang lebih kecil.'**
  String get assetTooLarge;

  /// No description provided for @syncSettingsTitle.
  ///
  /// In ms, this message translates to:
  /// **'Penyelarasan awan'**
  String get syncSettingsTitle;

  /// No description provided for @syncSettingsEnabled.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan penyelarasan awan'**
  String get syncSettingsEnabled;

  /// No description provided for @syncSettingsUrl.
  ///
  /// In ms, this message translates to:
  /// **'Alamat awan'**
  String get syncSettingsUrl;

  /// No description provided for @syncSettingsUrlHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: https://api.surau.my'**
  String get syncSettingsUrlHint;

  /// No description provided for @syncSettingsUrlHttps.
  ///
  /// In ms, this message translates to:
  /// **'Alamat awan mesti bermula dengan https://'**
  String get syncSettingsUrlHttps;

  /// No description provided for @syncSettingsStatus.
  ///
  /// In ms, this message translates to:
  /// **'Status'**
  String get syncSettingsStatus;

  /// No description provided for @syncSettingsLinked.
  ///
  /// In ms, this message translates to:
  /// **'Dipautkan ke awan'**
  String get syncSettingsLinked;

  /// No description provided for @syncYes.
  ///
  /// In ms, this message translates to:
  /// **'Ya'**
  String get syncYes;

  /// No description provided for @syncNo.
  ///
  /// In ms, this message translates to:
  /// **'Tidak'**
  String get syncNo;

  /// No description provided for @syncSettingsLastPush.
  ///
  /// In ms, this message translates to:
  /// **'Hantar terakhir'**
  String get syncSettingsLastPush;

  /// No description provided for @syncSettingsLastPull.
  ///
  /// In ms, this message translates to:
  /// **'Terima terakhir'**
  String get syncSettingsLastPull;

  /// No description provided for @syncSettingsNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada'**
  String get syncSettingsNone;

  /// No description provided for @syncSettingsStatusUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Status penyelarasan tidak dapat dibaca sekarang.'**
  String get syncSettingsStatusUnavailable;

  /// No description provided for @syncSettingsHelp.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM di surau menghantar perubahan ke awan apabila ada internet, dan menyemak perubahan dari awan setiap dua minit. Perubahan dari rumah sampai ke skrin surau dalam beberapa minit.'**
  String get syncSettingsHelp;

  /// No description provided for @syncSettingsLinkNote.
  ///
  /// In ms, this message translates to:
  /// **'Pautan dibuat oleh pentadbir sistem di MAXCOM.'**
  String get syncSettingsLinkNote;

  /// No description provided for @syncSettingsRunDone.
  ///
  /// In ms, this message translates to:
  /// **'Penyelarasan selesai'**
  String get syncSettingsRunDone;

  /// No description provided for @devicesEnrolNew.
  ///
  /// In ms, this message translates to:
  /// **'Daftar peranti baharu'**
  String get devicesEnrolNew;

  /// No description provided for @devicesEnrolPick.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini untuk siapa?'**
  String get devicesEnrolPick;

  /// No description provided for @devicesEnrolViaCloud.
  ///
  /// In ms, this message translates to:
  /// **'Anda di luar rangkaian surau. Kod QR hanya boleh dibuat di Wi-Fi surau.'**
  String get devicesEnrolViaCloud;

  /// No description provided for @navUpload.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik YouTube'**
  String get navUpload;

  /// No description provided for @uploadTitle.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik YouTube'**
  String get uploadTitle;

  /// No description provided for @uploadIntro.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman kuliah dari peranti ini dihantar terus ke saluran YouTube surau, dan disambung semula sendiri jika terputus.'**
  String get uploadIntro;

  /// No description provided for @uploadQuotaLine.
  ///
  /// In ms, this message translates to:
  /// **'{n} daripada {limit} muat naik hari ini'**
  String uploadQuotaLine(int n, int limit);

  /// No description provided for @uploadPart.
  ///
  /// In ms, this message translates to:
  /// **'Bahagian {i} daripada {n}: {pct}%'**
  String uploadPart(int i, int n, int pct);

  /// No description provided for @uploadPartName.
  ///
  /// In ms, this message translates to:
  /// **'Bahagian {i} daripada {n}'**
  String uploadPartName(int i, int n);

  /// No description provided for @uploadWhole.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman penuh: {pct}%'**
  String uploadWhole(int pct);

  /// No description provided for @uploadWholeName.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman penuh'**
  String get uploadWholeName;

  /// No description provided for @uploadWaitWifi.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu Wi-Fi'**
  String get uploadWaitWifi;

  /// No description provided for @uploadWaitNetwork.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu rangkaian'**
  String get uploadWaitNetwork;

  /// No description provided for @uploadQuota.
  ///
  /// In ms, this message translates to:
  /// **'Had muat naik YouTube untuk hari ini telah dicapai. Cuba lagi selepas {time}'**
  String uploadQuota(String time);

  /// No description provided for @uploadQuotaShort.
  ///
  /// In ms, this message translates to:
  /// **'Had kuota: cuba lagi selepas {time}'**
  String uploadQuotaShort(String time);

  /// No description provided for @uploadQueued.
  ///
  /// In ms, this message translates to:
  /// **'Dalam giliran'**
  String get uploadQueued;

  /// No description provided for @uploadJoining.
  ///
  /// In ms, this message translates to:
  /// **'Menyatukan rakaman'**
  String get uploadJoining;

  /// No description provided for @uploadBeginning.
  ///
  /// In ms, this message translates to:
  /// **'Menyediakan muat naik'**
  String get uploadBeginning;

  /// No description provided for @uploadPaused.
  ///
  /// In ms, this message translates to:
  /// **'Dijeda'**
  String get uploadPaused;

  /// No description provided for @uploadFailed.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik terhenti'**
  String get uploadFailed;

  /// No description provided for @uploadDone.
  ///
  /// In ms, this message translates to:
  /// **'Selesai'**
  String get uploadDone;

  /// No description provided for @uploadWatch.
  ///
  /// In ms, this message translates to:
  /// **'Lihat di YouTube'**
  String get uploadWatch;

  /// No description provided for @uploadPause.
  ///
  /// In ms, this message translates to:
  /// **'Jeda'**
  String get uploadPause;

  /// No description provided for @uploadResume.
  ///
  /// In ms, this message translates to:
  /// **'Sambung'**
  String get uploadResume;

  /// No description provided for @uploadRetry.
  ///
  /// In ms, this message translates to:
  /// **'Cuba lagi'**
  String get uploadRetry;

  /// No description provided for @uploadAllowMobile.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan data mudah alih'**
  String get uploadAllowMobile;

  /// No description provided for @uploadFileSize.
  ///
  /// In ms, this message translates to:
  /// **'Fail ini {mb} MB'**
  String uploadFileSize(int mb);

  /// No description provided for @uploadRemove.
  ///
  /// In ms, this message translates to:
  /// **'Buang daripada senarai'**
  String get uploadRemove;

  /// No description provided for @uploadDeleteOn.
  ///
  /// In ms, this message translates to:
  /// **'Akan dipadam daripada peranti pada {date}'**
  String uploadDeleteOn(String date);

  /// No description provided for @uploadDeleted.
  ///
  /// In ms, this message translates to:
  /// **'Dipadam daripada peranti'**
  String get uploadDeleted;

  /// No description provided for @liveCleanupAfterDays.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman akan dipadam selepas {days} hari kerana YouTube sudah menerima siaran penuh'**
  String liveCleanupAfterDays(int days);

  /// No description provided for @liveCleanupNow.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman akan dipadam sebaik sahaja YouTube mengesahkan siaran penuh'**
  String get liveCleanupNow;

  /// No description provided for @uploadRemoveConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman kekal di peranti. Buang tugasan ini?'**
  String get uploadRemoveConfirm;

  /// No description provided for @uploadRemoveAction.
  ///
  /// In ms, this message translates to:
  /// **'Buang'**
  String get uploadRemoveAction;

  /// No description provided for @uploadKeepOpenWeb.
  ///
  /// In ms, this message translates to:
  /// **'Biarkan MAXCOM terbuka semasa muat naik (had Safari).'**
  String get uploadKeepOpenWeb;

  /// No description provided for @uploadBackgroundAndroid.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik berjalan di latar belakang.'**
  String get uploadBackgroundAndroid;

  /// No description provided for @uploadReplaceLive.
  ///
  /// In ms, this message translates to:
  /// **'Gantikan siaran yang terputus'**
  String get uploadReplaceLive;

  /// No description provided for @uploadKeepBoth.
  ///
  /// In ms, this message translates to:
  /// **'Simpan kedua-duanya'**
  String get uploadKeepBoth;

  /// No description provided for @uploadReplaceNote.
  ///
  /// In ms, this message translates to:
  /// **'Siaran asal akan dijadikan peribadi selepas muat naik selesai'**
  String get uploadReplaceNote;

  /// No description provided for @uploadReplaceAsk.
  ///
  /// In ms, this message translates to:
  /// **'Siaran YouTube tadi tidak lengkap'**
  String get uploadReplaceAsk;

  /// No description provided for @uploadReplaceAskBody.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman penuh akan dimuat naik sebagai video baharu. Siaran yang terputus boleh dijadikan peribadi selepas itu, atau disimpan bersama.'**
  String get uploadReplaceAskBody;

  /// No description provided for @uploadFromSummary.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik rakaman penuh ke YouTube'**
  String get uploadFromSummary;

  /// No description provided for @uploadFromSummaryHint.
  ///
  /// In ms, this message translates to:
  /// **'YouTube tidak menerima siaran ini sepenuhnya. Rakaman di peranti ini boleh dihantar sekarang.'**
  String get uploadFromSummaryHint;

  /// No description provided for @uploadJoinFailed.
  ///
  /// In ms, this message translates to:
  /// **'Fail rakaman dimuat naik satu per satu'**
  String get uploadJoinFailed;

  /// No description provided for @uploadNoKuliah.
  ///
  /// In ms, this message translates to:
  /// **'Siaran tanpa kuliah'**
  String get uploadNoKuliah;

  /// No description provided for @uploadEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Tiada muat naik'**
  String get uploadEmpty;

  /// No description provided for @uploadEmptyHint.
  ///
  /// In ms, this message translates to:
  /// **'Jika siaran ke YouTube terputus atau tiada internet, rakaman kuliah boleh dihantar dari sini selepas siaran tamat.'**
  String get uploadEmptyHint;

  /// No description provided for @liveCloudUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'YouTube: awan tidak dapat dihubungi'**
  String get liveCloudUnreachable;

  /// No description provided for @uploadErrorNoCloud.
  ///
  /// In ms, this message translates to:
  /// **'Awan tidak dapat dihubungi. Muat naik bermula sendiri apabila awan boleh dihubungi.'**
  String get uploadErrorNoCloud;

  /// No description provided for @uploadErrorNoBox.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik bermula sendiri apabila telefon berada di Wi-Fi surau.'**
  String get uploadErrorNoBox;

  /// No description provided for @uploadErrorUnlock.
  ///
  /// In ms, this message translates to:
  /// **'Buka MAXCOM dan buka kuncinya untuk meneruskan muat naik.'**
  String get uploadErrorUnlock;

  /// No description provided for @uploadErrorReauth.
  ///
  /// In ms, this message translates to:
  /// **'Log masuk YouTube surau perlu diperbaharui oleh Pentadbir.'**
  String get uploadErrorReauth;

  /// No description provided for @uploadErrorOther.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik terhenti. Tekan Cuba lagi untuk menyambung.'**
  String get uploadErrorOther;

  /// No description provided for @uploadKeepBothNote.
  ///
  /// In ms, this message translates to:
  /// **'Siaran asal kekal di YouTube bersama video baharu'**
  String get uploadKeepBothNote;

  /// No description provided for @uploadSending.
  ///
  /// In ms, this message translates to:
  /// **'Sedang dimuat naik'**
  String get uploadSending;

  /// No description provided for @settingsCharMeter.
  ///
  /// In ms, this message translates to:
  /// **'{n} / {max} aksara'**
  String settingsCharMeter(int n, int max);

  /// No description provided for @settingsTitleTooLong.
  ///
  /// In ms, this message translates to:
  /// **'terlalu panjang untuk YouTube, akan dipotong'**
  String get settingsTitleTooLong;

  /// No description provided for @settingsTapToAdd.
  ///
  /// In ms, this message translates to:
  /// **'Ketik untuk menambah:'**
  String get settingsTapToAdd;

  /// No description provided for @settingsTemplatePreview.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton, kuliah malam ini'**
  String get settingsTemplatePreview;

  /// No description provided for @settingsUnknownPlaceholder.
  ///
  /// In ms, this message translates to:
  /// **'Tanda tidak dikenali: {list}'**
  String settingsUnknownPlaceholder(String list);

  /// No description provided for @settingsPresetHelp.
  ///
  /// In ms, this message translates to:
  /// **'Pilih satu atau tulis sendiri.'**
  String get settingsPresetHelp;

  /// No description provided for @settingsTestConnection.
  ///
  /// In ms, this message translates to:
  /// **'Cuba sambungan'**
  String get settingsTestConnection;

  /// No description provided for @settingsTestChecking.
  ///
  /// In ms, this message translates to:
  /// **'Menyemak...'**
  String get settingsTestChecking;

  /// No description provided for @settingsTestOk.
  ///
  /// In ms, this message translates to:
  /// **'Berjaya: {ms} ms'**
  String settingsTestOk(int ms);

  /// No description provided for @settingsTestBlocked.
  ///
  /// In ms, this message translates to:
  /// **'Alamat ini tidak dibenarkan'**
  String get settingsTestBlocked;

  /// No description provided for @settingsTestTimeout.
  ///
  /// In ms, this message translates to:
  /// **'Tiada jawapan dalam 5 saat'**
  String get settingsTestTimeout;

  /// No description provided for @settingsTestBadUrl.
  ///
  /// In ms, this message translates to:
  /// **'Alamat tidak sah'**
  String get settingsTestBadUrl;

  /// No description provided for @settingsTestStatus.
  ///
  /// In ms, this message translates to:
  /// **'Gagal, status {status}'**
  String settingsTestStatus(int status);

  /// No description provided for @settingsTestError.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat menyemak sekarang'**
  String get settingsTestError;

  /// No description provided for @settingsLanjutan.
  ///
  /// In ms, this message translates to:
  /// **'Lanjutan'**
  String get settingsLanjutan;

  /// No description provided for @settingsLanjutanDimmed.
  ///
  /// In ms, this message translates to:
  /// **'Tidak digunakan apabila Telefon terus dipilih'**
  String get settingsLanjutanDimmed;

  /// No description provided for @settingsReencodeUnsupported.
  ///
  /// In ms, this message translates to:
  /// **'Kod semula tidak disokong pada MAXCOM ini. Gunakan Salin terus.'**
  String get settingsReencodeUnsupported;

  /// No description provided for @settingsComingSoon.
  ///
  /// In ms, this message translates to:
  /// **'Tersedia dalam keluaran akan datang'**
  String get settingsComingSoon;

  /// No description provided for @settingsHexLabel.
  ///
  /// In ms, this message translates to:
  /// **'Kod warna (hex)'**
  String get settingsHexLabel;

  /// No description provided for @settingsHexHelp.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: #F6E7B8'**
  String get settingsHexHelp;

  /// No description provided for @settingsColourAutoHelp.
  ///
  /// In ms, this message translates to:
  /// **'Auto: MAXCOM memilih putih atau gelap mengikut kecerahan setiap gambar latar.'**
  String get settingsColourAutoHelp;

  /// No description provided for @settingsColourFixedHelp.
  ///
  /// In ms, this message translates to:
  /// **'Warna ini dipakai pada semua gambar latar.'**
  String get settingsColourFixedHelp;

  /// No description provided for @settingsColourPreview.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton di atas gambar latar'**
  String get settingsColourPreview;

  /// No description provided for @swatchAuto.
  ///
  /// In ms, this message translates to:
  /// **'Auto'**
  String get swatchAuto;

  /// No description provided for @swatchWhite.
  ///
  /// In ms, this message translates to:
  /// **'Putih'**
  String get swatchWhite;

  /// No description provided for @swatchCream.
  ///
  /// In ms, this message translates to:
  /// **'Krim'**
  String get swatchCream;

  /// No description provided for @swatchGold.
  ///
  /// In ms, this message translates to:
  /// **'Emas'**
  String get swatchGold;

  /// No description provided for @swatchGreen.
  ///
  /// In ms, this message translates to:
  /// **'Hijau'**
  String get swatchGreen;

  /// No description provided for @swatchBlack.
  ///
  /// In ms, this message translates to:
  /// **'Hitam'**
  String get swatchBlack;

  /// No description provided for @swatchOther.
  ///
  /// In ms, this message translates to:
  /// **'Lain'**
  String get swatchOther;

  /// No description provided for @settingsAudioNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada fail'**
  String get settingsAudioNone;

  /// No description provided for @settingsAudioNoneHint.
  ///
  /// In ms, this message translates to:
  /// **'Azan pertama tidak dimainkan'**
  String get settingsAudioNoneHint;

  /// No description provided for @settingsAudioItem.
  ///
  /// In ms, this message translates to:
  /// **'Fail audio {n}'**
  String settingsAudioItem(int n);

  /// No description provided for @settingsAudioUpload.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik audio'**
  String get settingsAudioUpload;

  /// No description provided for @settingsAudioUploading.
  ///
  /// In ms, this message translates to:
  /// **'Sedang dimuat naik...'**
  String get settingsAudioUploading;

  /// No description provided for @settingsAudioUploaded.
  ///
  /// In ms, this message translates to:
  /// **'Audio dimuat naik'**
  String get settingsAudioUploaded;

  /// No description provided for @settingsAudioWebOnly.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik fail MP3 melalui MAXCOM dalam pelayar.'**
  String get settingsAudioWebOnly;

  /// No description provided for @settingsAudioUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Senarai audio tidak dapat dibaca sekarang.'**
  String get settingsAudioUnavailable;

  /// No description provided for @settingsAudioNotMp3.
  ///
  /// In ms, this message translates to:
  /// **'Fail mesti MP3, paling besar 20 MB.'**
  String get settingsAudioNotMp3;

  /// No description provided for @settingsSurahSearch.
  ///
  /// In ms, this message translates to:
  /// **'Cari surah'**
  String get settingsSurahSearch;

  /// No description provided for @settingsAyatCount.
  ///
  /// In ms, this message translates to:
  /// **'{n} ayat'**
  String settingsAyatCount(int n);

  /// No description provided for @settingsAyatHelp.
  ///
  /// In ms, this message translates to:
  /// **'{name} ada {n} ayat. Paling banyak 3 ayat sekali paparan.'**
  String settingsAyatHelp(String name, int n);

  /// No description provided for @settingsAyatCountLabel.
  ///
  /// In ms, this message translates to:
  /// **'Bilangan ayat'**
  String get settingsAyatCountLabel;

  /// No description provided for @settingsAyatSurahEnds.
  ///
  /// In ms, this message translates to:
  /// **'Surah ini tamat pada ayat {n}.'**
  String settingsAyatSurahEnds(int n);

  /// No description provided for @settingsAyatTv.
  ///
  /// In ms, this message translates to:
  /// **'Dipaparkan di TV: Surah {name} ({n}): ayat {a} hingga {b}'**
  String settingsAyatTv(String name, int n, int a, int b);

  /// No description provided for @settingsAyatTvOne.
  ///
  /// In ms, this message translates to:
  /// **'Dipaparkan di TV: Surah {name} ({n}): ayat {a}'**
  String settingsAyatTvOne(String name, int n, int a);

  /// No description provided for @settingsAyatTypeHint.
  ///
  /// In ms, this message translates to:
  /// **'Taip nombor ayat (1 hingga {n})'**
  String settingsAyatTypeHint(int n);

  /// No description provided for @settingsAyatTypeError.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan nombor antara 1 dan {n}'**
  String settingsAyatTypeError(int n);

  /// No description provided for @settingsAyatOldRange.
  ///
  /// In ms, this message translates to:
  /// **'Julat lama dipendekkan kepada 3 ayat.'**
  String get settingsAyatOldRange;

  /// No description provided for @settingsHijriMonthN.
  ///
  /// In ms, this message translates to:
  /// **'Bulan {n}'**
  String settingsHijriMonthN(int n);

  /// No description provided for @settingsReciterFolder.
  ///
  /// In ms, this message translates to:
  /// **'Nama folder EveryAyah'**
  String get settingsReciterFolder;

  /// No description provided for @settingsReciterFolderHelp.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: Muhammad_Ayyoub_128kbps. Semak dengan Cuba sambungan sebelum disimpan.'**
  String get settingsReciterFolderHelp;

  /// No description provided for @settingsPickerNoMatch.
  ///
  /// In ms, this message translates to:
  /// **'Tiada padanan'**
  String get settingsPickerNoMatch;

  /// No description provided for @settingsSearchHint.
  ///
  /// In ms, this message translates to:
  /// **'Cari tetapan, contoh: azan'**
  String get settingsSearchHint;

  /// No description provided for @settingsWhyGroup.
  ///
  /// In ms, this message translates to:
  /// **'Kumpulan: {name}'**
  String settingsWhyGroup(String name);

  /// No description provided for @settingsWhyField.
  ///
  /// In ms, this message translates to:
  /// **'Medan: {name}'**
  String settingsWhyField(String name);

  /// No description provided for @settingsWhyChoice.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan: {name}'**
  String settingsWhyChoice(String name);

  /// No description provided for @settingsWhyKeyword.
  ///
  /// In ms, this message translates to:
  /// **'Kata kunci: {name}'**
  String settingsWhyKeyword(String name);

  /// No description provided for @settingsSearchFound.
  ///
  /// In ms, this message translates to:
  /// **'{n} tetapan sepadan. Kumpulan yang sepadan dibuka sendiri.'**
  String settingsSearchFound(int n);

  /// No description provided for @settingsGroupCount.
  ///
  /// In ms, this message translates to:
  /// **'{n} ciri, {on} hidup'**
  String settingsGroupCount(int n, int on);

  /// No description provided for @settingsGroupMatches.
  ///
  /// In ms, this message translates to:
  /// **'{n} padanan'**
  String settingsGroupMatches(int n);

  /// No description provided for @settingsLanjutanSubtitle.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan sistem MAXCOM, tersembunyi daripada Pentadbir Surau'**
  String get settingsLanjutanSubtitle;

  /// No description provided for @settingsNoResults.
  ///
  /// In ms, this message translates to:
  /// **'Tiada hasil'**
  String get settingsNoResults;

  /// No description provided for @settingsNoResultsBody.
  ///
  /// In ms, this message translates to:
  /// **'Tiada tetapan yang sepadan dengan \"{q}\". Cuba perkataan lain, contoh: azan, iqamah, warna atau YouTube.'**
  String settingsNoResultsBody(String q);

  /// No description provided for @settingsClearSearch.
  ///
  /// In ms, this message translates to:
  /// **'Kosongkan carian'**
  String get settingsClearSearch;

  /// No description provided for @settingsSavedShort.
  ///
  /// In ms, this message translates to:
  /// **'Disimpan'**
  String get settingsSavedShort;

  /// No description provided for @settingsOrderRow.
  ///
  /// In ms, this message translates to:
  /// **'Susunan kad di skrin TV'**
  String get settingsOrderRow;

  /// No description provided for @settingsOrderRowHint.
  ///
  /// In ms, this message translates to:
  /// **'Seret untuk menukar giliran {n} kad.'**
  String settingsOrderRowHint(int n);

  /// No description provided for @settingsOrderIntro.
  ///
  /// In ms, this message translates to:
  /// **'Seret kad untuk menukar giliran di skrin TV. Kad yang dimatikan dilangkau.'**
  String get settingsOrderIntro;

  /// No description provided for @settingsOrderSeconds.
  ///
  /// In ms, this message translates to:
  /// **'{n} saat'**
  String settingsOrderSeconds(int n);

  /// No description provided for @settingsOrderOff.
  ///
  /// In ms, this message translates to:
  /// **'dimatikan'**
  String get settingsOrderOff;

  /// No description provided for @settingsOrderVideoLength.
  ///
  /// In ms, this message translates to:
  /// **'Sepanjang video'**
  String get settingsOrderVideoLength;

  /// No description provided for @settingsOrderUp.
  ///
  /// In ms, this message translates to:
  /// **'Naik'**
  String get settingsOrderUp;

  /// No description provided for @settingsOrderDown.
  ///
  /// In ms, this message translates to:
  /// **'Turun'**
  String get settingsOrderDown;

  /// No description provided for @settingsOrderSaved.
  ///
  /// In ms, this message translates to:
  /// **'Susunan disimpan'**
  String get settingsOrderSaved;

  /// No description provided for @settingsOrderRestore.
  ///
  /// In ms, this message translates to:
  /// **'Pulihkan susunan asal'**
  String get settingsOrderRestore;

  /// No description provided for @settingsOrderRestored.
  ///
  /// In ms, this message translates to:
  /// **'Susunan asal dipulihkan'**
  String get settingsOrderRestored;

  /// No description provided for @settingsDeviceLockSection.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini'**
  String get settingsDeviceLockSection;

  /// No description provided for @settingsDeviceLockTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kunci di peranti ini'**
  String get settingsDeviceLockTitle;

  /// No description provided for @settingsDeviceLockBody.
  ///
  /// In ms, this message translates to:
  /// **'Tidak boleh dimatikan. Akaun Pentadbir MAXCOM boleh mengubah tetapan sistem, jadi PIN atau cap jari sentiasa diperlukan apabila MAXCOM dibuka di peranti ini. Pengguna lain tidak terjejas.'**
  String get settingsDeviceLockBody;

  /// No description provided for @syncSettingsUrlFixed.
  ///
  /// In ms, this message translates to:
  /// **'Ditetapkan semasa MAXCOM dipautkan ke awan'**
  String get syncSettingsUrlFixed;

  /// No description provided for @enrolTtlLabel.
  ///
  /// In ms, this message translates to:
  /// **'Kod sah selama'**
  String get enrolTtlLabel;

  /// No description provided for @enrolTtlHelp.
  ///
  /// In ms, this message translates to:
  /// **'10 minit ialah tetapan asal. Pilih lebih lama jika peranti belum ada di tangan, contohnya dihantar kepada AJK yang belum sampai.'**
  String get enrolTtlHelp;

  /// No description provided for @enrolTtlMinutes.
  ///
  /// In ms, this message translates to:
  /// **'{n} minit'**
  String enrolTtlMinutes(int n);

  /// No description provided for @startNotJoined.
  ///
  /// In ms, this message translates to:
  /// **'Telefon ini belum menyertai mana-mana surau'**
  String get startNotJoined;

  /// No description provided for @startSetupHint.
  ///
  /// In ms, this message translates to:
  /// **'Jika MAXCOM ini baharu, imbas kod QR persediaan di skrin TV.'**
  String get startSetupHint;

  /// No description provided for @startJoinHint.
  ///
  /// In ms, this message translates to:
  /// **'Jika anda dijemput, imbas kod QR yang ditunjukkan oleh Pentadbir.'**
  String get startJoinHint;

  /// No description provided for @scanButton.
  ///
  /// In ms, this message translates to:
  /// **'Imbas kod QR'**
  String get scanButton;

  /// No description provided for @scanUnknown.
  ///
  /// In ms, this message translates to:
  /// **'Kod QR tidak dikenali'**
  String get scanUnknown;

  /// No description provided for @setupFoundTitle.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ditemui'**
  String get setupFoundTitle;

  /// No description provided for @setupFoundHint.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini belum disediakan. Telefon pertama yang menyediakannya menjadi Pentadbir surau.'**
  String get setupFoundHint;

  /// No description provided for @setupNotSetUp.
  ///
  /// In ms, this message translates to:
  /// **'Belum disediakan'**
  String get setupNotSetUp;

  /// No description provided for @setupSurauName.
  ///
  /// In ms, this message translates to:
  /// **'Nama surau'**
  String get setupSurauName;

  /// No description provided for @setupYourName.
  ///
  /// In ms, this message translates to:
  /// **'Nama anda'**
  String get setupYourName;

  /// No description provided for @setupYourNameHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: Haji Ali'**
  String get setupYourNameHint;

  /// No description provided for @setupPhoneName.
  ///
  /// In ms, this message translates to:
  /// **'Nama telefon ini'**
  String get setupPhoneName;

  /// No description provided for @setupBoxName.
  ///
  /// In ms, this message translates to:
  /// **'Nama MAXCOM ini'**
  String get setupBoxName;

  /// No description provided for @setupBoxNameHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: MAXCOM Dewan Utama'**
  String get setupBoxNameHint;

  /// No description provided for @setupFieldRequired.
  ///
  /// In ms, this message translates to:
  /// **'Ruangan ini wajib diisi'**
  String get setupFieldRequired;

  /// No description provided for @setupConfirmTitle.
  ///
  /// In ms, this message translates to:
  /// **'Semak sebelum menyediakan'**
  String get setupConfirmTitle;

  /// No description provided for @setupConfirmHint.
  ///
  /// In ms, this message translates to:
  /// **'Pastikan nama surau betul. Anda boleh mengubahnya di Konfigurasi kemudian.'**
  String get setupConfirmHint;

  /// No description provided for @setupFingerprintHint.
  ///
  /// In ms, this message translates to:
  /// **'Mesti sama dengan cap jari di bawah kod QR di skrin TV'**
  String get setupFingerprintHint;

  /// No description provided for @setupFingerprintLabel.
  ///
  /// In ms, this message translates to:
  /// **'Cap jari'**
  String get setupFingerprintLabel;

  /// No description provided for @setupIdLabel.
  ///
  /// In ms, this message translates to:
  /// **'ID MAXCOM'**
  String get setupIdLabel;

  /// No description provided for @setupOnlyFirst.
  ///
  /// In ms, this message translates to:
  /// **'Hanya telefon pertama yang boleh menyediakan MAXCOM ini. Yang lain menyertai dengan kod daripada Pentadbir.'**
  String get setupOnlyFirst;

  /// No description provided for @setupSubmit.
  ///
  /// In ms, this message translates to:
  /// **'Sediakan MAXCOM'**
  String get setupSubmit;

  /// No description provided for @setupAlreadyDone.
  ///
  /// In ms, this message translates to:
  /// **'Surau sudah disediakan'**
  String get setupAlreadyDone;

  /// No description provided for @setupMismatch.
  ///
  /// In ms, this message translates to:
  /// **'Cap jari tidak sepadan. Pastikan anda mengimbas skrin MAXCOM yang betul'**
  String get setupMismatch;

  /// No description provided for @setupCodeInvalid.
  ///
  /// In ms, this message translates to:
  /// **'Kod QR sudah tamat atau sudah digunakan. Imbas kod yang baharu di skrin TV.'**
  String get setupCodeInvalid;

  /// No description provided for @setupExpired.
  ///
  /// In ms, this message translates to:
  /// **'Kod QR sudah tamat. Imbas kod yang baharu di skrin TV.'**
  String get setupExpired;

  /// No description provided for @setupRetryAfter.
  ///
  /// In ms, this message translates to:
  /// **'Terlalu banyak percubaan. Cuba lagi dalam {minutes} minit.'**
  String setupRetryAfter(int minutes);

  /// No description provided for @recoveryCodeTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kod pemulihan anda'**
  String get recoveryCodeTitle;

  /// No description provided for @recoveryCodeOnce.
  ///
  /// In ms, this message translates to:
  /// **'Kod ini hanya ditunjukkan sekali'**
  String get recoveryCodeOnce;

  /// No description provided for @recoveryCodePaper.
  ///
  /// In ms, this message translates to:
  /// **'Tulis kod ini di atas kertas dan simpan di tempat selamat.'**
  String get recoveryCodePaper;

  /// No description provided for @recoveryCodeWhy.
  ///
  /// In ms, this message translates to:
  /// **'Jika semua Pentadbir kehilangan telefon, kod ini membolehkan Pentadbir baharu ditetapkan.'**
  String get recoveryCodeWhy;

  /// No description provided for @recoveryCodeNoShare.
  ///
  /// In ms, this message translates to:
  /// **'Jangan hantar melalui WhatsApp dan jangan ambil gambar skrin.'**
  String get recoveryCodeNoShare;

  /// No description provided for @recoveryCodeNoShotWeb.
  ///
  /// In ms, this message translates to:
  /// **'Skrin ini tidak dapat menghalang tangkapan skrin. Jangan ambil gambarnya.'**
  String get recoveryCodeNoShotWeb;

  /// No description provided for @recoveryCodeWritten.
  ///
  /// In ms, this message translates to:
  /// **'Saya sudah menulis kod ini di atas kertas'**
  String get recoveryCodeWritten;

  /// No description provided for @setupDoneTitle.
  ///
  /// In ms, this message translates to:
  /// **'{surau} sudah sedia'**
  String setupDoneTitle(String surau);

  /// No description provided for @setupDoneHint.
  ///
  /// In ms, this message translates to:
  /// **'Langkah seterusnya'**
  String get setupDoneHint;

  /// No description provided for @setupNextEnrol.
  ///
  /// In ms, this message translates to:
  /// **'Daftar telefon AJK lain'**
  String get setupNextEnrol;

  /// No description provided for @setupNextPair.
  ///
  /// In ms, this message translates to:
  /// **'Padankan skrin TV tambahan'**
  String get setupNextPair;

  /// No description provided for @setupNextLink.
  ///
  /// In ms, this message translates to:
  /// **'Pautkan ke awan MAXCOM'**
  String get setupNextLink;

  /// No description provided for @setupToDashboard.
  ///
  /// In ms, this message translates to:
  /// **'Ke papan pemuka'**
  String get setupToDashboard;

  /// No description provided for @probeOk.
  ///
  /// In ms, this message translates to:
  /// **'Sambungan ke MAXCOM berjaya'**
  String get probeOk;

  /// No description provided for @recoveryFoundTitle.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM dalam mod pemulihan'**
  String get recoveryFoundTitle;

  /// No description provided for @recoveryFoundHint.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini tiada Pentadbir yang boleh masuk. Masukkan kod pemulihan yang ditulis di atas kertas.'**
  String get recoveryFoundHint;

  /// No description provided for @recoveryLinkedHint.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini dipautkan ke awan. Pentadbir MAXCOM juga boleh meluluskan Pentadbir baharu dari awan (akan datang).'**
  String get recoveryLinkedHint;

  /// No description provided for @recoveryCodeField.
  ///
  /// In ms, this message translates to:
  /// **'Kod pemulihan'**
  String get recoveryCodeField;

  /// No description provided for @recoveryCodeFieldHint.
  ///
  /// In ms, this message translates to:
  /// **'16 aksara, contoh ABCD-EFGH-JKLM-NPQR'**
  String get recoveryCodeFieldHint;

  /// No description provided for @recoveryCodeShort.
  ///
  /// In ms, this message translates to:
  /// **'Kod pemulihan ada 16 aksara'**
  String get recoveryCodeShort;

  /// No description provided for @recoveryBadCode.
  ///
  /// In ms, this message translates to:
  /// **'Kod pemulihan salah. Kod QR di TV perlu diimbas semula'**
  String get recoveryBadCode;

  /// No description provided for @recoveryNotInRecovery.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini sudah ada Pentadbir aktif'**
  String get recoveryNotInRecovery;

  /// No description provided for @recoverySubmit.
  ///
  /// In ms, this message translates to:
  /// **'Pulihkan sebagai Pentadbir'**
  String get recoverySubmit;

  /// No description provided for @recoveryDoneTitle.
  ///
  /// In ms, this message translates to:
  /// **'Anda Pentadbir Surau'**
  String get recoveryDoneTitle;

  /// No description provided for @joinTitle.
  ///
  /// In ms, this message translates to:
  /// **'Sertai {surau}?'**
  String joinTitle(String surau);

  /// No description provided for @joinGreeting.
  ///
  /// In ms, this message translates to:
  /// **'Assalamualaikum, {name}'**
  String joinGreeting(String name);

  /// No description provided for @joinInvitedBy.
  ///
  /// In ms, this message translates to:
  /// **'Dijemput oleh {name}'**
  String joinInvitedBy(String name);

  /// No description provided for @joinValidUntil.
  ///
  /// In ms, this message translates to:
  /// **'Jemputan sah hingga {time}'**
  String joinValidUntil(String time);

  /// No description provided for @joinBoxFingerprintHint.
  ///
  /// In ms, this message translates to:
  /// **'Bandingkan dengan cap jari di skrin Pentadbir yang memberi kod'**
  String get joinBoxFingerprintHint;

  /// No description provided for @joinYes.
  ///
  /// In ms, this message translates to:
  /// **'Ya, sertai surau ini'**
  String get joinYes;

  /// No description provided for @joinNo.
  ///
  /// In ms, this message translates to:
  /// **'Bukan surau saya'**
  String get joinNo;

  /// No description provided for @errCodeExpired.
  ///
  /// In ms, this message translates to:
  /// **'Kod sudah tamat'**
  String get errCodeExpired;

  /// No description provided for @errCodeExpiredBody.
  ///
  /// In ms, this message translates to:
  /// **'Kod ini tamat pada {time}. Minta kod baharu daripada Pentadbir.'**
  String errCodeExpiredBody(String time);

  /// No description provided for @errScanAnother.
  ///
  /// In ms, this message translates to:
  /// **'Imbas kod lain'**
  String get errScanAnother;

  /// No description provided for @errCodeUsed.
  ///
  /// In ms, this message translates to:
  /// **'Kod sudah digunakan'**
  String get errCodeUsed;

  /// No description provided for @errCodeUsedBody.
  ///
  /// In ms, this message translates to:
  /// **'Kod ini sudah digunakan. Jika bukan anda yang menggunakannya, maklumkan kepada Pentadbir.'**
  String get errCodeUsedBody;

  /// No description provided for @errOtherSurau.
  ///
  /// In ms, this message translates to:
  /// **'Telefon ini sudah menyertai surau lain'**
  String get errOtherSurau;

  /// No description provided for @errOtherSurauBody.
  ///
  /// In ms, this message translates to:
  /// **'Telefon ini sudah berdaftar dengan {surau}. Keluar dahulu.'**
  String errOtherSurauBody(String surau);

  /// No description provided for @errLeaveFirst.
  ///
  /// In ms, this message translates to:
  /// **'Keluar dari {surau}'**
  String errLeaveFirst(String surau);

  /// No description provided for @errCodeMayExpire.
  ///
  /// In ms, this message translates to:
  /// **'Kod baharu mungkin sudah tamat semasa anda keluar. Minta kod baharu jika perlu.'**
  String get errCodeMayExpire;

  /// No description provided for @errUnreachableTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat menghubungi MAXCOM'**
  String get errUnreachableTitle;

  /// No description provided for @errUnreachableBody.
  ///
  /// In ms, this message translates to:
  /// **'Telefon tidak dapat menghubungi MAXCOM ini. Cuba langkah berikut.'**
  String get errUnreachableBody;

  /// No description provided for @errTryFirst1.
  ///
  /// In ms, this message translates to:
  /// **'Pastikan telefon di Wi-Fi utama surau, bukan Wi-Fi tetamu.'**
  String get errTryFirst1;

  /// No description provided for @errTryFirst2.
  ///
  /// In ms, this message translates to:
  /// **'Pastikan skrin TV MAXCOM menyala dan menunjukkan kod.'**
  String get errTryFirst2;

  /// No description provided for @errTryFirst3.
  ///
  /// In ms, this message translates to:
  /// **'Matikan data mudah alih sebentar, kemudian cuba lagi.'**
  String get errTryFirst3;

  /// No description provided for @errRelaySoon.
  ///
  /// In ms, this message translates to:
  /// **'Pendaftaran melalui awan MAXCOM: akan datang'**
  String get errRelaySoon;

  /// No description provided for @errNoCloud.
  ///
  /// In ms, this message translates to:
  /// **'Surau ini belum dipautkan ke awan MAXCOM, jadi pendaftaran hanya boleh melalui Wi-Fi surau.'**
  String get errNoCloud;

  /// No description provided for @errRetry.
  ///
  /// In ms, this message translates to:
  /// **'Cuba semula'**
  String get errRetry;

  /// No description provided for @errMismatch.
  ///
  /// In ms, this message translates to:
  /// **'Cap jari tidak sepadan. Pastikan anda mengimbas skrin MAXCOM yang betul'**
  String get errMismatch;

  /// No description provided for @devicesBoxRow.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM · {id}'**
  String devicesBoxRow(String id);

  /// No description provided for @devicesBoxRowHint.
  ///
  /// In ms, this message translates to:
  /// **'Skrin utama di surau. Sentiasa ada, tidak boleh dipadam.'**
  String get devicesBoxRowHint;

  /// No description provided for @devicesAwayBanner.
  ///
  /// In ms, this message translates to:
  /// **'Anda di luar rangkaian surau. Perubahan sampai ke MAXCOM pada penyelarasan seterusnya.'**
  String get devicesAwayBanner;

  /// No description provided for @devicesNeedLan.
  ///
  /// In ms, this message translates to:
  /// **'Perlu rangkaian surau'**
  String get devicesNeedLan;

  /// No description provided for @devicesNeedLanBody.
  ///
  /// In ms, this message translates to:
  /// **'Skrin TV hanya boleh dipadankan melalui Wi-Fi surau. Sambung ke Wi-Fi surau dahulu.'**
  String get devicesNeedLanBody;

  /// No description provided for @devicesPairedMirrors.
  ///
  /// In ms, this message translates to:
  /// **'Skrin {screen} dipadankan. Ia kini mencerminkan {box}.'**
  String devicesPairedMirrors(String screen, String box);

  /// No description provided for @leaveTitle.
  ///
  /// In ms, this message translates to:
  /// **'Keluar dari surau'**
  String get leaveTitle;

  /// No description provided for @leaveBody.
  ///
  /// In ms, this message translates to:
  /// **'Telefon ini akan dikeluarkan daripada {surau}. Kunci dan data di telefon ini dipadam. Anda memerlukan kod QR baharu untuk menyertai semula.'**
  String leaveBody(String surau);

  /// No description provided for @leaveUnsynced.
  ///
  /// In ms, this message translates to:
  /// **'{n} perubahan belum diselaraskan'**
  String leaveUnsynced(int n);

  /// No description provided for @leaveSyncFirst.
  ///
  /// In ms, this message translates to:
  /// **'Selaraskan sekarang'**
  String get leaveSyncFirst;

  /// No description provided for @leaveConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Keluar'**
  String get leaveConfirm;

  /// No description provided for @leaveLastAdminTitle.
  ///
  /// In ms, this message translates to:
  /// **'Telefon ini satu-satunya peranti Pentadbir'**
  String get leaveLastAdminTitle;

  /// No description provided for @leaveLastAdminBody.
  ///
  /// In ms, this message translates to:
  /// **'Daftar peranti Pentadbir lain dahulu, supaya surau tidak ditinggalkan tanpa Pentadbir.'**
  String get leaveLastAdminBody;

  /// No description provided for @leaveEnrolOther.
  ///
  /// In ms, this message translates to:
  /// **'Daftar peranti Pentadbir lain'**
  String get leaveEnrolOther;

  /// No description provided for @leaveOfflineBody.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat dihubungi. Peranti ini kekal aktif di MAXCOM sehingga Pentadbir membatalkannya.'**
  String get leaveOfflineBody;

  /// No description provided for @leaveForgetOnly.
  ///
  /// In ms, this message translates to:
  /// **'Lupakan peranti ini sahaja'**
  String get leaveForgetOnly;

  /// No description provided for @leftTitle.
  ///
  /// In ms, this message translates to:
  /// **'Anda sudah keluar'**
  String get leftTitle;

  /// No description provided for @leftBody.
  ///
  /// In ms, this message translates to:
  /// **'Telefon ini tidak lagi menyertai {surau}.'**
  String leftBody(String surau);

  /// No description provided for @leftJoinOther.
  ///
  /// In ms, this message translates to:
  /// **'Sertai surau lain'**
  String get leftJoinOther;

  /// No description provided for @scanEntry.
  ///
  /// In ms, this message translates to:
  /// **'Imbas kod QR'**
  String get scanEntry;

  /// No description provided for @scanEntryHint.
  ///
  /// In ms, this message translates to:
  /// **'Untuk kod persediaan, pemulihan atau pendaftaran'**
  String get scanEntryHint;

  /// No description provided for @netCheckEntry.
  ///
  /// In ms, this message translates to:
  /// **'Semakan rangkaian'**
  String get netCheckEntry;

  /// No description provided for @netCheckTitle.
  ///
  /// In ms, this message translates to:
  /// **'Semakan rangkaian'**
  String get netCheckTitle;

  /// No description provided for @netBoxReachable.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM dapat dihubungi'**
  String get netBoxReachable;

  /// No description provided for @netBoxDown.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat dihubungi'**
  String get netBoxDown;

  /// No description provided for @netCloudReachable.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM dapat dihubungi'**
  String get netCloudReachable;

  /// No description provided for @netCloudDown.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM tidak dapat dihubungi'**
  String get netCloudDown;

  /// No description provided for @netCloudNone.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dipautkan ke awan'**
  String get netCloudNone;

  /// No description provided for @netWayChecking.
  ///
  /// In ms, this message translates to:
  /// **'Menyemak sambungan ke awan MAXCOM'**
  String get netWayChecking;

  /// No description provided for @netWayDirect.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini dapat menghubungi awan MAXCOM terus'**
  String get netWayDirect;

  /// No description provided for @netWayBox.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini menghubungi awan MAXCOM melalui Box'**
  String get netWayBox;

  /// No description provided for @netWayNone.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini tidak dapat menghubungi awan MAXCOM terus'**
  String get netWayNone;

  /// No description provided for @netWayUntested.
  ///
  /// In ms, this message translates to:
  /// **'Akaun ini tidak boleh menguji sambungan melalui Box'**
  String get netWayUntested;

  /// No description provided for @netLastSync.
  ///
  /// In ms, this message translates to:
  /// **'Diselaraskan {when}'**
  String netLastSync(String when);

  /// No description provided for @netNeverSynced.
  ///
  /// In ms, this message translates to:
  /// **'Belum pernah diselaraskan'**
  String get netNeverSynced;

  /// No description provided for @rotateRecoveryTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kod pemulihan baharu'**
  String get rotateRecoveryTitle;

  /// No description provided for @rotateRecoveryBody.
  ///
  /// In ms, this message translates to:
  /// **'Kod lama tamat serta-merta. Kod baharu ditunjukkan sekali sahaja.'**
  String get rotateRecoveryBody;

  /// No description provided for @rotateRecoveryConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Jana kod baharu'**
  String get rotateRecoveryConfirm;

  /// No description provided for @codeUsedAt.
  ///
  /// In ms, this message translates to:
  /// **'Digunakan {time}'**
  String codeUsedAt(String time);

  /// No description provided for @codeReuseAttempts.
  ///
  /// In ms, this message translates to:
  /// **'Cuba digunakan {n} kali'**
  String codeReuseAttempts(int n);

  /// No description provided for @enrolQrFingerprint.
  ///
  /// In ms, this message translates to:
  /// **'Cap jari MAXCOM: {fp}'**
  String enrolQrFingerprint(String fp);

  /// No description provided for @setupNotConfirmed.
  ///
  /// In ms, this message translates to:
  /// **'Jawapan daripada MAXCOM tidak sampai. Penyediaan mungkin sudah selesai. Tekan Cuba lagi untuk menghantar permintaan yang sama.'**
  String get setupNotConfirmed;

  /// No description provided for @recoveryNotConfirmed.
  ///
  /// In ms, this message translates to:
  /// **'Jawapan daripada MAXCOM tidak sampai. Pemulihan mungkin sudah selesai. Tekan Cuba lagi untuk menghantar permintaan yang sama.'**
  String get recoveryNotConfirmed;

  /// No description provided for @usersNoRecoveryWarning.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini belum ada kod pemulihan. Jika semua telefon Pentadbir hilang, tiada cara untuk masuk semula. Tekan Kod pemulihan baharu dan simpan kod itu di tempat selamat.'**
  String get usersNoRecoveryWarning;

  /// No description provided for @fingerprintCompare.
  ///
  /// In ms, this message translates to:
  /// **'Pastikan kod ini sama dengan kod pada skrin TV'**
  String get fingerprintCompare;

  /// No description provided for @fingerprintSame.
  ///
  /// In ms, this message translates to:
  /// **'Sama, teruskan'**
  String get fingerprintSame;

  /// No description provided for @fingerprintDifferent.
  ///
  /// In ms, this message translates to:
  /// **'Tidak sama, batalkan'**
  String get fingerprintDifferent;

  /// No description provided for @scanOnlyTvQr.
  ///
  /// In ms, this message translates to:
  /// **'Imbas hanya QR pada skrin TV MAXCOM. Jangan imbas QR daripada kertas, gambar atau mesej.'**
  String get scanOnlyTvQr;

  /// No description provided for @probeAskTitle.
  ///
  /// In ms, this message translates to:
  /// **'Hantar ujian sambungan?'**
  String get probeAskTitle;

  /// No description provided for @probeAskBody.
  ///
  /// In ms, this message translates to:
  /// **'Telefon ini akan menghubungi {host}. Teruskan hanya jika alamat ini ialah MAXCOM anda.'**
  String probeAskBody(String host);

  /// No description provided for @probeAskConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Ya, hantar ujian'**
  String get probeAskConfirm;

  /// No description provided for @recoveryBoxLocked.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini telah digantung'**
  String get recoveryBoxLocked;

  /// No description provided for @recoveryBoxLockedBody.
  ///
  /// In ms, this message translates to:
  /// **'Pemulihan tidak boleh dibuat sekarang. Sila hubungi pemasang MAXCOM.'**
  String get recoveryBoxLockedBody;

  /// No description provided for @hadisReorderNeedsConnection.
  ///
  /// In ms, this message translates to:
  /// **'Susun semula memerlukan sambungan ke MAXCOM'**
  String get hadisReorderNeedsConnection;

  /// No description provided for @hadisTitle.
  ///
  /// In ms, this message translates to:
  /// **'Hadis'**
  String get hadisTitle;

  /// No description provided for @hadisListIntro.
  ///
  /// In ms, this message translates to:
  /// **'Hadis yang dipaparkan dalam kad hadis di TV. Semua disimpan di MAXCOM, jadi TV terus memaparkannya walaupun tiada internet.'**
  String get hadisListIntro;

  /// No description provided for @hadisNetOnlineTitle.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM dalam talian.'**
  String get hadisNetOnlineTitle;

  /// No description provided for @hadisNetOnlineBody.
  ///
  /// In ms, this message translates to:
  /// **'Carian HadeethEnc melalui MAXCOM.'**
  String get hadisNetOnlineBody;

  /// No description provided for @hadisNetOfflineTitle.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tiada internet.'**
  String get hadisNetOfflineTitle;

  /// No description provided for @hadisNetOfflineBody.
  ///
  /// In ms, this message translates to:
  /// **'Hadis yang tersimpan tetap dipaparkan di TV.'**
  String get hadisNetOfflineBody;

  /// No description provided for @hadisStatSaved.
  ///
  /// In ms, this message translates to:
  /// **'disimpan di MAXCOM'**
  String get hadisStatSaved;

  /// No description provided for @hadisStatShown.
  ///
  /// In ms, this message translates to:
  /// **'hidup di TV'**
  String get hadisStatShown;

  /// No description provided for @hadisStatProvider.
  ///
  /// In ms, this message translates to:
  /// **'dari HadeethEnc'**
  String get hadisStatProvider;

  /// No description provided for @hadisFind.
  ///
  /// In ms, this message translates to:
  /// **'Cari hadis'**
  String get hadisFind;

  /// No description provided for @hadisAddOwn.
  ///
  /// In ms, this message translates to:
  /// **'Tambah sendiri'**
  String get hadisAddOwn;

  /// No description provided for @hadisFindNeedsInternet.
  ///
  /// In ms, this message translates to:
  /// **'Cari hadis memerlukan internet melalui MAXCOM. Tambah sendiri tetap boleh.'**
  String get hadisFindNeedsInternet;

  /// No description provided for @hadisOrderTitle.
  ///
  /// In ms, this message translates to:
  /// **'Susunan di TV'**
  String get hadisOrderTitle;

  /// No description provided for @hadisOrderHintSwitch.
  ///
  /// In ms, this message translates to:
  /// **'Suis: papar atau sembunyi. Tong sampah: buang'**
  String get hadisOrderHintSwitch;

  /// No description provided for @hadisOrderHintSort.
  ///
  /// In ms, this message translates to:
  /// **'Anak panah: susun. Tong sampah: buang'**
  String get hadisOrderHintSort;

  /// No description provided for @hadisFilterAll.
  ///
  /// In ms, this message translates to:
  /// **'Semua'**
  String get hadisFilterAll;

  /// No description provided for @hadisFilterOwn.
  ///
  /// In ms, this message translates to:
  /// **'Senarai sendiri'**
  String get hadisFilterOwn;

  /// No description provided for @hadisFilterProvider.
  ///
  /// In ms, this message translates to:
  /// **'HadeethEnc'**
  String get hadisFilterProvider;

  /// No description provided for @hadisSort.
  ///
  /// In ms, this message translates to:
  /// **'Susun'**
  String get hadisSort;

  /// No description provided for @hadisSortDone.
  ///
  /// In ms, this message translates to:
  /// **'Siap'**
  String get hadisSortDone;

  /// No description provided for @hadisNoneFiltered.
  ///
  /// In ms, this message translates to:
  /// **'Tiada hadis dalam tapisan ini.'**
  String get hadisNoneFiltered;

  /// No description provided for @hadisNoneSaved.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada hadis disimpan. Tekan Cari hadis atau Tambah sendiri.'**
  String get hadisNoneSaved;

  /// No description provided for @hadisListHelp.
  ///
  /// In ms, this message translates to:
  /// **'Susunan ini ialah susunan giliran di TV apabila sumber Kedua-dua. Tetapan sumber dan giliran di Konfigurasi, Hadis. Suis menyembunyikan hadis dari TV tetapi kekal tersimpan; Buang memadamnya dari senarai MAXCOM.'**
  String get hadisListHelp;

  /// No description provided for @hadisNearFull.
  ///
  /// In ms, this message translates to:
  /// **'Hampir penuh ({n}/{max})'**
  String hadisNearFull(int n, int max);

  /// No description provided for @hadisTagLong.
  ///
  /// In ms, this message translates to:
  /// **'Panjang untuk TV'**
  String get hadisTagLong;

  /// No description provided for @hadisTagShort.
  ///
  /// In ms, this message translates to:
  /// **'Pendek'**
  String get hadisTagShort;

  /// No description provided for @hadisTagMedium.
  ///
  /// In ms, this message translates to:
  /// **'Sederhana'**
  String get hadisTagMedium;

  /// No description provided for @hadisTagUpdated.
  ///
  /// In ms, this message translates to:
  /// **'Teks dikemas kini'**
  String get hadisTagUpdated;

  /// No description provided for @hadisTagHidden.
  ///
  /// In ms, this message translates to:
  /// **'Mati'**
  String get hadisTagHidden;

  /// No description provided for @hadisTagGradeBlocked.
  ///
  /// In ms, this message translates to:
  /// **'Disembunyikan: darjat baharu tidak dibenarkan'**
  String get hadisTagGradeBlocked;

  /// No description provided for @hadisTagUnstated.
  ///
  /// In ms, this message translates to:
  /// **'Sumber tidak dinyatakan'**
  String get hadisTagUnstated;

  /// No description provided for @hadisTagPending.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu sambungan'**
  String get hadisTagPending;

  /// No description provided for @hadisGradeBlocked.
  ///
  /// In ms, this message translates to:
  /// **'Darjat tidak dibenarkan'**
  String get hadisGradeBlocked;

  /// No description provided for @hadisGradeUnknown.
  ///
  /// In ms, this message translates to:
  /// **'Darjat tidak dikenali'**
  String get hadisGradeUnknown;

  /// No description provided for @hadisShowOnTv.
  ///
  /// In ms, this message translates to:
  /// **'Papar di TV'**
  String get hadisShowOnTv;

  /// No description provided for @hadisRemoveTip.
  ///
  /// In ms, this message translates to:
  /// **'Buang dari senarai'**
  String get hadisRemoveTip;

  /// No description provided for @hadisMoveUp.
  ///
  /// In ms, this message translates to:
  /// **'Naik'**
  String get hadisMoveUp;

  /// No description provided for @hadisMoveDown.
  ///
  /// In ms, this message translates to:
  /// **'Turun'**
  String get hadisMoveDown;

  /// No description provided for @hadisRemoveTitle.
  ///
  /// In ms, this message translates to:
  /// **'Buang hadis ini?'**
  String get hadisRemoveTitle;

  /// No description provided for @hadisRemoveOwnBold.
  ///
  /// In ms, this message translates to:
  /// **'Kekal, tidak boleh dibatalkan.'**
  String get hadisRemoveOwnBold;

  /// No description provided for @hadisRemoveOwnBody.
  ///
  /// In ms, this message translates to:
  /// **'Hadis senarai sendiri ini dipadam dari MAXCOM dan tiada salinan lain. Untuk menyembunyikan sahaja dari TV, gunakan suis.'**
  String get hadisRemoveOwnBody;

  /// No description provided for @hadisRemoveProviderBody.
  ///
  /// In ms, this message translates to:
  /// **'Hadis ini dipadam dari senarai MAXCOM dan tidak lagi dipaparkan di TV. Ia boleh ditambah semula dari Cari hadis apabila MAXCOM ada internet. Untuk menyembunyikan sahaja, gunakan suis.'**
  String get hadisRemoveProviderBody;

  /// No description provided for @hadisRemoveOwnConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Buang kekal'**
  String get hadisRemoveOwnConfirm;

  /// No description provided for @hadisRemoveConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Buang'**
  String get hadisRemoveConfirm;

  /// No description provided for @hadisRemoved.
  ///
  /// In ms, this message translates to:
  /// **'Hadis dibuang dari senarai'**
  String get hadisRemoved;

  /// No description provided for @hadisUpdateTitle.
  ///
  /// In ms, this message translates to:
  /// **'Teks dikemas kini di HadeethEnc'**
  String get hadisUpdateTitle;

  /// No description provided for @hadisUpdateBody.
  ///
  /// In ms, this message translates to:
  /// **'HadeethEnc mengemas kini hadis {id} selepas ia disimpan di MAXCOM.'**
  String hadisUpdateBody(String id);

  /// No description provided for @hadisUpdateBody2.
  ///
  /// In ms, this message translates to:
  /// **'TV masih memaparkan teks yang disimpan. Semak teks baharu dahulu sebelum menggantikannya.'**
  String get hadisUpdateBody2;

  /// No description provided for @hadisUpdateNewText.
  ///
  /// In ms, this message translates to:
  /// **'Teks baharu'**
  String get hadisUpdateNewText;

  /// No description provided for @hadisUpdateKeep.
  ///
  /// In ms, this message translates to:
  /// **'Kekalkan teks lama'**
  String get hadisUpdateKeep;

  /// No description provided for @hadisUpdateUse.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan teks baharu'**
  String get hadisUpdateUse;

  /// No description provided for @hadisUpdateDone.
  ///
  /// In ms, this message translates to:
  /// **'Teks baharu digunakan. TV dikemas kini dalam beberapa saat.'**
  String get hadisUpdateDone;

  /// No description provided for @hadisUpdateGradeBlocked.
  ///
  /// In ms, this message translates to:
  /// **'Teks baharu digunakan, tetapi darjat baharunya tidak dibenarkan. Hadis ini disembunyikan dari TV.'**
  String get hadisUpdateGradeBlocked;

  /// No description provided for @hadisUpdateNote.
  ///
  /// In ms, this message translates to:
  /// **'HadeethEnc mengemas kini teks hadis ini. TV masih memaparkan teks yang disimpan.'**
  String get hadisUpdateNote;

  /// No description provided for @hadisUpdateReview.
  ///
  /// In ms, this message translates to:
  /// **'Semak'**
  String get hadisUpdateReview;

  /// No description provided for @hadisSearchHint.
  ///
  /// In ms, this message translates to:
  /// **'Cari hadis, contoh: solat'**
  String get hadisSearchHint;

  /// No description provided for @hadisSearchGo.
  ///
  /// In ms, this message translates to:
  /// **'Cari'**
  String get hadisSearchGo;

  /// No description provided for @hadisTabCategories.
  ///
  /// In ms, this message translates to:
  /// **'Kategori'**
  String get hadisTabCategories;

  /// No description provided for @hadisTabResults.
  ///
  /// In ms, this message translates to:
  /// **'Hasil carian'**
  String get hadisTabResults;

  /// No description provided for @hadisPickToRead.
  ///
  /// In ms, this message translates to:
  /// **'Pilih hadis dari senarai untuk melihat butiran.'**
  String get hadisPickToRead;

  /// No description provided for @hadisOfflineTitle.
  ///
  /// In ms, this message translates to:
  /// **'Carian memerlukan internet'**
  String get hadisOfflineTitle;

  /// No description provided for @hadisOfflineBody.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tiada sambungan internet sekarang. Hadis dicari di HadeethEnc melalui MAXCOM, bukan terus dari telefon.'**
  String get hadisOfflineBody;

  /// No description provided for @hadisOfflineSaved.
  ///
  /// In ms, this message translates to:
  /// **'{n} hadis tersimpan di MAXCOM'**
  String hadisOfflineSaved(int n);

  /// No description provided for @hadisOfflineSavedTail.
  ///
  /// In ms, this message translates to:
  /// **'dan terus dipaparkan di TV.'**
  String get hadisOfflineSavedTail;

  /// No description provided for @hadisOfflineCatalogNote.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tiada internet. Senarai dan carian menggunakan salinan senarai HadeethEnc di MAXCOM ({n} hadis).'**
  String hadisOfflineCatalogNote(int n);

  /// No description provided for @hadisSourceGone.
  ///
  /// In ms, this message translates to:
  /// **'Hadis ini sudah dibuang daripada HadeethEnc.'**
  String get hadisSourceGone;

  /// No description provided for @hadisGoneNote.
  ///
  /// In ms, this message translates to:
  /// **'Hadis ini sudah dibuang daripada HadeethEnc. TV masih memaparkan teks yang disimpan. Pentadbir menentukan sama ada hadis ini dibuang daripada TV.'**
  String get hadisGoneNote;

  /// No description provided for @hadisTagGone.
  ///
  /// In ms, this message translates to:
  /// **'Dibuang di HadeethEnc'**
  String get hadisTagGone;

  /// No description provided for @hadisManageSaved.
  ///
  /// In ms, this message translates to:
  /// **'Urus hadis tersimpan'**
  String get hadisManageSaved;

  /// No description provided for @hadisStillOffline.
  ///
  /// In ms, this message translates to:
  /// **'Masih tiada internet di MAXCOM. Semak kabel atau Wi-Fi.'**
  String get hadisStillOffline;

  /// No description provided for @hadisCatalogEmptyTitle.
  ///
  /// In ms, this message translates to:
  /// **'Senarai hadis HadeethEnc belum dimuat turun'**
  String get hadisCatalogEmptyTitle;

  /// No description provided for @hadisCatalogEmptyBody.
  ///
  /// In ms, this message translates to:
  /// **'Muat turun senarai ini ke MAXCOM supaya hadis boleh dicari dan dipilih.'**
  String get hadisCatalogEmptyBody;

  /// No description provided for @hadisCatalogEmptyAsk.
  ///
  /// In ms, this message translates to:
  /// **'Minta Pentadbir memuat turun senarai ini.'**
  String get hadisCatalogEmptyAsk;

  /// No description provided for @hadisDownloadNow.
  ///
  /// In ms, this message translates to:
  /// **'Muat turun sekarang'**
  String get hadisDownloadNow;

  /// No description provided for @hadisDownloading.
  ///
  /// In ms, this message translates to:
  /// **'Memuat turun {done} daripada {total}'**
  String hadisDownloading(int done, int total);

  /// No description provided for @hadisDownloadStarting.
  ///
  /// In ms, this message translates to:
  /// **'Memulakan muat turun'**
  String get hadisDownloadStarting;

  /// No description provided for @hadisDownloadFailed.
  ///
  /// In ms, this message translates to:
  /// **'Muat turun terhenti. Tekan sekali lagi untuk menyambung.'**
  String get hadisDownloadFailed;

  /// No description provided for @hadisAllCategories.
  ///
  /// In ms, this message translates to:
  /// **'Semua kategori'**
  String get hadisAllCategories;

  /// No description provided for @hadisCatOriginalName.
  ///
  /// In ms, this message translates to:
  /// **'Nama asal dari API: {name}'**
  String hadisCatOriginalName(String name);

  /// No description provided for @hadisSubcategories.
  ///
  /// In ms, this message translates to:
  /// **'{n} subkategori'**
  String hadisSubcategories(int n);

  /// No description provided for @hadisCount.
  ///
  /// In ms, this message translates to:
  /// **'{n} hadis'**
  String hadisCount(int n);

  /// No description provided for @hadisInCategory.
  ///
  /// In ms, this message translates to:
  /// **'Hadis dalam kategori ini'**
  String get hadisInCategory;

  /// No description provided for @hadisNoItems.
  ///
  /// In ms, this message translates to:
  /// **'Tiada hadis.'**
  String get hadisNoItems;

  /// No description provided for @hadisLoadMore.
  ///
  /// In ms, this message translates to:
  /// **'Muat lagi'**
  String get hadisLoadMore;

  /// No description provided for @hadisCredit.
  ///
  /// In ms, this message translates to:
  /// **'Sumber: HadeethEnc.com, Ensiklopedia Hadis Terjemahan. Bahasa Melayu.'**
  String get hadisCredit;

  /// No description provided for @hadisResultsCount.
  ///
  /// In ms, this message translates to:
  /// **'{n} hasil untuk \"{q}\"'**
  String hadisResultsCount(int n, String q);

  /// No description provided for @hadisTypeKeyword.
  ///
  /// In ms, this message translates to:
  /// **'Taip kata kunci'**
  String get hadisTypeKeyword;

  /// No description provided for @hadisResultsScope.
  ///
  /// In ms, this message translates to:
  /// **'Tajuk dan teks BM'**
  String get hadisResultsScope;

  /// No description provided for @hadisNoResults.
  ///
  /// In ms, this message translates to:
  /// **'Tiada hadis sepadan. Cuba kata lain atau buka kategori.'**
  String get hadisNoResults;

  /// No description provided for @hadisSearchExample.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: solat, doa, sedekah.'**
  String get hadisSearchExample;

  /// No description provided for @hadisDetailTitle.
  ///
  /// In ms, this message translates to:
  /// **'Butiran hadis'**
  String get hadisDetailTitle;

  /// No description provided for @hadisDetailKicker.
  ///
  /// In ms, this message translates to:
  /// **'HADIS {id}  HADEETHENC'**
  String hadisDetailKicker(String id);

  /// No description provided for @hadisTranslation.
  ///
  /// In ms, this message translates to:
  /// **'Terjemahan bahasa Melayu'**
  String get hadisTranslation;

  /// No description provided for @hadisArabicText.
  ///
  /// In ms, this message translates to:
  /// **'Teks Arab'**
  String get hadisArabicText;

  /// No description provided for @hadisArabicHidden.
  ///
  /// In ms, this message translates to:
  /// **'Teks Arab disembunyikan dalam pratonton ini. Tetapan TV di Konfigurasi, Hadis.'**
  String get hadisArabicHidden;

  /// No description provided for @hadisDetails.
  ///
  /// In ms, this message translates to:
  /// **'Butiran'**
  String get hadisDetails;

  /// No description provided for @hadisGrade.
  ///
  /// In ms, this message translates to:
  /// **'Darjat'**
  String get hadisGrade;

  /// No description provided for @hadisAttribution.
  ///
  /// In ms, this message translates to:
  /// **'Atribusi'**
  String get hadisAttribution;

  /// No description provided for @hadisCategories.
  ///
  /// In ms, this message translates to:
  /// **'Kategori'**
  String get hadisCategories;

  /// No description provided for @hadisSourceLine.
  ///
  /// In ms, this message translates to:
  /// **'Sumber: HadeethEnc.com (Ensiklopedia Hadis Terjemahan), ID {id}'**
  String hadisSourceLine(String id);

  /// No description provided for @hadisPreviewOnTv.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton di TV'**
  String get hadisPreviewOnTv;

  /// No description provided for @hadisLongNote.
  ///
  /// In ms, this message translates to:
  /// **'({n} aksara). Di TV hadis ini dipecah kepada beberapa bahagian yang bertukar sendiri.'**
  String hadisLongNote(int n);

  /// No description provided for @hadisAddKiosk.
  ///
  /// In ms, this message translates to:
  /// **'Tambah ke skrin TV'**
  String get hadisAddKiosk;

  /// No description provided for @hadisAlreadyKiosk.
  ///
  /// In ms, this message translates to:
  /// **'Sudah di skrin TV'**
  String get hadisAlreadyKiosk;

  /// No description provided for @hadisAddNeedsInternet.
  ///
  /// In ms, this message translates to:
  /// **'Tambah memerlukan internet melalui MAXCOM.'**
  String get hadisAddNeedsInternet;

  /// No description provided for @hadisAdded.
  ///
  /// In ms, this message translates to:
  /// **'Hadis ditambah ke skrin TV'**
  String get hadisAdded;

  /// No description provided for @hadisAddGradeBlocked.
  ///
  /// In ms, this message translates to:
  /// **'Darjat hadis ini tidak dibenarkan di TV'**
  String get hadisAddGradeBlocked;

  /// No description provided for @hadisAddTooLong.
  ///
  /// In ms, this message translates to:
  /// **'Teks terlalu panjang untuk MAXCOM'**
  String get hadisAddTooLong;

  /// No description provided for @hadisAddLimit.
  ///
  /// In ms, this message translates to:
  /// **'Senarai penuh ({max} hadis). Buang hadis lain dahulu.'**
  String hadisAddLimit(int max);

  /// No description provided for @hadisAddUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat mencapai HadeethEnc sekarang. Cuba lagi.'**
  String get hadisAddUnavailable;

  /// No description provided for @hadisSettingsIntro.
  ///
  /// In ms, this message translates to:
  /// **'Kad hadis di TV: dari mana hadis diambil, berapa banyak sehari dan apa yang dipaparkan.'**
  String get hadisSettingsIntro;

  /// No description provided for @hadisSourceTitle.
  ///
  /// In ms, this message translates to:
  /// **'Sumber hadis'**
  String get hadisSourceTitle;

  /// No description provided for @hadisSourceOwnDesc.
  ///
  /// In ms, this message translates to:
  /// **'{n} hadis ditaip atau diimport ({on} hidup).'**
  String hadisSourceOwnDesc(int n, int on);

  /// No description provided for @hadisSourceProviderDesc.
  ///
  /// In ms, this message translates to:
  /// **'{n} hadis dipilih dari HadeethEnc.com, disimpan di MAXCOM ({on} hidup).'**
  String hadisSourceProviderDesc(int n, int on);

  /// No description provided for @hadisSourceBoth.
  ///
  /// In ms, this message translates to:
  /// **'Kedua-dua'**
  String get hadisSourceBoth;

  /// No description provided for @hadisSourceBothDesc.
  ///
  /// In ms, this message translates to:
  /// **'Senarai sendiri dan HadeethEnc, ikut susunan di senarai Hadis.'**
  String get hadisSourceBothDesc;

  /// No description provided for @hadisMixTitle.
  ///
  /// In ms, this message translates to:
  /// **'Susunan'**
  String get hadisMixTitle;

  /// No description provided for @hadisMixList.
  ///
  /// In ms, this message translates to:
  /// **'Ikut senarai'**
  String get hadisMixList;

  /// No description provided for @hadisMixAlternate.
  ///
  /// In ms, this message translates to:
  /// **'Berselang-seli'**
  String get hadisMixAlternate;

  /// No description provided for @hadisMixRandom.
  ///
  /// In ms, this message translates to:
  /// **'Rawak'**
  String get hadisMixRandom;

  /// No description provided for @hadisMixListHelp.
  ///
  /// In ms, this message translates to:
  /// **'Ikut susunan yang anda tetapkan di senarai Hadis.'**
  String get hadisMixListHelp;

  /// No description provided for @hadisMixAlternateHelp.
  ///
  /// In ms, this message translates to:
  /// **'Satu dari senarai sendiri, kemudian satu dari HadeethEnc, dan seterusnya.'**
  String get hadisMixAlternateHelp;

  /// No description provided for @hadisMixRandomHelp.
  ///
  /// In ms, this message translates to:
  /// **'Susunan rawak setiap hari.'**
  String get hadisMixRandomHelp;

  /// No description provided for @hadisTurnTitle.
  ///
  /// In ms, this message translates to:
  /// **'Giliran'**
  String get hadisTurnTitle;

  /// No description provided for @hadisChangeTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tukar hadis'**
  String get hadisChangeTitle;

  /// No description provided for @hadisChangeDay.
  ///
  /// In ms, this message translates to:
  /// **'Satu set sehari'**
  String get hadisChangeDay;

  /// No description provided for @hadisChangeCard.
  ///
  /// In ms, this message translates to:
  /// **'Setiap paparan'**
  String get hadisChangeCard;

  /// No description provided for @hadisChangeDayHelp.
  ///
  /// In ms, this message translates to:
  /// **'Hadis yang sama sepanjang hari; set baharu esok.'**
  String get hadisChangeDayHelp;

  /// No description provided for @hadisChangeCardHelp.
  ///
  /// In ms, this message translates to:
  /// **'Hadis seterusnya setiap kali kad hadis muncul.'**
  String get hadisChangeCardHelp;

  /// No description provided for @hadisPerDay.
  ///
  /// In ms, this message translates to:
  /// **'Bilangan hadis sehari'**
  String get hadisPerDay;

  /// No description provided for @hadisPerDayHelp.
  ///
  /// In ms, this message translates to:
  /// **'Bergilir dalam kitaran kandungan'**
  String get hadisPerDayHelp;

  /// No description provided for @hadisPerDayNotUsed.
  ///
  /// In ms, this message translates to:
  /// **'Tidak terpakai untuk Setiap paparan'**
  String get hadisPerDayNotUsed;

  /// No description provided for @hadisDuration.
  ///
  /// In ms, this message translates to:
  /// **'Masa paparan kad'**
  String get hadisDuration;

  /// No description provided for @hadisDurationHelp.
  ///
  /// In ms, this message translates to:
  /// **'Setiap kali kad hadis muncul'**
  String get hadisDurationHelp;

  /// No description provided for @hadisSeconds.
  ///
  /// In ms, this message translates to:
  /// **'{n} saat'**
  String hadisSeconds(int n);

  /// No description provided for @hadisTodayTitle.
  ///
  /// In ms, this message translates to:
  /// **'Hari ini di TV'**
  String get hadisTodayTitle;

  /// No description provided for @hadisTodayItem.
  ///
  /// In ms, this message translates to:
  /// **'Hadis {n}'**
  String hadisTodayItem(int n);

  /// No description provided for @hadisTodayEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Tiada hadis hidup untuk sumber ini. Kad hadis dilangkau di TV.'**
  String get hadisTodayEmpty;

  /// No description provided for @hadisTodayMore.
  ///
  /// In ms, this message translates to:
  /// **'dan {n} lagi'**
  String hadisTodayMore(int n);

  /// No description provided for @hadisDisplayTitle.
  ///
  /// In ms, this message translates to:
  /// **'Paparan di TV'**
  String get hadisDisplayTitle;

  /// No description provided for @hadisFieldArabic.
  ///
  /// In ms, this message translates to:
  /// **'Teks Arab'**
  String get hadisFieldArabic;

  /// No description provided for @hadisFieldArabicHelp.
  ///
  /// In ms, this message translates to:
  /// **'Teks asal hadis, kanan ke kiri'**
  String get hadisFieldArabicHelp;

  /// No description provided for @hadisFieldMalay.
  ///
  /// In ms, this message translates to:
  /// **'Terjemahan bahasa Melayu'**
  String get hadisFieldMalay;

  /// No description provided for @hadisFieldMalayHelp.
  ///
  /// In ms, this message translates to:
  /// **'Teks utama kad'**
  String get hadisFieldMalayHelp;

  /// No description provided for @hadisFieldAttribution.
  ///
  /// In ms, this message translates to:
  /// **'Atribusi'**
  String get hadisFieldAttribution;

  /// No description provided for @hadisFieldAttributionHelp.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: Muttafaq alaih, Riwayat Muslim'**
  String get hadisFieldAttributionHelp;

  /// No description provided for @hadisFieldGrade.
  ///
  /// In ms, this message translates to:
  /// **'Darjat'**
  String get hadisFieldGrade;

  /// No description provided for @hadisFieldGradeHelp.
  ///
  /// In ms, this message translates to:
  /// **'Cip Sahih atau Hasan'**
  String get hadisFieldGradeHelp;

  /// No description provided for @hadisFieldCredit.
  ///
  /// In ms, this message translates to:
  /// **'Kredit sumber'**
  String get hadisFieldCredit;

  /// No description provided for @hadisFieldCreditHelp.
  ///
  /// In ms, this message translates to:
  /// **'Sumber: HadeethEnc.com di kaki kad'**
  String get hadisFieldCreditHelp;

  /// No description provided for @hadisRequired.
  ///
  /// In ms, this message translates to:
  /// **'Wajib'**
  String get hadisRequired;

  /// No description provided for @hadisFontTitle.
  ///
  /// In ms, this message translates to:
  /// **'Saiz tulisan'**
  String get hadisFontTitle;

  /// No description provided for @hadisFontAuto.
  ///
  /// In ms, this message translates to:
  /// **'Auto'**
  String get hadisFontAuto;

  /// No description provided for @hadisFontAutoLong.
  ///
  /// In ms, this message translates to:
  /// **'Auto ikut panjang'**
  String get hadisFontAutoLong;

  /// No description provided for @hadisFontSmall.
  ///
  /// In ms, this message translates to:
  /// **'Kecil'**
  String get hadisFontSmall;

  /// No description provided for @hadisFontMedium.
  ///
  /// In ms, this message translates to:
  /// **'Sederhana'**
  String get hadisFontMedium;

  /// No description provided for @hadisFontLarge.
  ///
  /// In ms, this message translates to:
  /// **'Besar'**
  String get hadisFontLarge;

  /// No description provided for @hadisFontHelp.
  ///
  /// In ms, this message translates to:
  /// **'Teks panjang dikecilkan supaya muat'**
  String get hadisFontHelp;

  /// No description provided for @hadisPreviewTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton'**
  String get hadisPreviewTitle;

  /// No description provided for @hadisPreviewHelp.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton menggunakan hadis pertama hari ini dan tetapan di atas.'**
  String get hadisPreviewHelp;

  /// No description provided for @hadisPreviewSample.
  ///
  /// In ms, this message translates to:
  /// **'Sesungguhnya setiap amalan itu bergantung kepada niat, dan setiap orang hanya mendapat apa yang diniatkannya.'**
  String get hadisPreviewSample;

  /// No description provided for @hadisPreviewSampleSource.
  ///
  /// In ms, this message translates to:
  /// **'Riwayat al-Bukhari dan Muslim'**
  String get hadisPreviewSampleSource;

  /// No description provided for @hadisGradesTitle.
  ///
  /// In ms, this message translates to:
  /// **'Darjat yang dibenarkan di TV'**
  String get hadisGradesTitle;

  /// No description provided for @hadisGradesNote.
  ///
  /// In ms, this message translates to:
  /// **'Darjat dari HadeethEnc ditulis dalam bahasa Arab; MAXCOM menukarnya kepada label BM.'**
  String get hadisGradesNote;

  /// No description provided for @hadisLocked.
  ///
  /// In ms, this message translates to:
  /// **'Dikunci mati'**
  String get hadisLocked;

  /// No description provided for @hadisSettingsSaved.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan hadis disimpan ke MAXCOM. TV dikemas kini dalam beberapa saat.'**
  String get hadisSettingsSaved;

  /// No description provided for @hadisTvTag.
  ///
  /// In ms, this message translates to:
  /// **'HADIS'**
  String get hadisTvTag;

  /// No description provided for @hadisTvPart.
  ///
  /// In ms, this message translates to:
  /// **'Bahagian {i} daripada {n}'**
  String hadisTvPart(int i, int n);

  /// No description provided for @hadisTvCredit.
  ///
  /// In ms, this message translates to:
  /// **'Sumber: HadeethEnc.com'**
  String get hadisTvCredit;

  /// No description provided for @hadisTvCountdown.
  ///
  /// In ms, this message translates to:
  /// **'Asar dalam'**
  String get hadisTvCountdown;

  /// No description provided for @hadisTvPrayerImsak.
  ///
  /// In ms, this message translates to:
  /// **'Imsak'**
  String get hadisTvPrayerImsak;

  /// No description provided for @hadisTvPrayerSubuh.
  ///
  /// In ms, this message translates to:
  /// **'Subuh'**
  String get hadisTvPrayerSubuh;

  /// No description provided for @hadisTvPrayerSyuruk.
  ///
  /// In ms, this message translates to:
  /// **'Syuruk'**
  String get hadisTvPrayerSyuruk;

  /// No description provided for @hadisTvPrayerZohor.
  ///
  /// In ms, this message translates to:
  /// **'Zohor'**
  String get hadisTvPrayerZohor;

  /// No description provided for @hadisTvPrayerAsar.
  ///
  /// In ms, this message translates to:
  /// **'Asar'**
  String get hadisTvPrayerAsar;

  /// No description provided for @hadisTvPrayerMaghrib.
  ///
  /// In ms, this message translates to:
  /// **'Maghrib'**
  String get hadisTvPrayerMaghrib;

  /// No description provided for @hadisTvPrayerIsyak.
  ///
  /// In ms, this message translates to:
  /// **'Isyak'**
  String get hadisTvPrayerIsyak;

  /// No description provided for @locTitle.
  ///
  /// In ms, this message translates to:
  /// **'Lokasi surau'**
  String get locTitle;

  /// No description provided for @locIntroMy.
  ///
  /// In ms, this message translates to:
  /// **'Lokasi menentukan waktu solat kiraan dan zon JAKIM yang dicadangkan. Tiada peta: cari alamat atau taip koordinat.'**
  String get locIntroMy;

  /// No description provided for @locIntro.
  ///
  /// In ms, this message translates to:
  /// **'Lokasi menentukan waktu solat kiraan. Tiada peta: cari alamat atau taip koordinat.'**
  String get locIntro;

  /// No description provided for @locPickerSearch.
  ///
  /// In ms, this message translates to:
  /// **'Cari'**
  String get locPickerSearch;

  /// No description provided for @locPickerNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada yang sepadan.'**
  String get locPickerNone;

  /// No description provided for @locCountry.
  ///
  /// In ms, this message translates to:
  /// **'Negara'**
  String get locCountry;

  /// No description provided for @locCountrySearch.
  ///
  /// In ms, this message translates to:
  /// **'Cari negara'**
  String get locCountrySearch;

  /// No description provided for @locCountryOfficial.
  ///
  /// In ms, this message translates to:
  /// **'Sumber rasmi: JAKIM e-Solat'**
  String get locCountryOfficial;

  /// No description provided for @locCountryNoOfficial.
  ///
  /// In ms, this message translates to:
  /// **'Tiada sumber rasmi dalam MAXCOM; kiraan atau fail'**
  String get locCountryNoOfficial;

  /// No description provided for @locZonesCount.
  ///
  /// In ms, this message translates to:
  /// **'{n} zon waktu'**
  String locZonesCount(int n);

  /// No description provided for @locTimezone.
  ///
  /// In ms, this message translates to:
  /// **'Zon waktu'**
  String get locTimezone;

  /// No description provided for @locTimezoneSearch.
  ///
  /// In ms, this message translates to:
  /// **'Cari zon waktu'**
  String get locTimezoneSearch;

  /// No description provided for @locTimezoneOwn.
  ///
  /// In ms, this message translates to:
  /// **'Negara ini'**
  String get locTimezoneOwn;

  /// No description provided for @locTimezoneOther.
  ///
  /// In ms, this message translates to:
  /// **'Lain-lain'**
  String get locTimezoneOther;

  /// No description provided for @locTimezoneFromCountry.
  ///
  /// In ms, this message translates to:
  /// **'Ditetapkan dari negara'**
  String get locTimezoneFromCountry;

  /// No description provided for @locZoneRow.
  ///
  /// In ms, this message translates to:
  /// **'Zon JAKIM: {zone}'**
  String locZoneRow(String zone);

  /// No description provided for @locZoneNone.
  ///
  /// In ms, this message translates to:
  /// **'Zon JAKIM belum dipilih'**
  String get locZoneNone;

  /// No description provided for @locChange.
  ///
  /// In ms, this message translates to:
  /// **'Tukar'**
  String get locChange;

  /// No description provided for @locHowTitle.
  ///
  /// In ms, this message translates to:
  /// **'Cara menetapkan lokasi'**
  String get locHowTitle;

  /// No description provided for @locModeSearch.
  ///
  /// In ms, this message translates to:
  /// **'Cari alamat'**
  String get locModeSearch;

  /// No description provided for @locModeCoordinates.
  ///
  /// In ms, this message translates to:
  /// **'Taip koordinat'**
  String get locModeCoordinates;

  /// No description provided for @locSearchLabel.
  ///
  /// In ms, this message translates to:
  /// **'Alamat atau bandar'**
  String get locSearchLabel;

  /// No description provided for @locSearchHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: Taman Sri Gombak'**
  String get locSearchHint;

  /// No description provided for @locSearchGo.
  ///
  /// In ms, this message translates to:
  /// **'Cari'**
  String get locSearchGo;

  /// No description provided for @locSearchHelp.
  ///
  /// In ms, this message translates to:
  /// **'Carian dihantar sekali apabila Cari ditekan. Perlu internet.'**
  String get locSearchHelp;

  /// No description provided for @locResultsTitle.
  ///
  /// In ms, this message translates to:
  /// **'{n} hasil untuk \"{q}\"'**
  String locResultsTitle(int n, String q);

  /// No description provided for @locNoResults.
  ///
  /// In ms, this message translates to:
  /// **'Tiada hasil. Cuba nama bandar atau taip koordinat.'**
  String get locNoResults;

  /// No description provided for @locAttribution.
  ///
  /// In ms, this message translates to:
  /// **'(c) OpenStreetMap contributors'**
  String get locAttribution;

  /// No description provided for @locOfflineHint.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tiada internet; taip koordinat'**
  String get locOfflineHint;

  /// No description provided for @locCoordinatesHelp.
  ///
  /// In ms, this message translates to:
  /// **'Untuk MAXCOM tanpa internet. Salin koordinat dari aplikasi peta di telefon (tekan lama pada lokasi surau).'**
  String get locCoordinatesHelp;

  /// No description provided for @locConfirmed.
  ///
  /// In ms, this message translates to:
  /// **'Disahkan'**
  String get locConfirmed;

  /// No description provided for @locCoordinates.
  ///
  /// In ms, this message translates to:
  /// **'Koordinat'**
  String get locCoordinates;

  /// No description provided for @locCity.
  ///
  /// In ms, this message translates to:
  /// **'Nama bandar untuk paparan'**
  String get locCity;

  /// No description provided for @locCityHelp.
  ///
  /// In ms, this message translates to:
  /// **'Ditunjukkan pada kaki skrin TV apabila waktu dikira.'**
  String get locCityHelp;

  /// No description provided for @locLatitude.
  ///
  /// In ms, this message translates to:
  /// **'Latitud'**
  String get locLatitude;

  /// No description provided for @locLatitudeHelp.
  ///
  /// In ms, this message translates to:
  /// **'Utara positif, selatan negatif'**
  String get locLatitudeHelp;

  /// No description provided for @locLatitudeError.
  ///
  /// In ms, this message translates to:
  /// **'Latitud mesti antara -90 dan 90'**
  String get locLatitudeError;

  /// No description provided for @locLongitude.
  ///
  /// In ms, this message translates to:
  /// **'Longitud'**
  String get locLongitude;

  /// No description provided for @locLongitudeHelp.
  ///
  /// In ms, this message translates to:
  /// **'Timur positif, barat negatif'**
  String get locLongitudeHelp;

  /// No description provided for @locLongitudeError.
  ///
  /// In ms, this message translates to:
  /// **'Longitud mesti antara -180 dan 180'**
  String get locLongitudeError;

  /// No description provided for @locSuggestTitle.
  ///
  /// In ms, this message translates to:
  /// **'Zon JAKIM dicadangkan: {code}'**
  String locSuggestTitle(String code);

  /// No description provided for @locSuggestUse.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan {code}'**
  String locSuggestUse(String code);

  /// No description provided for @locSuggestOther.
  ///
  /// In ms, this message translates to:
  /// **'Pilih zon lain'**
  String get locSuggestOther;

  /// No description provided for @locZoneUsed.
  ///
  /// In ms, this message translates to:
  /// **'Zon {code} digunakan'**
  String locZoneUsed(String code);

  /// No description provided for @locNoOfficial.
  ///
  /// In ms, this message translates to:
  /// **'Tiada sumber rasmi untuk {country} dalam MAXCOM. Waktu solat datang dari Kiraan setempat dan fail import.'**
  String locNoOfficial(String country);

  /// No description provided for @locChangeWarning.
  ///
  /// In ms, this message translates to:
  /// **'Menukar lokasi mengira semula waktu kiraan untuk semua hari. Data rasmi dan fail import tidak berubah.'**
  String get locChangeWarning;

  /// No description provided for @locNeedCoordinates.
  ///
  /// In ms, this message translates to:
  /// **'Lokasi memerlukan koordinat kerana waktu solat dikira'**
  String get locNeedCoordinates;

  /// No description provided for @locSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan lokasi'**
  String get locSave;

  /// No description provided for @locSaved.
  ///
  /// In ms, this message translates to:
  /// **'Lokasi disimpan. Waktu kiraan dikira semula di MAXCOM.'**
  String get locSaved;

  /// No description provided for @locNoChange.
  ///
  /// In ms, this message translates to:
  /// **'Tiada perubahan untuk disimpan'**
  String get locNoChange;

  /// No description provided for @zonTitle.
  ///
  /// In ms, this message translates to:
  /// **'Zon JAKIM'**
  String get zonTitle;

  /// No description provided for @zonField.
  ///
  /// In ms, this message translates to:
  /// **'Zon JAKIM'**
  String get zonField;

  /// No description provided for @zonSearch.
  ///
  /// In ms, this message translates to:
  /// **'Cari kod, negeri atau daerah'**
  String get zonSearch;

  /// No description provided for @zonHasData.
  ///
  /// In ms, this message translates to:
  /// **'Data ada: {years}'**
  String zonHasData(String years);

  /// No description provided for @zonNoData.
  ///
  /// In ms, this message translates to:
  /// **'Tiada data: akan dimuat turun'**
  String get zonNoData;

  /// No description provided for @zonUnknown.
  ///
  /// In ms, this message translates to:
  /// **'Zon ini tiada dalam senarai'**
  String get zonUnknown;

  /// No description provided for @zonSuggestedGroup.
  ///
  /// In ms, this message translates to:
  /// **'Dicadangkan dari lokasi'**
  String get zonSuggestedGroup;

  /// No description provided for @zonSuggested.
  ///
  /// In ms, this message translates to:
  /// **'Dicadangkan dari lokasi: {code}'**
  String zonSuggested(String code);

  /// No description provided for @zonUse.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan'**
  String get zonUse;

  /// No description provided for @zonSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan zon'**
  String get zonSave;

  /// No description provided for @zonSaved.
  ///
  /// In ms, this message translates to:
  /// **'Zon {code} disimpan'**
  String zonSaved(String code);

  /// No description provided for @zonWillFetch.
  ///
  /// In ms, this message translates to:
  /// **'Data {code} akan dimuat turun selepas disimpan, jika MAXCOM ini memuat turun sendiri.'**
  String zonWillFetch(String code);

  /// No description provided for @zonMalaysiaOnly.
  ///
  /// In ms, this message translates to:
  /// **'Zon JAKIM hanya untuk surau di Malaysia.'**
  String get zonMalaysiaOnly;

  /// No description provided for @zonPlaceUnnamed.
  ///
  /// In ms, this message translates to:
  /// **'Lokasi surau'**
  String get zonPlaceUnnamed;

  /// No description provided for @zonNoCoordinates.
  ///
  /// In ms, this message translates to:
  /// **'Koordinat belum ditetapkan'**
  String get zonNoCoordinates;

  /// No description provided for @zonListTitle.
  ///
  /// In ms, this message translates to:
  /// **'Senarai zon JAKIM'**
  String get zonListTitle;

  /// No description provided for @zonListCount.
  ///
  /// In ms, this message translates to:
  /// **'{n} zon dari e-Solat. Salinan dalam MAXCOM digunakan apabila luar talian.'**
  String zonListCount(int n);

  /// No description provided for @zonListMeta.
  ///
  /// In ms, this message translates to:
  /// **'{n} zon dari e-Solat, dikemas kini {when}. Salinan dalam MAXCOM digunakan apabila luar talian.'**
  String zonListMeta(int n, String when);

  /// No description provided for @zonRefresh.
  ///
  /// In ms, this message translates to:
  /// **'Kemas kini senarai zon'**
  String get zonRefresh;

  /// No description provided for @zonRefreshed.
  ///
  /// In ms, this message translates to:
  /// **'Senarai zon dikemas kini: {n} zon'**
  String zonRefreshed(int n);

  /// No description provided for @srcTitle.
  ///
  /// In ms, this message translates to:
  /// **'Sumber waktu solat'**
  String get srcTitle;

  /// No description provided for @srcOrderTitle.
  ///
  /// In ms, this message translates to:
  /// **'Susunan sumber'**
  String get srcOrderTitle;

  /// No description provided for @srcMoveUp.
  ///
  /// In ms, this message translates to:
  /// **'Naik'**
  String get srcMoveUp;

  /// No description provided for @srcMoveDown.
  ///
  /// In ms, this message translates to:
  /// **'Turun'**
  String get srcMoveDown;

  /// No description provided for @srcOrderHelpMy.
  ///
  /// In ms, this message translates to:
  /// **'Sumber pertama yang ada data untuk sesuatu hari digunakan. Di Malaysia, biasanya JAKIM didahulukan.'**
  String get srcOrderHelpMy;

  /// No description provided for @srcOrderHelp.
  ///
  /// In ms, this message translates to:
  /// **'Sumber pertama yang ada data untuk sesuatu hari digunakan. Sumber rasmi tidak dipaparkan kerana tiada untuk negara ini.'**
  String get srcOrderHelp;

  /// No description provided for @srcOfficialNotFirst.
  ///
  /// In ms, this message translates to:
  /// **'Data rasmi JAKIM tidak lagi diutamakan'**
  String get srcOfficialNotFirst;

  /// No description provided for @srcOfficial.
  ///
  /// In ms, this message translates to:
  /// **'Sumber rasmi'**
  String get srcOfficial;

  /// No description provided for @srcOfficialDetail.
  ///
  /// In ms, this message translates to:
  /// **'JAKIM e-Solat, zon {zone}'**
  String srcOfficialDetail(String zone);

  /// No description provided for @srcOfficialNone.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada data dimuat turun.'**
  String get srcOfficialNone;

  /// No description provided for @srcOfficialStored.
  ///
  /// In ms, this message translates to:
  /// **'{year} tersimpan.'**
  String srcOfficialStored(String year);

  /// No description provided for @srcOfficialFetched.
  ///
  /// In ms, this message translates to:
  /// **'{year} tersimpan (dimuat turun {when}).'**
  String srcOfficialFetched(String year, String when);

  /// No description provided for @srcCalc.
  ///
  /// In ms, this message translates to:
  /// **'Kiraan setempat'**
  String get srcCalc;

  /// No description provided for @srcCalcShort.
  ///
  /// In ms, this message translates to:
  /// **'Kiraan'**
  String get srcCalcShort;

  /// No description provided for @srcCalcNote.
  ///
  /// In ms, this message translates to:
  /// **'Sentiasa tersedia, dikira di MAXCOM tanpa internet.'**
  String get srcCalcNote;

  /// No description provided for @srcFile.
  ///
  /// In ms, this message translates to:
  /// **'Fail import'**
  String get srcFile;

  /// No description provided for @srcFileDetail.
  ///
  /// In ms, this message translates to:
  /// **'Jadual waktu surau sendiri'**
  String get srcFileDetail;

  /// No description provided for @srcFileDays.
  ///
  /// In ms, this message translates to:
  /// **'{n} hari ke hadapan dari fail.'**
  String srcFileDays(int n);

  /// No description provided for @srcFileNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada import waktu solat.'**
  String get srcFileNone;

  /// No description provided for @srcMethod.
  ///
  /// In ms, this message translates to:
  /// **'Kaedah'**
  String get srcMethod;

  /// No description provided for @srcMethodAuto.
  ///
  /// In ms, this message translates to:
  /// **'Auto ikut negara'**
  String get srcMethodAuto;

  /// No description provided for @srcMethodAutoNamed.
  ///
  /// In ms, this message translates to:
  /// **'Auto ({method})'**
  String srcMethodAutoNamed(String method);

  /// No description provided for @srcMadhab.
  ///
  /// In ms, this message translates to:
  /// **'Mazhab untuk Asar'**
  String get srcMadhab;

  /// No description provided for @srcMadhabAuto.
  ///
  /// In ms, this message translates to:
  /// **'Auto'**
  String get srcMadhabAuto;

  /// No description provided for @srcMadhabShafi.
  ///
  /// In ms, this message translates to:
  /// **'Syafie'**
  String get srcMadhabShafi;

  /// No description provided for @srcMadhabHanafi.
  ///
  /// In ms, this message translates to:
  /// **'Hanafi'**
  String get srcMadhabHanafi;

  /// No description provided for @srcHigh.
  ///
  /// In ms, this message translates to:
  /// **'Peraturan latitud tinggi'**
  String get srcHigh;

  /// No description provided for @srcHighAuto.
  ///
  /// In ms, this message translates to:
  /// **'Auto'**
  String get srcHighAuto;

  /// No description provided for @srcHighMiddle.
  ///
  /// In ms, this message translates to:
  /// **'Tengah malam'**
  String get srcHighMiddle;

  /// No description provided for @srcHighSeventh.
  ///
  /// In ms, this message translates to:
  /// **'Satu pertujuh malam'**
  String get srcHighSeventh;

  /// No description provided for @srcHighTwilight.
  ///
  /// In ms, this message translates to:
  /// **'Sudut senja'**
  String get srcHighTwilight;

  /// No description provided for @srcHighNoEffect.
  ///
  /// In ms, this message translates to:
  /// **'Tiada kesan di bawah latitud 48 darjah'**
  String get srcHighNoEffect;

  /// No description provided for @srcAdjustTitle.
  ///
  /// In ms, this message translates to:
  /// **'Laras minit'**
  String get srcAdjustTitle;

  /// No description provided for @srcAdjustClear.
  ///
  /// In ms, this message translates to:
  /// **'Kosongkan laras'**
  String get srcAdjustClear;

  /// No description provided for @srcImsakMinutes.
  ///
  /// In ms, this message translates to:
  /// **'Imsak, minit sebelum Subuh'**
  String get srcImsakMinutes;

  /// No description provided for @srcMinutes.
  ///
  /// In ms, this message translates to:
  /// **'{n} minit'**
  String srcMinutes(int n);

  /// No description provided for @srcLess.
  ///
  /// In ms, this message translates to:
  /// **'Kurang'**
  String get srcLess;

  /// No description provided for @srcMore.
  ///
  /// In ms, this message translates to:
  /// **'Tambah'**
  String get srcMore;

  /// No description provided for @srcPreviewTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton hari ini, {date}'**
  String srcPreviewTitle(String date);

  /// No description provided for @srcPreviewNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada waktu untuk hari ini. Tetapkan lokasi surau dahulu.'**
  String get srcPreviewNone;

  /// No description provided for @srcPreviewPrayer.
  ///
  /// In ms, this message translates to:
  /// **'Waktu'**
  String get srcPreviewPrayer;

  /// No description provided for @srcPreviewDiff.
  ///
  /// In ms, this message translates to:
  /// **'Beza'**
  String get srcPreviewDiff;

  /// No description provided for @srcPreviewNote.
  ///
  /// In ms, this message translates to:
  /// **'Beza = sumber pertama tolak kiraan, dalam minit, mengikut tetapan yang telah disimpan.'**
  String get srcPreviewNote;

  /// No description provided for @srcCrossTitle.
  ///
  /// In ms, this message translates to:
  /// **'Semak silang'**
  String get srcCrossTitle;

  /// No description provided for @srcCrossToggle.
  ///
  /// In ms, this message translates to:
  /// **'Tanda hari yang berbeza lebih daripada 2 minit'**
  String get srcCrossToggle;

  /// No description provided for @srcCrossHelp.
  ///
  /// In ms, this message translates to:
  /// **'Bandingkan kiraan dengan sumber pertama setiap hari.'**
  String get srcCrossHelp;

  /// No description provided for @srcCrossNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada hari untuk dibandingkan bulan ini.'**
  String get srcCrossNone;

  /// No description provided for @srcCrossFlagged.
  ///
  /// In ms, this message translates to:
  /// **'hari ditanda dalam {month}'**
  String srcCrossFlagged(String month);

  /// No description provided for @srcCrossLargest.
  ///
  /// In ms, this message translates to:
  /// **'Beza terbesar setiap waktu (minit)'**
  String get srcCrossLargest;

  /// No description provided for @srcCrossOk.
  ///
  /// In ms, this message translates to:
  /// **'Kiraan sepadan dalam 2 minit untuk semua hari.'**
  String get srcCrossOk;

  /// No description provided for @srcUseSuggestion.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan cadangan laras'**
  String get srcUseSuggestion;

  /// No description provided for @srcSuggestionNote.
  ///
  /// In ms, this message translates to:
  /// **'Cadangan ditambah kepada laras yang tersimpan. Belum disimpan sehingga Simpan ditekan.'**
  String get srcSuggestionNote;

  /// No description provided for @srcSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan'**
  String get srcSave;

  /// No description provided for @srcSaved.
  ///
  /// In ms, this message translates to:
  /// **'Sumber waktu solat disimpan.'**
  String get srcSaved;

  /// No description provided for @pdLoadFailed.
  ///
  /// In ms, this message translates to:
  /// **'Data setiap hari tidak dapat dibaca sekarang.'**
  String get pdLoadFailed;

  /// No description provided for @pdSourceOfficial.
  ///
  /// In ms, this message translates to:
  /// **'Sumber: JAKIM e-Solat'**
  String get pdSourceOfficial;

  /// No description provided for @pdSourceOfficialOn.
  ///
  /// In ms, this message translates to:
  /// **'Sumber: JAKIM e-Solat, dimuat turun {date}'**
  String pdSourceOfficialOn(String date);

  /// No description provided for @pdSourceFile.
  ///
  /// In ms, this message translates to:
  /// **'Sumber: Fail import'**
  String get pdSourceFile;

  /// No description provided for @pdSourceCalc.
  ///
  /// In ms, this message translates to:
  /// **'Sumber: Kiraan setempat'**
  String get pdSourceCalc;

  /// No description provided for @pdDaysTitle.
  ///
  /// In ms, this message translates to:
  /// **'Waktu setiap hari'**
  String get pdDaysTitle;

  /// No description provided for @pdViewMonth.
  ///
  /// In ms, this message translates to:
  /// **'Bulan'**
  String get pdViewMonth;

  /// No description provided for @pdViewYear.
  ///
  /// In ms, this message translates to:
  /// **'Tahun'**
  String get pdViewYear;

  /// No description provided for @pdFlagged.
  ///
  /// In ms, this message translates to:
  /// **'Semak silang: {n} hari ditanda bulan ini.'**
  String pdFlagged(int n);

  /// No description provided for @pdAdjustLink.
  ///
  /// In ms, this message translates to:
  /// **'Laras kiraan'**
  String get pdAdjustLink;

  /// No description provided for @pdPrevMonth.
  ///
  /// In ms, this message translates to:
  /// **'Bulan sebelumnya'**
  String get pdPrevMonth;

  /// No description provided for @pdNextMonth.
  ///
  /// In ms, this message translates to:
  /// **'Bulan seterusnya'**
  String get pdNextMonth;

  /// No description provided for @pdMonthEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Tiada data untuk bulan ini.'**
  String get pdMonthEmpty;

  /// No description provided for @pdTapHint.
  ///
  /// In ms, this message translates to:
  /// **'Ketik satu hari untuk melihat sumber dan membuat pembetulan.'**
  String get pdTapHint;

  /// No description provided for @pdLinkImport.
  ///
  /// In ms, this message translates to:
  /// **'Import fail waktu solat'**
  String get pdLinkImport;

  /// No description provided for @pdLinkRecords.
  ///
  /// In ms, this message translates to:
  /// **'Rekod import'**
  String get pdLinkRecords;

  /// No description provided for @pdGridDay.
  ///
  /// In ms, this message translates to:
  /// **'Hari'**
  String get pdGridDay;

  /// No description provided for @pdLegendOfficial.
  ///
  /// In ms, this message translates to:
  /// **'Rasmi (JAKIM)'**
  String get pdLegendOfficial;

  /// No description provided for @pdLegendCalc.
  ///
  /// In ms, this message translates to:
  /// **'Kiraan setempat'**
  String get pdLegendCalc;

  /// No description provided for @pdLegendFile.
  ///
  /// In ms, this message translates to:
  /// **'Import fail'**
  String get pdLegendFile;

  /// No description provided for @pdLegendCorrection.
  ///
  /// In ms, this message translates to:
  /// **'Pembetulan manual'**
  String get pdLegendCorrection;

  /// No description provided for @pdLegendFlag.
  ///
  /// In ms, this message translates to:
  /// **'Beza lebih daripada 2 minit dengan kiraan'**
  String get pdLegendFlag;

  /// No description provided for @pdEmergency.
  ///
  /// In ms, this message translates to:
  /// **'Kiraan sementara'**
  String get pdEmergency;

  /// No description provided for @pdUsed.
  ///
  /// In ms, this message translates to:
  /// **'Dipakai'**
  String get pdUsed;

  /// No description provided for @pdImsakDerived.
  ///
  /// In ms, this message translates to:
  /// **'Imsak dikira daripada Subuh kerana tiada dalam fail.'**
  String get pdImsakDerived;

  /// No description provided for @pdOverrideKhutbah.
  ///
  /// In ms, this message translates to:
  /// **'Khutbah Jumaat'**
  String get pdOverrideKhutbah;

  /// No description provided for @pdOverrideIqamah.
  ///
  /// In ms, this message translates to:
  /// **'Iqamah {prayer}'**
  String pdOverrideIqamah(String prayer);

  /// No description provided for @pdCorrectionTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pembetulan untuk satu waktu'**
  String get pdCorrectionTitle;

  /// No description provided for @pdCorrectionTime.
  ///
  /// In ms, this message translates to:
  /// **'Waktu (24 jam)'**
  String get pdCorrectionTime;

  /// No description provided for @pdCorrectionReason.
  ///
  /// In ms, this message translates to:
  /// **'Sebab pembetulan'**
  String get pdCorrectionReason;

  /// No description provided for @pdCorrectionReasonHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: notis pindaan JAKIM'**
  String get pdCorrectionReasonHint;

  /// No description provided for @pdCorrectionSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan pembetulan'**
  String get pdCorrectionSave;

  /// No description provided for @pdCorrectionRemove.
  ///
  /// In ms, this message translates to:
  /// **'Buang pembetulan'**
  String get pdCorrectionRemove;

  /// No description provided for @pdOfficialChanged.
  ///
  /// In ms, this message translates to:
  /// **'Nilai rasmi berubah sejak pembetulan ini dibuat. Pembetulan anda masih digunakan.'**
  String get pdOfficialChanged;

  /// No description provided for @pdCorrectionIgnored.
  ///
  /// In ms, this message translates to:
  /// **'Pembetulan untuk waktu ini tidak digunakan kerana ia menjadikan susunan waktu hari ini tidak betul. Semak pembetulan ini atau buangnya.'**
  String get pdCorrectionIgnored;

  /// No description provided for @impFileUnused.
  ///
  /// In ms, this message translates to:
  /// **'Jadual ini tidak akan digunakan selagi Kiraan setempat berada di atas Fail dalam Sumber waktu solat.'**
  String get impFileUnused;

  /// No description provided for @pdTimeInvalid.
  ///
  /// In ms, this message translates to:
  /// **'Waktu mesti dalam format 24 jam, contoh 13:05'**
  String get pdTimeInvalid;

  /// No description provided for @pdReasonNeeded.
  ///
  /// In ms, this message translates to:
  /// **'Sebab mesti sekurang-kurangnya 3 aksara'**
  String get pdReasonNeeded;

  /// No description provided for @impTitle.
  ///
  /// In ms, this message translates to:
  /// **'Import waktu solat'**
  String get impTitle;

  /// No description provided for @impTargetLabel.
  ///
  /// In ms, this message translates to:
  /// **'SASARAN IMPORT'**
  String get impTargetLabel;

  /// No description provided for @impTargetZone.
  ///
  /// In ms, this message translates to:
  /// **'zon {zone}'**
  String impTargetZone(String zone);

  /// No description provided for @impStepPick.
  ///
  /// In ms, this message translates to:
  /// **'Pilih fail'**
  String get impStepPick;

  /// No description provided for @impStepCheck.
  ///
  /// In ms, this message translates to:
  /// **'Semakan'**
  String get impStepCheck;

  /// No description provided for @impStepConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Sahkan'**
  String get impStepConfirm;

  /// No description provided for @impTemplateTitle.
  ///
  /// In ms, this message translates to:
  /// **'Muat turun templat'**
  String get impTemplateTitle;

  /// No description provided for @impTemplateHelp.
  ///
  /// In ms, this message translates to:
  /// **'Diisi dengan nama surau dan setiap tarikh tahun itu. Waktu dalam format 24 jam.'**
  String get impTemplateHelp;

  /// No description provided for @impTemplateCsv.
  ///
  /// In ms, this message translates to:
  /// **'CSV'**
  String get impTemplateCsv;

  /// No description provided for @impTemplateExcel.
  ///
  /// In ms, this message translates to:
  /// **'Excel'**
  String get impTemplateExcel;

  /// No description provided for @impTemplateCopied.
  ///
  /// In ms, this message translates to:
  /// **'Templat CSV disalin. Tampal ke dalam fail baharu.'**
  String get impTemplateCopied;

  /// No description provided for @impTemplateExcelNone.
  ///
  /// In ms, this message translates to:
  /// **'Templat Excel belum boleh dimuat turun di peranti ini. Gunakan templat CSV.'**
  String get impTemplateExcelNone;

  /// No description provided for @impColumnsTitle.
  ///
  /// In ms, this message translates to:
  /// **'Lajur templat'**
  String get impColumnsTitle;

  /// No description provided for @impColumnsList.
  ///
  /// In ms, this message translates to:
  /// **'date, imsak, subuh, syuruk, dhuha, zohor, asar, maghrib, isyak, note. Masjid sahaja: jumaat_khutbah, iqamah_subuh, iqamah_zohor, iqamah_asar, iqamah_maghrib, iqamah_isyak.'**
  String get impColumnsList;

  /// No description provided for @impPick.
  ///
  /// In ms, this message translates to:
  /// **'Pilih fail'**
  String get impPick;

  /// No description provided for @impPickOther.
  ///
  /// In ms, this message translates to:
  /// **'Pilih fail lain'**
  String get impPickOther;

  /// No description provided for @impPickHelp.
  ///
  /// In ms, this message translates to:
  /// **'CSV had 1 MB atau Excel (.xlsx) had 2 MB. Juga fail tahunan e-Solat JAKIM.'**
  String get impPickHelp;

  /// No description provided for @impTooBig.
  ///
  /// In ms, this message translates to:
  /// **'Fail terlalu besar. Had CSV 1 MB, Excel 2 MB.'**
  String get impTooBig;

  /// No description provided for @impWrongType.
  ///
  /// In ms, this message translates to:
  /// **'Hanya fail CSV atau Excel (.xlsx) diterima.'**
  String get impWrongType;

  /// No description provided for @impUnreadable.
  ///
  /// In ms, this message translates to:
  /// **'Fail tidak dapat dibaca.'**
  String get impUnreadable;

  /// No description provided for @impSheet.
  ///
  /// In ms, this message translates to:
  /// **'Helaian'**
  String get impSheet;

  /// No description provided for @impEsolatDetected.
  ///
  /// In ms, this message translates to:
  /// **'Fail e-Solat: disimpan sebagai Sumber rasmi zon {zone}'**
  String impEsolatDetected(String zone);

  /// No description provided for @impErrors.
  ///
  /// In ms, this message translates to:
  /// **'{n} ralat. Tiada apa-apa disimpan.'**
  String impErrors(int n);

  /// No description provided for @impErrorsTitle.
  ///
  /// In ms, this message translates to:
  /// **'Ralat'**
  String get impErrorsTitle;

  /// No description provided for @impRow.
  ///
  /// In ms, this message translates to:
  /// **'Baris {n}'**
  String impRow(int n);

  /// No description provided for @impClean.
  ///
  /// In ms, this message translates to:
  /// **'Tiada ralat. {n} hari, {from} hingga {to}. Belum disimpan.'**
  String impClean(int n, String from, String to);

  /// No description provided for @impDetectedColumns.
  ///
  /// In ms, this message translates to:
  /// **'Lajur dikenali'**
  String get impDetectedColumns;

  /// No description provided for @impPerMonth.
  ///
  /// In ms, this message translates to:
  /// **'Bilangan hari setiap bulan'**
  String get impPerMonth;

  /// No description provided for @impFirstWeek.
  ///
  /// In ms, this message translates to:
  /// **'Minggu pertama'**
  String get impFirstWeek;

  /// No description provided for @impLastWeek.
  ///
  /// In ms, this message translates to:
  /// **'Minggu terakhir'**
  String get impLastWeek;

  /// No description provided for @impOverlapTitle.
  ///
  /// In ms, this message translates to:
  /// **'Hari bertindih'**
  String get impOverlapTitle;

  /// No description provided for @impOverlapCounts.
  ///
  /// In ms, this message translates to:
  /// **'Sudah ada: {official} hari rasmi, {file} hari dari fail, {calc} hari dikira.'**
  String impOverlapCounts(int official, int file, int calc);

  /// No description provided for @impOverlapReplace.
  ///
  /// In ms, this message translates to:
  /// **'Ganti'**
  String get impOverlapReplace;

  /// No description provided for @impOverlapReplaceNote.
  ///
  /// In ms, this message translates to:
  /// **'Fail baharu menggantikan hari yang sudah ada dari fail lama.'**
  String get impOverlapReplaceNote;

  /// No description provided for @impOverlapKeep.
  ///
  /// In ms, this message translates to:
  /// **'Simpan yang sedia ada'**
  String get impOverlapKeep;

  /// No description provided for @impOverlapKeepNote.
  ///
  /// In ms, this message translates to:
  /// **'Hari dari fail lama kekal; hanya tarikh baharu ditambah.'**
  String get impOverlapKeepNote;

  /// No description provided for @impOverlapFill.
  ///
  /// In ms, this message translates to:
  /// **'Isi hari kosong sahaja'**
  String get impOverlapFill;

  /// No description provided for @impOverlapFillNote.
  ///
  /// In ms, this message translates to:
  /// **'Hanya hari tanpa data rasmi atau fail.'**
  String get impOverlapFillNote;

  /// No description provided for @impWouldWrite.
  ///
  /// In ms, this message translates to:
  /// **'Akan disimpan: {total} hari. Ditambah {inserted}, diganti {replaced}, dilangkau {skipped}.'**
  String impWouldWrite(int total, int inserted, int replaced, int skipped);

  /// No description provided for @impSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan'**
  String get impSave;

  /// No description provided for @impConfirmTitle.
  ///
  /// In ms, this message translates to:
  /// **'Simpan {n} hari ke {target}?'**
  String impConfirmTitle(int n, String target);

  /// No description provided for @impConfirmBody.
  ///
  /// In ms, this message translates to:
  /// **'Ditambah {inserted} hari, diganti {replaced} hari. Satu rekod import dicipta dan boleh dibatalkan kemudian.'**
  String impConfirmBody(int inserted, int replaced);

  /// No description provided for @impConfirmOfficialTitle.
  ///
  /// In ms, this message translates to:
  /// **'Simpan sebagai Sumber rasmi zon {zone}?'**
  String impConfirmOfficialTitle(String zone);

  /// No description provided for @impConfirmOfficialBody.
  ///
  /// In ms, this message translates to:
  /// **'Hari yang sudah ada untuk zon ini akan diganti.'**
  String get impConfirmOfficialBody;

  /// No description provided for @impDone.
  ///
  /// In ms, this message translates to:
  /// **'Import disimpan'**
  String get impDone;

  /// No description provided for @impDoneDetail.
  ///
  /// In ms, this message translates to:
  /// **'Ditambah {inserted}, diganti {replaced}, dilangkau {skipped}'**
  String impDoneDetail(int inserted, int replaced, int skipped);

  /// No description provided for @impOfficialDone.
  ///
  /// In ms, this message translates to:
  /// **'Disimpan sebagai Sumber rasmi zon {zone}'**
  String impOfficialDone(String zone);

  /// No description provided for @impGoRecords.
  ///
  /// In ms, this message translates to:
  /// **'Lihat Rekod import'**
  String get impGoRecords;

  /// No description provided for @rekTitle.
  ///
  /// In ms, this message translates to:
  /// **'Rekod import'**
  String get rekTitle;

  /// No description provided for @rekIntro.
  ///
  /// In ms, this message translates to:
  /// **'Setiap import untuk surau ini sahaja. Muat turun JAKIM tidak disenaraikan di sini; lihat Data waktu solat.'**
  String get rekIntro;

  /// No description provided for @rekNone.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada import waktu solat.'**
  String get rekNone;

  /// No description provided for @rekStateActive.
  ///
  /// In ms, this message translates to:
  /// **'Aktif'**
  String get rekStateActive;

  /// No description provided for @rekStateUndone.
  ///
  /// In ms, this message translates to:
  /// **'Dibatalkan {date}'**
  String rekStateUndone(String date);

  /// No description provided for @rekSha.
  ///
  /// In ms, this message translates to:
  /// **'sha256'**
  String get rekSha;

  /// No description provided for @rekRows.
  ///
  /// In ms, this message translates to:
  /// **'Baris'**
  String get rekRows;

  /// No description provided for @rekRange.
  ///
  /// In ms, this message translates to:
  /// **'Julat'**
  String get rekRange;

  /// No description provided for @rekRangeValue.
  ///
  /// In ms, this message translates to:
  /// **'{from} hingga {to}'**
  String rekRangeValue(String from, String to);

  /// No description provided for @rekOverlap.
  ///
  /// In ms, this message translates to:
  /// **'Pertindihan'**
  String get rekOverlap;

  /// No description provided for @rekWho.
  ///
  /// In ms, this message translates to:
  /// **'Oleh'**
  String get rekWho;

  /// No description provided for @rekWhen.
  ///
  /// In ms, this message translates to:
  /// **'Bila'**
  String get rekWhen;

  /// No description provided for @rekUndo.
  ///
  /// In ms, this message translates to:
  /// **'Batalkan import'**
  String get rekUndo;

  /// No description provided for @rekUndoTitle.
  ///
  /// In ms, this message translates to:
  /// **'Batalkan import?'**
  String get rekUndoTitle;

  /// No description provided for @rekUndoBody.
  ///
  /// In ms, this message translates to:
  /// **'{inserted} hari dibuang, {replaced} hari dipulihkan kepada data sebelum import ini.'**
  String rekUndoBody(int inserted, int replaced);

  /// No description provided for @rekUndone.
  ///
  /// In ms, this message translates to:
  /// **'Import dibatalkan. {n} hari dipulihkan.'**
  String rekUndone(int n);

  /// No description provided for @rekBlockedTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tidak boleh dibatalkan lagi'**
  String get rekBlockedTitle;

  /// No description provided for @rekBlockedOk.
  ///
  /// In ms, this message translates to:
  /// **'Faham'**
  String get rekBlockedOk;

  /// No description provided for @finrClose.
  ///
  /// In ms, this message translates to:
  /// **'Tutup'**
  String get finrClose;

  /// No description provided for @finrReportTitle.
  ///
  /// In ms, this message translates to:
  /// **'Laporan bulanan'**
  String get finrReportTitle;

  /// No description provided for @finrMonthThis.
  ///
  /// In ms, this message translates to:
  /// **'Bulan ini'**
  String get finrMonthThis;

  /// No description provided for @finrMonthLast.
  ///
  /// In ms, this message translates to:
  /// **'Bulan lepas'**
  String get finrMonthLast;

  /// No description provided for @finrMonthPick.
  ///
  /// In ms, this message translates to:
  /// **'Pilih bulan...'**
  String get finrMonthPick;

  /// No description provided for @finrNoMonths.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada bulan dengan catatan'**
  String get finrNoMonths;

  /// No description provided for @finrStatusReady.
  ///
  /// In ms, this message translates to:
  /// **'Draf sedia untuk mesyuarat AJK'**
  String get finrStatusReady;

  /// No description provided for @finrStatusReadySub.
  ///
  /// In ms, this message translates to:
  /// **'Semua catatan bulan ini sudah diselaraskan.'**
  String get finrStatusReadySub;

  /// No description provided for @finrStatusReadyPending.
  ///
  /// In ms, this message translates to:
  /// **'Ada catatan di peranti ini yang belum diselaraskan.'**
  String get finrStatusReadyPending;

  /// No description provided for @finrStatusOpenMonth.
  ///
  /// In ms, this message translates to:
  /// **'Bulan belum tamat'**
  String get finrStatusOpenMonth;

  /// No description provided for @finrStatusOpenMonthSub.
  ///
  /// In ms, this message translates to:
  /// **'Laporan ini ialah draf setakat {date}.'**
  String finrStatusOpenMonthSub(String date);

  /// No description provided for @finrStatusClosed.
  ///
  /// In ms, this message translates to:
  /// **'Muktamad'**
  String get finrStatusClosed;

  /// No description provided for @finrStatusClosedSub.
  ///
  /// In ms, this message translates to:
  /// **'Ditutup pada {date}. Angka dibekukan.'**
  String finrStatusClosedSub(String date);

  /// No description provided for @finrPillDraft.
  ///
  /// In ms, this message translates to:
  /// **'Draf'**
  String get finrPillDraft;

  /// No description provided for @finrPillFinal.
  ///
  /// In ms, this message translates to:
  /// **'Muktamad'**
  String get finrPillFinal;

  /// No description provided for @finrPendingNote.
  ///
  /// In ms, this message translates to:
  /// **'{n} catatan di peranti ini belum diselaraskan. Skrin ini menunjukkannya, tetapi PDF hanya mengandungi catatan yang sudah sampai ke MAXCOM.'**
  String finrPendingNote(int n);

  /// No description provided for @finrFullPage.
  ///
  /// In ms, this message translates to:
  /// **'Halaman A4 penuh'**
  String get finrFullPage;

  /// No description provided for @finrDownloadPdf.
  ///
  /// In ms, this message translates to:
  /// **'Muat turun PDF'**
  String get finrDownloadPdf;

  /// No description provided for @finrDownloaded.
  ///
  /// In ms, this message translates to:
  /// **'PDF disimpan dalam Muat turun.'**
  String get finrDownloaded;

  /// No description provided for @finrShare.
  ///
  /// In ms, this message translates to:
  /// **'Kongsi'**
  String get finrShare;

  /// No description provided for @finrPrint.
  ///
  /// In ms, this message translates to:
  /// **'Cetak'**
  String get finrPrint;

  /// No description provided for @finrShareNoteFailed.
  ///
  /// In ms, this message translates to:
  /// **'Perkongsian tidak dapat direkodkan dalam sejarah audit.'**
  String get finrShareNoteFailed;

  /// No description provided for @finrLiveOnlyAction.
  ///
  /// In ms, this message translates to:
  /// **'muat turun atau kongsi laporan PDF'**
  String get finrLiveOnlyAction;

  /// No description provided for @finrCloseMonth.
  ///
  /// In ms, this message translates to:
  /// **'Tutup bulan (Muktamad)'**
  String get finrCloseMonth;

  /// No description provided for @finrCloseTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tutup {month}?'**
  String finrCloseTitle(String month);

  /// No description provided for @finrCloseBody.
  ///
  /// In ms, this message translates to:
  /// **'Selepas Muktamad, laporan dibekukan dan catatan bertarikh dalam bulan itu tidak boleh dimasukkan lagi. Pentadbir boleh membukanya semula, dan itu direkodkan dalam sejarah audit.'**
  String get finrCloseBody;

  /// No description provided for @finrCloseOrder.
  ///
  /// In ms, this message translates to:
  /// **'Tutup {month} dahulu.'**
  String finrCloseOrder(String month);

  /// No description provided for @finrClosedDone.
  ///
  /// In ms, this message translates to:
  /// **'Bulan ditutup. Laporan dibekukan.'**
  String get finrClosedDone;

  /// No description provided for @finrReopenMonth.
  ///
  /// In ms, this message translates to:
  /// **'Buka semula bulan'**
  String get finrReopenMonth;

  /// No description provided for @finrReopenTitle.
  ///
  /// In ms, this message translates to:
  /// **'Buka semula {month}?'**
  String finrReopenTitle(String month);

  /// No description provided for @finrReopenBody.
  ///
  /// In ms, this message translates to:
  /// **'Laporan yang dibekukan dibuang dan catatan baharu boleh dimasukkan semula. Tindakan ini direkodkan dalam sejarah audit.'**
  String get finrReopenBody;

  /// No description provided for @finrReopenDone.
  ///
  /// In ms, this message translates to:
  /// **'Bulan dibuka semula.'**
  String get finrReopenDone;

  /// No description provided for @finrShareTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kongsi laporan'**
  String get finrShareTitle;

  /// No description provided for @finrShareWarning.
  ///
  /// In ms, this message translates to:
  /// **'Laporan ini mengandungi data kewangan surau dan nama penderma. Kongsi hanya kepada AJK. Perkongsian direkodkan dalam sejarah audit.'**
  String get finrShareWarning;

  /// No description provided for @finrShareGo.
  ///
  /// In ms, this message translates to:
  /// **'Pilih aplikasi'**
  String get finrShareGo;

  /// No description provided for @finrAuditTitle.
  ///
  /// In ms, this message translates to:
  /// **'Sejarah audit kewangan'**
  String get finrAuditTitle;

  /// No description provided for @finrAuditIntro.
  ///
  /// In ms, this message translates to:
  /// **'Setiap tindakan kewangan: siapa, peranti mana, bila dimasukkan dan bila diselaraskan. Tidak boleh diubah.'**
  String get finrAuditIntro;

  /// No description provided for @finrAuditEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada tindakan kewangan direkodkan.'**
  String get finrAuditEmpty;

  /// No description provided for @finrAuditStale.
  ///
  /// In ms, this message translates to:
  /// **'Dipaparkan dari salinan terakhir yang dibaca.'**
  String get finrAuditStale;

  /// No description provided for @finrFilterAll.
  ///
  /// In ms, this message translates to:
  /// **'Semua'**
  String get finrFilterAll;

  /// No description provided for @finrFilterIn.
  ///
  /// In ms, this message translates to:
  /// **'Kutipan'**
  String get finrFilterIn;

  /// No description provided for @finrFilterOut.
  ///
  /// In ms, this message translates to:
  /// **'Bayaran'**
  String get finrFilterOut;

  /// No description provided for @finrFilterCor.
  ///
  /// In ms, this message translates to:
  /// **'Pembetulan'**
  String get finrFilterCor;

  /// No description provided for @finrFilterSet.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan'**
  String get finrFilterSet;

  /// No description provided for @finrFilterReport.
  ///
  /// In ms, this message translates to:
  /// **'Laporan'**
  String get finrFilterReport;

  /// No description provided for @finrFilterRefused.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak'**
  String get finrFilterRefused;

  /// No description provided for @finrAuditIn.
  ///
  /// In ms, this message translates to:
  /// **'Kutipan {ref}, {fund}'**
  String finrAuditIn(String ref, String fund);

  /// No description provided for @finrAuditOut.
  ///
  /// In ms, this message translates to:
  /// **'Bayaran {ref}, {fund}'**
  String finrAuditOut(String ref, String fund);

  /// No description provided for @finrAuditCor.
  ///
  /// In ms, this message translates to:
  /// **'Pembetulan {ref}, {fund}'**
  String finrAuditCor(String ref, String fund);

  /// No description provided for @finrAuditOpening.
  ///
  /// In ms, this message translates to:
  /// **'Baki pembukaan, {fund}'**
  String finrAuditOpening(String fund);

  /// No description provided for @finrAuditFund.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan tabung: {name}'**
  String finrAuditFund(String name);

  /// No description provided for @finrAuditPerihal.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan perihal: {name}'**
  String finrAuditPerihal(String name);

  /// No description provided for @finrAuditMonthClosed.
  ///
  /// In ms, this message translates to:
  /// **'{month} dimuktamadkan'**
  String finrAuditMonthClosed(String month);

  /// No description provided for @finrAuditMonthOpened.
  ///
  /// In ms, this message translates to:
  /// **'{month} dibuka semula'**
  String finrAuditMonthOpened(String month);

  /// No description provided for @finrAuditReportDownloaded.
  ///
  /// In ms, this message translates to:
  /// **'Laporan {month} dimuat turun (PDF)'**
  String finrAuditReportDownloaded(String month);

  /// No description provided for @finrAuditReportShared.
  ///
  /// In ms, this message translates to:
  /// **'Laporan {month} dikongsi'**
  String finrAuditReportShared(String month);

  /// No description provided for @finrAuditRefused.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak: {reason}'**
  String finrAuditRefused(String reason);

  /// No description provided for @finrRefusedRevoked.
  ///
  /// In ms, this message translates to:
  /// **'Peranti dibatalkan'**
  String get finrRefusedRevoked;

  /// No description provided for @finrRefusedMonthClosed.
  ///
  /// In ms, this message translates to:
  /// **'Bulan itu sudah Muktamad'**
  String get finrRefusedMonthClosed;

  /// No description provided for @finrRefusedFundArchived.
  ///
  /// In ms, this message translates to:
  /// **'Tabung itu sudah diarkibkan'**
  String get finrRefusedFundArchived;

  /// No description provided for @finrRefusedOther.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak oleh MAXCOM'**
  String get finrRefusedOther;

  /// No description provided for @finrColAction.
  ///
  /// In ms, this message translates to:
  /// **'Tindakan'**
  String get finrColAction;

  /// No description provided for @finrColWho.
  ///
  /// In ms, this message translates to:
  /// **'Siapa'**
  String get finrColWho;

  /// No description provided for @finrColDevice.
  ///
  /// In ms, this message translates to:
  /// **'Peranti'**
  String get finrColDevice;

  /// No description provided for @finrColSignature.
  ///
  /// In ms, this message translates to:
  /// **'Tandatangan peranti'**
  String get finrColSignature;

  /// No description provided for @finrColEntered.
  ///
  /// In ms, this message translates to:
  /// **'Dimasukkan'**
  String get finrColEntered;

  /// No description provided for @finrColReceived.
  ///
  /// In ms, this message translates to:
  /// **'Diterima di MAXCOM'**
  String get finrColReceived;

  /// No description provided for @finrColCloud.
  ///
  /// In ms, this message translates to:
  /// **'Sampai ke awan'**
  String get finrColCloud;

  /// No description provided for @finrSigOk.
  ///
  /// In ms, this message translates to:
  /// **'Sah'**
  String get finrSigOk;

  /// No description provided for @finrNotYet.
  ///
  /// In ms, this message translates to:
  /// **'Belum diketahui'**
  String get finrNotYet;

  /// No description provided for @finrNoDevice.
  ///
  /// In ms, this message translates to:
  /// **'Tidak diketahui'**
  String get finrNoDevice;

  /// No description provided for @finrDetailReason.
  ///
  /// In ms, this message translates to:
  /// **'Sebab: {reason}'**
  String finrDetailReason(String reason);

  /// No description provided for @finrFundsTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan tabung'**
  String get finrFundsTitle;

  /// No description provided for @finrFundsIntro.
  ///
  /// In ms, this message translates to:
  /// **'Untuk Pentadbir sahaja. Tabung tidak boleh dipadam; tabung yang tidak digunakan lagi diarkibkan.'**
  String get finrFundsIntro;

  /// No description provided for @finrFundsSection.
  ///
  /// In ms, this message translates to:
  /// **'Tabung'**
  String get finrFundsSection;

  /// No description provided for @finrBalance.
  ///
  /// In ms, this message translates to:
  /// **'Baki {amount}'**
  String finrBalance(String amount);

  /// No description provided for @finrTarget.
  ///
  /// In ms, this message translates to:
  /// **'sasaran {amount}'**
  String finrTarget(String amount);

  /// No description provided for @finrOnTv.
  ///
  /// In ms, this message translates to:
  /// **'Skrin TV'**
  String get finrOnTv;

  /// No description provided for @finrRename.
  ///
  /// In ms, this message translates to:
  /// **'Namakan semula'**
  String get finrRename;

  /// No description provided for @finrArchive.
  ///
  /// In ms, this message translates to:
  /// **'Arkibkan'**
  String get finrArchive;

  /// No description provided for @finrArchiveTitle.
  ///
  /// In ms, this message translates to:
  /// **'Arkibkan {name}?'**
  String finrArchiveTitle(String name);

  /// No description provided for @finrArchiveBody.
  ///
  /// In ms, this message translates to:
  /// **'Tabung ini disembunyikan daripada pilihan baharu. Sejarah dan laporan lama kekal, dan tabung boleh dipulihkan.'**
  String get finrArchiveBody;

  /// No description provided for @finrArchiveBalanceStays.
  ///
  /// In ms, this message translates to:
  /// **'Baki {amount} kekal pada tabung ini.'**
  String finrArchiveBalanceStays(String amount);

  /// No description provided for @finArchivedFundsTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tabung diarkibkan (baki masih dikira)'**
  String get finArchivedFundsTitle;

  /// No description provided for @finFundsArchivedGroup.
  ///
  /// In ms, this message translates to:
  /// **'Tabung diarkibkan'**
  String get finFundsArchivedGroup;

  /// No description provided for @finClosedMonthLateNote.
  ///
  /// In ms, this message translates to:
  /// **'Bulan ini sudah dimuktamadkan. Catatan ini disimpan dan ditanda sebagai ditambah selepas ditutup. Laporan yang disimpan tidak berubah.'**
  String get finClosedMonthLateNote;

  /// No description provided for @finKuliahComingNote.
  ///
  /// In ms, this message translates to:
  /// **'Kuliah ini belum berlangsung. Bayaran dicatat pada tarikh hari ini.'**
  String get finKuliahComingNote;

  /// No description provided for @finNoKuliahHelp.
  ///
  /// In ms, this message translates to:
  /// **'Jika tiada kuliah, tulis nama penerima di sini.'**
  String get finNoKuliahHelp;

  /// No description provided for @finrArchivedOn.
  ///
  /// In ms, this message translates to:
  /// **'Diarkibkan {date}, baki {balance}'**
  String finrArchivedOn(String date, String balance);

  /// No description provided for @finrRestore.
  ///
  /// In ms, this message translates to:
  /// **'Pulihkan'**
  String get finrRestore;

  /// No description provided for @finrAddFund.
  ///
  /// In ms, this message translates to:
  /// **'Tambah tabung'**
  String get finrAddFund;

  /// No description provided for @finrAddFundHelp.
  ///
  /// In ms, this message translates to:
  /// **'Tabung baharu bermula dengan baki RM 0.00.'**
  String get finrAddFundHelp;

  /// No description provided for @finrRenameFund.
  ///
  /// In ms, this message translates to:
  /// **'Namakan semula tabung'**
  String get finrRenameFund;

  /// No description provided for @finrRenameFundHelp.
  ///
  /// In ms, this message translates to:
  /// **'Nama baharu dipakai mulai hari ini. Sejarah dan laporan lama kekal.'**
  String get finrRenameFundHelp;

  /// No description provided for @finrFundName.
  ///
  /// In ms, this message translates to:
  /// **'Nama tabung'**
  String get finrFundName;

  /// No description provided for @finrFundNameInvalid.
  ///
  /// In ms, this message translates to:
  /// **'Nama mesti 1 hingga 60 aksara'**
  String get finrFundNameInvalid;

  /// No description provided for @finrFundNameTaken.
  ///
  /// In ms, this message translates to:
  /// **'Nama tabung itu sudah digunakan'**
  String get finrFundNameTaken;

  /// No description provided for @finrFundPublic.
  ///
  /// In ms, this message translates to:
  /// **'Papar di skrin TV'**
  String get finrFundPublic;

  /// No description provided for @finrFundTarget.
  ///
  /// In ms, this message translates to:
  /// **'Sasaran (pilihan)'**
  String get finrFundTarget;

  /// No description provided for @finrAmountInvalid.
  ///
  /// In ms, this message translates to:
  /// **'Jumlah tidak sah. Contoh: 1,356.80'**
  String get finrAmountInvalid;

  /// No description provided for @finrCardSection.
  ///
  /// In ms, this message translates to:
  /// **'Kad tabung di skrin TV'**
  String get finrCardSection;

  /// No description provided for @finrCardFigure.
  ///
  /// In ms, this message translates to:
  /// **'Angka dipaparkan'**
  String get finrCardFigure;

  /// No description provided for @finrFigBalance.
  ///
  /// In ms, this message translates to:
  /// **'Baki semasa'**
  String get finrFigBalance;

  /// No description provided for @finrFigMonth.
  ///
  /// In ms, this message translates to:
  /// **'Kutipan bulan ini'**
  String get finrFigMonth;

  /// No description provided for @finrFigLast.
  ///
  /// In ms, this message translates to:
  /// **'Catatan terakhir'**
  String get finrFigLast;

  /// No description provided for @finrCardHighlight.
  ///
  /// In ms, this message translates to:
  /// **'Sorotan catatan baharu: {seconds} saat'**
  String finrCardHighlight(int seconds);

  /// No description provided for @finrCardShowTarget.
  ///
  /// In ms, this message translates to:
  /// **'Tunjuk bar sasaran'**
  String get finrCardShowTarget;

  /// No description provided for @finrCardQr.
  ///
  /// In ms, this message translates to:
  /// **'Kod QR DuitNow'**
  String get finrCardQr;

  /// No description provided for @finrPerihalSection.
  ///
  /// In ms, this message translates to:
  /// **'Perihal'**
  String get finrPerihalSection;

  /// No description provided for @finrPerihalIn.
  ///
  /// In ms, this message translates to:
  /// **'Perihal kutipan'**
  String get finrPerihalIn;

  /// No description provided for @finrPerihalOut.
  ///
  /// In ms, this message translates to:
  /// **'Perihal bayaran'**
  String get finrPerihalOut;

  /// No description provided for @finrPerihalSystemNote.
  ///
  /// In ms, this message translates to:
  /// **'Perihal bertanda kunci ialah milik sistem dan tidak boleh diubah.'**
  String get finrPerihalSystemNote;

  /// No description provided for @finrAddPerihal.
  ///
  /// In ms, this message translates to:
  /// **'Tambah perihal'**
  String get finrAddPerihal;

  /// No description provided for @finrRenamePerihal.
  ///
  /// In ms, this message translates to:
  /// **'Ubah perihal'**
  String get finrRenamePerihal;

  /// No description provided for @finrPerihalLabel.
  ///
  /// In ms, this message translates to:
  /// **'Nama perihal'**
  String get finrPerihalLabel;

  /// No description provided for @finrPerihalNameTaken.
  ///
  /// In ms, this message translates to:
  /// **'Nama perihal itu sudah digunakan'**
  String get finrPerihalNameTaken;

  /// No description provided for @finrModuleSection.
  ///
  /// In ms, this message translates to:
  /// **'Modul'**
  String get finrModuleSection;

  /// No description provided for @finrModuleTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kewangan'**
  String get finrModuleTitle;

  /// No description provided for @finrModuleHelp.
  ///
  /// In ms, this message translates to:
  /// **'Mematikan modul ini menyembunyikan menu Kewangan. Data tidak dipadam.'**
  String get finrModuleHelp;

  /// No description provided for @finrModuleOffTitle.
  ///
  /// In ms, this message translates to:
  /// **'Matikan Kewangan?'**
  String get finrModuleOffTitle;

  /// No description provided for @finrModuleOffBody.
  ///
  /// In ms, this message translates to:
  /// **'Menu Kewangan disembunyikan untuk semua peranan. Data kewangan lama disimpan, tidak dipadam.'**
  String get finrModuleOffBody;

  /// No description provided for @finrOpeningTitle.
  ///
  /// In ms, this message translates to:
  /// **'Baki pembukaan'**
  String get finrOpeningTitle;

  /// No description provided for @finrOpeningNone.
  ///
  /// In ms, this message translates to:
  /// **'Belum dimasukkan'**
  String get finrOpeningNone;

  /// No description provided for @finrOpeningDone.
  ///
  /// In ms, this message translates to:
  /// **'Dimasukkan {date}, {n} tabung'**
  String finrOpeningDone(String date, int n);

  /// No description provided for @finrSetupTitle.
  ///
  /// In ms, this message translates to:
  /// **'Baki pembukaan'**
  String get finrSetupTitle;

  /// No description provided for @finrSetupIntro.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan baki setiap tabung pada {date}. RM 0.00 dibenarkan. Baki ini menjadi titik mula buku kewangan.'**
  String finrSetupIntro(String date);

  /// No description provided for @finrSetupNoFunds.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada tabung. Tambah tabung dahulu di Tetapan tabung.'**
  String get finrSetupNoFunds;

  /// No description provided for @finrSetupSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan baki pembukaan'**
  String get finrSetupSave;

  /// No description provided for @finrSetupHint.
  ///
  /// In ms, this message translates to:
  /// **'Selepas disimpan, baki pembukaan hanya boleh diubah dengan pembetulan.'**
  String get finrSetupHint;

  /// No description provided for @finrSetupDoneTitle.
  ///
  /// In ms, this message translates to:
  /// **'Baki pembukaan sudah dimasukkan'**
  String get finrSetupDoneTitle;

  /// No description provided for @finrSetupDoneHelp.
  ///
  /// In ms, this message translates to:
  /// **'Untuk mengubah satu baki, gunakan pembetulan pada catatan baki pembukaan itu.'**
  String get finrSetupDoneHelp;

  /// No description provided for @finrOpenFinance.
  ///
  /// In ms, this message translates to:
  /// **'Buka Kewangan'**
  String get finrOpenFinance;

  /// No description provided for @offlineSessionBanner.
  ///
  /// In ms, this message translates to:
  /// **'Luar talian: menggunakan data tersimpan. Perubahan akan diselaraskan secara automatik.'**
  String get offlineSessionBanner;

  /// No description provided for @unlockCloudWaking.
  ///
  /// In ms, this message translates to:
  /// **'Menghidupkan awan MAXCOM...'**
  String get unlockCloudWaking;

  /// No description provided for @unlockAutoRetrying.
  ///
  /// In ms, this message translates to:
  /// **'Mencuba lagi secara automatik.'**
  String get unlockAutoRetrying;

  /// No description provided for @offlinePinWrong.
  ///
  /// In ms, this message translates to:
  /// **'PIN salah. {left} cubaan lagi.'**
  String offlinePinWrong(int left);

  /// No description provided for @themeGalleryTitle.
  ///
  /// In ms, this message translates to:
  /// **'Templat paparan'**
  String get themeGalleryTitle;

  /// No description provided for @themeInUse.
  ///
  /// In ms, this message translates to:
  /// **'Sedang digunakan'**
  String get themeInUse;

  /// No description provided for @themeActive.
  ///
  /// In ms, this message translates to:
  /// **'Aktif'**
  String get themeActive;

  /// No description provided for @themeBuiltIn.
  ///
  /// In ms, this message translates to:
  /// **'Terbina dalam MAXCOM'**
  String get themeBuiltIn;

  /// No description provided for @themeNewBadge.
  ///
  /// In ms, this message translates to:
  /// **'BAHARU'**
  String get themeNewBadge;

  /// No description provided for @themeGroupArab.
  ///
  /// In ms, this message translates to:
  /// **'Arab'**
  String get themeGroupArab;

  /// No description provided for @themeScreenArabAyat.
  ///
  /// In ms, this message translates to:
  /// **'Ayat Arab'**
  String get themeScreenArabAyat;

  /// No description provided for @themeScreenArabZikir.
  ///
  /// In ms, this message translates to:
  /// **'Zikir Arab'**
  String get themeScreenArabZikir;

  /// No description provided for @themeScreenArabHadis.
  ///
  /// In ms, this message translates to:
  /// **'Hadis Arab'**
  String get themeScreenArabHadis;

  /// No description provided for @themeArabLooksOff.
  ///
  /// In ms, this message translates to:
  /// **'Tema ini memaparkan ayat, hadis dan zikir dalam rupa biasa. Skrin Arab digunakan oleh tema Arabic Art dan tema yang menyertakannya.'**
  String get themeArabLooksOff;

  /// No description provided for @themeArabSection.
  ///
  /// In ms, this message translates to:
  /// **'Tulisan Arab'**
  String get themeArabSection;

  /// No description provided for @themeArFont.
  ///
  /// In ms, this message translates to:
  /// **'Fon Arab'**
  String get themeArFont;

  /// No description provided for @themeArFontHafs.
  ///
  /// In ms, this message translates to:
  /// **'Uthmani Hafs'**
  String get themeArFontHafs;

  /// No description provided for @themeArFontAmiriQuran.
  ///
  /// In ms, this message translates to:
  /// **'Amiri Quran'**
  String get themeArFontAmiriQuran;

  /// No description provided for @themeArFontAmiri.
  ///
  /// In ms, this message translates to:
  /// **'Amiri'**
  String get themeArFontAmiri;

  /// No description provided for @themeArFontSample.
  ///
  /// In ms, this message translates to:
  /// **'ٱلْحَمْدُ لِلَّهِ'**
  String get themeArFontSample;

  /// No description provided for @themeArSize.
  ///
  /// In ms, this message translates to:
  /// **'Saiz Arab'**
  String get themeArSize;

  /// No description provided for @themeArSizeSmall.
  ///
  /// In ms, this message translates to:
  /// **'Kecil'**
  String get themeArSizeSmall;

  /// No description provided for @themeArSizeBig.
  ///
  /// In ms, this message translates to:
  /// **'Besar'**
  String get themeArSizeBig;

  /// No description provided for @themeHarakat.
  ///
  /// In ms, this message translates to:
  /// **'Warna baris'**
  String get themeHarakat;

  /// No description provided for @themeHarakatFollow.
  ///
  /// In ms, this message translates to:
  /// **'Ikut warna teks'**
  String get themeHarakatFollow;

  /// No description provided for @themeHarakatOwn.
  ///
  /// In ms, this message translates to:
  /// **'Warna sendiri'**
  String get themeHarakatOwn;

  /// No description provided for @themeHarakatNote.
  ///
  /// In ms, this message translates to:
  /// **'Warna baris memerlukan fon Amiri Quran atau Amiri. Uthmani Hafs dipapar dalam satu warna.'**
  String get themeHarakatNote;

  /// No description provided for @themeArLine.
  ///
  /// In ms, this message translates to:
  /// **'Jarak baris'**
  String get themeArLine;

  /// No description provided for @themeArLineTight.
  ///
  /// In ms, this message translates to:
  /// **'Rapat'**
  String get themeArLineTight;

  /// No description provided for @themeArLineWide.
  ///
  /// In ms, this message translates to:
  /// **'Luas'**
  String get themeArLineWide;

  /// No description provided for @themeTarjamah.
  ///
  /// In ms, this message translates to:
  /// **'Terjemahan'**
  String get themeTarjamah;

  /// No description provided for @themeTarjamahBelow.
  ///
  /// In ms, this message translates to:
  /// **'Bawah'**
  String get themeTarjamahBelow;

  /// No description provided for @themeTarjamahBeside.
  ///
  /// In ms, this message translates to:
  /// **'Sisi'**
  String get themeTarjamahBeside;

  /// No description provided for @themeTarjamahNote.
  ///
  /// In ms, this message translates to:
  /// **'Konfigurasi menentukan sama ada terjemahan dipaparkan. Di sini anda pilih kedudukannya sahaja.'**
  String get themeTarjamahNote;

  /// No description provided for @themeAll.
  ///
  /// In ms, this message translates to:
  /// **'Semua tema ({n})'**
  String themeAll(int n);

  /// No description provided for @themeCustomise.
  ///
  /// In ms, this message translates to:
  /// **'Ubah suai'**
  String get themeCustomise;

  /// No description provided for @themeUse.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan tema ini'**
  String get themeUse;

  /// No description provided for @themeChangedScreens.
  ///
  /// In ms, this message translates to:
  /// **'{n} skrin diubah suai.'**
  String themeChangedScreens(int n);

  /// No description provided for @themeNeedsUpdate.
  ///
  /// In ms, this message translates to:
  /// **'Kemas kini MAXCOM di surau untuk mengubah suai tema.'**
  String get themeNeedsUpdate;

  /// No description provided for @themeGalleryHint.
  ///
  /// In ms, this message translates to:
  /// **'Tekan tema untuk melihat dan memilihnya.'**
  String get themeGalleryHint;

  /// No description provided for @themeChosen.
  ///
  /// In ms, this message translates to:
  /// **'Tema ditukar'**
  String get themeChosen;

  /// No description provided for @themeScreenBiasa.
  ///
  /// In ms, this message translates to:
  /// **'Biasa'**
  String get themeScreenBiasa;

  /// No description provided for @themeScreenAzan.
  ///
  /// In ms, this message translates to:
  /// **'Azan'**
  String get themeScreenAzan;

  /// No description provided for @themeScreenMasukWaktu.
  ///
  /// In ms, this message translates to:
  /// **'Masuk waktu'**
  String get themeScreenMasukWaktu;

  /// No description provided for @themeScreenIqamah.
  ///
  /// In ms, this message translates to:
  /// **'Iqamah'**
  String get themeScreenIqamah;

  /// No description provided for @themeScreenSolat.
  ///
  /// In ms, this message translates to:
  /// **'Solat'**
  String get themeScreenSolat;

  /// No description provided for @themeScreenJumaat.
  ///
  /// In ms, this message translates to:
  /// **'Jumaat'**
  String get themeScreenJumaat;

  /// No description provided for @themeScreenLive.
  ///
  /// In ms, this message translates to:
  /// **'Live'**
  String get themeScreenLive;

  /// No description provided for @themeScreenPoster.
  ///
  /// In ms, this message translates to:
  /// **'Poster'**
  String get themeScreenPoster;

  /// No description provided for @themeScreenKuliah.
  ///
  /// In ms, this message translates to:
  /// **'Kuliah'**
  String get themeScreenKuliah;

  /// No description provided for @themeScreenProgram.
  ///
  /// In ms, this message translates to:
  /// **'Program'**
  String get themeScreenProgram;

  /// No description provided for @themeScreenHadis.
  ///
  /// In ms, this message translates to:
  /// **'Hadis'**
  String get themeScreenHadis;

  /// No description provided for @themeScreenZikir.
  ///
  /// In ms, this message translates to:
  /// **'Zikir'**
  String get themeScreenZikir;

  /// No description provided for @themeScreenPengumuman.
  ///
  /// In ms, this message translates to:
  /// **'Pengumuman'**
  String get themeScreenPengumuman;

  /// No description provided for @themeScreenTakwim.
  ///
  /// In ms, this message translates to:
  /// **'Takwim'**
  String get themeScreenTakwim;

  /// No description provided for @themeScreenTabung.
  ///
  /// In ms, this message translates to:
  /// **'Tabung'**
  String get themeScreenTabung;

  /// No description provided for @themeScreenAyat.
  ///
  /// In ms, this message translates to:
  /// **'Ayat'**
  String get themeScreenAyat;

  /// No description provided for @themeGroupPrayer.
  ///
  /// In ms, this message translates to:
  /// **'Waktu solat'**
  String get themeGroupPrayer;

  /// No description provided for @themeGroupContent.
  ///
  /// In ms, this message translates to:
  /// **'Kandungan'**
  String get themeGroupContent;

  /// No description provided for @themeBg.
  ///
  /// In ms, this message translates to:
  /// **'Latar belakang'**
  String get themeBg;

  /// No description provided for @themeFollowTheme.
  ///
  /// In ms, this message translates to:
  /// **'Ikut tema'**
  String get themeFollowTheme;

  /// No description provided for @themeOwnPicture.
  ///
  /// In ms, this message translates to:
  /// **'Gambar sendiri'**
  String get themeOwnPicture;

  /// No description provided for @themeChange.
  ///
  /// In ms, this message translates to:
  /// **'Tukar'**
  String get themeChange;

  /// No description provided for @themeFit.
  ///
  /// In ms, this message translates to:
  /// **'Paparan gambar'**
  String get themeFit;

  /// No description provided for @themeFitFull.
  ///
  /// In ms, this message translates to:
  /// **'Penuh'**
  String get themeFitFull;

  /// No description provided for @themeFitStretch.
  ///
  /// In ms, this message translates to:
  /// **'Regang'**
  String get themeFitStretch;

  /// No description provided for @themeFitMedium.
  ///
  /// In ms, this message translates to:
  /// **'Sederhana'**
  String get themeFitMedium;

  /// No description provided for @themeFitSmall.
  ///
  /// In ms, this message translates to:
  /// **'Kecil'**
  String get themeFitSmall;

  /// No description provided for @themePos.
  ///
  /// In ms, this message translates to:
  /// **'Kedudukan gambar'**
  String get themePos;

  /// No description provided for @themeLeft.
  ///
  /// In ms, this message translates to:
  /// **'Kiri'**
  String get themeLeft;

  /// No description provided for @themeCentre.
  ///
  /// In ms, this message translates to:
  /// **'Tengah'**
  String get themeCentre;

  /// No description provided for @themeRight.
  ///
  /// In ms, this message translates to:
  /// **'Kanan'**
  String get themeRight;

  /// No description provided for @themeShade.
  ///
  /// In ms, this message translates to:
  /// **'Kegelapan lapisan'**
  String get themeShade;

  /// No description provided for @themeShadeNote.
  ///
  /// In ms, this message translates to:
  /// **'Teks kekal jelas: warna teks auto diukur dari gambar.'**
  String get themeShadeNote;

  /// No description provided for @themeAccent.
  ///
  /// In ms, this message translates to:
  /// **'Warna utama'**
  String get themeAccent;

  /// No description provided for @themeAccentTheme.
  ///
  /// In ms, this message translates to:
  /// **'(tema)'**
  String get themeAccentTheme;

  /// No description provided for @themeAccentOther.
  ///
  /// In ms, this message translates to:
  /// **'Warna lain'**
  String get themeAccentOther;

  /// No description provided for @themeText.
  ///
  /// In ms, this message translates to:
  /// **'Warna teks'**
  String get themeText;

  /// No description provided for @themeTextAuto.
  ///
  /// In ms, this message translates to:
  /// **'Auto'**
  String get themeTextAuto;

  /// No description provided for @themeTextPick.
  ///
  /// In ms, this message translates to:
  /// **'Pilih warna'**
  String get themeTextPick;

  /// No description provided for @themeFont.
  ///
  /// In ms, this message translates to:
  /// **'Fon'**
  String get themeFont;

  /// No description provided for @themeSize.
  ///
  /// In ms, this message translates to:
  /// **'Saiz teks'**
  String get themeSize;

  /// No description provided for @themeSizeNote.
  ///
  /// In ms, this message translates to:
  /// **'Skala di atas saiz asas; saiz asas hadis dan ayat dipilih di Konfigurasi. S ialah saiz sekarang, tiada saiz lebih kecil supaya jelas dari 3 meter.'**
  String get themeSizeNote;

  /// No description provided for @themeBgNote.
  ///
  /// In ms, this message translates to:
  /// **'Ikut tema: gambar latar di Konfigurasi digunakan (atau gambar tema yang dimuat naik).'**
  String get themeBgNote;

  /// No description provided for @themeAlign.
  ///
  /// In ms, this message translates to:
  /// **'Penjajaran kandungan'**
  String get themeAlign;

  /// No description provided for @themeGoldOutline.
  ///
  /// In ms, this message translates to:
  /// **'Garis emas pada tajuk'**
  String get themeGoldOutline;

  /// No description provided for @themeGoldOn.
  ///
  /// In ms, this message translates to:
  /// **'Hidup'**
  String get themeGoldOn;

  /// No description provided for @themeGoldOff.
  ///
  /// In ms, this message translates to:
  /// **'Mati'**
  String get themeGoldOff;

  /// No description provided for @themeChangedBadge.
  ///
  /// In ms, this message translates to:
  /// **'Diubah'**
  String get themeChangedBadge;

  /// No description provided for @themeReset.
  ///
  /// In ms, this message translates to:
  /// **'Set semula'**
  String get themeReset;

  /// No description provided for @themeApplyAll.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan untuk semua skrin'**
  String get themeApplyAll;

  /// No description provided for @themeEditTitle.
  ///
  /// In ms, this message translates to:
  /// **'Ubah suai: {title}'**
  String themeEditTitle(String title);

  /// No description provided for @themeEditScreen.
  ///
  /// In ms, this message translates to:
  /// **'Skrin {name}'**
  String themeEditScreen(String name);

  /// No description provided for @themeLivePreview.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton langsung'**
  String get themeLivePreview;

  /// No description provided for @themeApplyAllConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan rupa skrin ini untuk semua skrin tema {title}?'**
  String themeApplyAllConfirm(String title);

  /// No description provided for @themeApplyAllReplaces.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan rupa skrin ini untuk semua skrin tema {title}? Pilihan sendiri bagi {n} skrin lain akan dipadam dan diganti dengan nilai skrin ini.'**
  String themeApplyAllReplaces(String title, int n);

  /// No description provided for @themeResetScreen.
  ///
  /// In ms, this message translates to:
  /// **'Set semula skrin ini'**
  String get themeResetScreen;

  /// No description provided for @themeResetScreenConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Kembali kepada rupa tema bagi skrin {screen}?'**
  String themeResetScreenConfirm(String screen);

  /// No description provided for @themeResetAll.
  ///
  /// In ms, this message translates to:
  /// **'Set semula semua skrin'**
  String get themeResetAll;

  /// No description provided for @themeFreshFailed.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat memuatkan nilai terkini. Tiada yang disimpan. Cuba lagi.'**
  String get themeFreshFailed;

  /// No description provided for @themeResetConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Kembali kepada rupa asal tema {title}?'**
  String themeResetConfirm(String title);

  /// No description provided for @themeDiscardTitle.
  ///
  /// In ms, this message translates to:
  /// **'Buang perubahan yang belum disimpan?'**
  String get themeDiscardTitle;

  /// No description provided for @themeDiscard.
  ///
  /// In ms, this message translates to:
  /// **'Buang'**
  String get themeDiscard;

  /// No description provided for @themeKeepEditing.
  ///
  /// In ms, this message translates to:
  /// **'Teruskan menyunting'**
  String get themeKeepEditing;

  /// No description provided for @themeSaved.
  ///
  /// In ms, this message translates to:
  /// **'Gaya tema disimpan'**
  String get themeSaved;

  /// No description provided for @themePickPicture.
  ///
  /// In ms, this message translates to:
  /// **'Pilih gambar'**
  String get themePickPicture;

  /// No description provided for @themeCustomColour.
  ///
  /// In ms, this message translates to:
  /// **'Warna sendiri (#rrggbb)'**
  String get themeCustomColour;

  /// No description provided for @themeUploadTitle.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik tema'**
  String get themeUploadTitle;

  /// No description provided for @themeUploadStep.
  ///
  /// In ms, this message translates to:
  /// **'Langkah {n} daripada 3'**
  String themeUploadStep(int n);

  /// No description provided for @themeUploadPickTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pilih fail tema'**
  String get themeUploadPickTitle;

  /// No description provided for @themeUploadPickHint.
  ///
  /// In ms, this message translates to:
  /// **'Fail .maxtheme, paling besar 15 MB.'**
  String get themeUploadPickHint;

  /// No description provided for @themeUploadPickButton.
  ///
  /// In ms, this message translates to:
  /// **'Pilih fail'**
  String get themeUploadPickButton;

  /// No description provided for @themeUploadChecksNote.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM di surau akan menyemak fail ini: saiz, kandungan, gaya CSS dan versi. Tiada apa-apa dipasang sebelum anda menekan Pasang.'**
  String get themeUploadChecksNote;

  /// No description provided for @themeUploadCancel.
  ///
  /// In ms, this message translates to:
  /// **'Batal'**
  String get themeUploadCancel;

  /// No description provided for @themeUploadCheck.
  ///
  /// In ms, this message translates to:
  /// **'Semak fail'**
  String get themeUploadCheck;

  /// No description provided for @themeUploadChecking.
  ///
  /// In ms, this message translates to:
  /// **'Menyemak fail...'**
  String get themeUploadChecking;

  /// No description provided for @themeUploadValid.
  ///
  /// In ms, this message translates to:
  /// **'Tema sah dan sedia dipasang'**
  String get themeUploadValid;

  /// No description provided for @themeUploadNoProblems.
  ///
  /// In ms, this message translates to:
  /// **'Tiada masalah ditemui.'**
  String get themeUploadNoProblems;

  /// No description provided for @themeUploadPreview.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton: {screen}'**
  String themeUploadPreview(String screen);

  /// No description provided for @themeUploadName.
  ///
  /// In ms, this message translates to:
  /// **'Nama'**
  String get themeUploadName;

  /// No description provided for @themeUploadVersion.
  ///
  /// In ms, this message translates to:
  /// **'Versi'**
  String get themeUploadVersion;

  /// No description provided for @themeUploadVersionNew.
  ///
  /// In ms, this message translates to:
  /// **'{n} (tema baharu)'**
  String themeUploadVersionNew(int n);

  /// No description provided for @themeUploadVersionUpdate.
  ///
  /// In ms, this message translates to:
  /// **'{n} (kemas kini daripada versi {m})'**
  String themeUploadVersionUpdate(int n, int m);

  /// No description provided for @themeUploadBase.
  ///
  /// In ms, this message translates to:
  /// **'Berasaskan'**
  String get themeUploadBase;

  /// No description provided for @themeUploadContract.
  ///
  /// In ms, this message translates to:
  /// **'Kontrak'**
  String get themeUploadContract;

  /// No description provided for @themeUploadContent.
  ///
  /// In ms, this message translates to:
  /// **'Kandungan'**
  String get themeUploadContent;

  /// No description provided for @themeUploadContentValue.
  ///
  /// In ms, this message translates to:
  /// **'{n} fail, {size}'**
  String themeUploadContentValue(int n, String size);

  /// No description provided for @themeUploadOwnScreens.
  ///
  /// In ms, this message translates to:
  /// **'Skrin bergaya sendiri'**
  String get themeUploadOwnScreens;

  /// No description provided for @themeUploadInstall.
  ///
  /// In ms, this message translates to:
  /// **'Pasang'**
  String get themeUploadInstall;

  /// No description provided for @themeUploadInstallAnyway.
  ///
  /// In ms, this message translates to:
  /// **'Pasang juga'**
  String get themeUploadInstallAnyway;

  /// No description provided for @themeUploadWarnTitle.
  ///
  /// In ms, this message translates to:
  /// **'Boleh dipasang, dengan {n} amaran'**
  String themeUploadWarnTitle(int n);

  /// No description provided for @themeUploadClose.
  ///
  /// In ms, this message translates to:
  /// **'Tutup'**
  String get themeUploadClose;

  /// No description provided for @themeUploadInstalled.
  ///
  /// In ms, this message translates to:
  /// **'{title} dipasang'**
  String themeUploadInstalled(String title);

  /// No description provided for @themeUploadInstalledNote.
  ///
  /// In ms, this message translates to:
  /// **'Tema kini ada dalam galeri. TV masih memakai {current} sehingga anda memilih tema ini.'**
  String themeUploadInstalledNote(String current);

  /// No description provided for @themeUploadSavedNote.
  ///
  /// In ms, this message translates to:
  /// **'Disimpan di MAXCOM surau dan diselaraskan ke awan.'**
  String get themeUploadSavedNote;

  /// No description provided for @themeUploadBack.
  ///
  /// In ms, this message translates to:
  /// **'Kembali ke galeri'**
  String get themeUploadBack;

  /// No description provided for @themeUploadUseNow.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan sekarang'**
  String get themeUploadUseNow;

  /// No description provided for @themeUploadTooBig.
  ///
  /// In ms, this message translates to:
  /// **'Fail melebihi 15 MB.'**
  String get themeUploadTooBig;

  /// No description provided for @themeUploadWrongType.
  ///
  /// In ms, this message translates to:
  /// **'Pilih fail yang berakhir dengan .maxtheme.'**
  String get themeUploadWrongType;

  /// No description provided for @themeUploadUnreadable.
  ///
  /// In ms, this message translates to:
  /// **'Fail tidak dapat dibaca.'**
  String get themeUploadUnreadable;

  /// No description provided for @themeUploadExpired.
  ///
  /// In ms, this message translates to:
  /// **'Semakan sudah tamat tempoh. Semak fail sekali lagi.'**
  String get themeUploadExpired;

  /// No description provided for @themeUploadedBadge.
  ///
  /// In ms, this message translates to:
  /// **'Dimuat naik, versi {n}'**
  String themeUploadedBadge(int n);

  /// No description provided for @themeInvalidBadge.
  ///
  /// In ms, this message translates to:
  /// **'Tema tidak sah'**
  String get themeInvalidBadge;

  /// No description provided for @themeInvalidNote.
  ///
  /// In ms, this message translates to:
  /// **'TV memakai tema asas kerana tema ini menyembunyikan jam, waktu solat atau logo. Betulkan fail tema dan muat naik versi baharu.'**
  String get themeInvalidNote;

  /// No description provided for @themeNotReady.
  ///
  /// In ms, this message translates to:
  /// **'Belum boleh digunakan'**
  String get themeNotReady;

  /// No description provided for @themeNotReadyNote.
  ///
  /// In ms, this message translates to:
  /// **'Tema ini belum boleh digunakan: ada MAXCOM di surau yang perlu dikemas kini dahulu.'**
  String get themeNotReadyNote;

  /// No description provided for @themeCannotConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat mengesahkan semua MAXCOM surau sekarang. Cuba lagi apabila talian awan pulih.'**
  String get themeCannotConfirm;

  /// No description provided for @themeDownloadTitle.
  ///
  /// In ms, this message translates to:
  /// **'Muat turun tema'**
  String get themeDownloadTitle;

  /// No description provided for @themeDownloadLine.
  ///
  /// In ms, this message translates to:
  /// **'Satu fail untuk disunting di luar MAXCOM atau dikongsi dengan surau lain.'**
  String get themeDownloadLine;

  /// No description provided for @themeFileName.
  ///
  /// In ms, this message translates to:
  /// **'Nama fail'**
  String get themeFileName;

  /// No description provided for @themeBake.
  ///
  /// In ms, this message translates to:
  /// **'Sertakan ubah suai saya'**
  String get themeBake;

  /// No description provided for @themeBakeNote.
  ///
  /// In ms, this message translates to:
  /// **'Fail akan menghasilkan rupa yang sama seperti TV surau sekarang ({n} skrin diubah, {m} gambar latar).'**
  String themeBakeNote(int n, int m);

  /// No description provided for @themeDownloadButton.
  ///
  /// In ms, this message translates to:
  /// **'Muat turun'**
  String get themeDownloadButton;

  /// No description provided for @themeShare.
  ///
  /// In ms, this message translates to:
  /// **'Kongsi'**
  String get themeShare;

  /// No description provided for @themeNameBad.
  ///
  /// In ms, this message translates to:
  /// **'Nama tidak sah. Gunakan huruf kecil, nombor dan tanda sempang (paling panjang 32 aksara).'**
  String get themeNameBad;

  /// No description provided for @themeDownloaded.
  ///
  /// In ms, this message translates to:
  /// **'Fail tema disimpan'**
  String get themeDownloaded;

  /// No description provided for @themeDownloadFailed.
  ///
  /// In ms, this message translates to:
  /// **'Fail tema tidak dapat disediakan.'**
  String get themeDownloadFailed;

  /// No description provided for @themeDelete.
  ///
  /// In ms, this message translates to:
  /// **'Padam tema'**
  String get themeDelete;

  /// No description provided for @themeDeleteConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Padam tema {title}? Ubah suai anda untuk tema ini disimpan.'**
  String themeDeleteConfirm(String title);

  /// No description provided for @themeDeleteInUse.
  ///
  /// In ms, this message translates to:
  /// **'Tema ini sedang digunakan. Pilih tema lain dahulu.'**
  String get themeDeleteInUse;

  /// No description provided for @themeDeleteBuiltIn.
  ///
  /// In ms, this message translates to:
  /// **'Tema terbina dalam MAXCOM tidak boleh dipadam.'**
  String get themeDeleteBuiltIn;

  /// No description provided for @themeDeleted.
  ///
  /// In ms, this message translates to:
  /// **'Tema dipadam'**
  String get themeDeleted;

  /// No description provided for @valRequired.
  ///
  /// In ms, this message translates to:
  /// **'Wajib diisi'**
  String get valRequired;

  /// No description provided for @valTooLong.
  ///
  /// In ms, this message translates to:
  /// **'Terlalu panjang (paling banyak {max} aksara)'**
  String valTooLong(int max);

  /// No description provided for @valNoSpaces.
  ///
  /// In ms, this message translates to:
  /// **'Tidak boleh ada ruang atau aksara kawalan'**
  String get valNoSpaces;

  /// No description provided for @valWebAddress.
  ///
  /// In ms, this message translates to:
  /// **'Mesti alamat web yang sah'**
  String get valWebAddress;

  /// No description provided for @valStartHttps.
  ///
  /// In ms, this message translates to:
  /// **'Mesti bermula dengan https://'**
  String get valStartHttps;

  /// No description provided for @valNoUserInfo.
  ///
  /// In ms, this message translates to:
  /// **'Tidak boleh ada nama pengguna atau kata laluan'**
  String get valNoUserInfo;

  /// No description provided for @valNoFragment.
  ///
  /// In ms, this message translates to:
  /// **'Tidak boleh ada bahagian #'**
  String get valNoFragment;

  /// No description provided for @valPublicAddress.
  ///
  /// In ms, this message translates to:
  /// **'Mesti alamat internet awam (bukan setempat atau peribadi)'**
  String get valPublicAddress;

  /// No description provided for @valRectShape.
  ///
  /// In ms, this message translates to:
  /// **'Mesti objek {shape}'**
  String valRectShape(String shape);

  /// No description provided for @valUnknownField.
  ///
  /// In ms, this message translates to:
  /// **'Medan tidak dikenali'**
  String get valUnknownField;

  /// No description provided for @valRectNumbers.
  ///
  /// In ms, this message translates to:
  /// **'x, y, w dan h mesti nombor'**
  String get valRectNumbers;

  /// No description provided for @valCropInside.
  ///
  /// In ms, this message translates to:
  /// **'Petak potongan mesti berada dalam gambar'**
  String get valCropInside;

  /// No description provided for @valImageIdBad.
  ///
  /// In ms, this message translates to:
  /// **'Id gambar tidak sah'**
  String get valImageIdBad;

  /// No description provided for @valSquareLogoOnly.
  ///
  /// In ms, this message translates to:
  /// **'Petak segi empat hanya untuk logo'**
  String get valSquareLogoOnly;

  /// No description provided for @valBgChoice.
  ///
  /// In ms, this message translates to:
  /// **'Latar mesti keep, remove atau card'**
  String get valBgChoice;

  /// No description provided for @valRotateChoice.
  ///
  /// In ms, this message translates to:
  /// **'Putaran mesti 0, 90, 180 atau 270'**
  String get valRotateChoice;

  /// No description provided for @valBool.
  ///
  /// In ms, this message translates to:
  /// **'Mesti hidup atau mati'**
  String get valBool;

  /// No description provided for @valOneOf.
  ///
  /// In ms, this message translates to:
  /// **'Mesti salah satu daripada: {list}'**
  String valOneOf(String list);

  /// No description provided for @valWholeNumber.
  ///
  /// In ms, this message translates to:
  /// **'Mesti nombor bulat {min} hingga {max}'**
  String valWholeNumber(int min, int max);

  /// No description provided for @valMustText.
  ///
  /// In ms, this message translates to:
  /// **'Mesti teks'**
  String get valMustText;

  /// No description provided for @valMustWhat.
  ///
  /// In ms, this message translates to:
  /// **'Mesti {what}'**
  String valMustWhat(String what);

  /// No description provided for @valWhatPlain.
  ///
  /// In ms, this message translates to:
  /// **'teks biasa'**
  String get valWhatPlain;

  /// No description provided for @valWhatPlainNoHtml.
  ///
  /// In ms, this message translates to:
  /// **'teks biasa tanpa aksara HTML'**
  String get valWhatPlainNoHtml;

  /// No description provided for @valWhatPhone.
  ///
  /// In ms, this message translates to:
  /// **'nombor telefon seperti 012-345 6789'**
  String get valWhatPhone;

  /// No description provided for @valWhatEmail.
  ///
  /// In ms, this message translates to:
  /// **'alamat e-mel seperti nama@contoh.my'**
  String get valWhatEmail;

  /// No description provided for @valWhatHttps.
  ///
  /// In ms, this message translates to:
  /// **'alamat https://'**
  String get valWhatHttps;

  /// No description provided for @valWhatWebsite.
  ///
  /// In ms, this message translates to:
  /// **'alamat laman web awam yang bermula dengan https://, tanpa aksara _ * ~'**
  String get valWhatWebsite;

  /// No description provided for @websiteHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: https://www.contoh.my/siaran-langsung. Kosongkan jika tiada.'**
  String get websiteHint;

  /// No description provided for @websiteHelper.
  ///
  /// In ms, this message translates to:
  /// **'Dihantar bersama pautan YouTube dalam makluman siaran langsung.'**
  String get websiteHelper;

  /// No description provided for @valWhatValid.
  ///
  /// In ms, this message translates to:
  /// **'sah'**
  String get valWhatValid;

  /// No description provided for @valDecimal.
  ///
  /// In ms, this message translates to:
  /// **'Mesti nombor {min} hingga {max} dengan paling banyak 4 tempat perpuluhan, atau kosong'**
  String valDecimal(int min, int max);

  /// No description provided for @valColourHex.
  ///
  /// In ms, this message translates to:
  /// **'Tulis # diikuti 6 aksara, contoh #F6E7B8'**
  String get valColourHex;

  /// No description provided for @valAudioFile.
  ///
  /// In ms, this message translates to:
  /// **'Mesti fail audio yang sah'**
  String get valAudioFile;

  /// No description provided for @valTimeValid.
  ///
  /// In ms, this message translates to:
  /// **'Mesti masa yang sah'**
  String get valTimeValid;

  /// No description provided for @valTextOrEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Mesti teks atau kosong'**
  String get valTextOrEmpty;

  /// No description provided for @valTextList.
  ///
  /// In ms, this message translates to:
  /// **'Mesti senarai teks'**
  String get valTextList;

  /// No description provided for @valItemMax.
  ///
  /// In ms, this message translates to:
  /// **'Item mesti paling banyak {max} aksara'**
  String valItemMax(int max);

  /// No description provided for @valSourceOrder.
  ///
  /// In ms, this message translates to:
  /// **'Mesti senaraikan official, calc dan file sekali sahaja'**
  String get valSourceOrder;

  /// No description provided for @valMaxImages.
  ///
  /// In ms, this message translates to:
  /// **'Paling banyak {max} gambar'**
  String valMaxImages(int max);

  /// No description provided for @valImageNames.
  ///
  /// In ms, this message translates to:
  /// **'Gambar mesti nama sedia ada (a-z, 0-9, -) atau /uploads/<nama fail>'**
  String get valImageNames;

  /// No description provided for @valUnsupported.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan ini tidak disokong'**
  String get valUnsupported;

  /// No description provided for @valMustObject.
  ///
  /// In ms, this message translates to:
  /// **'Mesti objek'**
  String get valMustObject;

  /// No description provided for @valUnknownSetting.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan tidak dikenali'**
  String get valUnknownSetting;

  /// No description provided for @valSurahAyat.
  ///
  /// In ms, this message translates to:
  /// **'{name} ada {ayat} ayat'**
  String valSurahAyat(String name, int ayat);

  /// No description provided for @valAyatOrder.
  ///
  /// In ms, this message translates to:
  /// **'Ayat mula mesti sebelum atau sama dengan ayat akhir'**
  String get valAyatOrder;

  /// No description provided for @valAyatMax.
  ///
  /// In ms, this message translates to:
  /// **'Paling banyak 3 ayat sekali paparan'**
  String get valAyatMax;

  /// No description provided for @valUnknownFeature.
  ///
  /// In ms, this message translates to:
  /// **'Ciri tidak dikenali'**
  String get valUnknownFeature;

  /// No description provided for @valSettingsObject.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan mesti objek'**
  String get valSettingsObject;

  /// No description provided for @valAlwaysOn.
  ///
  /// In ms, this message translates to:
  /// **'{name} sentiasa hidup dan tidak boleh dimatikan'**
  String valAlwaysOn(String name);

  /// No description provided for @valFromBeforeTo.
  ///
  /// In ms, this message translates to:
  /// **'Tarikh mula mesti sebelum tarikh tamat'**
  String get valFromBeforeTo;

  /// No description provided for @valDate.
  ///
  /// In ms, this message translates to:
  /// **'Mesti tarikh yang sah'**
  String get valDate;

  /// No description provided for @valTimeHm.
  ///
  /// In ms, this message translates to:
  /// **'Mesti masa yang sah (JJ:MM)'**
  String get valTimeHm;

  /// No description provided for @valDateTime.
  ///
  /// In ms, this message translates to:
  /// **'Mesti tarikh dan masa yang sah'**
  String get valDateTime;

  /// No description provided for @valPickDays.
  ///
  /// In ms, this message translates to:
  /// **'Pilih sekurang-kurangnya satu hari'**
  String get valPickDays;

  /// No description provided for @valPickTz.
  ///
  /// In ms, this message translates to:
  /// **'Pilih zon waktu daripada senarai'**
  String get valPickTz;

  /// No description provided for @valUnknownKind.
  ///
  /// In ms, this message translates to:
  /// **'Jenis kandungan tidak dikenali'**
  String get valUnknownKind;

  /// No description provided for @valItemObject.
  ///
  /// In ms, this message translates to:
  /// **'Item mesti objek'**
  String get valItemObject;

  /// No description provided for @valImageBad.
  ///
  /// In ms, this message translates to:
  /// **'Gambar tidak sah'**
  String get valImageBad;

  /// No description provided for @valFitBad.
  ///
  /// In ms, this message translates to:
  /// **'Paparan gambar tidak sah'**
  String get valFitBad;

  /// No description provided for @valChoiceBad.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan tidak sah'**
  String get valChoiceBad;

  /// No description provided for @valColourLike.
  ///
  /// In ms, this message translates to:
  /// **'Warna mesti seperti #12AB34'**
  String get valColourLike;

  /// No description provided for @valFontBad.
  ///
  /// In ms, this message translates to:
  /// **'Fon tidak sah'**
  String get valFontBad;

  /// No description provided for @valSizeChoice.
  ///
  /// In ms, this message translates to:
  /// **'Saiz mesti S, M, L atau XL'**
  String get valSizeChoice;

  /// No description provided for @valValueUnknown.
  ///
  /// In ms, this message translates to:
  /// **'Nilai tidak dikenali'**
  String get valValueUnknown;

  /// No description provided for @kindHintSeries.
  ///
  /// In ms, this message translates to:
  /// **'Kod siri untuk kuliah bersambung (pilihan)'**
  String get kindHintSeries;

  /// No description provided for @kindHintPhone.
  ///
  /// In ms, this message translates to:
  /// **'Untuk AJK sahaja, tidak dipaparkan di TV'**
  String get kindHintPhone;

  /// No description provided for @kindDescPengumuman.
  ///
  /// In ms, this message translates to:
  /// **'Makluman kepada jemaah untuk tempoh tertentu.'**
  String get kindDescPengumuman;

  /// No description provided for @kindDescHadis.
  ///
  /// In ms, this message translates to:
  /// **'Hadis pilihan untuk kad hadis di TV.'**
  String get kindDescHadis;

  /// No description provided for @errorRequestFailed.
  ///
  /// In ms, this message translates to:
  /// **'Permintaan gagal'**
  String get errorRequestFailed;

  /// No description provided for @errorFeatureNotFound.
  ///
  /// In ms, this message translates to:
  /// **'Ciri tidak dijumpai'**
  String get errorFeatureNotFound;

  /// No description provided for @tvLangNeedsUpdate.
  ///
  /// In ms, this message translates to:
  /// **'Kemas kini MAX Kiosk Server untuk pilihan ini'**
  String get tvLangNeedsUpdate;

  /// No description provided for @prayerErrNotFound.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dijumpai'**
  String get prayerErrNotFound;

  /// No description provided for @prayerErrRateLimited.
  ///
  /// In ms, this message translates to:
  /// **'Terlalu banyak carian. Cuba sebentar lagi'**
  String get prayerErrRateLimited;

  /// No description provided for @prayerErrOffline.
  ///
  /// In ms, this message translates to:
  /// **'Carian lokasi memerlukan sambungan internet pada MAXCOM'**
  String get prayerErrOffline;

  /// No description provided for @prayerErrUpstream.
  ///
  /// In ms, this message translates to:
  /// **'Sumber waktu solat tidak menjawab. Cuba lagi nanti'**
  String get prayerErrUpstream;

  /// No description provided for @prayerErrZonesUpstream.
  ///
  /// In ms, this message translates to:
  /// **'Senarai zon tidak dapat dimuat turun sekarang. Cuba lagi nanti'**
  String get prayerErrZonesUpstream;

  /// No description provided for @prayerErrConflict.
  ///
  /// In ms, this message translates to:
  /// **'Tindakan ini tidak boleh dibuat lagi'**
  String get prayerErrConflict;

  /// No description provided for @prayerErrTooLarge.
  ///
  /// In ms, this message translates to:
  /// **'Fail terlalu besar. Pilih fail yang lebih kecil'**
  String get prayerErrTooLarge;

  /// No description provided for @prayerErrBadType.
  ///
  /// In ms, this message translates to:
  /// **'Jenis fail tidak disokong'**
  String get prayerErrBadType;

  /// No description provided for @prayerErrUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Perkhidmatan tidak tersedia buat masa ini'**
  String get prayerErrUnavailable;

  /// No description provided for @prayerErrInvalidData.
  ///
  /// In ms, this message translates to:
  /// **'Data tidak sah'**
  String get prayerErrInvalidData;

  /// No description provided for @liveSignInFailed.
  ///
  /// In ms, this message translates to:
  /// **'Log masuk YouTube tidak berjaya. Cuba lagi.'**
  String get liveSignInFailed;

  /// No description provided for @liveStartFailed.
  ///
  /// In ms, this message translates to:
  /// **'Siaran tidak dapat dimulakan'**
  String get liveStartFailed;

  /// No description provided for @liveOtherDevice.
  ///
  /// In ms, this message translates to:
  /// **'peranti lain'**
  String get liveOtherDevice;

  /// No description provided for @liveRateText.
  ///
  /// In ms, this message translates to:
  /// **'Terlalu banyak cubaan memulakan siaran. Cuba sebentar lagi.'**
  String get liveRateText;

  /// No description provided for @liveRateUntil.
  ///
  /// In ms, this message translates to:
  /// **'Terlalu banyak siaran dimulakan. Cuba lagi pada {time}.'**
  String liveRateUntil(String time);

  /// No description provided for @liveWarnYoutubeNotSignedIn.
  ///
  /// In ms, this message translates to:
  /// **'YouTube belum dilog masuk di MAXCOM. Siaran ke TV surau tetap berjalan.'**
  String get liveWarnYoutubeNotSignedIn;

  /// No description provided for @liveWarnYoutubeOff.
  ///
  /// In ms, this message translates to:
  /// **'YouTube dimatikan oleh pentadbir'**
  String get liveWarnYoutubeOff;

  /// No description provided for @liveWarnYoutubeQuota.
  ///
  /// In ms, this message translates to:
  /// **'Kuota YouTube hari ini telah habis.'**
  String get liveWarnYoutubeQuota;

  /// No description provided for @liveWarnYoutubeReauth.
  ///
  /// In ms, this message translates to:
  /// **'Log masuk YouTube perlu diperbaharui.'**
  String get liveWarnYoutubeReauth;

  /// No description provided for @liveWarnYoutubeForbidden.
  ///
  /// In ms, this message translates to:
  /// **'YouTube menolak permintaan.'**
  String get liveWarnYoutubeForbidden;

  /// No description provided for @liveWarnCloudUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'YouTube: awan tidak dapat dihubungi'**
  String get liveWarnCloudUnreachable;

  /// No description provided for @liveCamUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'{name}, tidak dapat dihubungi'**
  String liveCamUnreachable(String name);

  /// No description provided for @liveCamReady.
  ///
  /// In ms, this message translates to:
  /// **'{name}, sedia'**
  String liveCamReady(String name);

  /// No description provided for @liveExtBoxPullNote.
  ///
  /// In ms, this message translates to:
  /// **'Di iPad, MAXCOM yang menarik gambar dan bunyi dari {camera} dan menghantar pratonton ke iPad ini. Siaran yang digabungkan di MAXCOM sampai ke TV surau dan YouTube 1 hingga 2 saat lewat.'**
  String liveExtBoxPullNote(String camera);

  /// No description provided for @liveExtControllerOnly.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi kamera sahaja. iPad ini mengawal siaran dan memaparkan pratonton; ia tidak menghantar bunyi.'**
  String get liveExtControllerOnly;

  /// No description provided for @liveExtScreenLock.
  ///
  /// In ms, this message translates to:
  /// **'Letak iPad dekat penceramah dan kekalkan skrin terbuka. Mengunci skrin akan menghentikan mikrofon.'**
  String get liveExtScreenLock;

  /// No description provided for @liveExtRecordingFallback.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman tidak dibuat apabila iPad mengawal Kamera luaran. Salinan siaran ada di YouTube.'**
  String get liveExtRecordingFallback;

  /// No description provided for @liveExtSourceName.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon iPad'**
  String get liveExtSourceName;

  /// No description provided for @liveExtMicLostCamera.
  ///
  /// In ms, this message translates to:
  /// **'{source} terputus. Siaran diteruskan dengan bunyi kamera.'**
  String liveExtMicLostCamera(String source);

  /// No description provided for @liveExtMicLostSilent.
  ///
  /// In ms, this message translates to:
  /// **'{source} terputus. Siaran diteruskan tanpa bunyi.'**
  String liveExtMicLostSilent(String source);

  /// No description provided for @liveExtMicLostHint.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon disambung semula secara automatik dan siaran kembali kepada bunyinya. Kekalkan skrin iPad terbuka.'**
  String get liveExtMicLostHint;

  /// No description provided for @liveExtMicRefused.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon iPad tidak dapat dibuka. Siaran diteruskan dengan bunyi kamera.'**
  String get liveExtMicRefused;

  /// No description provided for @liveExtMicRefusedSilent.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon iPad tidak dapat dibuka dan kamera tiada bunyi. Siaran diteruskan tanpa bunyi.'**
  String get liveExtMicRefusedSilent;

  /// No description provided for @liveExtChipRealign.
  ///
  /// In ms, this message translates to:
  /// **'Diselaraskan semula apabila kembali'**
  String get liveExtChipRealign;

  /// No description provided for @liveExtChipOnStart.
  ///
  /// In ms, this message translates to:
  /// **'Diselaraskan apabila siaran bermula'**
  String get liveExtChipOnStart;

  /// No description provided for @liveExtChipAligned.
  ///
  /// In ms, this message translates to:
  /// **'Selaras'**
  String get liveExtChipAligned;

  /// No description provided for @liveExtChipNotAligned.
  ///
  /// In ms, this message translates to:
  /// **'Belum selaras'**
  String get liveExtChipNotAligned;

  /// No description provided for @liveExtChipManual.
  ///
  /// In ms, this message translates to:
  /// **'Imbangan masa bunyi'**
  String get liveExtChipManual;

  /// No description provided for @liveExtChipAligning.
  ///
  /// In ms, this message translates to:
  /// **'Sedang diselaraskan'**
  String get liveExtChipAligning;

  /// No description provided for @liveExtAlignFailedCamera.
  ///
  /// In ms, this message translates to:
  /// **'Penyelarasan automatik belum berjaya, jadi bunyi {source} mungkin tidak selari dengan gambar. Pastikan ada bunyi di dalam surau dan kamera boleh mendengarnya.'**
  String liveExtAlignFailedCamera(String source);

  /// No description provided for @liveExtAlignFailedSilent.
  ///
  /// In ms, this message translates to:
  /// **'Penyelarasan automatik belum berjaya. Bunyi mungkin tidak selari dengan gambar.'**
  String get liveExtAlignFailedSilent;

  /// No description provided for @liveExtUseMicOnly.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan {source} sahaja'**
  String liveExtUseMicOnly(String source);

  /// No description provided for @liveExtCameraNoAudioMic.
  ///
  /// In ms, this message translates to:
  /// **'Kamera ini tiada bunyi. {source} digunakan bersendirian, jadi tiada bunyi yang perlu diselaraskan dengan gambar.'**
  String liveExtCameraNoAudioMic(String source);

  /// No description provided for @liveExtCameraNoAudioAlone.
  ///
  /// In ms, this message translates to:
  /// **'Kamera ini tiada bunyi. Pilih mikrofon daripada senarai, atau siaran tiada bunyi.'**
  String get liveExtCameraNoAudioAlone;

  /// No description provided for @liveExtAllMuted.
  ///
  /// In ms, this message translates to:
  /// **'Semua sumber bunyi disenyapkan. Siaran tiada bunyi.'**
  String get liveExtAllMuted;

  /// No description provided for @liveExtPreviewRetry.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton terputus. Menyambung semula...'**
  String get liveExtPreviewRetry;

  /// No description provided for @liveOnlyEnrol.
  ///
  /// In ms, this message translates to:
  /// **'Daftar peranti baharu'**
  String get liveOnlyEnrol;

  /// No description provided for @liveOnlyRevoke.
  ///
  /// In ms, this message translates to:
  /// **'Padam peranti'**
  String get liveOnlyRevoke;

  /// No description provided for @liveOnlyRevokeWhy.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir mesti melihat bahawa peranti berjaya dipadam'**
  String get liveOnlyRevokeWhy;

  /// No description provided for @liveOnlyAddUser.
  ///
  /// In ms, this message translates to:
  /// **'Tambah pengguna'**
  String get liveOnlyAddUser;

  /// No description provided for @liveOnlyResetPin.
  ///
  /// In ms, this message translates to:
  /// **'Tetapkan semula PIN'**
  String get liveOnlyResetPin;

  /// No description provided for @liveOnlyAppLock.
  ///
  /// In ms, this message translates to:
  /// **'Kunci aplikasi'**
  String get liveOnlyAppLock;

  /// No description provided for @liveOnlyPairDisplay.
  ///
  /// In ms, this message translates to:
  /// **'Luluskan padanan paparan'**
  String get liveOnlyPairDisplay;

  /// No description provided for @liveOnlyYoutubeSign.
  ///
  /// In ms, this message translates to:
  /// **'Log masuk dan log keluar YouTube'**
  String get liveOnlyYoutubeSign;

  /// No description provided for @liveOnlyLive.
  ///
  /// In ms, this message translates to:
  /// **'Siaran langsung'**
  String get liveOnlyLive;

  /// No description provided for @liveOnlyPrayerOps.
  ///
  /// In ms, this message translates to:
  /// **'Import, pembetulan dan carian waktu solat'**
  String get liveOnlyPrayerOps;

  /// No description provided for @liveOnlyPrayerData.
  ///
  /// In ms, this message translates to:
  /// **'Data waktu solat'**
  String get liveOnlyPrayerData;

  /// No description provided for @liveOnlyIslamic.
  ///
  /// In ms, this message translates to:
  /// **'Kandungan Islamik'**
  String get liveOnlyIslamic;

  /// No description provided for @liveOnlyAnalyse.
  ///
  /// In ms, this message translates to:
  /// **'Analisis gambar'**
  String get liveOnlyAnalyse;

  /// No description provided for @liveOnlyUploadRecording.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik rakaman ke YouTube'**
  String get liveOnlyUploadRecording;

  /// No description provided for @liveOnlySyncNow.
  ///
  /// In ms, this message translates to:
  /// **'Selaraskan sekarang'**
  String get liveOnlySyncNow;

  /// No description provided for @liveOnlyChangePin.
  ///
  /// In ms, this message translates to:
  /// **'Tukar PIN'**
  String get liveOnlyChangePin;

  /// No description provided for @liveOnlyReportPdf.
  ///
  /// In ms, this message translates to:
  /// **'Muat turun PDF laporan'**
  String get liveOnlyReportPdf;

  /// No description provided for @liveOnlyCountPhoto.
  ///
  /// In ms, this message translates to:
  /// **'Lihat foto helaian kiraan'**
  String get liveOnlyCountPhoto;

  /// No description provided for @liveOnlyReportShared.
  ///
  /// In ms, this message translates to:
  /// **'Rekod perkongsian laporan'**
  String get liveOnlyReportShared;

  /// No description provided for @liveOnlyFinanceAudit.
  ///
  /// In ms, this message translates to:
  /// **'Sejarah audit kewangan'**
  String get liveOnlyFinanceAudit;

  /// No description provided for @hadisGradeNoteSahih.
  ///
  /// In ms, this message translates to:
  /// **'Darjat tertinggi'**
  String get hadisGradeNoteSahih;

  /// No description provided for @hadisGradeNoteHasan.
  ///
  /// In ms, this message translates to:
  /// **'Diterima sebagai hujah'**
  String get hadisGradeNoteHasan;

  /// No description provided for @hadisGradeNoteHasanLi.
  ///
  /// In ms, this message translates to:
  /// **'Hasan kerana sokongan riwayat lain'**
  String get hadisGradeNoteHasanLi;

  /// No description provided for @hadisGradeNoteDhaif.
  ///
  /// In ms, this message translates to:
  /// **'Lemah; tidak dipaparkan'**
  String get hadisGradeNoteDhaif;

  /// No description provided for @hadisGradeNoteMaudhu.
  ///
  /// In ms, this message translates to:
  /// **'Tidak sekali-kali dipaparkan'**
  String get hadisGradeNoteMaudhu;

  /// No description provided for @valWhatThemeName.
  ///
  /// In ms, this message translates to:
  /// **'nama tema (a-z, 0-9, tanda sempang, paling banyak 32 aksara)'**
  String get valWhatThemeName;

  /// No description provided for @valWhatReciter.
  ///
  /// In ms, this message translates to:
  /// **'nama folder qari'**
  String get valWhatReciter;

  /// No description provided for @valWhatCountry.
  ///
  /// In ms, this message translates to:
  /// **'kod negara dua huruf seperti MY'**
  String get valWhatCountry;

  /// No description provided for @valWhatTimezone.
  ///
  /// In ms, this message translates to:
  /// **'zon waktu seperti Asia/Kuala_Lumpur'**
  String get valWhatTimezone;

  /// No description provided for @valWhatZone.
  ///
  /// In ms, this message translates to:
  /// **'kod zon seperti SGR01'**
  String get valWhatZone;

  /// No description provided for @valWhatImageOrEmpty.
  ///
  /// In ms, this message translates to:
  /// **'id gambar atau kosong'**
  String get valWhatImageOrEmpty;

  /// No description provided for @valWhatFundOrEmpty.
  ///
  /// In ms, this message translates to:
  /// **'id tabung atau kosong'**
  String get valWhatFundOrEmpty;

  /// No description provided for @valWhatDateOrEmpty.
  ///
  /// In ms, this message translates to:
  /// **'tarikh YYYY-MM-DD atau kosong'**
  String get valWhatDateOrEmpty;

  /// No description provided for @kindDescPenceramah.
  ///
  /// In ms, this message translates to:
  /// **'Ustaz dan ustazah yang menyampaikan kuliah.'**
  String get kindDescPenceramah;

  /// No description provided for @kindDescKitab.
  ///
  /// In ms, this message translates to:
  /// **'Kitab yang dibaca dalam kuliah.'**
  String get kindDescKitab;

  /// No description provided for @kindDescKuliah.
  ///
  /// In ms, this message translates to:
  /// **'Jadual kuliah yang dipaparkan di TV.'**
  String get kindDescKuliah;

  /// No description provided for @kindDescTicker.
  ///
  /// In ms, this message translates to:
  /// **'Ayat pendek yang bergerak di bawah skrin.'**
  String get kindDescTicker;

  /// No description provided for @kindDescPoster.
  ///
  /// In ms, this message translates to:
  /// **'Gambar penuh skrin yang bergilir di TV.'**
  String get kindDescPoster;

  /// No description provided for @kindDescProgramKhas.
  ///
  /// In ms, this message translates to:
  /// **'Majlis dan program yang akan datang.'**
  String get kindDescProgramKhas;

  /// No description provided for @kindDescTakwim.
  ///
  /// In ms, this message translates to:
  /// **'Tarikh penting dalam kalendar surau.'**
  String get kindDescTakwim;

  /// No description provided for @kindDescWorldTime.
  ///
  /// In ms, this message translates to:
  /// **'Jam bandar lain yang dipaparkan di TV.'**
  String get kindDescWorldTime;

  /// No description provided for @kindDescPetugas.
  ///
  /// In ms, this message translates to:
  /// **'Imam, bilal dan AJK yang bertugas.'**
  String get kindDescPetugas;

  /// No description provided for @kindDescTugasan.
  ///
  /// In ms, this message translates to:
  /// **'Siapa bertugas pada hari mana.'**
  String get kindDescTugasan;

  /// No description provided for @kindDescZikir.
  ///
  /// In ms, this message translates to:
  /// **'Zikir selepas solat, dalam susunan bacaan.'**
  String get kindDescZikir;

  /// No description provided for @kindDescTilawahSlot.
  ///
  /// In ms, this message translates to:
  /// **'Bacaan Al-Quran yang dimainkan sebelum waktu solat.'**
  String get kindDescTilawahSlot;

  /// No description provided for @hadisGradeNoteSahihLi.
  ///
  /// In ms, this message translates to:
  /// **'Sahih kerana sokongan riwayat lain'**
  String get hadisGradeNoteSahihLi;

  /// No description provided for @trustRootMissing.
  ///
  /// In ms, this message translates to:
  /// **'Sijil akar tiada. Daftar semula'**
  String get trustRootMissing;

  /// No description provided for @trustRootInvalid.
  ///
  /// In ms, this message translates to:
  /// **'Sijil akar tidak sah'**
  String get trustRootInvalid;

  /// No description provided for @trustRootMismatch.
  ///
  /// In ms, this message translates to:
  /// **'Sijil akar tidak sepadan'**
  String get trustRootMismatch;

  /// No description provided for @trustCloudFailed.
  ///
  /// In ms, this message translates to:
  /// **'Sambungan selamat ke awan MAXCOM gagal.'**
  String get trustCloudFailed;

  /// No description provided for @trustBadQr.
  ///
  /// In ms, this message translates to:
  /// **'Kod QR pendaftaran tidak sah'**
  String get trustBadQr;

  /// No description provided for @trustRootFetch.
  ///
  /// In ms, this message translates to:
  /// **'Sijil akar tidak dapat diambil dari MAXCOM'**
  String get trustRootFetch;

  /// No description provided for @trustNoHttps.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini belum ada sijil HTTPS'**
  String get trustNoHttps;

  /// No description provided for @imageNotReadable.
  ///
  /// In ms, this message translates to:
  /// **'Fail ini bukan gambar yang boleh dibaca. Pilih fail JPEG, PNG atau WebP.'**
  String get imageNotReadable;

  /// No description provided for @errcWrongPin.
  ///
  /// In ms, this message translates to:
  /// **'PIN salah'**
  String get errcWrongPin;

  /// No description provided for @errcLocked.
  ///
  /// In ms, this message translates to:
  /// **'PIN dikunci. Cuba lagi dalam {minutes} minit.'**
  String errcLocked(int minutes);

  /// No description provided for @errcUnlockFailed.
  ///
  /// In ms, this message translates to:
  /// **'Buka kunci tidak berjaya. Cuba lagi.'**
  String get errcUnlockFailed;

  /// No description provided for @errcPinPolicy.
  ///
  /// In ms, this message translates to:
  /// **'PIN mestilah 6 digit dan tidak mudah diteka'**
  String get errcPinPolicy;

  /// No description provided for @errcPinExists.
  ///
  /// In ms, this message translates to:
  /// **'PIN sudah ditetapkan untuk pengguna ini'**
  String get errcPinExists;

  /// No description provided for @errcPinRequired.
  ///
  /// In ms, this message translates to:
  /// **'PIN diperlukan'**
  String get errcPinRequired;

  /// No description provided for @errcPinMissing.
  ///
  /// In ms, this message translates to:
  /// **'PIN belum ditetapkan'**
  String get errcPinMissing;

  /// No description provided for @errcAppLockOff.
  ///
  /// In ms, this message translates to:
  /// **'Kunci aplikasi tidak dihidupkan'**
  String get errcAppLockOff;

  /// No description provided for @errcSuspended.
  ///
  /// In ms, this message translates to:
  /// **'Surau ini digantung buat sementara'**
  String get errcSuspended;

  /// No description provided for @errcBadEnrolCode.
  ///
  /// In ms, this message translates to:
  /// **'Kod pendaftaran tidak sah atau sudah digunakan'**
  String get errcBadEnrolCode;

  /// No description provided for @errcOpsAppRequired.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan aplikasi MAXCOM Ops untuk akaun ini'**
  String get errcOpsAppRequired;

  /// No description provided for @errcOpsCliOnly.
  ///
  /// In ms, this message translates to:
  /// **'Pendaftaran ini dibuat melalui awan MAXCOM sahaja'**
  String get errcOpsCliOnly;

  /// No description provided for @errcNotOpsUser.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna ini tiada peranan MAXCOM Ops'**
  String get errcNotOpsUser;

  /// No description provided for @errcOpsDeviceLimit.
  ///
  /// In ms, this message translates to:
  /// **'Had pendaftaran MAXCOM Ops bagi pengguna ini telah dicapai'**
  String get errcOpsDeviceLimit;

  /// No description provided for @errcNotOpsDevice.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini bukan untuk MAXCOM Ops'**
  String get errcNotOpsDevice;

  /// No description provided for @errcBadRequest.
  ///
  /// In ms, this message translates to:
  /// **'Permintaan tidak sah'**
  String get errcBadRequest;

  /// No description provided for @errcBadName.
  ///
  /// In ms, this message translates to:
  /// **'Nama tidak sah'**
  String get errcBadName;

  /// No description provided for @errcBadRoles.
  ///
  /// In ms, this message translates to:
  /// **'Peranan tidak sah'**
  String get errcBadRoles;

  /// No description provided for @errcBadTtl.
  ///
  /// In ms, this message translates to:
  /// **'Tempoh kod tidak sah'**
  String get errcBadTtl;

  /// No description provided for @errcBadDevice.
  ///
  /// In ms, this message translates to:
  /// **'Peranti tidak sah'**
  String get errcBadDevice;

  /// No description provided for @errcBadChoice.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan tidak sah'**
  String get errcBadChoice;

  /// No description provided for @errcUserNotFound.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna tidak dijumpai'**
  String get errcUserNotFound;

  /// No description provided for @errcDeviceNotFound.
  ///
  /// In ms, this message translates to:
  /// **'Peranti tidak dijumpai'**
  String get errcDeviceNotFound;

  /// No description provided for @errcNotFound.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dijumpai'**
  String get errcNotFound;

  /// No description provided for @errcPairGone.
  ///
  /// In ms, this message translates to:
  /// **'Padanan skrin ini sudah tamat atau telah digunakan'**
  String get errcPairGone;

  /// No description provided for @errcBadPairCode.
  ///
  /// In ms, this message translates to:
  /// **'Kod padanan tidak betul'**
  String get errcBadPairCode;

  /// No description provided for @errcKuliahNotFound.
  ///
  /// In ms, this message translates to:
  /// **'Kuliah tidak ditemui'**
  String get errcKuliahNotFound;

  /// No description provided for @errcUploadNotFound.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik tidak ditemui'**
  String get errcUploadNotFound;

  /// No description provided for @errcLastAdmin.
  ///
  /// In ms, this message translates to:
  /// **'Mesti ada sekurang-kurangnya seorang Pentadbir yang aktif'**
  String get errcLastAdmin;

  /// No description provided for @errcLastSuperadmin.
  ///
  /// In ms, this message translates to:
  /// **'Mesti ada sekurang-kurangnya seorang Pentadbir MAXCOM yang aktif'**
  String get errcLastSuperadmin;

  /// No description provided for @errcLastAdminDevice.
  ///
  /// In ms, this message translates to:
  /// **'Daftarkan peranti Pentadbir lain dahulu'**
  String get errcLastAdminDevice;

  /// No description provided for @errcRefMismatch.
  ///
  /// In ms, this message translates to:
  /// **'ID pengguna tidak sepadan. Buka semula halaman pengguna dan cuba lagi'**
  String get errcRefMismatch;

  /// No description provided for @errcOwnAccount.
  ///
  /// In ms, this message translates to:
  /// **'Anda tidak boleh memadam akaun sendiri'**
  String get errcOwnAccount;

  /// No description provided for @errcPhoneRequired.
  ///
  /// In ms, this message translates to:
  /// **'Nombor telefon diperlukan'**
  String get errcPhoneRequired;

  /// No description provided for @errcBadPhone.
  ///
  /// In ms, this message translates to:
  /// **'Nombor telefon tidak sah'**
  String get errcBadPhone;

  /// No description provided for @errcPhoneTaken.
  ///
  /// In ms, this message translates to:
  /// **'Nombor telefon ini sudah digunakan oleh pengguna lain'**
  String get errcPhoneTaken;

  /// No description provided for @errcSuperadminCliOnly.
  ///
  /// In ms, this message translates to:
  /// **'Peranan ini hanya boleh diurus melalui CLI MAXCOM'**
  String get errcSuperadminCliOnly;

  /// No description provided for @errcSuperadminCloudOnly.
  ///
  /// In ms, this message translates to:
  /// **'Urus Pentadbir MAXCOM melalui awan MAXCOM'**
  String get errcSuperadminCloudOnly;

  /// No description provided for @errcSuperadminExists.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir MAXCOM sudah wujud'**
  String get errcSuperadminExists;

  /// No description provided for @errcBoxOnly.
  ///
  /// In ms, this message translates to:
  /// **'Kod peranti mesti dibuat di surau. Gunakan telefon Pentadbir Surau pada Wi-Fi surau.'**
  String get errcBoxOnly;

  /// No description provided for @errcNotEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Surau ini masih ada data dan tidak boleh dipadam'**
  String get errcNotEmpty;

  /// No description provided for @errcModuleOff.
  ///
  /// In ms, this message translates to:
  /// **'Modul ini tidak dihidupkan'**
  String get errcModuleOff;

  /// No description provided for @errcLiveBusy.
  ///
  /// In ms, this message translates to:
  /// **'Siaran langsung sedang berjalan. Cuba selepas siaran tamat.'**
  String get errcLiveBusy;

  /// No description provided for @errcControlUnsupported.
  ///
  /// In ms, this message translates to:
  /// **'Kamera ini tidak boleh dikawal dari MAXCOM, jadi kawalan tidak dapat dihidupkan.'**
  String get errcControlUnsupported;

  /// No description provided for @errcCameraActionNotSupported.
  ///
  /// In ms, this message translates to:
  /// **'Kamera ini tidak menyokong arahan itu.'**
  String get errcCameraActionNotSupported;

  /// No description provided for @errcNoCamera.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada kamera yang disimpan.'**
  String get errcNoCamera;

  /// No description provided for @errcBadAddress.
  ///
  /// In ms, this message translates to:
  /// **'Alamat kamera tidak sah'**
  String get errcBadAddress;

  /// No description provided for @errcUnknownVideo.
  ///
  /// In ms, this message translates to:
  /// **'Video itu bukan salah satu siaran surau ini'**
  String get errcUnknownVideo;

  /// No description provided for @ra4StopNotYet.
  ///
  /// In ms, this message translates to:
  /// **'Siaran belum berhenti. Cuba lagi.'**
  String get ra4StopNotYet;

  /// No description provided for @ra4StopRetry.
  ///
  /// In ms, this message translates to:
  /// **'Cuba lagi'**
  String get ra4StopRetry;

  /// No description provided for @ra4EndedByBox.
  ///
  /// In ms, this message translates to:
  /// **'Siaran ditamatkan oleh MAXCOM.'**
  String get ra4EndedByBox;

  /// No description provided for @ra4StillLive.
  ///
  /// In ms, this message translates to:
  /// **'Siaran masih berjalan. Buka Siaran langsung untuk menghentikannya.'**
  String get ra4StillLive;

  /// No description provided for @ra4CameraName.
  ///
  /// In ms, this message translates to:
  /// **'Kamera luaran'**
  String get ra4CameraName;

  /// No description provided for @ra4CameraStoppedByIpad.
  ///
  /// In ms, this message translates to:
  /// **'Kamera dihentikan oleh iPad. Buka semula skrin ini.'**
  String get ra4CameraStoppedByIpad;

  /// No description provided for @ra4CamNotRtsp.
  ///
  /// In ms, this message translates to:
  /// **'Alamat mesti bermula dengan rtsp://'**
  String get ra4CamNotRtsp;

  /// No description provided for @ra4CamNotIpv4.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan alamat IPv4 kamera di rangkaian surau (contoh 10.168.1.20), bukan nama.'**
  String get ra4CamNotIpv4;

  /// No description provided for @ra4CamNotPrivate.
  ///
  /// In ms, this message translates to:
  /// **'Alamat mesti dalam rangkaian persendirian (10.x.x.x, 172.16 hingga 172.31 atau 10.168.x.x).'**
  String get ra4CamNotPrivate;

  /// No description provided for @ra4CamIsBox.
  ///
  /// In ms, this message translates to:
  /// **'Alamat ini ialah MAXCOM sendiri. Masukkan alamat kamera.'**
  String get ra4CamIsBox;

  /// No description provided for @ra4CamBadPort.
  ///
  /// In ms, this message translates to:
  /// **'Port mesti nombor dari 1 hingga 65535.'**
  String get ra4CamBadPort;

  /// No description provided for @ra4CamBadLogin.
  ///
  /// In ms, this message translates to:
  /// **'Nama pengguna atau kata laluan dalam alamat ada aksara yang mesti dikodkan (tulis @ sebagai %40).'**
  String get ra4CamBadLogin;

  /// No description provided for @ra4CamBadPath.
  ///
  /// In ms, this message translates to:
  /// **'Laluan alamat ada aksara yang tidak dibenarkan (ruang, tanda petikan atau #).'**
  String get ra4CamBadPath;

  /// No description provided for @ra4CamTooLong.
  ///
  /// In ms, this message translates to:
  /// **'Alamat terlalu panjang (paling banyak 400 aksara).'**
  String get ra4CamTooLong;

  /// No description provided for @errcUnusable.
  ///
  /// In ms, this message translates to:
  /// **'Input bunyi ini tidak boleh digunakan'**
  String get errcUnusable;

  /// No description provided for @errcCameraError.
  ///
  /// In ms, this message translates to:
  /// **'Kamera tidak dapat diproses'**
  String get errcCameraError;

  /// No description provided for @errcCameraNotConfigured.
  ///
  /// In ms, this message translates to:
  /// **'Kamera belum ditetapkan'**
  String get errcCameraNotConfigured;

  /// No description provided for @errcUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Perkhidmatan tidak tersedia sekarang. Cuba lagi nanti.'**
  String get errcUnavailable;

  /// No description provided for @errcBadClaim.
  ///
  /// In ms, this message translates to:
  /// **'Pendaftaran MAXCOM tidak sah'**
  String get errcBadClaim;

  /// No description provided for @errcWorkerUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat menyemak pendaftaran sekarang. Cuba lagi.'**
  String get errcWorkerUnreachable;

  /// No description provided for @errcClaimPending.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu kelulusan MAXCOM'**
  String get errcClaimPending;

  /// No description provided for @errcBoxRevoked.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini telah dibatalkan oleh awan'**
  String get errcBoxRevoked;

  /// No description provided for @errcYoutubeQuota.
  ///
  /// In ms, this message translates to:
  /// **'Had harian YouTube telah dicapai. Cuba lagi esok.'**
  String get errcYoutubeQuota;

  /// No description provided for @errcYoutubeReauthorise.
  ///
  /// In ms, this message translates to:
  /// **'Log masuk YouTube perlu dibuat semula'**
  String get errcYoutubeReauthorise;

  /// No description provided for @errcYoutubeNotConfigured.
  ///
  /// In ms, this message translates to:
  /// **'YouTube belum disediakan'**
  String get errcYoutubeNotConfigured;

  /// No description provided for @errcYoutubeForbidden.
  ///
  /// In ms, this message translates to:
  /// **'YouTube menolak tindakan ini'**
  String get errcYoutubeForbidden;

  /// No description provided for @errcYoutubeNotFound.
  ///
  /// In ms, this message translates to:
  /// **'Video YouTube tidak ditemui'**
  String get errcYoutubeNotFound;

  /// No description provided for @errcYoutubeNetwork.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat menghubungi YouTube. Cuba lagi.'**
  String get errcYoutubeNetwork;

  /// No description provided for @errcYoutubeAtBox.
  ///
  /// In ms, this message translates to:
  /// **'Log masuk YouTube kini dibuat pada MAXCOM di surau. Kemas kini aplikasi dan cuba di Wi-Fi surau.'**
  String get errcYoutubeAtBox;

  /// No description provided for @errcCatchupOff.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik rakaman ke YouTube tidak dihidupkan'**
  String get errcCatchupOff;

  /// No description provided for @errcVideoMismatch.
  ///
  /// In ms, this message translates to:
  /// **'Video tidak sepadan dengan muat naik ini'**
  String get errcVideoMismatch;

  /// No description provided for @errcUploadExpired.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik ini sudah tamat tempoh'**
  String get errcUploadExpired;

  /// No description provided for @errcTooManyUploads.
  ///
  /// In ms, this message translates to:
  /// **'Terlalu banyak muat naik sedang berjalan'**
  String get errcTooManyUploads;

  /// No description provided for @errcUnknownLiveVideo.
  ///
  /// In ms, this message translates to:
  /// **'Siaran langsung itu tidak dikenali'**
  String get errcUnknownLiveVideo;

  /// No description provided for @errcThemeGone.
  ///
  /// In ms, this message translates to:
  /// **'Semakan sudah tamat tempoh. Semak fail sekali lagi.'**
  String get errcThemeGone;

  /// No description provided for @errcThemeInUse.
  ///
  /// In ms, this message translates to:
  /// **'Tema ini sedang digunakan. Pilih tema lain dahulu.'**
  String get errcThemeInUse;

  /// No description provided for @errcThemeBuiltIn.
  ///
  /// In ms, this message translates to:
  /// **'Tema terbina dalam MAXCOM tidak boleh dipadam'**
  String get errcThemeBuiltIn;

  /// No description provided for @errcImportLimitDay.
  ///
  /// In ms, this message translates to:
  /// **'Had fail harian untuk import jadual sudah dicapai. Cuba semula esok.'**
  String get errcImportLimitDay;

  /// No description provided for @errcImportLimitMonth.
  ///
  /// In ms, this message translates to:
  /// **'Had fail bulanan untuk import jadual sudah dicapai. Cuba semula bulan depan.'**
  String get errcImportLimitMonth;

  /// No description provided for @errcImportNotComplete.
  ///
  /// In ms, this message translates to:
  /// **'Bacaan jadual tidak selesai. Tekan Cuba lagi, atau pilih gambar yang lebih jelas dan menunjukkan seluruh jadual.'**
  String get errcImportNotComplete;

  /// No description provided for @errcImportReaderFailed.
  ///
  /// In ms, this message translates to:
  /// **'Bacaan jadual gagal. Cuba sebentar lagi. Jika masih gagal, pilih gambar lain.'**
  String get errcImportReaderFailed;

  /// No description provided for @errcImportReaderStopped.
  ///
  /// In ms, this message translates to:
  /// **'Bacaan jadual dihentikan sebelum siap. Cuba lagi.'**
  String get errcImportReaderStopped;

  /// No description provided for @errcImportReaderUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Perkhidmatan membaca jadual belum tersedia. Cuba lagi nanti atau tambah kuliah satu per satu.'**
  String get errcImportReaderUnavailable;

  /// No description provided for @errcImportReaderWaiting.
  ///
  /// In ms, this message translates to:
  /// **'Bacaan jadual terhenti kerana fail ini tidak dapat dibaca dengan jelas. Pilih gambar yang lebih jelas dan cuba lagi.'**
  String get errcImportReaderWaiting;

  /// No description provided for @errcServerBusy.
  ///
  /// In ms, this message translates to:
  /// **'Pelayan sedang sibuk. Cuba sebentar lagi.'**
  String get errcServerBusy;

  /// No description provided for @errcContentInUse.
  ///
  /// In ms, this message translates to:
  /// **'Masih digunakan oleh {count} kuliah yang akan datang'**
  String errcContentInUse(int count);

  /// No description provided for @errcAssetMissing.
  ///
  /// In ms, this message translates to:
  /// **'Gambar itu tidak lagi ada'**
  String get errcAssetMissing;

  /// No description provided for @errcHadisFull.
  ///
  /// In ms, this message translates to:
  /// **'Had hadis sudah dicapai'**
  String get errcHadisFull;

  /// No description provided for @errcEntryExists.
  ///
  /// In ms, this message translates to:
  /// **'Rekod ini sudah wujud'**
  String get errcEntryExists;

  /// No description provided for @errcUncertain.
  ///
  /// In ms, this message translates to:
  /// **'Semak sama ada tindakan itu sudah berlaku'**
  String get errcUncertain;

  /// No description provided for @liveOnlyThemeCheck.
  ///
  /// In ms, this message translates to:
  /// **'Semak fail tema'**
  String get liveOnlyThemeCheck;

  /// No description provided for @liveOnlyThemeInstall.
  ///
  /// In ms, this message translates to:
  /// **'Pasang tema'**
  String get liveOnlyThemeInstall;

  /// No description provided for @liveOnlyThemeDelete.
  ///
  /// In ms, this message translates to:
  /// **'Padam tema'**
  String get liveOnlyThemeDelete;

  /// No description provided for @liveOnlyRecoveryCode.
  ///
  /// In ms, this message translates to:
  /// **'Buat kod pemulihan'**
  String get liveOnlyRecoveryCode;

  /// No description provided for @liveOnlyLeave.
  ///
  /// In ms, this message translates to:
  /// **'Keluar dari surau'**
  String get liveOnlyLeave;

  /// No description provided for @liveOnlyLogout.
  ///
  /// In ms, this message translates to:
  /// **'Log keluar'**
  String get liveOnlyLogout;

  /// No description provided for @errcSurauNotFound.
  ///
  /// In ms, this message translates to:
  /// **'Surau tidak dijumpai'**
  String get errcSurauNotFound;

  /// No description provided for @errcSurauRequired.
  ///
  /// In ms, this message translates to:
  /// **'Surau belum dipilih'**
  String get errcSurauRequired;

  /// No description provided for @errcNotRegistered.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini belum mendaftar atau pendaftarannya sudah tamat'**
  String get errcNotRegistered;

  /// No description provided for @errcCodeMismatch.
  ///
  /// In ms, this message translates to:
  /// **'Kod tuntutan tidak sepadan dengan pendaftaran ini'**
  String get errcCodeMismatch;

  /// No description provided for @errcNoWorker.
  ///
  /// In ms, this message translates to:
  /// **'Perkhidmatan MAXCOM belum ditetapkan pada awan ini'**
  String get errcNoWorker;

  /// No description provided for @errcWorker.
  ///
  /// In ms, this message translates to:
  /// **'Perkhidmatan MAXCOM tidak dapat dihubungi atau menolak permintaan'**
  String get errcWorker;

  /// No description provided for @errcNotLinked.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini sudah dibatalkan'**
  String get errcNotLinked;

  /// No description provided for @errcBadBoxName.
  ///
  /// In ms, this message translates to:
  /// **'Nama MAXCOM mestilah 1 hingga 60 aksara'**
  String get errcBadBoxName;

  /// No description provided for @errcNotSupport.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna ini bukan pengguna Sokongan MAXCOM'**
  String get errcNotSupport;

  /// No description provided for @errcEsolatUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'e-Solat tidak dapat dihubungi sekarang. Cuba lagi.'**
  String get errcEsolatUnreachable;

  /// No description provided for @errcAlreadyLinked.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini sudah dipautkan atau diluluskan. Gunakan Batalkan, bukan Tolak.'**
  String get errcAlreadyLinked;

  /// No description provided for @errcEsolatNoRecord.
  ///
  /// In ms, this message translates to:
  /// **'e-Solat belum menerbitkan waktu solat {year} untuk zon {zone}. Cuba lagi nanti atau import fail CSV.'**
  String errcEsolatNoRecord(int year, String zone);

  /// No description provided for @errcCsvYearMismatch.
  ///
  /// In ms, this message translates to:
  /// **'Fail ini bukan untuk tahun {year} ({from} hingga {to})'**
  String errcCsvYearMismatch(int year, String from, String to);

  /// No description provided for @errcNoOfficialSource.
  ///
  /// In ms, this message translates to:
  /// **'Negara ini tiada sumber rasmi. Gunakan fail atau kiraan.'**
  String get errcNoOfficialSource;

  /// No description provided for @errcUndoBlocked.
  ///
  /// In ms, this message translates to:
  /// **'Import ini tidak boleh dibatalkan kerana hari {date} telah diganti atau dibetulkan pada {by}'**
  String errcUndoBlocked(String date, String by);

  /// No description provided for @ra2Month1.
  ///
  /// In ms, this message translates to:
  /// **'Januari'**
  String get ra2Month1;

  /// No description provided for @ra2Month2.
  ///
  /// In ms, this message translates to:
  /// **'Februari'**
  String get ra2Month2;

  /// No description provided for @ra2Month3.
  ///
  /// In ms, this message translates to:
  /// **'Mac'**
  String get ra2Month3;

  /// No description provided for @ra2Month4.
  ///
  /// In ms, this message translates to:
  /// **'April'**
  String get ra2Month4;

  /// No description provided for @ra2Month5.
  ///
  /// In ms, this message translates to:
  /// **'Mei'**
  String get ra2Month5;

  /// No description provided for @ra2Month6.
  ///
  /// In ms, this message translates to:
  /// **'Jun'**
  String get ra2Month6;

  /// No description provided for @ra2Month7.
  ///
  /// In ms, this message translates to:
  /// **'Julai'**
  String get ra2Month7;

  /// No description provided for @ra2Month8.
  ///
  /// In ms, this message translates to:
  /// **'Ogos'**
  String get ra2Month8;

  /// No description provided for @ra2Month9.
  ///
  /// In ms, this message translates to:
  /// **'September'**
  String get ra2Month9;

  /// No description provided for @ra2Month10.
  ///
  /// In ms, this message translates to:
  /// **'Oktober'**
  String get ra2Month10;

  /// No description provided for @ra2Month11.
  ///
  /// In ms, this message translates to:
  /// **'November'**
  String get ra2Month11;

  /// No description provided for @ra2Month12.
  ///
  /// In ms, this message translates to:
  /// **'Disember'**
  String get ra2Month12;

  /// No description provided for @ra2MonthShort1.
  ///
  /// In ms, this message translates to:
  /// **'Jan'**
  String get ra2MonthShort1;

  /// No description provided for @ra2MonthShort2.
  ///
  /// In ms, this message translates to:
  /// **'Feb'**
  String get ra2MonthShort2;

  /// No description provided for @ra2MonthShort3.
  ///
  /// In ms, this message translates to:
  /// **'Mac'**
  String get ra2MonthShort3;

  /// No description provided for @ra2MonthShort4.
  ///
  /// In ms, this message translates to:
  /// **'Apr'**
  String get ra2MonthShort4;

  /// No description provided for @ra2MonthShort5.
  ///
  /// In ms, this message translates to:
  /// **'Mei'**
  String get ra2MonthShort5;

  /// No description provided for @ra2MonthShort6.
  ///
  /// In ms, this message translates to:
  /// **'Jun'**
  String get ra2MonthShort6;

  /// No description provided for @ra2MonthShort7.
  ///
  /// In ms, this message translates to:
  /// **'Jul'**
  String get ra2MonthShort7;

  /// No description provided for @ra2MonthShort8.
  ///
  /// In ms, this message translates to:
  /// **'Ogos'**
  String get ra2MonthShort8;

  /// No description provided for @ra2MonthShort9.
  ///
  /// In ms, this message translates to:
  /// **'Sep'**
  String get ra2MonthShort9;

  /// No description provided for @ra2MonthShort10.
  ///
  /// In ms, this message translates to:
  /// **'Okt'**
  String get ra2MonthShort10;

  /// No description provided for @ra2MonthShort11.
  ///
  /// In ms, this message translates to:
  /// **'Nov'**
  String get ra2MonthShort11;

  /// No description provided for @ra2MonthShort12.
  ///
  /// In ms, this message translates to:
  /// **'Dis'**
  String get ra2MonthShort12;

  /// No description provided for @ra2Weekday1.
  ///
  /// In ms, this message translates to:
  /// **'Isnin'**
  String get ra2Weekday1;

  /// No description provided for @ra2Weekday2.
  ///
  /// In ms, this message translates to:
  /// **'Selasa'**
  String get ra2Weekday2;

  /// No description provided for @ra2Weekday3.
  ///
  /// In ms, this message translates to:
  /// **'Rabu'**
  String get ra2Weekday3;

  /// No description provided for @ra2Weekday4.
  ///
  /// In ms, this message translates to:
  /// **'Khamis'**
  String get ra2Weekday4;

  /// No description provided for @ra2Weekday5.
  ///
  /// In ms, this message translates to:
  /// **'Jumaat'**
  String get ra2Weekday5;

  /// No description provided for @ra2Weekday6.
  ///
  /// In ms, this message translates to:
  /// **'Sabtu'**
  String get ra2Weekday6;

  /// No description provided for @ra2Weekday7.
  ///
  /// In ms, this message translates to:
  /// **'Ahad'**
  String get ra2Weekday7;

  /// No description provided for @ra2WeekdayShort1.
  ///
  /// In ms, this message translates to:
  /// **'Isn'**
  String get ra2WeekdayShort1;

  /// No description provided for @ra2WeekdayShort2.
  ///
  /// In ms, this message translates to:
  /// **'Sel'**
  String get ra2WeekdayShort2;

  /// No description provided for @ra2WeekdayShort3.
  ///
  /// In ms, this message translates to:
  /// **'Rab'**
  String get ra2WeekdayShort3;

  /// No description provided for @ra2WeekdayShort4.
  ///
  /// In ms, this message translates to:
  /// **'Kha'**
  String get ra2WeekdayShort4;

  /// No description provided for @ra2WeekdayShort5.
  ///
  /// In ms, this message translates to:
  /// **'Jum'**
  String get ra2WeekdayShort5;

  /// No description provided for @ra2WeekdayShort6.
  ///
  /// In ms, this message translates to:
  /// **'Sab'**
  String get ra2WeekdayShort6;

  /// No description provided for @ra2WeekdayShort7.
  ///
  /// In ms, this message translates to:
  /// **'Ahd'**
  String get ra2WeekdayShort7;

  /// No description provided for @ra2PrayerImsak.
  ///
  /// In ms, this message translates to:
  /// **'Imsak'**
  String get ra2PrayerImsak;

  /// No description provided for @ra2PrayerSubuh.
  ///
  /// In ms, this message translates to:
  /// **'Subuh'**
  String get ra2PrayerSubuh;

  /// No description provided for @ra2PrayerSyuruk.
  ///
  /// In ms, this message translates to:
  /// **'Syuruk'**
  String get ra2PrayerSyuruk;

  /// No description provided for @ra2PrayerZohor.
  ///
  /// In ms, this message translates to:
  /// **'Zohor'**
  String get ra2PrayerZohor;

  /// No description provided for @ra2PrayerAsar.
  ///
  /// In ms, this message translates to:
  /// **'Asar'**
  String get ra2PrayerAsar;

  /// No description provided for @ra2PrayerMaghrib.
  ///
  /// In ms, this message translates to:
  /// **'Maghrib'**
  String get ra2PrayerMaghrib;

  /// No description provided for @ra2PrayerIsyak.
  ///
  /// In ms, this message translates to:
  /// **'Isyak'**
  String get ra2PrayerIsyak;

  /// No description provided for @ra2PrayerDhuha.
  ///
  /// In ms, this message translates to:
  /// **'Dhuha'**
  String get ra2PrayerDhuha;

  /// No description provided for @ra2MethodMwl.
  ///
  /// In ms, this message translates to:
  /// **'Liga Dunia Islam'**
  String get ra2MethodMwl;

  /// No description provided for @ra2MethodEgyptian.
  ///
  /// In ms, this message translates to:
  /// **'Mesir'**
  String get ra2MethodEgyptian;

  /// No description provided for @ra2MethodKarachi.
  ///
  /// In ms, this message translates to:
  /// **'Karachi'**
  String get ra2MethodKarachi;

  /// No description provided for @ra2MethodUmmAlQura.
  ///
  /// In ms, this message translates to:
  /// **'Umm al-Qura'**
  String get ra2MethodUmmAlQura;

  /// No description provided for @ra2MethodDubai.
  ///
  /// In ms, this message translates to:
  /// **'Dubai'**
  String get ra2MethodDubai;

  /// No description provided for @ra2MethodQatar.
  ///
  /// In ms, this message translates to:
  /// **'Qatar'**
  String get ra2MethodQatar;

  /// No description provided for @ra2MethodKuwait.
  ///
  /// In ms, this message translates to:
  /// **'Kuwait'**
  String get ra2MethodKuwait;

  /// No description provided for @ra2MethodMoonsighting.
  ///
  /// In ms, this message translates to:
  /// **'Jawatankuasa Moonsighting'**
  String get ra2MethodMoonsighting;

  /// No description provided for @ra2MethodSingapore.
  ///
  /// In ms, this message translates to:
  /// **'Singapura'**
  String get ra2MethodSingapore;

  /// No description provided for @ra2MethodTehran.
  ///
  /// In ms, this message translates to:
  /// **'Tehran'**
  String get ra2MethodTehran;

  /// No description provided for @ra2MethodTurkey.
  ///
  /// In ms, this message translates to:
  /// **'Turki (Diyanet)'**
  String get ra2MethodTurkey;

  /// No description provided for @ra2MethodNorthAmerica.
  ///
  /// In ms, this message translates to:
  /// **'Amerika Utara (ISNA)'**
  String get ra2MethodNorthAmerica;

  /// No description provided for @ra2MethodJakim.
  ///
  /// In ms, this message translates to:
  /// **'JAKIM 18/18'**
  String get ra2MethodJakim;

  /// No description provided for @ra2MethodKemenag.
  ///
  /// In ms, this message translates to:
  /// **'Kemenag Indonesia 20/18'**
  String get ra2MethodKemenag;

  /// No description provided for @ra2MethodUoif.
  ///
  /// In ms, this message translates to:
  /// **'UOIF Perancis 12/12'**
  String get ra2MethodUoif;

  /// No description provided for @ra2MethodMorocco.
  ///
  /// In ms, this message translates to:
  /// **'Maghribi 19/17'**
  String get ra2MethodMorocco;

  /// No description provided for @ra2MethodAlgeria.
  ///
  /// In ms, this message translates to:
  /// **'Algeria 18/17'**
  String get ra2MethodAlgeria;

  /// No description provided for @ra2MethodRussia.
  ///
  /// In ms, this message translates to:
  /// **'Rusia 16/15'**
  String get ra2MethodRussia;

  /// No description provided for @ra2WarnNoDataToday.
  ///
  /// In ms, this message translates to:
  /// **'Tiada data waktu solat untuk hari ini'**
  String get ra2WarnNoDataToday;

  /// No description provided for @ra2WarnNotLocated.
  ///
  /// In ms, this message translates to:
  /// **'Lokasi surau belum ditetapkan; waktu solat tidak dapat dikira'**
  String get ra2WarnNotLocated;

  /// No description provided for @ra2WarnEmergencyToday.
  ///
  /// In ms, this message translates to:
  /// **'Hari ini menggunakan kiraan sementara'**
  String get ra2WarnEmergencyToday;

  /// No description provided for @ra2WarnZoneNoDataFetch.
  ///
  /// In ms, this message translates to:
  /// **'Tiada data untuk zon ini; MAXCOM akan memuat turun'**
  String get ra2WarnZoneNoDataFetch;

  /// No description provided for @ra2WarnZoneNoDataManual.
  ///
  /// In ms, this message translates to:
  /// **'Tiada data untuk zon ini; muat naik data atau hidupkan muat turun automatik'**
  String get ra2WarnZoneNoDataManual;

  /// No description provided for @ra2FieldDate.
  ///
  /// In ms, this message translates to:
  /// **'Tarikh'**
  String get ra2FieldDate;

  /// No description provided for @ra2RowMissingColumn.
  ///
  /// In ms, this message translates to:
  /// **'Lajur {field} tiada'**
  String ra2RowMissingColumn(String field);

  /// No description provided for @ra2RowMasjidOnly.
  ///
  /// In ms, this message translates to:
  /// **'Lajur {field} untuk masjid sahaja'**
  String ra2RowMasjidOnly(String field);

  /// No description provided for @ra2RowEmpty.
  ///
  /// In ms, this message translates to:
  /// **'{field} kosong'**
  String ra2RowEmpty(String field);

  /// No description provided for @ra2RowInvalid.
  ///
  /// In ms, this message translates to:
  /// **'{field} tidak sah'**
  String ra2RowInvalid(String field);

  /// No description provided for @ra2RowOutOfRange.
  ///
  /// In ms, this message translates to:
  /// **'{field} di luar had'**
  String ra2RowOutOfRange(String field);

  /// No description provided for @ra2RowDuplicate.
  ///
  /// In ms, this message translates to:
  /// **'Tarikh berulang'**
  String get ra2RowDuplicate;

  /// No description provided for @ra2RowBeforeMidnight.
  ///
  /// In ms, this message translates to:
  /// **'Imsak yang dikira jatuh sebelum tengah malam'**
  String get ra2RowBeforeMidnight;

  /// No description provided for @ra2RowOrder.
  ///
  /// In ms, this message translates to:
  /// **'Waktu tidak mengikut turutan'**
  String get ra2RowOrder;

  /// No description provided for @ra2RowNoRows.
  ///
  /// In ms, this message translates to:
  /// **'Tiada baris waktu solat dalam fail'**
  String get ra2RowNoRows;

  /// No description provided for @ra2RowTooMany.
  ///
  /// In ms, this message translates to:
  /// **'Terlalu banyak baris dalam fail'**
  String get ra2RowTooMany;

  /// No description provided for @ra2RowGap.
  ///
  /// In ms, this message translates to:
  /// **'Ada tarikh yang tertinggal sebelum baris ini'**
  String get ra2RowGap;

  /// No description provided for @ra2CsvRecorded.
  ///
  /// In ms, this message translates to:
  /// **'Dicatat dalam Rekod import; boleh dibatalkan di sana.'**
  String get ra2CsvRecorded;

  /// No description provided for @ra2NoOfficialCard.
  ///
  /// In ms, this message translates to:
  /// **'Negara ini tiada sumber rasmi. Muat naik fail atau gunakan kiraan.'**
  String get ra2NoOfficialCard;

  /// No description provided for @valRange.
  ///
  /// In ms, this message translates to:
  /// **'{min} hingga {max}'**
  String valRange(int min, int max);

  /// No description provided for @contentRefDeleted.
  ///
  /// In ms, this message translates to:
  /// **'{what} dipadam'**
  String contentRefDeleted(String what);

  /// No description provided for @contentInUseDates.
  ///
  /// In ms, this message translates to:
  /// **'Tarikh: {dates}'**
  String contentInUseDates(String dates);

  /// No description provided for @errcAlreadyVoided.
  ///
  /// In ms, this message translates to:
  /// **'Catatan ini sudah dibatalkan'**
  String get errcAlreadyVoided;

  /// No description provided for @errcOpeningExists.
  ///
  /// In ms, this message translates to:
  /// **'Baki pembukaan tabung ini sudah ada'**
  String get errcOpeningExists;

  /// No description provided for @errcOpeningFundFixed.
  ///
  /// In ms, this message translates to:
  /// **'Baki pembukaan tidak boleh dipindahkan ke tabung lain'**
  String get errcOpeningFundFixed;

  /// No description provided for @ra3MonthNames.
  ///
  /// In ms, this message translates to:
  /// **'Januari|Februari|Mac|April|Mei|Jun|Julai|Ogos|September|Oktober|November|Disember'**
  String get ra3MonthNames;

  /// No description provided for @ra3LateEntries.
  ///
  /// In ms, this message translates to:
  /// **'{n} rekod masuk selepas bulan ini ditutup'**
  String ra3LateEntries(int n);

  /// No description provided for @ra3AskAdminClose.
  ///
  /// In ms, this message translates to:
  /// **'Minta Pentadbir menutup bulan ini'**
  String get ra3AskAdminClose;

  /// No description provided for @ra3LateEntriesShow.
  ///
  /// In ms, this message translates to:
  /// **'Lihat rekod'**
  String get ra3LateEntriesShow;

  /// No description provided for @ra5CodeUnknown.
  ///
  /// In ms, this message translates to:
  /// **'Kod tidak dikenali'**
  String get ra5CodeUnknown;

  /// No description provided for @ra5CodeUnknownBody.
  ///
  /// In ms, this message translates to:
  /// **'Semak kod yang ditaip, atau minta Pentadbir menjana kod baharu.'**
  String get ra5CodeUnknownBody;

  /// No description provided for @ra5CodeInvalid.
  ///
  /// In ms, this message translates to:
  /// **'Ini bukan kod pendaftaran MAXCOM. Imbas semula kod QR atau tampal seluruh teksnya.'**
  String get ra5CodeInvalid;

  /// No description provided for @ra5UnlockTooMany.
  ///
  /// In ms, this message translates to:
  /// **'Terlalu banyak percubaan. Cuba lagi dalam {minutes} minit'**
  String ra5UnlockTooMany(int minutes);

  /// No description provided for @ra5OfflineClosed.
  ///
  /// In ms, this message translates to:
  /// **'Kunci luar talian ditutup. Sambung ke MAXCOM untuk membuka.'**
  String get ra5OfflineClosed;

  /// No description provided for @ra5RoleSupport.
  ///
  /// In ms, this message translates to:
  /// **'Sokongan MAXCOM'**
  String get ra5RoleSupport;

  /// No description provided for @ra5ListSeparator.
  ///
  /// In ms, this message translates to:
  /// **', '**
  String get ra5ListSeparator;

  /// No description provided for @ra5SealCheckFailed.
  ///
  /// In ms, this message translates to:
  /// **'PIN tidak dapat disemak sekarang. Sambung ke MAXCOM dan cuba lagi.'**
  String get ra5SealCheckFailed;

  /// No description provided for @ra5LeaveHint.
  ///
  /// In ms, this message translates to:
  /// **'Keluar dari surau ialah satu-satunya cara memadam peranti ini. Pentadbir terakhir mesti mendaftar peranti Pentadbir lain dahulu.'**
  String get ra5LeaveHint;

  /// No description provided for @ra6SyncErrorChip.
  ///
  /// In ms, this message translates to:
  /// **'Ralat penyelarasan'**
  String get ra6SyncErrorChip;

  /// No description provided for @ra6SyncErrorShort.
  ///
  /// In ms, this message translates to:
  /// **'Ralat'**
  String get ra6SyncErrorShort;

  /// No description provided for @ra6RefusedMonthClosed.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak: bulan sudah ditutup'**
  String get ra6RefusedMonthClosed;

  /// No description provided for @ra6RefusedFundArchived.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak: tabung telah diarkibkan'**
  String get ra6RefusedFundArchived;

  /// No description provided for @ra6RefusedAlreadyVoided.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak: catatan sudah dibatalkan'**
  String get ra6RefusedAlreadyVoided;

  /// No description provided for @ra6RefusedOpeningExists.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak: baki pembukaan sudah ada'**
  String get ra6RefusedOpeningExists;

  /// No description provided for @ra6RefusedBlobMissing.
  ///
  /// In ms, this message translates to:
  /// **'Gambar tidak lagi ada pada peranti ini'**
  String get ra6RefusedBlobMissing;

  /// No description provided for @ra6RefusedUserInactive.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak: pengguna tidak aktif'**
  String get ra6RefusedUserInactive;

  /// No description provided for @ra6RefusedLastAdmin.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak: mesti ada sekurang-kurangnya seorang Pentadbir'**
  String get ra6RefusedLastAdmin;

  /// No description provided for @ra6Rejected.
  ///
  /// In ms, this message translates to:
  /// **'Ditolak'**
  String get ra6Rejected;

  /// No description provided for @ra6CopyDetails.
  ///
  /// In ms, this message translates to:
  /// **'Salin butiran'**
  String get ra6CopyDetails;

  /// No description provided for @ra6DetailsCopied.
  ///
  /// In ms, this message translates to:
  /// **'Butiran disalin'**
  String get ra6DetailsCopied;

  /// No description provided for @ra6ConflictPartial.
  ///
  /// In ms, this message translates to:
  /// **'Sebahagian tetapan tidak disimpan kerana ada perubahan yang lebih baharu: {names}'**
  String ra6ConflictPartial(String names);

  /// No description provided for @ra6ConflictEntityFinance.
  ///
  /// In ms, this message translates to:
  /// **'Catatan kewangan'**
  String get ra6ConflictEntityFinance;

  /// No description provided for @ra6SettingsSavedQueued.
  ///
  /// In ms, this message translates to:
  /// **'Disimpan di peranti ini, menunggu penyelarasan'**
  String get ra6SettingsSavedQueued;

  /// No description provided for @ra6AppLockNeedsBox.
  ///
  /// In ms, this message translates to:
  /// **'Perlu sambungan ke MAXCOM'**
  String get ra6AppLockNeedsBox;

  /// No description provided for @ra6RangeTo.
  ///
  /// In ms, this message translates to:
  /// **'{min} hingga {max}'**
  String ra6RangeTo(String min, String max);

  /// No description provided for @ra6FeatureNeeds.
  ///
  /// In ms, this message translates to:
  /// **'{name} perlu dihidupkan dahulu'**
  String ra6FeatureNeeds(String name);

  /// No description provided for @ra6TplLabel.
  ///
  /// In ms, this message translates to:
  /// **'Label kuliah'**
  String get ra6TplLabel;

  /// No description provided for @ra6TplSpeaker.
  ///
  /// In ms, this message translates to:
  /// **'Penceramah'**
  String get ra6TplSpeaker;

  /// No description provided for @ra6TplTopic.
  ///
  /// In ms, this message translates to:
  /// **'Topik'**
  String get ra6TplTopic;

  /// No description provided for @ra6TplBook.
  ///
  /// In ms, this message translates to:
  /// **'Kitab'**
  String get ra6TplBook;

  /// No description provided for @ra6TplSurau.
  ///
  /// In ms, this message translates to:
  /// **'Nama surau'**
  String get ra6TplSurau;

  /// No description provided for @ra6TplDate.
  ///
  /// In ms, this message translates to:
  /// **'Tarikh'**
  String get ra6TplDate;

  /// No description provided for @ra6TplTime.
  ///
  /// In ms, this message translates to:
  /// **'Masa'**
  String get ra6TplTime;

  /// No description provided for @ra6LiveBadge.
  ///
  /// In ms, this message translates to:
  /// **'LANGSUNG'**
  String get ra6LiveBadge;

  /// No description provided for @ra6LinkCloudError.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM: ralat penyelarasan'**
  String get ra6LinkCloudError;

  /// No description provided for @ra6LinkBoxError.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM di surau: ralat'**
  String get ra6LinkBoxError;

  /// No description provided for @liveNoticeShare.
  ///
  /// In ms, this message translates to:
  /// **'Kongsi pautan'**
  String get liveNoticeShare;

  /// No description provided for @liveNoticeTitle.
  ///
  /// In ms, this message translates to:
  /// **'Makluman siaran langsung'**
  String get liveNoticeTitle;

  /// No description provided for @liveNoticeEditHint.
  ///
  /// In ms, this message translates to:
  /// **'Semak dan ubah teks sebelum dikongsi.'**
  String get liveNoticeEditHint;

  /// No description provided for @liveNoticeToOne.
  ///
  /// In ms, this message translates to:
  /// **'Hantar kepada seorang'**
  String get liveNoticeToOne;

  /// No description provided for @liveNoticeReset.
  ///
  /// In ms, this message translates to:
  /// **'Kembalikan teks asal'**
  String get liveNoticeReset;

  /// No description provided for @liveNoticePickTitle.
  ///
  /// In ms, this message translates to:
  /// **'Hantar kepada siapa?'**
  String get liveNoticePickTitle;

  /// No description provided for @liveNoticePickSearch.
  ///
  /// In ms, this message translates to:
  /// **'Cari nama'**
  String get liveNoticePickSearch;

  /// No description provided for @liveNoticePickEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Tiada pengguna dijumpai.'**
  String get liveNoticePickEmpty;

  /// No description provided for @liveNoticeStarted.
  ///
  /// In ms, this message translates to:
  /// **'Siaran sedang berlangsung.'**
  String get liveNoticeStarted;

  /// No description provided for @liveNoticeShareGo.
  ///
  /// In ms, this message translates to:
  /// **'Kongsi'**
  String get liveNoticeShareGo;

  /// No description provided for @liveNoticeCardBadge.
  ///
  /// In ms, this message translates to:
  /// **'LIVE'**
  String get liveNoticeCardBadge;

  /// No description provided for @liveNoticePictureFailed.
  ///
  /// In ms, this message translates to:
  /// **'Gambar tidak dapat disediakan. Teks sahaja dikongsi.'**
  String get liveNoticePictureFailed;

  /// No description provided for @liveNoticeCopiedCaption.
  ///
  /// In ms, this message translates to:
  /// **'Teks disalin, tampal sebagai kapsyen jika teks tidak muncul'**
  String get liveNoticeCopiedCaption;

  /// No description provided for @liveNoticeQrHint.
  ///
  /// In ms, this message translates to:
  /// **'Imbas dengan kamera telefon. WhatsApp akan dibuka dengan mesej ini.'**
  String get liveNoticeQrHint;

  /// No description provided for @liveNoticeEditDone.
  ///
  /// In ms, this message translates to:
  /// **'Siap'**
  String get liveNoticeEditDone;

  /// No description provided for @liveNoticeEditText.
  ///
  /// In ms, this message translates to:
  /// **'Ubah teks'**
  String get liveNoticeEditText;

  /// No description provided for @liveNoticeNoPicture.
  ///
  /// In ms, this message translates to:
  /// **'Tanpa gambar'**
  String get liveNoticeNoPicture;

  /// No description provided for @liveNoticeMore.
  ///
  /// In ms, this message translates to:
  /// **'Lagi'**
  String get liveNoticeMore;

  /// No description provided for @liveNoticeToSelf.
  ///
  /// In ms, this message translates to:
  /// **'Hantar kepada diri sendiri'**
  String get liveNoticeToSelf;

  /// No description provided for @liveNoticeCopy.
  ///
  /// In ms, this message translates to:
  /// **'Salin teks'**
  String get liveNoticeCopy;

  /// No description provided for @liveNoticeFromPhone.
  ///
  /// In ms, this message translates to:
  /// **'Hantar dari telefon'**
  String get liveNoticeFromPhone;

  /// No description provided for @liveNoticeWhatsApp.
  ///
  /// In ms, this message translates to:
  /// **'Kongsi ke WhatsApp'**
  String get liveNoticeWhatsApp;

  /// No description provided for @liveNoticeCopied.
  ///
  /// In ms, this message translates to:
  /// **'Teks disalin. Tampalkan di WhatsApp.'**
  String get liveNoticeCopied;

  /// No description provided for @liveNoticeShareFailed.
  ///
  /// In ms, this message translates to:
  /// **'Teks tidak dapat dikongsi.'**
  String get liveNoticeShareFailed;

  /// No description provided for @liveNoticeEditedBy.
  ///
  /// In ms, this message translates to:
  /// **'Diubah oleh {name}, {time}'**
  String liveNoticeEditedBy(String name, String time);

  /// No description provided for @liveNoticeChangedMeanwhile.
  ///
  /// In ms, this message translates to:
  /// **'Teks telah diubah oleh orang lain. Teks terkini ditunjukkan, semak sebelum dikongsi.'**
  String get liveNoticeChangedMeanwhile;

  /// No description provided for @waOpensTo.
  ///
  /// In ms, this message translates to:
  /// **'WhatsApp dibuka terus ke {number}'**
  String waOpensTo(String number);

  /// No description provided for @liveNoticeOpenGo.
  ///
  /// In ms, this message translates to:
  /// **'Buka WhatsApp'**
  String get liveNoticeOpenGo;

  /// No description provided for @liveNoticeWhatsAppFailed.
  ///
  /// In ms, this message translates to:
  /// **'WhatsApp tidak dapat dibuka.'**
  String get liveNoticeWhatsAppFailed;

  /// No description provided for @peopleNeedsUpdate.
  ///
  /// In ms, this message translates to:
  /// **'Kemas kini MAX Kiosk Server untuk fungsi ini'**
  String get peopleNeedsUpdate;

  /// No description provided for @peopleFlagsBoxOnly.
  ///
  /// In ms, this message translates to:
  /// **'Status aktif ditunjukkan apabila anda di Wi-Fi surau.'**
  String get peopleFlagsBoxOnly;

  /// No description provided for @peopleNeedsAction.
  ///
  /// In ms, this message translates to:
  /// **'Perlu tindakan'**
  String get peopleNeedsAction;

  /// No description provided for @peopleNoAdminPhone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada Pentadbir mempunyai telefon yang aktif. Daftarkan telefon Pentadbir.'**
  String get peopleNoAdminPhone;

  /// No description provided for @peopleActiveToday.
  ///
  /// In ms, this message translates to:
  /// **'aktif hari ini'**
  String get peopleActiveToday;

  /// No description provided for @peopleActiveYesterday.
  ///
  /// In ms, this message translates to:
  /// **'aktif semalam'**
  String get peopleActiveYesterday;

  /// No description provided for @peopleActiveDaysAgo.
  ///
  /// In ms, this message translates to:
  /// **'aktif {n} hari lalu'**
  String peopleActiveDaysAgo(int n);

  /// No description provided for @peopleUnusedDays.
  ///
  /// In ms, this message translates to:
  /// **'tidak digunakan {n} hari'**
  String peopleUnusedDays(int n);

  /// No description provided for @peopleInactiveBadge.
  ///
  /// In ms, this message translates to:
  /// **'Tidak aktif'**
  String get peopleInactiveBadge;

  /// No description provided for @usersAllActive.
  ///
  /// In ms, this message translates to:
  /// **'Semua pengguna aktif ({n})'**
  String usersAllActive(int n);

  /// No description provided for @usersDeviceCount.
  ///
  /// In ms, this message translates to:
  /// **'{n, plural, =0{Belum ada peranti} other{{n} peranti}}'**
  String usersDeviceCount(int n);

  /// No description provided for @usersNoDeviceYet.
  ///
  /// In ms, this message translates to:
  /// **'Ditambah {n} hari lalu, belum mendaftar telefon'**
  String usersNoDeviceYet(int n);

  /// No description provided for @usersQrButton.
  ///
  /// In ms, this message translates to:
  /// **'Kod QR'**
  String get usersQrButton;

  /// No description provided for @usersUnlock.
  ///
  /// In ms, this message translates to:
  /// **'Buka kunci'**
  String get usersUnlock;

  /// No description provided for @usersUnlocked.
  ///
  /// In ms, this message translates to:
  /// **'PIN {name} dibuka. PIN tidak berubah.'**
  String usersUnlocked(String name);

  /// No description provided for @usersLockedUntil.
  ///
  /// In ms, this message translates to:
  /// **'PIN dikunci sehingga {time}. Kunci tamat sendiri, atau buka sekarang.'**
  String usersLockedUntil(String time);

  /// No description provided for @usersSuggestDeactivate.
  ///
  /// In ms, this message translates to:
  /// **'{name} tidak menggunakan aplikasi lebih daripada 90 hari. Nyahaktifkan?'**
  String usersSuggestDeactivate(String name);

  /// No description provided for @usersDeactivatedFold.
  ///
  /// In ms, this message translates to:
  /// **'Dinyahaktifkan ({n})'**
  String usersDeactivatedFold(int n);

  /// No description provided for @usersDeactivatedHint.
  ///
  /// In ms, this message translates to:
  /// **'Tidak boleh membuka kunci. Nama kekal dalam rekod lama.'**
  String get usersDeactivatedHint;

  /// No description provided for @usersDeactivatedOn.
  ///
  /// In ms, this message translates to:
  /// **'Dinyahaktifkan {date}'**
  String usersDeactivatedOn(String date);

  /// No description provided for @usersAutoDeleteIn.
  ///
  /// In ms, this message translates to:
  /// **'{n, plural, =0{Dipadam automatik hari ini} =1{Dipadam automatik dalam 1 hari} other{Dipadam automatik dalam {n} hari}}'**
  String usersAutoDeleteIn(int n);

  /// No description provided for @usersActivate.
  ///
  /// In ms, this message translates to:
  /// **'Aktifkan semula'**
  String get usersActivate;

  /// No description provided for @usersActivated.
  ///
  /// In ms, this message translates to:
  /// **'{name} diaktifkan semula. Daftar telefon dengan kod QR baharu.'**
  String usersActivated(String name);

  /// No description provided for @usersRecoveryFold.
  ///
  /// In ms, this message translates to:
  /// **'Kod pemulihan'**
  String get usersRecoveryFold;

  /// No description provided for @usersRecoveryHint.
  ///
  /// In ms, this message translates to:
  /// **'Untuk masuk semula jika semua telefon Pentadbir hilang'**
  String get usersRecoveryHint;

  /// No description provided for @usersRolesFold.
  ///
  /// In ms, this message translates to:
  /// **'Apa yang boleh dilakukan setiap peranan'**
  String get usersRolesFold;

  /// No description provided for @usersHintDismiss.
  ///
  /// In ms, this message translates to:
  /// **'Tutup'**
  String get usersHintDismiss;

  /// No description provided for @userRename.
  ///
  /// In ms, this message translates to:
  /// **'Tukar nama'**
  String get userRename;

  /// No description provided for @userRenameTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tukar nama'**
  String get userRenameTitle;

  /// No description provided for @userRenameBody.
  ///
  /// In ms, this message translates to:
  /// **'Nama baharu dipakai mulai sekarang di aplikasi dan senarai.'**
  String get userRenameBody;

  /// No description provided for @userRenameHistory.
  ///
  /// In ms, this message translates to:
  /// **'Rekod lama tidak berubah. Log perubahan dan kewangan terus menunjukkan nama yang dipakai pada masa itu.'**
  String get userRenameHistory;

  /// No description provided for @userRenameSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan nama'**
  String get userRenameSave;

  /// No description provided for @userRenamed.
  ///
  /// In ms, this message translates to:
  /// **'Nama ditukar kepada {name}.'**
  String userRenamed(String name);

  /// No description provided for @userNameTaken.
  ///
  /// In ms, this message translates to:
  /// **'Sudah ada pengguna bernama {name}. Simpan juga?'**
  String userNameTaken(String name);

  /// No description provided for @nameInvalid.
  ///
  /// In ms, this message translates to:
  /// **'Nama mesti 1 hingga 80 aksara'**
  String get nameInvalid;

  /// No description provided for @userDevicesOf.
  ///
  /// In ms, this message translates to:
  /// **'Peranti {name} ({n})'**
  String userDevicesOf(String name, int n);

  /// No description provided for @userAddedBy.
  ///
  /// In ms, this message translates to:
  /// **'Ditambah {date} oleh {name}'**
  String userAddedBy(String date, String name);

  /// No description provided for @deviceEdit.
  ///
  /// In ms, this message translates to:
  /// **'Ubah'**
  String get deviceEdit;

  /// No description provided for @deviceNameLabel.
  ///
  /// In ms, this message translates to:
  /// **'Nama peranti'**
  String get deviceNameLabel;

  /// No description provided for @deviceNameHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: Telefon Ustaz Ahmad, iPad meja bendahari'**
  String get deviceNameHint;

  /// No description provided for @deviceRenameHistory.
  ///
  /// In ms, this message translates to:
  /// **'Log perubahan lama kekal dengan nama lama peranti ini.'**
  String get deviceRenameHistory;

  /// No description provided for @deviceRenamed.
  ///
  /// In ms, this message translates to:
  /// **'Nama peranti disimpan.'**
  String get deviceRenamed;

  /// No description provided for @deviceOwnedBy.
  ///
  /// In ms, this message translates to:
  /// **'Milik {name}. {platform}, didaftarkan {date}'**
  String deviceOwnedBy(String name, String platform, String date);

  /// No description provided for @deviceRemoveThis.
  ///
  /// In ms, this message translates to:
  /// **'Padam peranti ini'**
  String get deviceRemoveThis;

  /// No description provided for @deviceRemoveHint.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini tidak lagi boleh membuka aplikasi. Untuk menggunakannya semula, daftar dengan kod QR baharu.'**
  String get deviceRemoveHint;

  /// No description provided for @devicesUnusedCard.
  ///
  /// In ms, this message translates to:
  /// **'{n} peranti tidak digunakan lebih daripada 60 hari'**
  String devicesUnusedCard(int n);

  /// No description provided for @devicesUnusedHint.
  ///
  /// In ms, this message translates to:
  /// **'Rekod lama kekal. Pemiliknya boleh mendaftar semula dengan kod QR baharu.'**
  String get devicesUnusedHint;

  /// No description provided for @devicesRemoveAll.
  ///
  /// In ms, this message translates to:
  /// **'Padam semua'**
  String get devicesRemoveAll;

  /// No description provided for @devicesRemoveAllConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Padam {n} peranti yang tidak digunakan?'**
  String devicesRemoveAllConfirm(int n);

  /// No description provided for @devicesRemovedSome.
  ///
  /// In ms, this message translates to:
  /// **'{n} dipadam, {m} dilangkau'**
  String devicesRemovedSome(int n, int m);

  /// No description provided for @devicesSkipOwn.
  ///
  /// In ms, this message translates to:
  /// **'peranti ini sendiri'**
  String get devicesSkipOwn;

  /// No description provided for @devicesSkipInUse.
  ///
  /// In ms, this message translates to:
  /// **'baru digunakan'**
  String get devicesSkipInUse;

  /// No description provided for @devicesSkipLastAdmin.
  ///
  /// In ms, this message translates to:
  /// **'telefon Pentadbir terakhir'**
  String get devicesSkipLastAdmin;

  /// No description provided for @devicesLastAdmin.
  ///
  /// In ms, this message translates to:
  /// **'Daftar peranti Pentadbir lain dahulu'**
  String get devicesLastAdmin;

  /// No description provided for @devicesOpenCodes.
  ///
  /// In ms, this message translates to:
  /// **'Kod belum digunakan ({n})'**
  String devicesOpenCodes(int n);

  /// No description provided for @devicesCodeExpiresIn.
  ///
  /// In ms, this message translates to:
  /// **'{device}, tamat dalam {n} minit'**
  String devicesCodeExpiresIn(String device, int n);

  /// No description provided for @devicesEndCode.
  ///
  /// In ms, this message translates to:
  /// **'Tamatkan kod'**
  String get devicesEndCode;

  /// No description provided for @devicesCodeEnded.
  ///
  /// In ms, this message translates to:
  /// **'Kod ditamatkan.'**
  String get devicesCodeEnded;

  /// No description provided for @devicesRemovedNote.
  ///
  /// In ms, this message translates to:
  /// **'Peranti yang dipadam hilang dari senarai serta-merta. Catatannya kekal dalam Log perubahan.'**
  String get devicesRemovedNote;

  /// No description provided for @tvBoxTitle.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM di surau'**
  String get tvBoxTitle;

  /// No description provided for @tvExtraScreens.
  ///
  /// In ms, this message translates to:
  /// **'Skrin tambahan ({n})'**
  String tvExtraScreens(int n);

  /// No description provided for @tvPairedSeen.
  ///
  /// In ms, this message translates to:
  /// **'Dipadankan {date}, dilihat {ago}'**
  String tvPairedSeen(String date, String ago);

  /// No description provided for @tvNotSeenDays.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dilihat {n} hari'**
  String tvNotSeenDays(int n);

  /// No description provided for @tvPairNew.
  ///
  /// In ms, this message translates to:
  /// **'Padankan skrin baharu'**
  String get tvPairNew;

  /// No description provided for @tvNoneWaiting.
  ///
  /// In ms, this message translates to:
  /// **'Tiada skrin sedang menunggu.'**
  String get tvNoneWaiting;

  /// No description provided for @tvOn.
  ///
  /// In ms, this message translates to:
  /// **'Hidup'**
  String get tvOn;

  /// No description provided for @devicesSkipTv.
  ///
  /// In ms, this message translates to:
  /// **'skrin TV'**
  String get devicesSkipTv;

  /// No description provided for @devicesSkipGone.
  ///
  /// In ms, this message translates to:
  /// **'sudah tiada'**
  String get devicesSkipGone;

  /// No description provided for @tvPaired.
  ///
  /// In ms, this message translates to:
  /// **'Dipadankan {date}'**
  String tvPaired(String date);

  /// No description provided for @tvSeenNow.
  ///
  /// In ms, this message translates to:
  /// **'baru tadi'**
  String get tvSeenNow;

  /// No description provided for @tvSeenMinutes.
  ///
  /// In ms, this message translates to:
  /// **'{n} minit lalu'**
  String tvSeenMinutes(int n);

  /// No description provided for @tvSeenHours.
  ///
  /// In ms, this message translates to:
  /// **'{n} jam lalu'**
  String tvSeenHours(int n);

  /// No description provided for @tvSeenDays.
  ///
  /// In ms, this message translates to:
  /// **'{n} hari lalu'**
  String tvSeenDays(int n);

  /// No description provided for @addStep.
  ///
  /// In ms, this message translates to:
  /// **'Langkah {n} daripada 3'**
  String addStep(int n);

  /// No description provided for @addWhatRole.
  ///
  /// In ms, this message translates to:
  /// **'Apa yang akan dia buat?'**
  String get addWhatRole;

  /// No description provided for @addNameHint.
  ///
  /// In ms, this message translates to:
  /// **'Nama yang dikenali oleh AJK lain. Boleh ditukar kemudian.'**
  String get addNameHint;

  /// No description provided for @addRoleAjk.
  ///
  /// In ms, this message translates to:
  /// **'Melihat sahaja: waktu solat, kandungan, kewangan'**
  String get addRoleAjk;

  /// No description provided for @addRoleBendahari.
  ///
  /// In ms, this message translates to:
  /// **'Merekod derma dan perbelanjaan'**
  String get addRoleBendahari;

  /// No description provided for @addRoleMedia.
  ///
  /// In ms, this message translates to:
  /// **'Pengumuman dan poster di skrin TV'**
  String get addRoleMedia;

  /// No description provided for @addRoleLive.
  ///
  /// In ms, this message translates to:
  /// **'Siaran langsung dan rakaman'**
  String get addRoleLive;

  /// No description provided for @addRoleAdmin.
  ///
  /// In ms, this message translates to:
  /// **'Semua, termasuk pengguna dan peranti'**
  String get addRoleAdmin;

  /// No description provided for @addDeviceSummary.
  ///
  /// In ms, this message translates to:
  /// **'{device}, kod sah {n} minit'**
  String addDeviceSummary(String device, int n);

  /// No description provided for @addChangeDevice.
  ///
  /// In ms, this message translates to:
  /// **'Tukar nama peranti atau tempoh'**
  String get addChangeDevice;

  /// No description provided for @addDefaultDevice.
  ///
  /// In ms, this message translates to:
  /// **'Telefon {name}'**
  String addDefaultDevice(String name);

  /// No description provided for @addSaveAndQr.
  ///
  /// In ms, this message translates to:
  /// **'Simpan dan buat kod QR'**
  String get addSaveAndQr;

  /// No description provided for @addSavedNoQr.
  ///
  /// In ms, this message translates to:
  /// **'{name} disimpan. Buat kod QR apabila anda di Wi-Fi surau.'**
  String addSavedNoQr(String name);

  /// No description provided for @addScanTitle.
  ///
  /// In ms, this message translates to:
  /// **'{name} mengimbas kod ini dengan MAX Admin Client'**
  String addScanTitle(String name);

  /// No description provided for @addShare.
  ///
  /// In ms, this message translates to:
  /// **'Kongsi'**
  String get addShare;

  /// No description provided for @addShareConfirmTitle.
  ///
  /// In ms, this message translates to:
  /// **'Hantar kepada {name} sahaja'**
  String addShareConfirmTitle(String name);

  /// No description provided for @addShareConfirmBody.
  ///
  /// In ms, this message translates to:
  /// **'Bukan ke kumpulan. Sesiapa yang memegang kod ini di Wi-Fi surau boleh masuk sebagai {name} sehingga kod digunakan.'**
  String addShareConfirmBody(String name);

  /// No description provided for @addShareText.
  ///
  /// In ms, this message translates to:
  /// **'Jemputan MAXCOM untuk {name} di {surau}. Sah {n} minit dan sekali guna. Di Wi-Fi surau, buka MAX Admin Client, pilih \"Masukkan kod secara manual\" dan tampal teks di bawah. Jangan kongsi dengan orang lain.'**
  String addShareText(String name, String surau, int n);

  /// No description provided for @addShareAdminInPerson.
  ///
  /// In ms, this message translates to:
  /// **'Kod untuk Pentadbir mesti diimbas di depan anda semasa kunci aplikasi dimatikan.'**
  String get addShareAdminInPerson;

  /// No description provided for @addShareUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Kongsi tidak tersedia pada MAXCOM ini. Tunjukkan kod QR.'**
  String get addShareUnavailable;

  /// No description provided for @addLockOffHint.
  ///
  /// In ms, this message translates to:
  /// **'Kunci aplikasi dimatikan. Hidupkan di Konfigurasi untuk keselamatan yang lebih baik.'**
  String get addLockOffHint;

  /// No description provided for @addWaiting.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu {name} mendaftar'**
  String addWaiting(String name);

  /// No description provided for @addEndCode.
  ///
  /// In ms, this message translates to:
  /// **'Tamatkan kod ini'**
  String get addEndCode;

  /// No description provided for @addDoneTitle.
  ///
  /// In ms, this message translates to:
  /// **'{name} sudah masuk'**
  String addDoneTitle(String name);

  /// No description provided for @addDoneBody.
  ///
  /// In ms, this message translates to:
  /// **'Dia boleh menggunakan aplikasi sebagai {roles} mulai sekarang.'**
  String addDoneBody(String roles);

  /// No description provided for @addDoneDevice.
  ///
  /// In ms, this message translates to:
  /// **'{platform}, didaftarkan {time}'**
  String addDoneDevice(String platform, String time);

  /// No description provided for @addNotTheirs.
  ///
  /// In ms, this message translates to:
  /// **'Bukan telefon {name}? Padam peranti ini'**
  String addNotTheirs(String name);

  /// No description provided for @addReuseWarning.
  ///
  /// In ms, this message translates to:
  /// **'Kod ini cuba digunakan lagi {n} kali selepas itu.'**
  String addReuseWarning(int n);

  /// No description provided for @addAnother.
  ///
  /// In ms, this message translates to:
  /// **'Tambah pengguna lain'**
  String get addAnother;

  /// No description provided for @addBackToList.
  ///
  /// In ms, this message translates to:
  /// **'Kembali ke senarai'**
  String get addBackToList;

  /// No description provided for @thisDeviceRename.
  ///
  /// In ms, this message translates to:
  /// **'Tukar nama peranti ini'**
  String get thisDeviceRename;

  /// No description provided for @liveOnlyRename.
  ///
  /// In ms, this message translates to:
  /// **'Tukar nama peranti'**
  String get liveOnlyRename;

  /// No description provided for @liveOnlyUnlock.
  ///
  /// In ms, this message translates to:
  /// **'Buka kunci PIN'**
  String get liveOnlyUnlock;

  /// No description provided for @liveOnlyCodes.
  ///
  /// In ms, this message translates to:
  /// **'Urus kod pendaftaran'**
  String get liveOnlyCodes;

  /// No description provided for @liveOnlyActivity.
  ///
  /// In ms, this message translates to:
  /// **'Lihat status aktif'**
  String get liveOnlyActivity;

  /// No description provided for @liveOnlyDeleteUser.
  ///
  /// In ms, this message translates to:
  /// **'Padam pengguna'**
  String get liveOnlyDeleteUser;

  /// No description provided for @liveOnlyRestoreUser.
  ///
  /// In ms, this message translates to:
  /// **'Pulihkan pengguna'**
  String get liveOnlyRestoreUser;

  /// No description provided for @liveOnlyPhone.
  ///
  /// In ms, this message translates to:
  /// **'Tukar nombor telefon'**
  String get liveOnlyPhone;

  /// No description provided for @idLabel.
  ///
  /// In ms, this message translates to:
  /// **'ID'**
  String get idLabel;

  /// No description provided for @idPending.
  ///
  /// In ms, this message translates to:
  /// **'ID belum ada'**
  String get idPending;

  /// No description provided for @searchNameOrId.
  ///
  /// In ms, this message translates to:
  /// **'Cari nama atau ID'**
  String get searchNameOrId;

  /// No description provided for @userDelete.
  ///
  /// In ms, this message translates to:
  /// **'Padam pengguna'**
  String get userDelete;

  /// No description provided for @userDeleteTitle.
  ///
  /// In ms, this message translates to:
  /// **'Padam {name}?'**
  String userDeleteTitle(String name);

  /// No description provided for @userDeleteBody.
  ///
  /// In ms, this message translates to:
  /// **'{name} ({ref}) tidak lagi boleh masuk dan hilang dari semua senarai. Semua perantinya dibatalkan dan nombor telefonnya dipadam. Log perubahan dan rekod kewangan kekal dengan nama dan ID ini.'**
  String userDeleteBody(String name, String ref);

  /// No description provided for @userDeleted.
  ///
  /// In ms, this message translates to:
  /// **'{name} dipadam.'**
  String userDeleted(String name);

  /// No description provided for @userDeleteSelf.
  ///
  /// In ms, this message translates to:
  /// **'Anda tidak boleh memadam akaun sendiri'**
  String get userDeleteSelf;

  /// No description provided for @userDeleteLastAdmin.
  ///
  /// In ms, this message translates to:
  /// **'Mesti ada sekurang-kurangnya seorang Pentadbir aktif'**
  String get userDeleteLastAdmin;

  /// No description provided for @userRestore.
  ///
  /// In ms, this message translates to:
  /// **'Pulihkan'**
  String get userRestore;

  /// No description provided for @userRestored.
  ///
  /// In ms, this message translates to:
  /// **'{name} dipulihkan dalam keadaan tidak aktif. Aktifkan semula dan daftar telefon dengan kod QR baharu.'**
  String userRestored(String name);

  /// No description provided for @auditUserDeleted.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna dipadam'**
  String get auditUserDeleted;

  /// No description provided for @auditDeviceDeleted.
  ///
  /// In ms, this message translates to:
  /// **'Peranti dipadam'**
  String get auditDeviceDeleted;

  /// No description provided for @auditPhoneChanged.
  ///
  /// In ms, this message translates to:
  /// **'Nombor telefon ditukar'**
  String get auditPhoneChanged;

  /// No description provided for @autoCleanNote.
  ///
  /// In ms, this message translates to:
  /// **'Peranti yang tidak digunakan 180 hari dan pengguna yang dinyahaktifkan 365 hari dipadam secara automatik. Sejarah kekal.'**
  String get autoCleanNote;

  /// No description provided for @autoCleanSoon.
  ///
  /// In ms, this message translates to:
  /// **'Dipadam automatik dalam {n} hari'**
  String autoCleanSoon(int n);

  /// No description provided for @phoneLabel.
  ///
  /// In ms, this message translates to:
  /// **'Nombor telefon'**
  String get phoneLabel;

  /// No description provided for @phoneLabelOptional.
  ///
  /// In ms, this message translates to:
  /// **'Nombor telefon untuk WhatsApp (pilihan)'**
  String get phoneLabelOptional;

  /// No description provided for @phoneNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada nombor telefon'**
  String get phoneNone;

  /// No description provided for @phoneCleared.
  ///
  /// In ms, this message translates to:
  /// **'Nombor telefon dibuang.'**
  String get phoneCleared;

  /// No description provided for @phoneHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: 012-000 0000'**
  String get phoneHint;

  /// No description provided for @phoneInvalid.
  ///
  /// In ms, this message translates to:
  /// **'Nombor telefon tidak sah. Untuk nombor luar negara, mulakan dengan + dan kod negara.'**
  String get phoneInvalid;

  /// No description provided for @phoneTaken.
  ///
  /// In ms, this message translates to:
  /// **'Nombor ini sudah digunakan oleh pengguna lain ({ref}).'**
  String phoneTaken(String ref);

  /// No description provided for @phoneFill.
  ///
  /// In ms, this message translates to:
  /// **'Isi nombor'**
  String get phoneFill;

  /// No description provided for @phoneDuplicate.
  ///
  /// In ms, this message translates to:
  /// **'Nombor telefon sama dengan pengguna lain'**
  String get phoneDuplicate;

  /// No description provided for @phoneSaved.
  ///
  /// In ms, this message translates to:
  /// **'Nombor telefon disimpan.'**
  String get phoneSaved;

  /// No description provided for @phoneEdit.
  ///
  /// In ms, this message translates to:
  /// **'Tukar nombor'**
  String get phoneEdit;

  /// No description provided for @phonePrivate.
  ///
  /// In ms, this message translates to:
  /// **'Hanya Pentadbir dan orang itu sendiri yang boleh melihat nombor ini.'**
  String get phonePrivate;

  /// No description provided for @waTo.
  ///
  /// In ms, this message translates to:
  /// **'WhatsApp kepada {name}'**
  String waTo(String name);

  /// No description provided for @waUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'WhatsApp tidak dapat dibuka. Gunakan Kongsi.'**
  String get waUnavailable;

  /// No description provided for @waUnavailablePage.
  ///
  /// In ms, this message translates to:
  /// **'WhatsApp tidak tersedia pada telefon ini.'**
  String get waUnavailablePage;

  /// No description provided for @shareContinue.
  ///
  /// In ms, this message translates to:
  /// **'Teruskan'**
  String get shareContinue;

  /// No description provided for @userRestoreTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pulihkan {name}?'**
  String userRestoreTitle(String name);

  /// No description provided for @userRestoreBody.
  ///
  /// In ms, this message translates to:
  /// **'{name} ({ref}) kembali ke senarai dalam keadaan tidak aktif, tanpa peranti. Aktifkan semula dan daftar telefon dengan kod QR baharu.'**
  String userRestoreBody(String name, String ref);

  /// No description provided for @phoneSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan'**
  String get phoneSave;

  /// No description provided for @userDeleteHint.
  ///
  /// In ms, this message translates to:
  /// **'Orang ini hilang dari senarai dan tidak lagi boleh masuk. Sejarah kekal. Boleh dipulihkan dari Log perubahan.'**
  String get userDeleteHint;

  /// No description provided for @a6Other.
  ///
  /// In ms, this message translates to:
  /// **'Lain-lain'**
  String get a6Other;

  /// No description provided for @needsBoth.
  ///
  /// In ms, this message translates to:
  /// **'{first} dan {second}'**
  String needsBoth(String first, String second);

  /// No description provided for @errVideoTooBig.
  ///
  /// In ms, this message translates to:
  /// **'Video terlalu besar. Paling besar 300 MB dan 720p; kecilkan atau pangkas dalam Galeri telefon dahulu.'**
  String get errVideoTooBig;

  /// No description provided for @errVideoTooLong.
  ///
  /// In ms, this message translates to:
  /// **'Video terlalu panjang. Paling lama 10 minit; pangkas dalam Galeri telefon dahulu.'**
  String get errVideoTooLong;

  /// No description provided for @errVideoNotH264.
  ///
  /// In ms, this message translates to:
  /// **'Video mesti MP4 dengan H.264. Pilih video lain atau tukar formatnya dahulu.'**
  String get errVideoNotH264;

  /// No description provided for @errVideoNoSpace.
  ///
  /// In ms, this message translates to:
  /// **'Ruang storan MAXCOM tidak mencukupi. Padam video lama dahulu.'**
  String get errVideoNoSpace;

  /// No description provided for @errVideoUploadFailed.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik video gagal. Pastikan telefon masih di Wi-Fi surau, kemudian cuba lagi.'**
  String get errVideoUploadFailed;

  /// No description provided for @kindDescVideo.
  ///
  /// In ms, this message translates to:
  /// **'Video yang dimuat naik atau dari YouTube, dimainkan penuh skrin di TV.'**
  String get kindDescVideo;

  /// No description provided for @videoSourceLabel.
  ///
  /// In ms, this message translates to:
  /// **'Sumber video'**
  String get videoSourceLabel;

  /// No description provided for @videoSourceUpload.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik'**
  String get videoSourceUpload;

  /// No description provided for @videoSourceYoutube.
  ///
  /// In ms, this message translates to:
  /// **'YouTube'**
  String get videoSourceYoutube;

  /// No description provided for @videoSourceRakaman.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman'**
  String get videoSourceRakaman;

  /// No description provided for @videoAfterPrayerLabel.
  ///
  /// In ms, this message translates to:
  /// **'Mainkan selepas zikir solat'**
  String get videoAfterPrayerLabel;

  /// No description provided for @videoAfterPrayerNone.
  ///
  /// In ms, this message translates to:
  /// **'Tidak'**
  String get videoAfterPrayerNone;

  /// No description provided for @videoAfterPrayerZohor.
  ///
  /// In ms, this message translates to:
  /// **'Zohor (Jumaat pada hari Jumaat)'**
  String get videoAfterPrayerZohor;

  /// No description provided for @videoAfterPrayerHint.
  ///
  /// In ms, this message translates to:
  /// **'Jika dipilih, video ini keluar daripada putaran biasa. TV memainkannya sekali sehari, selepas skrin zikir solat itu, mengikut hari dan tarikh yang dipilih.'**
  String get videoAfterPrayerHint;

  /// No description provided for @videoPick.
  ///
  /// In ms, this message translates to:
  /// **'Pilih video daripada telefon'**
  String get videoPick;

  /// No description provided for @videoPickAgain.
  ///
  /// In ms, this message translates to:
  /// **'Pilih video lain'**
  String get videoPickAgain;

  /// No description provided for @videoChecking.
  ///
  /// In ms, this message translates to:
  /// **'Menyemak video...'**
  String get videoChecking;

  /// No description provided for @videoCompressing.
  ///
  /// In ms, this message translates to:
  /// **'Mengecilkan video ke 720p... {percent}%'**
  String videoCompressing(int percent);

  /// No description provided for @videoUploading.
  ///
  /// In ms, this message translates to:
  /// **'Memuat naik ke MAXCOM... {percent}%'**
  String videoUploading(int percent);

  /// No description provided for @videoUploadedOk.
  ///
  /// In ms, this message translates to:
  /// **'Sudah dimuat naik ke MAXCOM'**
  String get videoUploadedOk;

  /// No description provided for @videoPickedLine.
  ///
  /// In ms, this message translates to:
  /// **'{name} ({size})'**
  String videoPickedLine(String name, String size);

  /// No description provided for @videoCloudNote.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik video hanya di Wi-Fi surau. Sambung telefon ke Wi-Fi surau, atau tambah video YouTube (boleh dari mana-mana).'**
  String get videoCloudNote;

  /// No description provided for @videoStorageLeft.
  ///
  /// In ms, this message translates to:
  /// **'Ruang storan MAXCOM: {size} lagi'**
  String videoStorageLeft(String size);

  /// No description provided for @videoLimitsNote.
  ///
  /// In ms, this message translates to:
  /// **'Paling besar 300 MB, paling lama 10 minit, 720p. Pangkas dalam Galeri telefon dahulu jika perlu.'**
  String get videoLimitsNote;

  /// No description provided for @videoCannotCompress.
  ///
  /// In ms, this message translates to:
  /// **'Telefon ini tidak boleh mengecilkan video. Pilih video MP4 (H.264) yang sudah dalam had.'**
  String get videoCannotCompress;

  /// No description provided for @videoYoutubeLink.
  ///
  /// In ms, this message translates to:
  /// **'Pautan YouTube'**
  String get videoYoutubeLink;

  /// No description provided for @videoYoutubeHint.
  ///
  /// In ms, this message translates to:
  /// **'Tampal pautan atau ID video'**
  String get videoYoutubeHint;

  /// No description provided for @videoYoutubeBad.
  ///
  /// In ms, this message translates to:
  /// **'Ini bukan pautan video YouTube.'**
  String get videoYoutubeBad;

  /// No description provided for @videoYoutubeLive.
  ///
  /// In ms, this message translates to:
  /// **'Ini siaran langsung. Untuk memaparkan siaran langsung di TV, gunakan Siaran langsung. Selepas siaran tamat, rakamannya boleh dipilih di sini.'**
  String get videoYoutubeLive;

  /// No description provided for @videoYoutubeNote.
  ///
  /// In ms, this message translates to:
  /// **'Video saluran lain mungkin ada iklan atau dibuang oleh pemiliknya. Memerlukan internet di surau; tanpa internet video dilangkau.'**
  String get videoYoutubeNote;

  /// No description provided for @videoRakamanNote.
  ///
  /// In ms, this message translates to:
  /// **'Petikan daripada rakaman kuliah surau di YouTube. Tetapkan masa ia bermula dan berhenti.'**
  String get videoRakamanNote;

  /// No description provided for @videoClipStart.
  ///
  /// In ms, this message translates to:
  /// **'Mula (mm:ss)'**
  String get videoClipStart;

  /// No description provided for @videoClipEnd.
  ///
  /// In ms, this message translates to:
  /// **'Tamat (mm:ss)'**
  String get videoClipEnd;

  /// No description provided for @videoClipOrder.
  ///
  /// In ms, this message translates to:
  /// **'Tamat mesti selepas mula.'**
  String get videoClipOrder;

  /// No description provided for @videoClipLong.
  ///
  /// In ms, this message translates to:
  /// **'Petikan paling lama 10 minit.'**
  String get videoClipLong;

  /// No description provided for @videoNeedsFile.
  ///
  /// In ms, this message translates to:
  /// **'Pilih video dan tunggu ia selesai dimuat naik.'**
  String get videoNeedsFile;

  /// No description provided for @videoWaitUpload.
  ///
  /// In ms, this message translates to:
  /// **'Tunggu muat naik selesai sebelum menekan Simpan.'**
  String get videoWaitUpload;

  /// No description provided for @videoEstimate.
  ///
  /// In ms, this message translates to:
  /// **'Tempoh maksimum (minit)'**
  String get videoEstimate;

  /// No description provided for @videoEstimateHint.
  ///
  /// In ms, this message translates to:
  /// **'Video berhenti selewat-lewatnya pada masa ini (1 hingga 120 minit). Jika video tamat lebih awal, TV terus bertukar.'**
  String get videoEstimateHint;

  /// No description provided for @videoEstimateBad.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan nombor 1 hingga 120.'**
  String get videoEstimateBad;

  /// No description provided for @videoEstimateHintClip.
  ///
  /// In ms, this message translates to:
  /// **'Video berhenti selewat-lewatnya pada masa ini (1 hingga 10 minit). Jika video tamat lebih awal, TV terus bertukar.'**
  String get videoEstimateHintClip;

  /// No description provided for @videoEstimatePrayer.
  ///
  /// In ms, this message translates to:
  /// **'Video dimulakan hanya jika seluruh tempoh maksimumnya muat sebelum waktu solat yang berikutnya.'**
  String get videoEstimatePrayer;

  /// No description provided for @videoEstimateBadClip.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan nombor 1 hingga 10.'**
  String get videoEstimateBadClip;

  /// No description provided for @videoCloudReadOnly.
  ///
  /// In ms, this message translates to:
  /// **'Butiran video yang dimuat naik hanya boleh diubah di Wi-Fi surau.'**
  String get videoCloudReadOnly;

  /// No description provided for @videoPreview.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton'**
  String get videoPreview;

  /// No description provided for @videoPreviewHint.
  ///
  /// In ms, this message translates to:
  /// **'Di TV: video memenuhi skrin, nama surau dan jam di atasnya. Tiada teks lain.'**
  String get videoPreviewHint;

  /// No description provided for @videoRowUpload.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik, {length}'**
  String videoRowUpload(String length);

  /// No description provided for @videoRowYoutube.
  ///
  /// In ms, this message translates to:
  /// **'YouTube'**
  String get videoRowYoutube;

  /// No description provided for @videoRowRakaman.
  ///
  /// In ms, this message translates to:
  /// **'Petikan rakaman {start} hingga {end}'**
  String videoRowRakaman(String start, String end);

  /// No description provided for @videoSoundOn.
  ///
  /// In ms, this message translates to:
  /// **'Berbunyi'**
  String get videoSoundOn;

  /// No description provided for @videoExpiredSuggest.
  ///
  /// In ms, this message translates to:
  /// **'Tarikh tamat sudah lalu. Padam untuk menjimatkan ruang?'**
  String get videoExpiredSuggest;

  /// No description provided for @videoFileLost.
  ///
  /// In ms, this message translates to:
  /// **'Fail tiada pada MAXCOM ini; dilangkau di TV.'**
  String get videoFileLost;

  /// No description provided for @videoFetching.
  ///
  /// In ms, this message translates to:
  /// **'Mengambil tajuk daripada YouTube...'**
  String get videoFetching;

  /// No description provided for @errcNoMicDevice.
  ///
  /// In ms, this message translates to:
  /// **'Tiada input mikrofon dikesan pada MAXCOM.'**
  String get errcNoMicDevice;

  /// No description provided for @errcMicAccessDenied.
  ///
  /// In ms, this message translates to:
  /// **'Windows tidak membenarkan MAXCOM menggunakan input mikrofon. Jalankan Semak MAXCOM.'**
  String get errcMicAccessDenied;

  /// No description provided for @errcMicListFailed.
  ///
  /// In ms, this message translates to:
  /// **'Senarai input mikrofon tidak dapat dibaca. Cuba semula sebentar lagi.'**
  String get errcMicListFailed;

  /// No description provided for @errcMicNoTool.
  ///
  /// In ms, this message translates to:
  /// **'Alat bunyi MAXCOM tiada, jadi input mikrofon tidak boleh digunakan.'**
  String get errcMicNoTool;

  /// No description provided for @errcPlayLiveRunning.
  ///
  /// In ms, this message translates to:
  /// **'Siaran langsung sedang berjalan di skrin TV.'**
  String get errcPlayLiveRunning;

  /// No description provided for @errcPlayPrayerPhase.
  ///
  /// In ms, this message translates to:
  /// **'Tidak boleh dimainkan semasa skrin waktu solat, syuruk, isyraq atau dhuha dipaparkan.'**
  String get errcPlayPrayerPhase;

  /// No description provided for @videoPlayNow.
  ///
  /// In ms, this message translates to:
  /// **'Mainkan sekarang'**
  String get videoPlayNow;

  /// No description provided for @videoPlayNowDone.
  ///
  /// In ms, this message translates to:
  /// **'Video dimainkan di skrin TV sekarang.'**
  String get videoPlayNowDone;

  /// No description provided for @videoStop.
  ///
  /// In ms, this message translates to:
  /// **'Hentikan'**
  String get videoStop;

  /// No description provided for @videoPlayingOnTv.
  ///
  /// In ms, this message translates to:
  /// **'Sedang dimainkan di TV'**
  String get videoPlayingOnTv;

  /// No description provided for @dashBoxName.
  ///
  /// In ms, this message translates to:
  /// **'Nama MAXCOM'**
  String get dashBoxName;

  /// No description provided for @boxNameRenameTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tukar nama MAXCOM'**
  String get boxNameRenameTitle;

  /// No description provided for @boxNameFollowsHint.
  ///
  /// In ms, this message translates to:
  /// **'Nama ini mengikut nama surau melainkan anda menukarnya sendiri.'**
  String get boxNameFollowsHint;

  /// No description provided for @phoneWhatsAppHint.
  ///
  /// In ms, this message translates to:
  /// **'Digunakan untuk menghantar notis dan pautan melalui WhatsApp. Boleh dikosongkan.'**
  String get phoneWhatsAppHint;

  /// No description provided for @recKeepTitle.
  ///
  /// In ms, this message translates to:
  /// **'Simpan rakaman di peranti?'**
  String get recKeepTitle;

  /// No description provided for @recKeepBody.
  ///
  /// In ms, this message translates to:
  /// **'YouTube sudah mempunyai salinan penuh siaran ini. Anda boleh menyimpan rakaman di peranti ini atau memadamnya untuk menjimatkan ruang.'**
  String get recKeepBody;

  /// No description provided for @recKeepKeep.
  ///
  /// In ms, this message translates to:
  /// **'Simpan'**
  String get recKeepKeep;

  /// No description provided for @recKeepDelete.
  ///
  /// In ms, this message translates to:
  /// **'Padam'**
  String get recKeepDelete;

  /// No description provided for @liveRecJoinedNote.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman digabungkan menjadi satu fail.'**
  String get liveRecJoinedNote;

  /// No description provided for @liveRecJoinFailedNote.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman tidak dapat digabungkan. Setiap bahagian disimpan seperti asalnya.'**
  String get liveRecJoinFailedNote;

  /// No description provided for @liveRecAskLaterNote.
  ///
  /// In ms, this message translates to:
  /// **'Apabila YouTube mengesahkan siaran penuh, anda akan ditanya sama ada mahu menyimpan rakaman di peranti ini.'**
  String get liveRecAskLaterNote;

  /// No description provided for @liveRecKeptUnconfirmedNote.
  ///
  /// In ms, this message translates to:
  /// **'Salinan YouTube belum disahkan, jadi rakaman disimpan di peranti ini.'**
  String get liveRecKeptUnconfirmedNote;

  /// No description provided for @liveRecSavedAsk.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman sudah disimpan dalam Fail/Downloads?'**
  String get liveRecSavedAsk;

  /// No description provided for @liveRecSavedYes.
  ///
  /// In ms, this message translates to:
  /// **'Ya'**
  String get liveRecSavedYes;

  /// No description provided for @liveRecSavedNo.
  ///
  /// In ms, this message translates to:
  /// **'Belum'**
  String get liveRecSavedNo;

  /// No description provided for @liveRecSavedNotYetNote.
  ///
  /// In ms, this message translates to:
  /// **'Tiada apa yang dipadam. Rakaman kekal di peranti ini dan di MAXCOM; salinan di MAXCOM luput sendiri selepas 7 hari. Tekan Simpan rakaman sekali lagi bila-bila masa.'**
  String get liveRecSavedNotYetNote;

  /// No description provided for @liveRecSaveTooBigNote.
  ///
  /// In ms, this message translates to:
  /// **'Fail ini terlalu besar untuk pelayar ini. Tiada apa yang dipadam; setiap bahagian boleh disimpan satu per satu.'**
  String get liveRecSaveTooBigNote;

  /// No description provided for @liveRecJoinNeedsWifiNote.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat dicapai. Sambung ke Wi-Fi surau, kemudian cuba lagi. Setiap bahagian disimpan seperti asalnya.'**
  String get liveRecJoinNeedsWifiNote;

  /// No description provided for @liveRecJoinedUntrackedNote.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman sudah digabungkan, tetapi namanya belum dapat dicatat. Fail itu ada di Movies/MAXCOM.'**
  String get liveRecJoinedUntrackedNote;

  /// No description provided for @errcMicDeviceUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Input mikrofon tidak dapat dibuka. Pastikan mikrofon dipasang dan tidak digunakan oleh program lain.'**
  String get errcMicDeviceUnavailable;

  /// No description provided for @errcMicSilent.
  ///
  /// In ms, this message translates to:
  /// **'Input mikrofon tidak menghantar bunyi. Pastikan mikrofon dipasang dan tidak disenyapkan.'**
  String get errcMicSilent;

  /// No description provided for @liveRecBadPieceNote.
  ///
  /// In ms, this message translates to:
  /// **'Fail rakaman tidak sah dan tidak diterima oleh MAXCOM. Setiap bahagian disimpan seperti asalnya.'**
  String get liveRecBadPieceNote;

  /// No description provided for @linkTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pautkan MAXCOM Kiosk Box'**
  String get linkTitle;

  /// No description provided for @linkEntryIntro.
  ///
  /// In ms, this message translates to:
  /// **'Pautkan dua MAXCOM Kiosk Box yang sudah disediakan. Satu menjadi Box utama, yang lain mengikutnya.'**
  String get linkEntryIntro;

  /// No description provided for @linkCheckLan.
  ///
  /// In ms, this message translates to:
  /// **'Pautan MAXCOM Kiosk Box hanya boleh dibuat di Wi-Fi surau.'**
  String get linkCheckLan;

  /// No description provided for @linkCheckLive.
  ///
  /// In ms, this message translates to:
  /// **'Hentikan siaran langsung dahulu, kemudian cuba lagi.'**
  String get linkCheckLive;

  /// No description provided for @linkCheckFollower.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box ini ialah Box pengikut. Buat pautan dari Box utama.'**
  String get linkCheckFollower;

  /// No description provided for @linkChoiceShow.
  ///
  /// In ms, this message translates to:
  /// **'Papar kod di TV ini'**
  String get linkChoiceShow;

  /// No description provided for @linkChoiceShowSub.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir MAXCOM Kiosk Box yang satu lagi mengimbas kod itu dengan MAX Admin Client mereka.'**
  String get linkChoiceShowSub;

  /// No description provided for @linkChoiceScan.
  ///
  /// In ms, this message translates to:
  /// **'Imbas kod MAXCOM Kiosk Box lain'**
  String get linkChoiceScan;

  /// No description provided for @linkChoiceScanSub.
  ///
  /// In ms, this message translates to:
  /// **'Imbas kod yang dipaparkan di TV MAXCOM Kiosk Box lain, atau di TV Box baharu.'**
  String get linkChoiceScanSub;

  /// No description provided for @linkPinTitle.
  ///
  /// In ms, this message translates to:
  /// **'Sahkan dengan PIN anda'**
  String get linkPinTitle;

  /// No description provided for @linkPinLabel.
  ///
  /// In ms, this message translates to:
  /// **'PIN anda'**
  String get linkPinLabel;

  /// No description provided for @linkPinBodyShow.
  ///
  /// In ms, this message translates to:
  /// **'{name} akan memaparkan kod pautan di TV selama 5 minit.'**
  String linkPinBodyShow(String name);

  /// No description provided for @linkPinBodyScan.
  ///
  /// In ms, this message translates to:
  /// **'PIN diperlukan untuk memautkan MAXCOM Kiosk Box anda dengan {name}.'**
  String linkPinBodyScan(String name);

  /// No description provided for @linkPinBodyAgree.
  ///
  /// In ms, this message translates to:
  /// **'PIN diperlukan sekali lagi kerana sudah lama anda tidak memasukkannya.'**
  String get linkPinBodyAgree;

  /// No description provided for @linkShowCode.
  ///
  /// In ms, this message translates to:
  /// **'Tunjukkan kod'**
  String get linkShowCode;

  /// No description provided for @linkWaitTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kod pautan di TV {name}'**
  String linkWaitTitle(String name);

  /// No description provided for @linkWaitBody.
  ///
  /// In ms, this message translates to:
  /// **'Minta pentadbir MAXCOM Kiosk Box yang satu lagi mengimbas kod itu dengan MAX Admin Client yang disambungkan ke Box mereka.'**
  String get linkWaitBody;

  /// No description provided for @linkWaitExpires.
  ///
  /// In ms, this message translates to:
  /// **'Kod tamat dalam {time}'**
  String linkWaitExpires(String time);

  /// No description provided for @linkWaitFact1.
  ///
  /// In ms, this message translates to:
  /// **'Sekali guna, sah 5 minit'**
  String get linkWaitFact1;

  /// No description provided for @linkWaitFact2.
  ///
  /// In ms, this message translates to:
  /// **'Ditandatangani oleh MAXCOM Kiosk Box ini. Gambar kod tidak berguna selepas tamat.'**
  String get linkWaitFact2;

  /// No description provided for @linkWaitFact3.
  ///
  /// In ms, this message translates to:
  /// **'Tiada data disalin sehingga anda bersetuju'**
  String get linkWaitFact3;

  /// No description provided for @linkWaitClose.
  ///
  /// In ms, this message translates to:
  /// **'Tutup kod sekarang'**
  String get linkWaitClose;

  /// No description provided for @linkCalling.
  ///
  /// In ms, this message translates to:
  /// **'Menyemak kedua-dua MAXCOM Kiosk Box'**
  String get linkCalling;

  /// No description provided for @linkCallingBody.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada data dihantar.'**
  String get linkCallingBody;

  /// No description provided for @linkScanHint.
  ///
  /// In ms, this message translates to:
  /// **'Halakan ke kod pautan di TV MAXCOM Kiosk Box lain. Telefon ini dan kedua-dua Box mesti berada di Wi-Fi surau yang sama.'**
  String get linkScanHint;

  /// No description provided for @linkScanPasteLabel.
  ///
  /// In ms, this message translates to:
  /// **'Tampal kod pautan'**
  String get linkScanPasteLabel;

  /// No description provided for @linkConfirmTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pautkan dengan {name}?'**
  String linkConfirmTitle(String name);

  /// No description provided for @linkFingerprint.
  ///
  /// In ms, this message translates to:
  /// **'Cap jari kunci MAXCOM Kiosk Box itu'**
  String get linkFingerprint;

  /// No description provided for @linkConfirmBody.
  ///
  /// In ms, this message translates to:
  /// **'Pastikan cap jari ini sama dengan yang anda jangka. Tiada data dihantar sebelum kedua-dua pentadbir bersetuju.'**
  String get linkConfirmBody;

  /// No description provided for @linkRescan.
  ///
  /// In ms, this message translates to:
  /// **'Imbas semula'**
  String get linkRescan;

  /// No description provided for @linkStopTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pautan dihentikan'**
  String get linkStopTitle;

  /// No description provided for @linkStopVersion.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box {name} menggunakan versi {release}. Kemas kini Box itu, kemudian cuba lagi.'**
  String linkStopVersion(String name, String release);

  /// No description provided for @linkStopOlder.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box {name} menggunakan versi yang lebih lama. Kemas kini Box itu, kemudian cuba lagi.'**
  String linkStopOlder(String name);

  /// No description provided for @linkStopOlderUnnamed.
  ///
  /// In ms, this message translates to:
  /// **'Salah satu MAXCOM Kiosk Box menggunakan versi yang lebih lama. Kemas kini Box itu, kemudian cuba lagi.'**
  String get linkStopOlderUnnamed;

  /// No description provided for @linkStopNothingChanged.
  ///
  /// In ms, this message translates to:
  /// **'Tiada apa-apa diubah di kedua-dua MAXCOM Kiosk Box.'**
  String get linkStopNothingChanged;

  /// No description provided for @linkCodeApproveTitle.
  ///
  /// In ms, this message translates to:
  /// **'Box {name} mahu dipautkan'**
  String linkCodeApproveTitle(String name);

  /// No description provided for @linkCodeApproveFacts.
  ///
  /// In ms, this message translates to:
  /// **'{users} pengguna, {content} kandungan'**
  String linkCodeApproveFacts(int users, int content);

  /// No description provided for @linkCodeApproveBody.
  ///
  /// In ms, this message translates to:
  /// **'Bandingkan kod ini dengan kod di telefon pentadbir {name}. Kod mesti sama.'**
  String linkCodeApproveBody(String name);

  /// No description provided for @linkCodeNewBoxBody.
  ///
  /// In ms, this message translates to:
  /// **'Bandingkan kod ini dengan kod di TV MAXCOM Kiosk Box baharu. Kod mesti sama.'**
  String get linkCodeNewBoxBody;

  /// No description provided for @linkApprove.
  ///
  /// In ms, this message translates to:
  /// **'Setuju'**
  String get linkApprove;

  /// No description provided for @linkReject.
  ///
  /// In ms, this message translates to:
  /// **'Tolak'**
  String get linkReject;

  /// No description provided for @linkSameCode.
  ///
  /// In ms, this message translates to:
  /// **'Kod sama'**
  String get linkSameCode;

  /// No description provided for @linkCodeNoData.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada data disalin. Selepas menekan Setuju, anda akan menjawab dua soalan.'**
  String get linkCodeNoData;

  /// No description provided for @linkCodeShowTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tunjukkan kod ini kepada pentadbir MAXCOM Kiosk Box yang satu lagi'**
  String get linkCodeShowTitle;

  /// No description provided for @linkWaitingApproval.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu pentadbir {name} bersetuju'**
  String linkWaitingApproval(String name);

  /// No description provided for @linkCodeMismatchTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kod tidak sama?'**
  String get linkCodeMismatchTitle;

  /// No description provided for @linkCodeMismatch.
  ///
  /// In ms, this message translates to:
  /// **'Tekan Batal. Box lain mungkin sedang cuba dipautkan.'**
  String get linkCodeMismatch;

  /// No description provided for @linkBoxThis.
  ///
  /// In ms, this message translates to:
  /// **'Box ini'**
  String get linkBoxThis;

  /// No description provided for @linkBoxThisNamed.
  ///
  /// In ms, this message translates to:
  /// **'{name} (Box ini)'**
  String linkBoxThisNamed(String name);

  /// No description provided for @linkQIntroTitle.
  ///
  /// In ms, this message translates to:
  /// **'Dipautkan, belum ada data diubah'**
  String get linkQIntroTitle;

  /// No description provided for @linkQIntro.
  ///
  /// In ms, this message translates to:
  /// **'{a} dan {b} kini saling mengenali. Jawab soalan di bawah. Pentadbir yang satu lagi melihat jawapan yang sama dan menekan Setuju; itu memulakan pautan.'**
  String linkQIntro(String a, String b);

  /// No description provided for @linkQ1Title.
  ///
  /// In ms, this message translates to:
  /// **'Data MAXCOM Kiosk Box mana yang dikekalkan?'**
  String get linkQ1Title;

  /// No description provided for @linkQ1Hint.
  ///
  /// In ms, this message translates to:
  /// **'Data MAXCOM Kiosk Box yang satu lagi diganti.'**
  String get linkQ1Hint;

  /// No description provided for @linkQ2Title.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box mana menjadi Box utama?'**
  String get linkQ2Title;

  /// No description provided for @linkQ2Hint.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box utama menyimpan data, berhubung dengan awan dan YouTube, dan menghantar salinan ke Box pengikut dalam beberapa saat. Telefon dan iPad mengurus melalui Box utama sahaja.'**
  String get linkQ2Hint;

  /// No description provided for @linkQ3Title.
  ///
  /// In ms, this message translates to:
  /// **'Telefon pengguna Box yang satu lagi'**
  String get linkQ3Title;

  /// No description provided for @linkQ3Hint.
  ///
  /// In ms, this message translates to:
  /// **'Orang di {name} yang mempunyai telefon, sama ada data diganti atau dipindahkan ke Box utama.'**
  String linkQ3Hint(String name);

  /// No description provided for @linkQ3Direct.
  ///
  /// In ms, this message translates to:
  /// **'Sambung terus ke Box utama'**
  String get linkQ3Direct;

  /// No description provided for @linkQ3DirectHint.
  ///
  /// In ms, this message translates to:
  /// **'Semua orang yang mempunyai telefon, termasuk pentadbir, menyambung sendiri ke Box utama tanpa kod sertai. Kedua-dua pentadbir sudah bersetuju dengan PIN.'**
  String get linkQ3DirectHint;

  /// No description provided for @linkQ3Code.
  ///
  /// In ms, this message translates to:
  /// **'Minta kod sertai untuk pentadbir'**
  String get linkQ3Code;

  /// No description provided for @linkQ3CodeHint.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna lain menyambung sendiri. Pentadbir memerlukan kod sertai daripada pentadbir Box utama.'**
  String get linkQ3CodeHint;

  /// No description provided for @linkFactContent.
  ///
  /// In ms, this message translates to:
  /// **'Kandungan'**
  String get linkFactContent;

  /// No description provided for @linkFactContentValue.
  ///
  /// In ms, this message translates to:
  /// **'{content} kandungan, {posters} poster, {videos} video'**
  String linkFactContentValue(int content, int posters, int videos);

  /// No description provided for @linkFactFinance.
  ///
  /// In ms, this message translates to:
  /// **'Rekod kewangan'**
  String get linkFactFinance;

  /// No description provided for @linkFactPeople.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna'**
  String get linkFactPeople;

  /// No description provided for @linkFactLastEdit.
  ///
  /// In ms, this message translates to:
  /// **'Suntingan terakhir'**
  String get linkFactLastEdit;

  /// No description provided for @linkNoEdit.
  ///
  /// In ms, this message translates to:
  /// **'Tiada suntingan'**
  String get linkNoEdit;

  /// No description provided for @linkFactDevice.
  ///
  /// In ms, this message translates to:
  /// **'Peranti'**
  String get linkFactDevice;

  /// No description provided for @linkFactStorage.
  ///
  /// In ms, this message translates to:
  /// **'Ruang kosong'**
  String get linkFactStorage;

  /// No description provided for @linkFactYoutube.
  ///
  /// In ms, this message translates to:
  /// **'YouTube'**
  String get linkFactYoutube;

  /// No description provided for @linkFactCloud.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM'**
  String get linkFactCloud;

  /// No description provided for @linkYes.
  ///
  /// In ms, this message translates to:
  /// **'Ya'**
  String get linkYes;

  /// No description provided for @linkNo.
  ///
  /// In ms, this message translates to:
  /// **'Tidak'**
  String get linkNo;

  /// No description provided for @linkDeviceWindows.
  ///
  /// In ms, this message translates to:
  /// **'PC Windows'**
  String get linkDeviceWindows;

  /// No description provided for @linkDeviceAndroid.
  ///
  /// In ms, this message translates to:
  /// **'Box Android'**
  String get linkDeviceAndroid;

  /// No description provided for @linkDeviceOther.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box'**
  String get linkDeviceOther;

  /// No description provided for @linkConnCable.
  ///
  /// In ms, this message translates to:
  /// **'kabel'**
  String get linkConnCable;

  /// No description provided for @linkConnWifi.
  ///
  /// In ms, this message translates to:
  /// **'Wi-Fi'**
  String get linkConnWifi;

  /// No description provided for @linkRecommended.
  ///
  /// In ms, this message translates to:
  /// **'Disyorkan'**
  String get linkRecommended;

  /// No description provided for @linkAdvice.
  ///
  /// In ms, this message translates to:
  /// **'Disyorkan: {name} ({hardware})'**
  String linkAdvice(String name, String hardware);

  /// No description provided for @linkFixedNew.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box baharu tiada data'**
  String get linkFixedNew;

  /// No description provided for @linkFixedFollowers.
  ///
  /// In ms, this message translates to:
  /// **'{name} sudah mempunyai MAXCOM Kiosk Box pengikut, jadi ia kekal sebagai Box utama dan datanya dikekalkan.'**
  String linkFixedFollowers(String name);

  /// No description provided for @linkCaseXOff.
  ///
  /// In ms, this message translates to:
  /// **'Dalam keluaran ini MAXCOM Kiosk Box utama mestilah Box yang datanya dikekalkan.'**
  String get linkCaseXOff;

  /// No description provided for @linkCrossTitle.
  ///
  /// In ms, this message translates to:
  /// **'Data dan MAXCOM Kiosk Box utama berbeza'**
  String get linkCrossTitle;

  /// No description provided for @linkCrossBody.
  ///
  /// In ms, this message translates to:
  /// **'Data {kept} disalin sekali ke {master}, kemudian {master} menjadi MAXCOM Kiosk Box utama. {other} menjadi Box pengikut.'**
  String linkCrossBody(String kept, String master, String other);

  /// No description provided for @linkReplacedTitle.
  ///
  /// In ms, this message translates to:
  /// **'Yang akan diganti'**
  String get linkReplacedTitle;

  /// No description provided for @linkReplacedLine.
  ///
  /// In ms, this message translates to:
  /// **'Data {name} akan diganti: {content} kandungan, {posters} poster, {videos} video, {finance} rekod kewangan. Data {kept} dikekalkan.'**
  String linkReplacedLine(
    String name,
    int content,
    int posters,
    int videos,
    int finance,
    String kept,
  );

  /// No description provided for @linkReplacedNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada data diganti. Semua data {kept} dikekalkan.'**
  String linkReplacedNone(String kept);

  /// No description provided for @linkBackupLine.
  ///
  /// In ms, this message translates to:
  /// **'Sandaran kedua-dua MAXCOM Kiosk Box diambil dahulu: {time}. Pautan boleh diputuskan bila-bila masa dan setiap Box boleh kembali ke sandaran ini.'**
  String linkBackupLine(String time);

  /// No description provided for @linkFinanceTick.
  ///
  /// In ms, this message translates to:
  /// **'Saya faham rekod kewangan {name} tidak digabungkan. Laporan telah dieksport jika perlu.'**
  String linkFinanceTick(String name);

  /// No description provided for @linkFinanceCount.
  ///
  /// In ms, this message translates to:
  /// **'{n} rekod kewangan {name} kekal dalam sandaran.'**
  String linkFinanceCount(int n, String name);

  /// No description provided for @linkFinanceFirst.
  ///
  /// In ms, this message translates to:
  /// **'Tandakan pengesahan rekod kewangan dahulu.'**
  String get linkFinanceFirst;

  /// No description provided for @linkMore.
  ///
  /// In ms, this message translates to:
  /// **'Butiran lain'**
  String get linkMore;

  /// No description provided for @linkMorePeople.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna kedua-dua MAXCOM Kiosk Box digabungkan: {a} di {nameA}, {b} di {nameB}.'**
  String linkMorePeople(int a, String nameA, int b, String nameB);

  /// No description provided for @linkMoreYoutubeKept.
  ///
  /// In ms, this message translates to:
  /// **'YouTube: log masuk {name} dikekalkan.'**
  String linkMoreYoutubeKept(String name);

  /// No description provided for @linkMoreYoutubeAgain.
  ///
  /// In ms, this message translates to:
  /// **'YouTube: perlu log masuk sekali lagi selepas pautan.'**
  String get linkMoreYoutubeAgain;

  /// No description provided for @linkMoreCloud.
  ///
  /// In ms, this message translates to:
  /// **'Awan: salinan awan dikemas kini oleh MAXCOM Kiosk Box utama.'**
  String get linkMoreCloud;

  /// No description provided for @linkMoreCamera.
  ///
  /// In ms, this message translates to:
  /// **'Kamera surau: tetapan kamera mengikut data yang dikekalkan.'**
  String get linkMoreCamera;

  /// No description provided for @linkMoreBrowser.
  ///
  /// In ms, this message translates to:
  /// **'Skrin pelayar perlu dipadankan semula selepas pautan.'**
  String get linkMoreBrowser;

  /// No description provided for @linkAgreeButton.
  ///
  /// In ms, this message translates to:
  /// **'Setuju: kekalkan data {kept}, {master} menjadi Box utama'**
  String linkAgreeButton(String kept, String master);

  /// No description provided for @linkWaitingFor.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu {name}'**
  String linkWaitingFor(String name);

  /// No description provided for @linkNameAgreed.
  ///
  /// In ms, this message translates to:
  /// **'{name}: setuju'**
  String linkNameAgreed(String name);

  /// No description provided for @linkNameNotYet.
  ///
  /// In ms, this message translates to:
  /// **'{name}: belum setuju'**
  String linkNameNotYet(String name);

  /// No description provided for @linkAnswersChangeable.
  ///
  /// In ms, this message translates to:
  /// **'Anda boleh mengubah jawapan sehingga kedua-dua pentadbir bersetuju.'**
  String get linkAnswersChangeable;

  /// No description provided for @linkStaleNotice.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir lain menukar pilihan. Semak dan setuju sekali lagi.'**
  String get linkStaleNotice;

  /// No description provided for @linkProgressTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pautan sedang dibuat'**
  String get linkProgressTitle;

  /// No description provided for @linkProgressStarting.
  ///
  /// In ms, this message translates to:
  /// **'Pautan sedang bermula'**
  String get linkProgressStarting;

  /// No description provided for @linkProgressStep.
  ///
  /// In ms, this message translates to:
  /// **'Langkah {n} daripada {total}: {name}'**
  String linkProgressStep(int n, int total, String name);

  /// No description provided for @linkProgressStepPercent.
  ///
  /// In ms, this message translates to:
  /// **'Langkah {n} daripada {total}: {name}, {percent}%'**
  String linkProgressStepPercent(int n, int total, String name, int percent);

  /// No description provided for @linkProgressNote.
  ///
  /// In ms, this message translates to:
  /// **'Jangan matikan kuasa kedua-dua MAXCOM Kiosk Box. Suntingan ditolak sehingga pautan siap.'**
  String get linkProgressNote;

  /// No description provided for @linkStepBackup.
  ///
  /// In ms, this message translates to:
  /// **'menyandarkan data'**
  String get linkStepBackup;

  /// No description provided for @linkStepPeople.
  ///
  /// In ms, this message translates to:
  /// **'menggabungkan pengguna'**
  String get linkStepPeople;

  /// No description provided for @linkStepCommit.
  ///
  /// In ms, this message translates to:
  /// **'memuktamadkan pautan'**
  String get linkStepCommit;

  /// No description provided for @linkStepFinish.
  ///
  /// In ms, this message translates to:
  /// **'menamatkan pautan'**
  String get linkStepFinish;

  /// No description provided for @linkStepWorking.
  ///
  /// In ms, this message translates to:
  /// **'memautkan MAXCOM Kiosk Box'**
  String get linkStepWorking;

  /// No description provided for @linkDoneTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pautan siap'**
  String get linkDoneTitle;

  /// No description provided for @linkDoneBody.
  ///
  /// In ms, this message translates to:
  /// **'Kedua-dua MAXCOM Kiosk Box kini dipautkan. Tetapan dan kandungan diurus dari Box utama.'**
  String get linkDoneBody;

  /// No description provided for @linkDoneMaster.
  ///
  /// In ms, this message translates to:
  /// **'{master} kini MAXCOM Kiosk Box utama. {other} mengikutnya.'**
  String linkDoneMaster(String master, String other);

  /// No description provided for @linkDoneBackup.
  ///
  /// In ms, this message translates to:
  /// **'Sandaran kedua-dua MAXCOM Kiosk Box disimpan. Pautan boleh diputuskan bila-bila masa.'**
  String get linkDoneBackup;

  /// No description provided for @linkDoneNext.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna di MAXCOM Kiosk Box pengikut: sertai Box utama dengan kod sertai, kemudian tetapkan PIN baharu.'**
  String get linkDoneNext;

  /// No description provided for @linkDoneList.
  ///
  /// In ms, this message translates to:
  /// **'Lihat skrin TV dan MAXCOM Kiosk Box'**
  String get linkDoneList;

  /// No description provided for @linkDoneClose.
  ///
  /// In ms, this message translates to:
  /// **'Selesai'**
  String get linkDoneClose;

  /// No description provided for @linkFailedTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pautan dibatalkan'**
  String get linkFailedTitle;

  /// No description provided for @linkFollowerTitle.
  ///
  /// In ms, this message translates to:
  /// **'Surau anda kini diurus dari MAXCOM Kiosk Box utama {name}.'**
  String linkFollowerTitle(String name);

  /// No description provided for @linkFollowerTitleNoName.
  ///
  /// In ms, this message translates to:
  /// **'Surau anda kini diurus dari MAXCOM Kiosk Box utama.'**
  String get linkFollowerTitleNoName;

  /// No description provided for @linkCodePinRequired.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan PIN anda untuk meneruskan.'**
  String get linkCodePinRequired;

  /// No description provided for @linkCodeWrongPin.
  ///
  /// In ms, this message translates to:
  /// **'PIN salah. Cuba lagi.'**
  String get linkCodeWrongPin;

  /// No description provided for @linkCodeLocked.
  ///
  /// In ms, this message translates to:
  /// **'PIN dikunci buat sementara. Cuba sebentar lagi.'**
  String get linkCodeLocked;

  /// No description provided for @linkCodeWrongStep.
  ///
  /// In ms, this message translates to:
  /// **'Langkah ini sudah berubah. Skrin dikemas kini.'**
  String get linkCodeWrongStep;

  /// No description provided for @linkCodeWrongSide.
  ///
  /// In ms, this message translates to:
  /// **'Butang ini untuk pentadbir MAXCOM Kiosk Box yang satu lagi.'**
  String get linkCodeWrongSide;

  /// No description provided for @linkCodeSessionOpen.
  ///
  /// In ms, this message translates to:
  /// **'Satu pautan sedang berjalan di MAXCOM Kiosk Box ini. Batalkan dahulu atau tunggu ia tamat.'**
  String get linkCodeSessionOpen;

  /// No description provided for @linkCodeNoHttps.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box ini belum mempunyai sambungan selamat (HTTPS), jadi belum boleh dipautkan.'**
  String get linkCodeNoHttps;

  /// No description provided for @linkCodeLinkLocked.
  ///
  /// In ms, this message translates to:
  /// **'Terlalu banyak percubaan pautan yang gagal. Cuba semula selepas satu jam.'**
  String get linkCodeLinkLocked;

  /// No description provided for @linkCodeBadQr.
  ///
  /// In ms, this message translates to:
  /// **'Kod ini bukan kod pautan MAXCOM Kiosk Box yang sah.'**
  String get linkCodeBadQr;

  /// No description provided for @linkCodeSameBox.
  ///
  /// In ms, this message translates to:
  /// **'Ini Box anda sendiri. Imbas kod di TV Box yang satu lagi.'**
  String get linkCodeSameBox;

  /// No description provided for @linkCodeCodeUsed.
  ///
  /// In ms, this message translates to:
  /// **'Kod ini sudah digunakan. Minta kod baharu.'**
  String get linkCodeCodeUsed;

  /// No description provided for @linkCodeCodeExpired.
  ///
  /// In ms, this message translates to:
  /// **'Kod ini sudah tamat. Minta kod baharu.'**
  String get linkCodeCodeExpired;

  /// No description provided for @linkCodePeerUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box yang satu lagi tidak dapat dihubungi. Pastikan kedua-dua Box berada di Wi-Fi surau yang sama.'**
  String get linkCodePeerUnreachable;

  /// No description provided for @linkCodePeerRefused.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box yang satu lagi tidak menerima permintaan itu. Semak dan cuba lagi.'**
  String get linkCodePeerRefused;

  /// No description provided for @linkCodeBadHello.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box yang menjawab bukan Box dalam kod itu. Pautan tidak diteruskan.'**
  String get linkCodeBadHello;

  /// No description provided for @linkCodeVersion.
  ///
  /// In ms, this message translates to:
  /// **'Kedua-dua MAXCOM Kiosk Box mesti menjalankan versi yang sama. Kemas kini Box yang lebih lama, kemudian cuba lagi.'**
  String get linkCodeVersion;

  /// No description provided for @linkCodeBothHaveFollowers.
  ///
  /// In ms, this message translates to:
  /// **'Kedua-dua MAXCOM Kiosk Box sudah mempunyai Box pengikut. Box utama hanya boleh dipautkan dengan Box yang tiada pengikut.'**
  String get linkCodeBothHaveFollowers;

  /// No description provided for @linkCodeBothNew.
  ///
  /// In ms, this message translates to:
  /// **'Kedua-dua MAXCOM Kiosk Box belum disediakan. Sediakan satu Box dahulu.'**
  String get linkCodeBothNew;

  /// No description provided for @linkCodeFixedAnswer.
  ///
  /// In ms, this message translates to:
  /// **'Jawapan ini tidak boleh diubah untuk dua MAXCOM Kiosk Box ini.'**
  String get linkCodeFixedAnswer;

  /// No description provided for @linkCodeKeepNewBox.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box baharu tiada data untuk dikekalkan.'**
  String get linkCodeKeepNewBox;

  /// No description provided for @linkCodeFinanceTick.
  ///
  /// In ms, this message translates to:
  /// **'Tandakan bahawa anda faham rekod kewangan tidak digabungkan.'**
  String get linkCodeFinanceTick;

  /// No description provided for @linkCodeRejected.
  ///
  /// In ms, this message translates to:
  /// **'Pautan ditolak.'**
  String get linkCodeRejected;

  /// No description provided for @linkCodeLinking.
  ///
  /// In ms, this message translates to:
  /// **'Pautan sedang dibuat. Cuba sebentar lagi.'**
  String get linkCodeLinking;

  /// No description provided for @linkCodeNotFound.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box itu tidak ditemui.'**
  String get linkCodeNotFound;

  /// No description provided for @linkCodeBadMessage.
  ///
  /// In ms, this message translates to:
  /// **'Jawapan tidak sah. Cuba lagi.'**
  String get linkCodeBadMessage;

  /// No description provided for @linkCodeUnknown.
  ///
  /// In ms, this message translates to:
  /// **'Pautan tidak dapat diteruskan. Cuba lagi.'**
  String get linkCodeUnknown;

  /// No description provided for @linkOutcomeFailed.
  ///
  /// In ms, this message translates to:
  /// **'Pautan tidak dapat disiapkan. Semak keadaan kedua-dua MAXCOM Kiosk Box, kemudian cuba lagi.'**
  String get linkOutcomeFailed;

  /// No description provided for @linkOutcomeCancelled.
  ///
  /// In ms, this message translates to:
  /// **'Anda membatalkan pautan. Tiada data diubah.'**
  String get linkOutcomeCancelled;

  /// No description provided for @linkOutcomeCancelledByPeer.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir MAXCOM Kiosk Box yang satu lagi membatalkan pautan. Tiada data diubah.'**
  String get linkOutcomeCancelledByPeer;

  /// No description provided for @linkOutcomeRejectedByPeer.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir MAXCOM Kiosk Box yang satu lagi menolak pautan. Tiada data diubah.'**
  String get linkOutcomeRejectedByPeer;

  /// No description provided for @linkOutcomeExpired.
  ///
  /// In ms, this message translates to:
  /// **'Masa tamat sebelum pautan selesai. Tiada data diubah.'**
  String get linkOutcomeExpired;

  /// No description provided for @linkOutcomeApproveTimeout.
  ///
  /// In ms, this message translates to:
  /// **'Kod tidak disetujui dalam masa 2 minit. Tiada data diubah.'**
  String get linkOutcomeApproveTimeout;

  /// No description provided for @linkOutcomeRestart.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box dimulakan semula semasa pautan. Tiada data diubah; mulakan pautan sekali lagi.'**
  String get linkOutcomeRestart;

  /// No description provided for @tvsTitle.
  ///
  /// In ms, this message translates to:
  /// **'Skrin TV dan MAXCOM Kiosk Box'**
  String get tvsTitle;

  /// No description provided for @tvsIntro.
  ///
  /// In ms, this message translates to:
  /// **'Satu MAXCOM Kiosk Box utama untuk seluruh surau. Tetapan dan kandungan dibuat sekali; setiap TV mengikutinya dalam beberapa saat.'**
  String get tvsIntro;

  /// No description provided for @tvsCount.
  ///
  /// In ms, this message translates to:
  /// **'{a} daripada {b} skrin bersambung'**
  String tvsCount(int a, int b);

  /// No description provided for @tvsSectionBoxes.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box'**
  String get tvsSectionBoxes;

  /// No description provided for @tvsSectionBrowsers.
  ///
  /// In ms, this message translates to:
  /// **'Skrin pelayar'**
  String get tvsSectionBrowsers;

  /// No description provided for @tvsMainBox.
  ///
  /// In ms, this message translates to:
  /// **'Box utama'**
  String get tvsMainBox;

  /// No description provided for @tvsFollowerBox.
  ///
  /// In ms, this message translates to:
  /// **'Box pengikut'**
  String get tvsFollowerBox;

  /// No description provided for @tvsBrowserScreen.
  ///
  /// In ms, this message translates to:
  /// **'Skrin pelayar'**
  String get tvsBrowserScreen;

  /// No description provided for @tvsRoleLine.
  ///
  /// In ms, this message translates to:
  /// **'{role}, versi {version}'**
  String tvsRoleLine(String role, String version);

  /// No description provided for @tvsConnected.
  ///
  /// In ms, this message translates to:
  /// **'Bersambung'**
  String get tvsConnected;

  /// No description provided for @tvsAwaySince.
  ///
  /// In ms, this message translates to:
  /// **'Tiada hubungan sejak {when}'**
  String tvsAwaySince(String when);

  /// No description provided for @tvsNeverSeen.
  ///
  /// In ms, this message translates to:
  /// **'Belum pernah bersambung'**
  String get tvsNeverSeen;

  /// No description provided for @tvsNotSeenSince.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dilihat sejak {date}'**
  String tvsNotSeenSince(String date);

  /// No description provided for @tvsRemoveStaleBody.
  ///
  /// In ms, this message translates to:
  /// **'Tanggalkan: MAXCOM Kiosk Box ini dikosongkan, termasuk sandarannya. Jika Box ini dihidupkan semula dan masih mengikut, ia mengosongkan dirinya sendiri.'**
  String get tvsRemoveStaleBody;

  /// No description provided for @tvsLinkedOn.
  ///
  /// In ms, this message translates to:
  /// **'Dipautkan {date}'**
  String tvsLinkedOn(String date);

  /// No description provided for @tvsRemoved.
  ///
  /// In ms, this message translates to:
  /// **'Ditanggalkan'**
  String get tvsRemoved;

  /// No description provided for @tvsRemovedOn.
  ///
  /// In ms, this message translates to:
  /// **'Ditanggalkan {date}'**
  String tvsRemovedOn(String date);

  /// No description provided for @tvsOpenSettings.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan TV ini'**
  String get tvsOpenSettings;

  /// No description provided for @tvsRemove.
  ///
  /// In ms, this message translates to:
  /// **'Tanggalkan'**
  String get tvsRemove;

  /// No description provided for @tvsRemoveTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tanggalkan {name}?'**
  String tvsRemoveTitle(String name);

  /// No description provided for @tvsRemoveBody.
  ///
  /// In ms, this message translates to:
  /// **'Tanggalkan: MAXCOM Kiosk Box ini dikosongkan, termasuk sandarannya.'**
  String get tvsRemoveBody;

  /// No description provided for @tvsRemovedToast.
  ///
  /// In ms, this message translates to:
  /// **'{name} ditanggalkan.'**
  String tvsRemovedToast(String name);

  /// No description provided for @tvsLinkOther.
  ///
  /// In ms, this message translates to:
  /// **'Pautkan MAXCOM Kiosk Box lain'**
  String get tvsLinkOther;

  /// No description provided for @tvsOlderBox.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box ini belum menyokong pautan Box. Kemas kini Box ini dahulu.'**
  String get tvsOlderBox;

  /// No description provided for @tvsEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Tiada skrin untuk dipaparkan.'**
  String get tvsEmpty;

  /// No description provided for @tvEdTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan TV ini'**
  String get tvEdTitle;

  /// No description provided for @tvEdFor.
  ///
  /// In ms, this message translates to:
  /// **'Untuk {name} sahaja. Yang lain mengikut tetapan surau.'**
  String tvEdFor(String name);

  /// No description provided for @tvEdName.
  ///
  /// In ms, this message translates to:
  /// **'Nama TV'**
  String get tvEdName;

  /// No description provided for @tvEdFollows.
  ///
  /// In ms, this message translates to:
  /// **'Ikut surau'**
  String get tvEdFollows;

  /// No description provided for @tvEdChanged.
  ///
  /// In ms, this message translates to:
  /// **'Diubah'**
  String get tvEdChanged;

  /// No description provided for @tvEdReset.
  ///
  /// In ms, this message translates to:
  /// **'Set semula'**
  String get tvEdReset;

  /// No description provided for @tvEdLiveSection.
  ///
  /// In ms, this message translates to:
  /// **'Siaran langsung'**
  String get tvEdLiveSection;

  /// No description provided for @tvEdShow.
  ///
  /// In ms, this message translates to:
  /// **'Papar siaran di TV ini'**
  String get tvEdShow;

  /// No description provided for @tvEdShowYes.
  ///
  /// In ms, this message translates to:
  /// **'Papar'**
  String get tvEdShowYes;

  /// No description provided for @tvEdShowNo.
  ///
  /// In ms, this message translates to:
  /// **'Tidak papar'**
  String get tvEdShowNo;

  /// No description provided for @tvEdShowOn.
  ///
  /// In ms, this message translates to:
  /// **'Kamera kuliah dipaparkan'**
  String get tvEdShowOn;

  /// No description provided for @tvEdShowOff.
  ///
  /// In ms, this message translates to:
  /// **'TV ini kekal pada paparan biasa'**
  String get tvEdShowOff;

  /// No description provided for @tvEdSound.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi siaran'**
  String get tvEdSound;

  /// No description provided for @tvEdSoundYes.
  ///
  /// In ms, this message translates to:
  /// **'Dengan bunyi'**
  String get tvEdSoundYes;

  /// No description provided for @tvEdSoundNo.
  ///
  /// In ms, this message translates to:
  /// **'Tanpa bunyi'**
  String get tvEdSoundNo;

  /// No description provided for @tvEdSoundOn.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi dari TV ini'**
  String get tvEdSoundOn;

  /// No description provided for @tvEdSoundOff.
  ///
  /// In ms, this message translates to:
  /// **'Gambar sahaja (untuk mengelakkan gema)'**
  String get tvEdSoundOff;

  /// No description provided for @tvEdVolume.
  ///
  /// In ms, this message translates to:
  /// **'Kelantangan siaran'**
  String get tvEdVolume;

  /// No description provided for @tvEdDisplay.
  ///
  /// In ms, this message translates to:
  /// **'Paparan'**
  String get tvEdDisplay;

  /// No description provided for @tvEdTemplate.
  ///
  /// In ms, this message translates to:
  /// **'Templat'**
  String get tvEdTemplate;

  /// No description provided for @tvEdTemplatePickTitle.
  ///
  /// In ms, this message translates to:
  /// **'Templat untuk TV ini'**
  String get tvEdTemplatePickTitle;

  /// No description provided for @tvEdTemplatePickHint.
  ///
  /// In ms, this message translates to:
  /// **'Pilih satu untuk TV ini sahaja, atau ikut surau.'**
  String get tvEdTemplatePickHint;

  /// No description provided for @tvEdLang.
  ///
  /// In ms, this message translates to:
  /// **'Bahasa TV'**
  String get tvEdLang;

  /// No description provided for @tvEdLangAuto.
  ///
  /// In ms, this message translates to:
  /// **'Automatik'**
  String get tvEdLangAuto;

  /// No description provided for @tvEdLangMs.
  ///
  /// In ms, this message translates to:
  /// **'Bahasa Melayu'**
  String get tvEdLangMs;

  /// No description provided for @tvEdLangEn.
  ///
  /// In ms, this message translates to:
  /// **'English'**
  String get tvEdLangEn;

  /// No description provided for @tvEdLangAr.
  ///
  /// In ms, this message translates to:
  /// **'العربية'**
  String get tvEdLangAr;

  /// No description provided for @tvEdContent.
  ///
  /// In ms, this message translates to:
  /// **'Kandungan'**
  String get tvEdContent;

  /// No description provided for @tvEdHide.
  ///
  /// In ms, this message translates to:
  /// **'Jenis yang disembunyikan di TV ini'**
  String get tvEdHide;

  /// No description provided for @tvEdHideNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada; semua jenis dipaparkan'**
  String get tvEdHideNone;

  /// No description provided for @tvEdHideHint.
  ///
  /// In ms, this message translates to:
  /// **'Ketik untuk menyembunyikan di TV ini. Kandungan masih dipaparkan di TV lain. Waktu solat, azan dan iqamah tidak boleh disembunyikan.'**
  String get tvEdHideHint;

  /// No description provided for @tvEdSounds.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi TV'**
  String get tvEdSounds;

  /// No description provided for @tvEdBeeps.
  ///
  /// In ms, this message translates to:
  /// **'Bip waktu solat'**
  String get tvEdBeeps;

  /// No description provided for @tvEdBeepsSub.
  ///
  /// In ms, this message translates to:
  /// **'Sebelum azan dan iqamah'**
  String get tvEdBeepsSub;

  /// No description provided for @tvEdAzan.
  ///
  /// In ms, this message translates to:
  /// **'Azan'**
  String get tvEdAzan;

  /// No description provided for @tvEdAzanSub.
  ///
  /// In ms, this message translates to:
  /// **'Dimainkan di TV ini'**
  String get tvEdAzanSub;

  /// No description provided for @tvEdAzanOffSub.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dimainkan (TV berdekatan sudah memainkannya)'**
  String get tvEdAzanOffSub;

  /// No description provided for @tvEdTilawah.
  ///
  /// In ms, this message translates to:
  /// **'Tilawah'**
  String get tvEdTilawah;

  /// No description provided for @tvEdTilawahSub.
  ///
  /// In ms, this message translates to:
  /// **'Sebelum Subuh dan Jumaat'**
  String get tvEdTilawahSub;

  /// No description provided for @tvEdOn.
  ///
  /// In ms, this message translates to:
  /// **'Hidup'**
  String get tvEdOn;

  /// No description provided for @tvEdOff.
  ///
  /// In ms, this message translates to:
  /// **'Mati'**
  String get tvEdOff;

  /// No description provided for @tvEdSaved.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan TV disimpan.'**
  String get tvEdSaved;

  /// No description provided for @tvKindKuliah.
  ///
  /// In ms, this message translates to:
  /// **'Kuliah'**
  String get tvKindKuliah;

  /// No description provided for @tvKindPengumuman.
  ///
  /// In ms, this message translates to:
  /// **'Pengumuman'**
  String get tvKindPengumuman;

  /// No description provided for @tvKindTicker.
  ///
  /// In ms, this message translates to:
  /// **'Teks bergerak'**
  String get tvKindTicker;

  /// No description provided for @tvKindPoster.
  ///
  /// In ms, this message translates to:
  /// **'Poster'**
  String get tvKindPoster;

  /// No description provided for @tvKindVideo.
  ///
  /// In ms, this message translates to:
  /// **'Video'**
  String get tvKindVideo;

  /// No description provided for @tvKindProgramKhas.
  ///
  /// In ms, this message translates to:
  /// **'Program khas'**
  String get tvKindProgramKhas;

  /// No description provided for @tvKindTakwim.
  ///
  /// In ms, this message translates to:
  /// **'Takwim'**
  String get tvKindTakwim;

  /// No description provided for @tvKindHadis.
  ///
  /// In ms, this message translates to:
  /// **'Hadis'**
  String get tvKindHadis;

  /// No description provided for @tvKindWorldTime.
  ///
  /// In ms, this message translates to:
  /// **'Waktu dunia'**
  String get tvKindWorldTime;

  /// No description provided for @tvKindTugasan.
  ///
  /// In ms, this message translates to:
  /// **'Tugasan'**
  String get tvKindTugasan;

  /// No description provided for @tvKindZikir.
  ///
  /// In ms, this message translates to:
  /// **'Zikir'**
  String get tvKindZikir;

  /// No description provided for @tvKindTabung.
  ///
  /// In ms, this message translates to:
  /// **'Tabung surau'**
  String get tvKindTabung;

  /// No description provided for @backupLine.
  ///
  /// In ms, this message translates to:
  /// **'Sandaran sebelum pautan: {time}, {size}'**
  String backupLine(String time, String size);

  /// No description provided for @backupDrop.
  ///
  /// In ms, this message translates to:
  /// **'Buang sandaran'**
  String get backupDrop;

  /// No description provided for @backupDropTitle.
  ///
  /// In ms, this message translates to:
  /// **'Buang sandaran?'**
  String get backupDropTitle;

  /// No description provided for @backupDropBody.
  ///
  /// In ms, this message translates to:
  /// **'Selepas ini Box ini tidak boleh kembali ke data {date}.'**
  String backupDropBody(String date);

  /// No description provided for @backupWordDrop.
  ///
  /// In ms, this message translates to:
  /// **'BUANG'**
  String get backupWordDrop;

  /// No description provided for @backupConfirmLabel.
  ///
  /// In ms, this message translates to:
  /// **'Taip {word} untuk mengesahkan'**
  String backupConfirmLabel(String word);

  /// No description provided for @backupKeptLine.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan ini boleh ditukar hingga {date}'**
  String backupKeptLine(String date);

  /// No description provided for @backupKeptDrop.
  ///
  /// In ms, this message translates to:
  /// **'Buang data lama'**
  String get backupKeptDrop;

  /// No description provided for @backupKeptDropTitle.
  ///
  /// In ms, this message translates to:
  /// **'Buang data lama?'**
  String get backupKeptDropTitle;

  /// No description provided for @backupKeptDropBody.
  ///
  /// In ms, this message translates to:
  /// **'Data lama ({size}) dibuang dan tidak boleh dipulihkan.'**
  String backupKeptDropBody(String size);

  /// No description provided for @backupRestore.
  ///
  /// In ms, this message translates to:
  /// **'Kembali ke data sebelum dipautkan'**
  String get backupRestore;

  /// No description provided for @backupRestoreTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kembali ke data sebelum dipautkan?'**
  String get backupRestoreTitle;

  /// No description provided for @backupRestoreBody.
  ///
  /// In ms, this message translates to:
  /// **'Data kembali ke keadaan {date}. Box ini dimulakan semula. Telefon Pentadbir terus berfungsi; telefon lain menyertainya sekali lagi dengan kod QR daripada Pentadbir.'**
  String backupRestoreBody(String date);

  /// No description provided for @backupWordRestore.
  ///
  /// In ms, this message translates to:
  /// **'KEMBALI'**
  String get backupWordRestore;

  /// No description provided for @backupDroppedToast.
  ///
  /// In ms, this message translates to:
  /// **'Sandaran dibuang.'**
  String get backupDroppedToast;

  /// No description provided for @backupKeptDroppedToast.
  ///
  /// In ms, this message translates to:
  /// **'Data lama dibuang.'**
  String get backupKeptDroppedToast;

  /// No description provided for @backupRestoredToast.
  ///
  /// In ms, this message translates to:
  /// **'Box ini dimulakan semula. Setiap telefon perlu menyertainya sekali lagi.'**
  String get backupRestoredToast;

  /// No description provided for @linkCodeHasFollowers.
  ///
  /// In ms, this message translates to:
  /// **'Box ini masih mempunyai Box pengikut. Tanggalkan Box pengikut dahulu.'**
  String get linkCodeHasFollowers;

  /// No description provided for @linkCodeKeptExists.
  ///
  /// In ms, this message translates to:
  /// **'Data lama masih ada. Buang data lama dahulu.'**
  String get linkCodeKeptExists;

  /// No description provided for @linkCodeOtherVolume.
  ///
  /// In ms, this message translates to:
  /// **'Sandaran berada di storan lain dan tidak boleh dipulihkan di sini.'**
  String get linkCodeOtherVolume;

  /// No description provided for @linkCodeConfirmRequired.
  ///
  /// In ms, this message translates to:
  /// **'Taip perkataan pengesahan dahulu.'**
  String get linkCodeConfirmRequired;

  /// No description provided for @linkCodeNoBackup.
  ///
  /// In ms, this message translates to:
  /// **'Tiada sandaran lagi.'**
  String get linkCodeNoBackup;

  /// No description provided for @linkCodeKeptData.
  ///
  /// In ms, this message translates to:
  /// **'Data lama disimpan hingga {date}. Buang data lama untuk memaut sekarang.'**
  String linkCodeKeptData(String date);

  /// No description provided for @linkCodeKeptDataNoDate.
  ///
  /// In ms, this message translates to:
  /// **'Data lama masih disimpan. Buang data lama untuk memaut sekarang.'**
  String get linkCodeKeptDataNoDate;

  /// No description provided for @liveViewersTitle.
  ///
  /// In ms, this message translates to:
  /// **'TV yang memaparkan siaran'**
  String get liveViewersTitle;

  /// No description provided for @liveViewerPlaying.
  ///
  /// In ms, this message translates to:
  /// **'memaparkan'**
  String get liveViewerPlaying;

  /// No description provided for @liveViewerConnecting.
  ///
  /// In ms, this message translates to:
  /// **'menyambung'**
  String get liveViewerConnecting;

  /// No description provided for @liveViewerOff.
  ///
  /// In ms, this message translates to:
  /// **'tidak memaparkan siaran'**
  String get liveViewerOff;

  /// No description provided for @peopleTabScreens.
  ///
  /// In ms, this message translates to:
  /// **'TV dan Box'**
  String get peopleTabScreens;

  /// No description provided for @linkPeopleTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pengguna selepas pautan'**
  String get linkPeopleTitle;

  /// No description provided for @linkPeopleAdded.
  ///
  /// In ms, this message translates to:
  /// **'{count, plural, =1{1 orang ditambah daripada {box}} other{{count} orang ditambah daripada {box}}}'**
  String linkPeopleAdded(int count, String box);

  /// No description provided for @linkPeopleAddedNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada orang baharu daripada {box} untuk ditambah.'**
  String linkPeopleAddedNone(String box);

  /// No description provided for @linkPeopleSameTitle.
  ///
  /// In ms, this message translates to:
  /// **'Sama (nombor telefon sama)'**
  String get linkPeopleSameTitle;

  /// No description provided for @linkPeopleSameHint.
  ///
  /// In ms, this message translates to:
  /// **'Mereka ada di kedua-dua Box dan hanya disenaraikan sekali. Peranan di Box yang dikekalkan terus berlaku.'**
  String get linkPeopleSameHint;

  /// No description provided for @linkPeopleRolesTitle.
  ///
  /// In ms, this message translates to:
  /// **'Peranan yang berbeza'**
  String get linkPeopleRolesTitle;

  /// No description provided for @linkPeopleRoleHead.
  ///
  /// In ms, this message translates to:
  /// **'{name}, telefon berakhir {phone4}'**
  String linkPeopleRoleHead(String name, String phone4);

  /// No description provided for @linkPeopleRoleStays.
  ///
  /// In ms, this message translates to:
  /// **'Kekal: {roles}'**
  String linkPeopleRoleStays(String roles);

  /// No description provided for @linkPeopleRoleOther.
  ///
  /// In ms, this message translates to:
  /// **'Di {box}: {roles}'**
  String linkPeopleRoleOther(String box, String roles);

  /// No description provided for @linkPeopleRoleAddLabel.
  ///
  /// In ms, this message translates to:
  /// **'Tambah satu peranan daripada {box}:'**
  String linkPeopleRoleAddLabel(String box);

  /// No description provided for @linkPeopleRoleChangeNote.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan ini membuat semakan baharu. Persetujuan kedua-dua pentadbir dibatalkan dan perlu diberi semula.'**
  String get linkPeopleRoleChangeNote;

  /// No description provided for @linkPeopleNoRole.
  ///
  /// In ms, this message translates to:
  /// **'tiada peranan'**
  String get linkPeopleNoRole;

  /// No description provided for @linkPeopleNamesTitle.
  ///
  /// In ms, this message translates to:
  /// **'Nama yang sama'**
  String get linkPeopleNamesTitle;

  /// No description provided for @linkPeopleNameAsk.
  ///
  /// In ms, this message translates to:
  /// **'{name} di {box} ada nama yang sama dengan {keptName}, tetapi nombor telefonnya tidak sepadan.'**
  String linkPeopleNameAsk(String name, String box, String keptName);

  /// No description provided for @linkPeopleSameYes.
  ///
  /// In ms, this message translates to:
  /// **'Orang yang sama'**
  String get linkPeopleSameYes;

  /// No description provided for @linkPeopleSameNo.
  ///
  /// In ms, this message translates to:
  /// **'Orang berbeza'**
  String get linkPeopleSameNo;

  /// No description provided for @linkPeopleAdminsTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir selepas pautan'**
  String get linkPeopleAdminsTitle;

  /// No description provided for @linkPeopleAdminsNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada pentadbir'**
  String get linkPeopleAdminsNone;

  /// No description provided for @linkPeopleTickets.
  ///
  /// In ms, this message translates to:
  /// **'{n, plural, =0{Tiada telefon akan diminta menyambung ke Box utama} other{{n} telefon akan diminta menyambung ke Box utama}}'**
  String linkPeopleTickets(int n);

  /// No description provided for @linkCodePeopleAnswer.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan tentang pengguna tidak lagi sesuai dengan senarai. Lihat semula bahagian Pengguna di atas.'**
  String get linkCodePeopleAnswer;

  /// No description provided for @moveAskTitle.
  ///
  /// In ms, this message translates to:
  /// **'Surau anda kini diurus dari MAXCOM Kiosk Box utama {master}. Sambung sekarang?'**
  String moveAskTitle(String master);

  /// No description provided for @moveAskBody.
  ///
  /// In ms, this message translates to:
  /// **'Satu ketik, kemudian tetapkan PIN baharu. Anda tidak memerlukan kod sertai.'**
  String get moveAskBody;

  /// No description provided for @moveConnect.
  ///
  /// In ms, this message translates to:
  /// **'Sambung sekarang'**
  String get moveConnect;

  /// No description provided for @moveLater.
  ///
  /// In ms, this message translates to:
  /// **'Kemudian'**
  String get moveLater;

  /// No description provided for @moveChecking.
  ///
  /// In ms, this message translates to:
  /// **'Menyemak Box anda'**
  String get moveChecking;

  /// No description provided for @movePinBody.
  ///
  /// In ms, this message translates to:
  /// **'Tetapkan PIN baharu untuk {master}. PIN lama tidak dibawa.'**
  String movePinBody(String master);

  /// No description provided for @moveWorking.
  ///
  /// In ms, this message translates to:
  /// **'Menyambung ke {master}'**
  String moveWorking(String master);

  /// No description provided for @moveDone.
  ///
  /// In ms, this message translates to:
  /// **'Anda kini disambungkan ke {master}.'**
  String moveDone(String master);

  /// No description provided for @moveDoneButton.
  ///
  /// In ms, this message translates to:
  /// **'Teruskan'**
  String get moveDoneButton;

  /// No description provided for @moveNeedCodeTitle.
  ///
  /// In ms, this message translates to:
  /// **'Perlu kod sertai'**
  String get moveNeedCodeTitle;

  /// No description provided for @moveNeedCode.
  ///
  /// In ms, this message translates to:
  /// **'Minta kod sertai daripada Pentadbir {master}.'**
  String moveNeedCode(String master);

  /// No description provided for @moveNeedCodeNoName.
  ///
  /// In ms, this message translates to:
  /// **'Minta kod sertai daripada Pentadbir.'**
  String get moveNeedCodeNoName;

  /// No description provided for @moveAway.
  ///
  /// In ms, this message translates to:
  /// **'Buka aplikasi di Wi-Fi surau sekali untuk menyambung ke Box utama'**
  String get moveAway;

  /// No description provided for @moveTooMany.
  ///
  /// In ms, this message translates to:
  /// **'Terlalu banyak percubaan. Cuba sebentar lagi.'**
  String get moveTooMany;

  /// No description provided for @moveWrongBox.
  ///
  /// In ms, this message translates to:
  /// **'Box yang menjawab bukan Box utama yang dinyatakan. Tiada apa yang diubah.'**
  String get moveWrongBox;

  /// No description provided for @moveBadPointer.
  ///
  /// In ms, this message translates to:
  /// **'Jawapan Box lama tidak dapat dibaca. Cuba lagi atau minta kod sertai daripada Pentadbir.'**
  String get moveBadPointer;

  /// No description provided for @moveRetry.
  ///
  /// In ms, this message translates to:
  /// **'Cuba lagi'**
  String get moveRetry;

  /// No description provided for @moveJoinScan.
  ///
  /// In ms, this message translates to:
  /// **'Imbas kod sertai'**
  String get moveJoinScan;

  /// No description provided for @moveJoinPaste.
  ///
  /// In ms, this message translates to:
  /// **'Tampal kod'**
  String get moveJoinPaste;

  /// No description provided for @moveJoinHint.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir Box utama membuat kod sertai di Pengguna & peranti. Imbas kod QR itu atau tampal teksnya.'**
  String get moveJoinHint;

  /// No description provided for @moveJoinCodeLabel.
  ///
  /// In ms, this message translates to:
  /// **'Kod sertai'**
  String get moveJoinCodeLabel;

  /// No description provided for @moveBannerTitle.
  ///
  /// In ms, this message translates to:
  /// **'Sambung ke Box utama'**
  String get moveBannerTitle;

  /// No description provided for @moveBannerBody.
  ///
  /// In ms, this message translates to:
  /// **'Surau anda kini diurus dari Box utama. Sambung untuk terus menggunakan aplikasi.'**
  String get moveBannerBody;

  /// No description provided for @openByNameTitle.
  ///
  /// In ms, this message translates to:
  /// **'Buka melalui nama MAXCOM'**
  String get openByNameTitle;

  /// No description provided for @openByNameBody.
  ///
  /// In ms, this message translates to:
  /// **'Alamat IP MAXCOM boleh berubah. Jika iPad atau komputer ini didaftarkan melalui alamat IP, ia perlu didaftarkan semula apabila alamat itu berubah. Buka {origin} dan imbas kod ini sekali lagi di sana.'**
  String openByNameBody(String origin);

  /// No description provided for @openByNameButton.
  ///
  /// In ms, this message translates to:
  /// **'Buka {host}'**
  String openByNameButton(String host);

  /// No description provided for @openByNameKeepIp.
  ///
  /// In ms, this message translates to:
  /// **'Teruskan dengan alamat IP'**
  String get openByNameKeepIp;

  /// No description provided for @openByNameDeviceBody.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini didaftarkan melalui alamat IP. Jika alamat MAXCOM berubah, pendaftaran ini tidak dapat digunakan lagi. Supaya pendaftaran kekal, buka {origin} dan daftarkan peranti ini di sana.'**
  String openByNameDeviceBody(String origin);

  /// No description provided for @liveDestUnconfirmed.
  ///
  /// In ms, this message translates to:
  /// **'Belum dapat disahkan dengan MAXCOM'**
  String get liveDestUnconfirmed;

  /// No description provided for @liveDestSaving.
  ///
  /// In ms, this message translates to:
  /// **'Menyimpan pilihan'**
  String get liveDestSaving;

  /// No description provided for @liveDestPerBoxNote.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan ini disimpan untuk MAXCOM Kiosk Box ini sahaja. Setiap MAXCOM Kiosk Box menggunakan saluran YouTube sendiri.'**
  String get liveDestPerBoxNote;

  /// No description provided for @liveDestRecUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman: Tidak tersedia'**
  String get liveDestRecUnavailable;

  /// No description provided for @liveMineTitle.
  ///
  /// In ms, this message translates to:
  /// **'Siaran anda masih berjalan'**
  String get liveMineTitle;

  /// No description provided for @liveMineResume.
  ///
  /// In ms, this message translates to:
  /// **'Sambung semula'**
  String get liveMineResume;

  /// No description provided for @liveMineStillSending.
  ///
  /// In ms, this message translates to:
  /// **'Siaran masih dihantar dari telefon ini'**
  String get liveMineStillSending;

  /// No description provided for @liveStoppedCameraLost.
  ///
  /// In ms, this message translates to:
  /// **'Siaran dihentikan kerana kamera luaran terputus'**
  String get liveStoppedCameraLost;

  /// No description provided for @liveStoppedByBox.
  ///
  /// In ms, this message translates to:
  /// **'Siaran dihentikan oleh MAXCOM'**
  String get liveStoppedByBox;

  /// No description provided for @liveStoppedByAdmin.
  ///
  /// In ms, this message translates to:
  /// **'Siaran dihentikan oleh pentadbir'**
  String get liveStoppedByAdmin;

  /// No description provided for @liveVideoPathLabel.
  ///
  /// In ms, this message translates to:
  /// **'Video diambil oleh'**
  String get liveVideoPathLabel;

  /// No description provided for @liveVideoPathDevice.
  ///
  /// In ms, this message translates to:
  /// **'Telefon ini'**
  String get liveVideoPathDevice;

  /// No description provided for @liveVideoPathBox.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box'**
  String get liveVideoPathBox;

  /// No description provided for @liveVideoPathBoxNote.
  ///
  /// In ms, this message translates to:
  /// **'Telefon hanya mengawal siaran. Rakaman pada telefon tidak tersedia.'**
  String get liveVideoPathBoxNote;

  /// No description provided for @liveCamCtlTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kawalan kamera'**
  String get liveCamCtlTitle;

  /// No description provided for @liveCamCtlBrightness.
  ///
  /// In ms, this message translates to:
  /// **'Kecerahan'**
  String get liveCamCtlBrightness;

  /// No description provided for @liveCamCtlBrightnessDown.
  ///
  /// In ms, this message translates to:
  /// **'Kurangkan kecerahan'**
  String get liveCamCtlBrightnessDown;

  /// No description provided for @liveCamCtlBrightnessUp.
  ///
  /// In ms, this message translates to:
  /// **'Tambah kecerahan'**
  String get liveCamCtlBrightnessUp;

  /// No description provided for @liveCamCtlPosition.
  ///
  /// In ms, this message translates to:
  /// **'Kedudukan'**
  String get liveCamCtlPosition;

  /// No description provided for @liveCamCtlHome.
  ///
  /// In ms, this message translates to:
  /// **'Asal'**
  String get liveCamCtlHome;

  /// No description provided for @liveCamCtlTracking.
  ///
  /// In ms, this message translates to:
  /// **'Jejak automatik'**
  String get liveCamCtlTracking;

  /// No description provided for @liveCamCtlSent.
  ///
  /// In ms, this message translates to:
  /// **'Arahan dihantar ke kamera'**
  String get liveCamCtlSent;

  /// No description provided for @liveCamCtlConfirmed.
  ///
  /// In ms, this message translates to:
  /// **'Kamera menjawab'**
  String get liveCamCtlConfirmed;

  /// No description provided for @liveCamCtlFailed.
  ///
  /// In ms, this message translates to:
  /// **'Arahan tidak sampai ke kamera'**
  String get liveCamCtlFailed;

  /// No description provided for @liveCamCtlAllow.
  ///
  /// In ms, this message translates to:
  /// **'Benarkan kawalan kamera'**
  String get liveCamCtlAllow;

  /// No description provided for @liveCamCtlAllowNote.
  ///
  /// In ms, this message translates to:
  /// **'Hanya untuk kamera yang menyokong kawalan melalui rangkaian.'**
  String get liveCamCtlAllowNote;

  /// No description provided for @liveCamCtlApply.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan tetapan kamera'**
  String get liveCamCtlApply;

  /// No description provided for @liveCamCtlFocus.
  ///
  /// In ms, this message translates to:
  /// **'Fokus'**
  String get liveCamCtlFocus;

  /// No description provided for @liveCamCtlFocusContinuous.
  ///
  /// In ms, this message translates to:
  /// **'Berterusan'**
  String get liveCamCtlFocusContinuous;

  /// No description provided for @liveCamCtlFocusSingle.
  ///
  /// In ms, this message translates to:
  /// **'Sekali'**
  String get liveCamCtlFocusSingle;

  /// No description provided for @liveCamCtlFocusManual.
  ///
  /// In ms, this message translates to:
  /// **'Manual'**
  String get liveCamCtlFocusManual;

  /// No description provided for @liveCamCtlTrackingOff.
  ///
  /// In ms, this message translates to:
  /// **'Mati'**
  String get liveCamCtlTrackingOff;

  /// No description provided for @liveCamCtlTrackingHuman.
  ///
  /// In ms, this message translates to:
  /// **'Orang'**
  String get liveCamCtlTrackingHuman;

  /// No description provided for @liveCamCtlApplyOnLive.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan semasa siaran bermula'**
  String get liveCamCtlApplyOnLive;

  /// No description provided for @liveCamCtlProfileTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan kamera'**
  String get liveCamCtlProfileTitle;

  /// No description provided for @liveCamCtlAllowNa.
  ///
  /// In ms, this message translates to:
  /// **'Tidak tersedia untuk kamera ini.'**
  String get liveCamCtlAllowNa;

  /// No description provided for @liveCamCtlScanning.
  ///
  /// In ms, this message translates to:
  /// **'Menyemak kamera...'**
  String get liveCamCtlScanning;

  /// No description provided for @liveCamCtlScanningNote.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM sedang bertanya kepada kamera apa yang boleh dikawal. Biasanya beberapa saat sahaja.'**
  String get liveCamCtlScanningNote;

  /// No description provided for @liveCamCtlSupported.
  ///
  /// In ms, this message translates to:
  /// **'Kamera ini boleh dikawal dari MAXCOM'**
  String get liveCamCtlSupported;

  /// No description provided for @liveCamCtlModel.
  ///
  /// In ms, this message translates to:
  /// **'Model {model}'**
  String liveCamCtlModel(String model);

  /// No description provided for @liveCamCtlVia.
  ///
  /// In ms, this message translates to:
  /// **'melalui'**
  String get liveCamCtlVia;

  /// No description provided for @liveCamCtlCheckAgain.
  ///
  /// In ms, this message translates to:
  /// **'Semak semula'**
  String get liveCamCtlCheckAgain;

  /// No description provided for @liveCamCtlCheckNotDuringLive.
  ///
  /// In ms, this message translates to:
  /// **'Semakan tidak boleh dibuat semasa siaran berjalan.'**
  String get liveCamCtlCheckNotDuringLive;

  /// No description provided for @liveCamCtlStdNote.
  ///
  /// In ms, this message translates to:
  /// **'Kamera ini dikawal melalui piawaian umum, jadi hanya kedudukan dan kembali ke asal yang tersedia.'**
  String get liveCamCtlStdNote;

  /// No description provided for @liveCamCtlNoneTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kamera ini tidak boleh dikawal dari MAXCOM.'**
  String get liveCamCtlNoneTitle;

  /// No description provided for @liveCamCtlNoneNote.
  ///
  /// In ms, this message translates to:
  /// **'Gambar dan bunyi tetap berfungsi seperti biasa. Jika tetapan kamera baru ditukar, semak semula.'**
  String get liveCamCtlNoneNote;

  /// No description provided for @liveCamCtlBackHome.
  ///
  /// In ms, this message translates to:
  /// **'Kembali ke asal'**
  String get liveCamCtlBackHome;

  /// No description provided for @liveCamCtlPowerTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kuasa kamera'**
  String get liveCamCtlPowerTitle;

  /// No description provided for @liveCamCtlPowerOn.
  ///
  /// In ms, this message translates to:
  /// **'Hidup'**
  String get liveCamCtlPowerOn;

  /// No description provided for @liveCamCtlPowerStandby.
  ///
  /// In ms, this message translates to:
  /// **'Berehat'**
  String get liveCamCtlPowerStandby;

  /// No description provided for @liveCamCtlToStandby.
  ///
  /// In ms, this message translates to:
  /// **'Rehatkan'**
  String get liveCamCtlToStandby;

  /// No description provided for @liveCamCtlTurnOn.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan'**
  String get liveCamCtlTurnOn;

  /// No description provided for @liveCamCtlPowerNote.
  ///
  /// In ms, this message translates to:
  /// **'Rehat bukan tutup sepenuhnya. Kamera kekal pada rangkaian supaya boleh dihidupkan semula dari sini.'**
  String get liveCamCtlPowerNote;

  /// No description provided for @liveCamCtlStandbyNotDuringLive.
  ///
  /// In ms, this message translates to:
  /// **'Tidak boleh direhatkan semasa siaran berjalan.'**
  String get liveCamCtlStandbyNotDuringLive;

  /// No description provided for @liveCamCtlWakeOnLive.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan kamera sebelum siaran bermula'**
  String get liveCamCtlWakeOnLive;

  /// No description provided for @liveCamCtlWakeOnLiveNote.
  ///
  /// In ms, this message translates to:
  /// **'Jika kamera sedang berehat, MAXCOM menghidupkannya dahulu.'**
  String get liveCamCtlWakeOnLiveNote;

  /// No description provided for @liveCamCtlStandbyTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kamera sedang berehat'**
  String get liveCamCtlStandbyTitle;

  /// No description provided for @liveCamCtlStandbyNote.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan kamera dahulu. Kawalan lain boleh digunakan selepas itu.'**
  String get liveCamCtlStandbyNote;

  /// No description provided for @liveCamCtlTurnOnCamera.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan kamera'**
  String get liveCamCtlTurnOnCamera;

  /// No description provided for @liveCamCtlWaking.
  ///
  /// In ms, this message translates to:
  /// **'Kamera sedang dihidupkan. Keadaannya disemak sebentar lagi.'**
  String get liveCamCtlWaking;

  /// No description provided for @liveCamCtlResting.
  ///
  /// In ms, this message translates to:
  /// **'Kamera sedang direhatkan. Keadaannya disemak sebentar lagi.'**
  String get liveCamCtlResting;

  /// No description provided for @liveCameraHeavyWarn.
  ///
  /// In ms, this message translates to:
  /// **'Aliran video kamera terlalu besar untuk YouTube. Turunkan kepada 720p, 3 hingga 4 Mbps pada kamera.'**
  String get liveCameraHeavyWarn;

  /// No description provided for @liveRecNoBoxPullStart.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman tidak ditawarkan kerana video diambil oleh MAXCOM Kiosk Box. Telefon ini tidak menerima gambar kamera, jadi tiada apa yang boleh dirakam pada telefon. Untuk merakam, pilih Video diambil oleh: Telefon ini.'**
  String get liveRecNoBoxPullStart;

  /// No description provided for @liveRecNoBoxPullSummary.
  ///
  /// In ms, this message translates to:
  /// **'Siaran ini tidak dirakam pada telefon kerana video diambil oleh MAXCOM Kiosk Box, bukan oleh telefon ini. Jika YouTube dipilih, salinan siaran ada di YouTube.'**
  String get liveRecNoBoxPullSummary;

  /// No description provided for @liveCameraInUseBy.
  ///
  /// In ms, this message translates to:
  /// **'Kamera sedang digunakan oleh {device} sejak {since}.'**
  String liveCameraInUseBy(String device, String since);

  /// No description provided for @liveCameraInUseByBox.
  ///
  /// In ms, this message translates to:
  /// **'Kamera sedang digunakan oleh MAXCOM Kiosk Box sejak {since}.'**
  String liveCameraInUseByBox(String since);

  /// No description provided for @liveCameraJoinNote.
  ///
  /// In ms, this message translates to:
  /// **'Telefon ini memaparkan gambar yang sama melalui MAXCOM dan tidak menyambung terus ke kamera.'**
  String get liveCameraJoinNote;

  /// No description provided for @errcCameraInUse.
  ///
  /// In ms, this message translates to:
  /// **'Kamera sedang digunakan oleh peranti lain. Gambar dikongsi melalui MAXCOM.'**
  String get errcCameraInUse;

  /// No description provided for @errcSourceInUse.
  ///
  /// In ms, this message translates to:
  /// **'Sumber video ini sedang digunakan dalam siaran langsung. Ubah selepas siaran tamat.'**
  String get errcSourceInUse;

  /// No description provided for @errcSourceNotFound.
  ///
  /// In ms, this message translates to:
  /// **'Sumber video ini sudah tiada. Pilih sumber lain.'**
  String get errcSourceNotFound;

  /// No description provided for @errcSourceError.
  ///
  /// In ms, this message translates to:
  /// **'Sumber video tidak dapat diproses. Cuba sekali lagi.'**
  String get errcSourceError;

  /// No description provided for @errcBoxOld.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM di surau perlu dikemas kini dahulu sebelum sumber video boleh ditetapkan dari luar surau.'**
  String get errcBoxOld;

  /// No description provided for @liveWarnWeakPhoneWifi.
  ///
  /// In ms, this message translates to:
  /// **'Isyarat Wi-Fi telefon lemah. Gambar mungkin tersekat.'**
  String get liveWarnWeakPhoneWifi;

  /// No description provided for @errcResumeMismatch.
  ///
  /// In ms, this message translates to:
  /// **'Siaran yang sedang berjalan tidak sama dengan pilihan ini. Hentikan siaran itu dahulu, kemudian mula semula.'**
  String get errcResumeMismatch;

  /// No description provided for @errcYoutubeLiveNotEnabled.
  ///
  /// In ms, this message translates to:
  /// **'Siaran langsung belum diaktifkan pada saluran YouTube ini.'**
  String get errcYoutubeLiveNotEnabled;

  /// No description provided for @errcBoxClockWrong.
  ///
  /// In ms, this message translates to:
  /// **'Jam MAXCOM tidak tepat. Betulkan jam dan cuba lagi.'**
  String get errcBoxClockWrong;

  /// No description provided for @errcYoutubeBusyOtherBox.
  ///
  /// In ms, this message translates to:
  /// **'YouTube sedang digunakan oleh MAXCOM Kiosk Box lain.'**
  String get errcYoutubeBusyOtherBox;

  /// No description provided for @errcTooManyViewers.
  ///
  /// In ms, this message translates to:
  /// **'Had paparan siaran langsung telah dicapai'**
  String get errcTooManyViewers;

  /// No description provided for @errcYoutubeBroadcastOpen.
  ///
  /// In ms, this message translates to:
  /// **'Siaran YouTube belum ditutup. Cuba lagi dalam beberapa minit.'**
  String get errcYoutubeBroadcastOpen;

  /// No description provided for @errcAlreadyUploading.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman siaran ini sedang dimuat naik dari peranti lain.'**
  String get errcAlreadyUploading;

  /// No description provided for @liveNotifStop.
  ///
  /// In ms, this message translates to:
  /// **'Hentikan siaran'**
  String get liveNotifStop;

  /// No description provided for @liveNotifTitle.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM sedang bersiaran'**
  String get liveNotifTitle;

  /// No description provided for @uploadNotifTitle.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM memuat naik rakaman'**
  String get uploadNotifTitle;

  /// No description provided for @uploadNotifChannel.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik rakaman'**
  String get uploadNotifChannel;

  /// No description provided for @syncBoxFailed.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat menyelaras dengan MAXCOM'**
  String get syncBoxFailed;

  /// No description provided for @settingsChangedElsewhereNow.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan ini baru diubah pada peranti lain'**
  String get settingsChangedElsewhereNow;

  /// No description provided for @settingsReload.
  ///
  /// In ms, this message translates to:
  /// **'Muat semula'**
  String get settingsReload;

  /// No description provided for @settingsMaybeStale.
  ///
  /// In ms, this message translates to:
  /// **'Mungkin belum terkini'**
  String get settingsMaybeStale;

  /// No description provided for @cameraResetBody.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan lanjutan akan dikembalikan kepada tetapan asal. Kamera kekal dihidupkan.'**
  String get cameraResetBody;

  /// No description provided for @cameraFoundByPort.
  ///
  /// In ms, this message translates to:
  /// **'Peranti yang menjawab pada port kamera'**
  String get cameraFoundByPort;

  /// No description provided for @uploadReasonNoBox.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat menghubungi MAXCOM'**
  String get uploadReasonNoBox;

  /// No description provided for @uploadAwaitingConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu pengesahan'**
  String get uploadAwaitingConfirm;

  /// No description provided for @uploadErrorEmptyFile.
  ///
  /// In ms, this message translates to:
  /// **'Fail rakaman kosong'**
  String get uploadErrorEmptyFile;

  /// No description provided for @uploadEarlierEntry.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik rakaman terdahulu'**
  String get uploadEarlierEntry;

  /// No description provided for @liveGapReplaceAsk.
  ///
  /// In ms, this message translates to:
  /// **'Siaran tadi terputus selama {minutes} minit. Gantikan dengan rakaman penuh?'**
  String liveGapReplaceAsk(int minutes);

  /// No description provided for @liveGapReplaceYes.
  ///
  /// In ms, this message translates to:
  /// **'Ganti'**
  String get liveGapReplaceYes;

  /// No description provided for @liveGapReplaceNo.
  ///
  /// In ms, this message translates to:
  /// **'Tidak'**
  String get liveGapReplaceNo;

  /// No description provided for @liveYoutubeSignOutOtherBoxes.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM Kiosk Box lain yang menggunakan akaun YouTube ini perlu disambung semula.'**
  String get liveYoutubeSignOutOtherBoxes;

  /// No description provided for @errcYoutubeClientRefused.
  ///
  /// In ms, this message translates to:
  /// **'Fail klien YouTube ditolak oleh Google. Hubungi Pentadbir MAXCOM.'**
  String get errcYoutubeClientRefused;

  /// No description provided for @errcUploadAbandoned.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik ini telah dibatalkan'**
  String get errcUploadAbandoned;

  /// No description provided for @liveStoppedUnattended.
  ///
  /// In ms, this message translates to:
  /// **'Siaran dihentikan kerana sambungan telefon ke MAXCOM terputus lebih daripada 10 minit'**
  String get liveStoppedUnattended;

  /// No description provided for @liveWarnCameraH265.
  ///
  /// In ms, this message translates to:
  /// **'Kamera menghantar video H.265, yang tidak dapat disiarkan melalui MAXCOM. Tukar kamera kepada H.264.'**
  String get liveWarnCameraH265;

  /// No description provided for @unlinkTitle.
  ///
  /// In ms, this message translates to:
  /// **'Putuskan pautan'**
  String get unlinkTitle;

  /// No description provided for @unlinkSheetTitle.
  ///
  /// In ms, this message translates to:
  /// **'Putuskan pautan: {name}'**
  String unlinkSheetTitle(String name);

  /// No description provided for @unlinkSheetLineFollower.
  ///
  /// In ms, this message translates to:
  /// **'Box ini akan berjalan sendiri semula. Pilih data yang digunakan selepas ini.'**
  String get unlinkSheetLineFollower;

  /// No description provided for @unlinkSheetLineMaster.
  ///
  /// In ms, this message translates to:
  /// **'{name} akan berjalan sendiri. Pilih data yang digunakan oleh Box ini selepas ini.'**
  String unlinkSheetLineMaster(String name);

  /// No description provided for @unlinkEligibleAny.
  ///
  /// In ms, this message translates to:
  /// **'Tiada Pentadbir lama {name} yang masih aktif. Anda dijadikan Pentadbir {name}.'**
  String unlinkEligibleAny(String name);

  /// No description provided for @unlinkPhoneNote.
  ///
  /// In ms, this message translates to:
  /// **'Selepas ini telefon ini meninggalkan Box utama dan menyertai {name}. Anda menetapkan PIN baharu di sana.'**
  String unlinkPhoneNote(String name);

  /// No description provided for @unlinkAnsweredBy.
  ///
  /// In ms, this message translates to:
  /// **'Dijawab oleh {name}'**
  String unlinkAnsweredBy(String name);

  /// No description provided for @unlinkChoiceBack.
  ///
  /// In ms, this message translates to:
  /// **'Kembali ke data sebelum dipautkan (sandaran {date})'**
  String unlinkChoiceBack(String date);

  /// No description provided for @unlinkChoiceBackNoDate.
  ///
  /// In ms, this message translates to:
  /// **'Kembali ke data sebelum dipautkan'**
  String get unlinkChoiceBackNoDate;

  /// No description provided for @unlinkChoiceBackNote.
  ///
  /// In ms, this message translates to:
  /// **'Box ini kembali seperti pada tarikh itu. Perubahan selepas itu tiada pada Box ini.'**
  String get unlinkChoiceBackNote;

  /// No description provided for @unlinkChoiceCarry.
  ///
  /// In ms, this message translates to:
  /// **'Teruskan dengan data sekarang secara berasingan'**
  String get unlinkChoiceCarry;

  /// No description provided for @unlinkChoiceCarryNoteFollower.
  ///
  /// In ms, this message translates to:
  /// **'Box ini menyimpan kandungan dan tetapan sekarang dan menjadi surau berasingan.'**
  String get unlinkChoiceCarryNoteFollower;

  /// No description provided for @unlinkChoiceCarryNoteMaster.
  ///
  /// In ms, this message translates to:
  /// **'Box ini menyimpan data sekarang. Tiada apa-apa yang berubah pada Box ini.'**
  String get unlinkChoiceCarryNoteMaster;

  /// No description provided for @unlinkChoiceEmpty.
  ///
  /// In ms, this message translates to:
  /// **'Kosongkan Box ini (kembali ke skrin persediaan)'**
  String get unlinkChoiceEmpty;

  /// No description provided for @unlinkChoiceEmptyNote.
  ///
  /// In ms, this message translates to:
  /// **'Box ini dikosongkan dan bermula semula di skrin persediaan.'**
  String get unlinkChoiceEmptyNote;

  /// No description provided for @unlinkNumChanges.
  ///
  /// In ms, this message translates to:
  /// **'{n} perubahan sejak {date} tiada pada Box ini selepas ini.'**
  String unlinkNumChanges(int n, String date);

  /// No description provided for @unlinkNumNoChanges.
  ///
  /// In ms, this message translates to:
  /// **'Tiada perubahan sejak sandaran dibuat.'**
  String get unlinkNumNoChanges;

  /// No description provided for @unlinkNumKept7.
  ///
  /// In ms, this message translates to:
  /// **'Data sekarang disimpan 7 hari lagi sebelum dibuang.'**
  String get unlinkNumKept7;

  /// No description provided for @unlinkNumPeopleLead.
  ///
  /// In ms, this message translates to:
  /// **'Senarai pengguna kembali seperti pada {date}.'**
  String unlinkNumPeopleLead(String date);

  /// No description provided for @unlinkNumPeopleBack.
  ///
  /// In ms, this message translates to:
  /// **'{n} orang yang dibuang selepas itu akan kembali: {names}.'**
  String unlinkNumPeopleBack(int n, String names);

  /// No description provided for @unlinkNumPeopleAbsent.
  ///
  /// In ms, this message translates to:
  /// **'{n} orang yang ditambah selepas itu tiada: {names}.'**
  String unlinkNumPeopleAbsent(int n, String names);

  /// No description provided for @unlinkNumFinance.
  ///
  /// In ms, this message translates to:
  /// **'{n} rekod kewangan kekal di Box utama. Box ini bermula dengan lejar kosong.'**
  String unlinkNumFinance(int n);

  /// No description provided for @unlinkTickLabel.
  ///
  /// In ms, this message translates to:
  /// **'Saya faham rekod kewangan kekal di Box utama.'**
  String get unlinkTickLabel;

  /// No description provided for @unlinkNumVideos.
  ///
  /// In ms, this message translates to:
  /// **'{n} video tidak muat dan tidak disalin:'**
  String unlinkNumVideos(int n);

  /// No description provided for @unlinkVideoLine.
  ///
  /// In ms, this message translates to:
  /// **'{title} ({size})'**
  String unlinkVideoLine(String title, String size);

  /// No description provided for @unlinkRemovePeople.
  ///
  /// In ms, this message translates to:
  /// **'Buang pengguna yang datang dari {name} ({n} orang)'**
  String unlinkRemovePeople(String name, int n);

  /// No description provided for @unlinkYoutubeKept.
  ///
  /// In ms, this message translates to:
  /// **'YouTube: Box ini mengekalkan log masuk yang digunakannya.'**
  String get unlinkYoutubeKept;

  /// No description provided for @unlinkYoutubeReturns.
  ///
  /// In ms, this message translates to:
  /// **'YouTube: log masuk dalam sandaran kembali ke Box ini.'**
  String get unlinkYoutubeReturns;

  /// No description provided for @unlinkYoutubeSignIn.
  ///
  /// In ms, this message translates to:
  /// **'YouTube: log masuk sekali lagi di Box ini.'**
  String get unlinkYoutubeSignIn;

  /// No description provided for @unlinkYoutubeNone.
  ///
  /// In ms, this message translates to:
  /// **'YouTube: tiada log masuk. Log masuk sendiri di Box ini (kira-kira seminit).'**
  String get unlinkYoutubeNone;

  /// No description provided for @unlinkAgree.
  ///
  /// In ms, this message translates to:
  /// **'Setuju'**
  String get unlinkAgree;

  /// No description provided for @unlinkChangeAnswer.
  ///
  /// In ms, this message translates to:
  /// **'Ubah jawapan'**
  String get unlinkChangeAnswer;

  /// No description provided for @unlinkConfirmTitle.
  ///
  /// In ms, this message translates to:
  /// **'Sahkan pilihan ini'**
  String get unlinkConfirmTitle;

  /// No description provided for @unlinkConfirmBody.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan ini meninggalkan perubahan di belakang. Data yang ditinggalkan disimpan 7 hari sebelum dibuang.'**
  String get unlinkConfirmBody;

  /// No description provided for @unlinkAgreePinBody.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan PIN anda untuk bersetuju.'**
  String get unlinkAgreePinBody;

  /// No description provided for @unlinkWord.
  ///
  /// In ms, this message translates to:
  /// **'PUTUS'**
  String get unlinkWord;

  /// No description provided for @unlinkSideFollower.
  ///
  /// In ms, this message translates to:
  /// **'Box pengikut'**
  String get unlinkSideFollower;

  /// No description provided for @unlinkSideMaster.
  ///
  /// In ms, this message translates to:
  /// **'Box utama'**
  String get unlinkSideMaster;

  /// No description provided for @unlinkStartBody.
  ///
  /// In ms, this message translates to:
  /// **'Setiap MAXCOM Kiosk Box bertanya Pentadbirnya sendiri apa yang berlaku kepada datanya. Tiada apa-apa berubah sehingga kedua-duanya bersetuju.'**
  String get unlinkStartBody;

  /// No description provided for @unlinkStartPhoneNote.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir yang menjawab untuk {name} meninggalkan Box utama dengan telefonnya dan menyertai {name}.'**
  String unlinkStartPhoneNote(String name);

  /// No description provided for @unlinkStartTimeNote.
  ///
  /// In ms, this message translates to:
  /// **'Jika tiada jawapan dalam 20 minit, tiada apa-apa berubah dan pautan kekal.'**
  String get unlinkStartTimeNote;

  /// No description provided for @unlinkStartButton.
  ///
  /// In ms, this message translates to:
  /// **'Mula'**
  String get unlinkStartButton;

  /// No description provided for @unlinkStartPinBody.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan PIN anda untuk memulakan.'**
  String get unlinkStartPinBody;

  /// No description provided for @unlinkWaitingTitle.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu pentadbir yang satu lagi'**
  String get unlinkWaitingTitle;

  /// No description provided for @unlinkWaitingBody.
  ///
  /// In ms, this message translates to:
  /// **'Jawapan anda disimpan. Pautan diputuskan selepas pentadbir yang satu lagi bersetuju. Tiada apa-apa berubah sebelum itu.'**
  String get unlinkWaitingBody;

  /// No description provided for @unlinkWaitingOther.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir lain menjawab di telefonnya. Tiada apa-apa berubah sebelum semua bersetuju.'**
  String get unlinkWaitingOther;

  /// No description provided for @unlinkProgressTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pautan sedang diputuskan'**
  String get unlinkProgressTitle;

  /// No description provided for @unlinkProgressStarting.
  ///
  /// In ms, this message translates to:
  /// **'Kerja sedang bermula'**
  String get unlinkProgressStarting;

  /// No description provided for @unlinkProgressNote.
  ///
  /// In ms, this message translates to:
  /// **'Jangan matikan kuasa kedua-dua MAXCOM Kiosk Box sehingga selesai.'**
  String get unlinkProgressNote;

  /// No description provided for @unlinkStepCopy.
  ///
  /// In ms, this message translates to:
  /// **'menyalin data untuk Box pengikut'**
  String get unlinkStepCopy;

  /// No description provided for @unlinkStepBack.
  ///
  /// In ms, this message translates to:
  /// **'mengembalikan data sebelum dipautkan'**
  String get unlinkStepBack;

  /// No description provided for @unlinkStepCarryOn.
  ///
  /// In ms, this message translates to:
  /// **'menyimpan data sekarang'**
  String get unlinkStepCarryOn;

  /// No description provided for @unlinkStepEmpty.
  ///
  /// In ms, this message translates to:
  /// **'mengosongkan Box'**
  String get unlinkStepEmpty;

  /// No description provided for @unlinkStepJoin.
  ///
  /// In ms, this message translates to:
  /// **'menunggu telefon menyertai Box pengikut'**
  String get unlinkStepJoin;

  /// No description provided for @unlinkJoinTitle.
  ///
  /// In ms, this message translates to:
  /// **'Sambung ke {name}'**
  String unlinkJoinTitle(String name);

  /// No description provided for @unlinkJoinBody.
  ///
  /// In ms, this message translates to:
  /// **'Telefon ini kini milik {name}. Tetapkan PIN baharu untuk menyertainya. Pautan selesai diputuskan selepas itu.'**
  String unlinkJoinBody(String name);

  /// No description provided for @unlinkJoinWaitTitle.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu telefon Pentadbir {name}'**
  String unlinkJoinWaitTitle(String name);

  /// No description provided for @unlinkJoinWaitBody.
  ///
  /// In ms, this message translates to:
  /// **'Pautan selesai diputuskan selepas Pentadbir menyertai Box itu dengan telefonnya dan menetapkan PIN. Box itu terus berjalan sendiri sementara itu.'**
  String get unlinkJoinWaitBody;

  /// No description provided for @unlinkDoneTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pautan diputuskan'**
  String get unlinkDoneTitle;

  /// No description provided for @unlinkDoneBody.
  ///
  /// In ms, this message translates to:
  /// **'{name} kini berjalan sendiri.'**
  String unlinkDoneBody(String name);

  /// No description provided for @unlinkFailedTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pautan tidak diputuskan'**
  String get unlinkFailedTitle;

  /// No description provided for @unlinkKeptSection.
  ///
  /// In ms, this message translates to:
  /// **'Data lama selepas pautan diputuskan'**
  String get unlinkKeptSection;

  /// No description provided for @unlinkKeptNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada data lama yang disimpan.'**
  String get unlinkKeptNone;

  /// No description provided for @unlinkKeptMasterRow.
  ///
  /// In ms, this message translates to:
  /// **'Box utama, selepas {name} keluar'**
  String unlinkKeptMasterRow(String name);

  /// No description provided for @unlinkKeptFollowerRow.
  ///
  /// In ms, this message translates to:
  /// **'{name}'**
  String unlinkKeptFollowerRow(String name);

  /// No description provided for @unlinkKeptChosenBack.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan: kembali ke data sebelum dipautkan'**
  String get unlinkKeptChosenBack;

  /// No description provided for @unlinkKeptChosenCarry.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan: teruskan dengan data sekarang'**
  String get unlinkKeptChosenCarry;

  /// No description provided for @unlinkSwitch.
  ///
  /// In ms, this message translates to:
  /// **'Tukar pilihan'**
  String get unlinkSwitch;

  /// No description provided for @unlinkSwitchTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tukar pilihan?'**
  String get unlinkSwitchTitle;

  /// No description provided for @unlinkSwitchBodyToBack.
  ///
  /// In ms, this message translates to:
  /// **'Box ini kembali ke data sebelum dipautkan. Data sekarang disimpan sehingga {date}.'**
  String unlinkSwitchBodyToBack(String date);

  /// No description provided for @unlinkSwitchBodyToCarry.
  ///
  /// In ms, this message translates to:
  /// **'Box ini meneruskan dengan data sekarang. Sandaran disimpan sehingga {date}.'**
  String unlinkSwitchBodyToCarry(String date);

  /// No description provided for @unlinkSwitchedToast.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan ditukar. Box ini sedang bekerja.'**
  String get unlinkSwitchedToast;

  /// No description provided for @unlinkDropBody.
  ///
  /// In ms, this message translates to:
  /// **'Data lama dibuang dan tidak boleh dipulihkan.'**
  String get unlinkDropBody;

  /// No description provided for @unlinkCodeOpen.
  ///
  /// In ms, this message translates to:
  /// **'Satu pemutusan pautan sedang berjalan.'**
  String get unlinkCodeOpen;

  /// No description provided for @unlinkCodeNotLinked.
  ///
  /// In ms, this message translates to:
  /// **'Box ini tidak dipautkan lagi.'**
  String get unlinkCodeNotLinked;

  /// No description provided for @unlinkCodeNotAllowed.
  ///
  /// In ms, this message translates to:
  /// **'Anda tidak boleh menjawab untuk Box ini. Pentadbir lain yang menjawab.'**
  String get unlinkCodeNotAllowed;

  /// No description provided for @unlinkCodeSamePhone.
  ///
  /// In ms, this message translates to:
  /// **'Satu telefon tidak boleh menjawab untuk kedua-dua Box.'**
  String get unlinkCodeSamePhone;

  /// No description provided for @unlinkCodeOptionUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan ini tidak tersedia untuk Box ini.'**
  String get unlinkCodeOptionUnavailable;

  /// No description provided for @unlinkCodeStaleSession.
  ///
  /// In ms, this message translates to:
  /// **'Pemutusan pautan ini sudah berubah atau tamat. Skrin dikemas kini.'**
  String get unlinkCodeStaleSession;

  /// No description provided for @unlinkCodeKeptOver.
  ///
  /// In ms, this message translates to:
  /// **'Masa untuk menukar pilihan sudah tamat.'**
  String get unlinkCodeKeptOver;

  /// No description provided for @unlinkCodeNoKept.
  ///
  /// In ms, this message translates to:
  /// **'Tiada data lama yang disimpan.'**
  String get unlinkCodeNoKept;

  /// No description provided for @unlinkCodeNotLocal.
  ///
  /// In ms, this message translates to:
  /// **'Ini hanya boleh dibuat pada skrin penyelenggaraan Box itu sendiri.'**
  String get unlinkCodeNotLocal;

  /// No description provided for @unlinkCodeWrongCode.
  ///
  /// In ms, this message translates to:
  /// **'Kod pemulihan salah.'**
  String get unlinkCodeWrongCode;

  /// No description provided for @unlinkCodeHasBackup.
  ///
  /// In ms, this message translates to:
  /// **'Box ini mempunyai sandaran. Gunakan \"Kembali ke data sebelum dipautkan\".'**
  String get unlinkCodeHasBackup;

  /// No description provided for @unlinkKeptMasterNamed.
  ///
  /// In ms, this message translates to:
  /// **'{master}, selepas {follower} keluar'**
  String unlinkKeptMasterNamed(String master, String follower);

  /// No description provided for @unlinkKeptListLine.
  ///
  /// In ms, this message translates to:
  /// **'Data lama disimpan hingga {date}'**
  String unlinkKeptListLine(String date);

  /// No description provided for @unlinkVideosNotFitTitle.
  ///
  /// In ms, this message translates to:
  /// **'Video ini tidak muat di Box itu dan tidak disalin:'**
  String get unlinkVideosNotFitTitle;

  /// No description provided for @unlinkJoinStay.
  ///
  /// In ms, this message translates to:
  /// **'Kekal di sini'**
  String get unlinkJoinStay;

  /// No description provided for @unlinkJoinStayNote.
  ///
  /// In ms, this message translates to:
  /// **'Jika anda kekal di sini, telefon ini dilog keluar daripada {master} apabila {follower} sudah disertai. Pilih Sambung sekarang untuk terus mengurus {follower} dengan telefon ini.'**
  String unlinkJoinStayNote(String master, String follower);

  /// No description provided for @linkRecoveryTitle.
  ///
  /// In ms, this message translates to:
  /// **'Simpan kod ini'**
  String get linkRecoveryTitle;

  /// No description provided for @errcSurauAsleep.
  ///
  /// In ms, this message translates to:
  /// **'Data surau ini di awan sedang dikemas kini daripada MAXCOM Kiosk Box. Cuba sebentar lagi.'**
  String get errcSurauAsleep;

  /// No description provided for @liveYoutubeLaterButton.
  ///
  /// In ms, this message translates to:
  /// **'Siarkan ke YouTube'**
  String get liveYoutubeLaterButton;

  /// No description provided for @liveYoutubeLaterHint.
  ///
  /// In ms, this message translates to:
  /// **'Siaran ini hanya ke TV surau. Anda boleh menambah YouTube sekarang.'**
  String get liveYoutubeLaterHint;

  /// No description provided for @liveYoutubeLaterStarting.
  ///
  /// In ms, this message translates to:
  /// **'Memulakan YouTube'**
  String get liveYoutubeLaterStarting;

  /// No description provided for @liveYoutubeLaterNotSignedIn.
  ///
  /// In ms, this message translates to:
  /// **'YouTube belum disambungkan pada MAXCOM ini. Sambungkan akaun YouTube dalam Tetapan dahulu.'**
  String get liveYoutubeLaterNotSignedIn;

  /// No description provided for @liveYoutubeLaterNotOwner.
  ///
  /// In ms, this message translates to:
  /// **'Hanya peranti yang memulakan siaran ini, atau pentadbir, yang boleh menambah YouTube.'**
  String get liveYoutubeLaterNotOwner;

  /// No description provided for @liveYoutubeLaterBusy.
  ///
  /// In ms, this message translates to:
  /// **'YouTube sedang dimulakan. Cuba sebentar lagi.'**
  String get liveYoutubeLaterBusy;

  /// No description provided for @liveRecNoSpaceNote.
  ///
  /// In ms, this message translates to:
  /// **'Tiada ruang mencukupi pada MAXCOM untuk menggabungkan rakaman. Simpan atau buang rakaman lama dahulu. Setiap bahagian disimpan seperti asalnya.'**
  String get liveRecNoSpaceNote;

  /// No description provided for @uploadErrorClaimLost.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik dihentikan kerana peranti lain telah mengambil alih siaran ini. Tiada tindakan diperlukan.'**
  String get uploadErrorClaimLost;

  /// No description provided for @liveYoutubeLaterSheetTitle.
  ///
  /// In ms, this message translates to:
  /// **'Siarkan ke YouTube'**
  String get liveYoutubeLaterSheetTitle;

  /// No description provided for @liveYoutubeLaterTitleLabel.
  ///
  /// In ms, this message translates to:
  /// **'Tajuk di YouTube'**
  String get liveYoutubeLaterTitleLabel;

  /// No description provided for @liveYoutubeLaterPrivacyLabel.
  ///
  /// In ms, this message translates to:
  /// **'Keterlihatan'**
  String get liveYoutubeLaterPrivacyLabel;

  /// No description provided for @liveYoutubePrivacyPrivate.
  ///
  /// In ms, this message translates to:
  /// **'Peribadi'**
  String get liveYoutubePrivacyPrivate;

  /// No description provided for @liveYoutubePrivacyUnlisted.
  ///
  /// In ms, this message translates to:
  /// **'Tidak disenaraikan'**
  String get liveYoutubePrivacyUnlisted;

  /// No description provided for @liveYoutubePrivacyPublic.
  ///
  /// In ms, this message translates to:
  /// **'Awam'**
  String get liveYoutubePrivacyPublic;

  /// No description provided for @liveYoutubeLaterConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Siarkan sekarang'**
  String get liveYoutubeLaterConfirm;

  /// No description provided for @liveYoutubeLaterConfirmNote.
  ///
  /// In ms, this message translates to:
  /// **'Siaran akan mula dipaparkan di YouTube dengan tajuk dan keterlihatan ini.'**
  String get liveYoutubeLaterConfirmNote;

  /// No description provided for @liveYoutubeLaterUpdateBox.
  ///
  /// In ms, this message translates to:
  /// **'Kemas kini MAXCOM untuk ciri ini.'**
  String get liveYoutubeLaterUpdateBox;

  /// No description provided for @liveYoutubeLaterNoSession.
  ///
  /// In ms, this message translates to:
  /// **'Siaran ini sudah tamat. Mulakan siaran baharu.'**
  String get liveYoutubeLaterNoSession;

  /// No description provided for @liveYoutubeLaterBadRequest.
  ///
  /// In ms, this message translates to:
  /// **'Tajuk atau keterlihatan tidak sah. Semak dan cuba lagi.'**
  String get liveYoutubeLaterBadRequest;

  /// No description provided for @liveYoutubeLaterYoutubeOff.
  ///
  /// In ms, this message translates to:
  /// **'YouTube dimatikan dalam tetapan MAXCOM ini.'**
  String get liveYoutubeLaterYoutubeOff;

  /// No description provided for @liveYoutubeLaterToolsMissing.
  ///
  /// In ms, this message translates to:
  /// **'Alat siaran YouTube belum dipasang pada MAXCOM ini.'**
  String get liveYoutubeLaterToolsMissing;

  /// No description provided for @liveYoutubeLaterNoInternet.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tiada sambungan internet. Cuba sebentar lagi.'**
  String get liveYoutubeLaterNoInternet;

  /// No description provided for @liveYoutubeLaterPrivacyNotAllowed.
  ///
  /// In ms, this message translates to:
  /// **'Keterlihatan ini lebih terbuka daripada yang dibenarkan dalam tetapan surau. Pilih yang lebih terhad.'**
  String get liveYoutubeLaterPrivacyNotAllowed;

  /// No description provided for @unlinkJoinWebBody.
  ///
  /// In ms, this message translates to:
  /// **'Anda sedang menggunakan pelayar web. Buka aplikasi web {name} untuk menyertainya. Di sana anda memilih nama peranti dan PIN baharu.'**
  String unlinkJoinWebBody(String name);

  /// No description provided for @unlinkJoinWebOpen.
  ///
  /// In ms, this message translates to:
  /// **'Buka aplikasi {name}'**
  String unlinkJoinWebOpen(String name);

  /// No description provided for @unlinkJoinWebTrust.
  ///
  /// In ms, this message translates to:
  /// **'Pelayar mungkin meminta anda mempercayai MAXCOM itu sekali sahaja. Terima, kemudian teruskan.'**
  String get unlinkJoinWebTrust;

  /// No description provided for @unlinkJoinWebFailed.
  ///
  /// In ms, this message translates to:
  /// **'Pelayar tidak dapat membuka aplikasi itu. Cuba lagi.'**
  String get unlinkJoinWebFailed;

  /// No description provided for @unlinkJoinUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'Telefon ini tidak dapat menghubungi {name}. Semak sambungan rangkaian dan cuba lagi.'**
  String unlinkJoinUnreachable(String name);

  /// No description provided for @unlinkNumBackRecovery.
  ///
  /// In ms, this message translates to:
  /// **'Telefon Pentadbir terus berfungsi. Telefon lain menyertai semula dengan kod QR daripada Pentadbir. Kod pemulihan hanya diperlukan jika tiada lagi telefon Pentadbir.'**
  String get unlinkNumBackRecovery;

  /// No description provided for @unlockUseRecoveryCode.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan kod pemulihan'**
  String get unlockUseRecoveryCode;

  /// No description provided for @unlockRecoveryHint.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini tiada Pentadbir yang boleh masuk. Imbas kod QR pemulihan pada skrin TV MAXCOM, kemudian masukkan kod pemulihan yang ditulis di atas kertas.'**
  String get unlockRecoveryHint;

  /// No description provided for @linkKeptOtherBox.
  ///
  /// In ms, this message translates to:
  /// **'Data lama itu disimpan pada MAXCOM yang satu lagi. Buang data lama di sana, dengan telefon Pentadbirnya, untuk memaut sekarang.'**
  String get linkKeptOtherBox;

  /// No description provided for @liveCtlNoVideo.
  ///
  /// In ms, this message translates to:
  /// **'Video tidak dipaparkan pada peranti ini. Lihat pada TV atau YouTube.'**
  String get liveCtlNoVideo;

  /// No description provided for @liveCtlCloseApp.
  ///
  /// In ms, this message translates to:
  /// **'Tutup aplikasi kamera semasa siaran.'**
  String get liveCtlCloseApp;

  /// No description provided for @liveCtlCloseAppWhy.
  ///
  /// In ms, this message translates to:
  /// **'Apabila dua aplikasi menggunakan kamera serentak, gambar jatuh kepada 4 hingga 6 bingkai sesaat.'**
  String get liveCtlCloseAppWhy;

  /// No description provided for @liveCtlLevels.
  ///
  /// In ms, this message translates to:
  /// **'Paras bunyi'**
  String get liveCtlLevels;

  /// No description provided for @liveCtlStartedBy.
  ///
  /// In ms, this message translates to:
  /// **'Dimulakan oleh {name} dari {device}, {time}'**
  String liveCtlStartedBy(String name, String device, String time);

  /// No description provided for @liveCtlStartedByNoDevice.
  ///
  /// In ms, this message translates to:
  /// **'Dimulakan oleh {name}, {time}'**
  String liveCtlStartedByNoDevice(String name, String time);

  /// No description provided for @liveCtlTvsSub.
  ///
  /// In ms, this message translates to:
  /// **'TV surau, melalui Wi-Fi surau'**
  String get liveCtlTvsSub;

  /// No description provided for @liveCtlTvsWaiting.
  ///
  /// In ms, this message translates to:
  /// **'Siaran akan bersambung sebentar lagi'**
  String get liveCtlTvsWaiting;

  /// No description provided for @liveCtlTvsOff.
  ///
  /// In ms, this message translates to:
  /// **'TV surau dimatikan untuk siaran ini'**
  String get liveCtlTvsOff;

  /// No description provided for @liveCtlYtWaiting.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu gambar'**
  String get liveCtlYtWaiting;

  /// No description provided for @liveCtlYtNo.
  ///
  /// In ms, this message translates to:
  /// **'Tidak'**
  String get liveCtlYtNo;

  /// No description provided for @liveCtlCamOk.
  ///
  /// In ms, this message translates to:
  /// **'Bersambung'**
  String liveCtlCamOk(String mbps);

  /// No description provided for @liveCtlCamConnected.
  ///
  /// In ms, this message translates to:
  /// **'Bersambung'**
  String get liveCtlCamConnected;

  /// No description provided for @liveCtlCamSlow.
  ///
  /// In ms, this message translates to:
  /// **'Bersambung, gambar perlahan'**
  String liveCtlCamSlow(String mbps);

  /// No description provided for @liveCtlCamGone.
  ///
  /// In ms, this message translates to:
  /// **'Terputus'**
  String get liveCtlCamGone;

  /// No description provided for @liveCtlSubOnAir.
  ///
  /// In ms, this message translates to:
  /// **'Ke udara, {vol}%'**
  String liveCtlSubOnAir(int vol);

  /// No description provided for @liveCtlSubOff.
  ///
  /// In ms, this message translates to:
  /// **'{vol}%, tidak ke udara'**
  String liveCtlSubOff(int vol);

  /// No description provided for @liveCtlSubBenched.
  ///
  /// In ms, this message translates to:
  /// **'Dihentikan sementara, dicuba semula'**
  String get liveCtlSubBenched;

  /// No description provided for @liveCtlSubWaitingCam.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu kamera'**
  String get liveCtlSubWaitingCam;

  /// No description provided for @liveCtlSubMeanwhile.
  ///
  /// In ms, this message translates to:
  /// **'Digunakan sementara'**
  String get liveCtlSubMeanwhile;

  /// No description provided for @liveCtlRecHere.
  ///
  /// In ms, this message translates to:
  /// **'Merakam di iPad ini'**
  String get liveCtlRecHere;

  /// No description provided for @liveCtlWatchYoutube.
  ///
  /// In ms, this message translates to:
  /// **'Lihat di YouTube'**
  String get liveCtlWatchYoutube;

  /// No description provided for @liveQuietTitle.
  ///
  /// In ms, this message translates to:
  /// **'Siaran masih berjalan, tiada peranti mengawal'**
  String get liveQuietTitle;

  /// No description provided for @liveQuietBody.
  ///
  /// In ms, this message translates to:
  /// **'Peranti yang memulakan siaran sudah {minutes} minit tidak dilihat. Siaran ke TV surau dan YouTube diteruskan.'**
  String liveQuietBody(int minutes);

  /// No description provided for @liveQuietStop.
  ///
  /// In ms, this message translates to:
  /// **'Hentikan siaran'**
  String get liveQuietStop;

  /// No description provided for @liveKioskRestored.
  ///
  /// In ms, this message translates to:
  /// **'YouTube tidak dapat disiarkan. TV surau dihidupkan semula supaya siaran tetap ke udara.'**
  String get liveKioskRestored;

  /// No description provided for @liveCamSlowTitle.
  ///
  /// In ms, this message translates to:
  /// **'Gambar kamera perlahan'**
  String get liveCamSlowTitle;

  /// No description provided for @liveMicBenchedTitle.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon MAXCOM dihentikan sementara, bunyi kamera digunakan'**
  String get liveMicBenchedTitle;

  /// No description provided for @liveMicBenchedBody.
  ///
  /// In ms, this message translates to:
  /// **'Siaran tidak senyap. Mikrofon MAXCOM dicuba semula sendiri dalam 1 minit.'**
  String get liveMicBenchedBody;

  /// No description provided for @liveCamGoneTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kamera terputus, siaran diteruskan'**
  String get liveCamGoneTitle;

  /// No description provided for @liveCamGoneBody.
  ///
  /// In ms, this message translates to:
  /// **'TV surau memaparkan \"Siaran akan bersambung sebentar lagi\". Gambar dan bunyi kembali sendiri apabila kamera bersambung semula. Siaran tidak dihentikan secara automatik; tekan Berhenti jika kuliah sudah tamat.'**
  String get liveCamGoneBody;

  /// No description provided for @liveStopOtherTitle.
  ///
  /// In ms, this message translates to:
  /// **'Hentikan siaran'**
  String get liveStopOtherTitle;

  /// No description provided for @liveStopOtherBody.
  ///
  /// In ms, this message translates to:
  /// **'Siaran ini dimulakan oleh {name} dari {device}. Hentikan siaran?'**
  String liveStopOtherBody(String name, String device);

  /// No description provided for @liveStopOtherBodyNoDevice.
  ///
  /// In ms, this message translates to:
  /// **'Siaran ini dimulakan oleh {name}. Hentikan siaran?'**
  String liveStopOtherBodyNoDevice(String name);

  /// No description provided for @liveStopOtherLog.
  ///
  /// In ms, this message translates to:
  /// **'Nama anda dan nama {name} dicatat dalam log perubahan.'**
  String liveStopOtherLog(String name);

  /// No description provided for @liveLeaveBoxPulled.
  ///
  /// In ms, this message translates to:
  /// **'Siaran diteruskan oleh MAXCOM. Buka semula aplikasi untuk mengawal atau menghentikan.'**
  String get liveLeaveBoxPulled;

  /// No description provided for @liveAudioBoxMicMain.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon MAXCOM (utama)'**
  String get liveAudioBoxMicMain;

  /// No description provided for @liveAudioBoxMicMainHint.
  ///
  /// In ms, this message translates to:
  /// **'Input mikrofon pada MAXCOM. Apabila dihidupkan, ini satu-satunya bunyi siaran.'**
  String get liveAudioBoxMicMainHint;

  /// No description provided for @liveAudioCamBoxHint.
  ///
  /// In ms, this message translates to:
  /// **'Memilih bunyi kamera menggantikan mikrofon'**
  String get liveAudioCamBoxHint;

  /// No description provided for @liveAudioCamNotOnAir.
  ///
  /// In ms, this message translates to:
  /// **'Tidak ke udara'**
  String get liveAudioCamNotOnAir;

  /// No description provided for @liveAudioBoxMicOnAir.
  ///
  /// In ms, this message translates to:
  /// **'Ke udara'**
  String get liveAudioBoxMicOnAir;

  /// No description provided for @liveSyncTitle.
  ///
  /// In ms, this message translates to:
  /// **'Segerak bunyi dan gambar'**
  String get liveSyncTitle;

  /// No description provided for @liveSyncAuto.
  ///
  /// In ms, this message translates to:
  /// **'Segerak automatik'**
  String get liveSyncAuto;

  /// No description provided for @liveSyncAutoBody.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi mikrofon MAXCOM dilewatkan supaya selari dengan gambar kamera. Diukur sendiri daripada bunyi kamera.'**
  String get liveSyncAutoBody;

  /// No description provided for @liveSyncBusy.
  ///
  /// In ms, this message translates to:
  /// **'Sedang menyegerak (bunyi tetap ke udara)'**
  String get liveSyncBusy;

  /// No description provided for @liveSyncBusyBody.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon MAXCOM kekal ke udara pada kelewatan siaran lepas (+{ms} ms) sementara MAXCOM mengukur.'**
  String liveSyncBusyBody(int ms);

  /// No description provided for @liveSyncManual.
  ///
  /// In ms, this message translates to:
  /// **'Laras manual'**
  String get liveSyncManual;

  /// No description provided for @liveSyncManualBody.
  ///
  /// In ms, this message translates to:
  /// **'Lewatkan bunyi supaya selari dengan gambar kamera. Lihat bibir penceramah pada TV semasa melaras.'**
  String get liveSyncManualBody;

  /// No description provided for @liveSyncRange.
  ///
  /// In ms, this message translates to:
  /// **'0 hingga 2000 ms, langkah 50 ms.'**
  String get liveSyncRange;

  /// No description provided for @liveSyncBack.
  ///
  /// In ms, this message translates to:
  /// **'Kembali ke automatik'**
  String get liveSyncBack;

  /// No description provided for @liveSyncLess.
  ///
  /// In ms, this message translates to:
  /// **'Kurangkan 50 ms'**
  String get liveSyncLess;

  /// No description provided for @liveSyncMore.
  ///
  /// In ms, this message translates to:
  /// **'Tambah 50 ms'**
  String get liveSyncMore;

  /// No description provided for @liveDestPickOne.
  ///
  /// In ms, this message translates to:
  /// **'Pilih sekurang-kurangnya satu destinasi'**
  String get liveDestPickOne;

  /// No description provided for @liveDestLastOne.
  ///
  /// In ms, this message translates to:
  /// **'Destinasi terakhir tidak boleh dimatikan semasa siaran'**
  String get liveDestLastOne;

  /// No description provided for @liveDestKioskOldBox.
  ///
  /// In ms, this message translates to:
  /// **'Kemas kini MAXCOM Kiosk Box untuk pilihan ini'**
  String get liveDestKioskOldBox;

  /// No description provided for @liveDestKioskOffSub.
  ///
  /// In ms, this message translates to:
  /// **'Dimatikan untuk siaran ini'**
  String get liveDestKioskOffSub;

  /// No description provided for @liveDestKioskLabelOff.
  ///
  /// In ms, this message translates to:
  /// **'TV surau: Tidak'**
  String get liveDestKioskLabelOff;

  /// No description provided for @liveDestRecSwitchNotNow.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat ditukar semasa siaran pada peranti ini'**
  String get liveDestRecSwitchNotNow;

  /// No description provided for @liveCtlTvsTitle.
  ///
  /// In ms, this message translates to:
  /// **'TV memaparkan'**
  String get liveCtlTvsTitle;

  /// No description provided for @liveCtlDuration.
  ///
  /// In ms, this message translates to:
  /// **'Tempoh siaran'**
  String get liveCtlDuration;

  /// No description provided for @liveStartMicNotIncluded.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon MAXCOM tidak dikesan. Siaran ini tidak menggunakan bunyi mikrofon MAXCOM.'**
  String get liveStartMicNotIncluded;

  /// No description provided for @liveStartMicToolsMissing.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini belum boleh menggunakan mikrofon MAXCOM untuk siaran ini, jadi siaran tidak dimulakan. Pilih bunyi lain.'**
  String get liveStartMicToolsMissing;

  /// No description provided for @liveMicLostBoxTitle.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon MAXCOM tidak dikesan'**
  String get liveMicLostBoxTitle;

  /// No description provided for @liveMicLostBoxBody.
  ///
  /// In ms, this message translates to:
  /// **'Siaran mungkin senyap. Semak sambungan mikrofon pada MAXCOM.'**
  String get liveMicLostBoxBody;

  /// No description provided for @liveMicLostDeviceTitle.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon peranti tidak dikesan'**
  String get liveMicLostDeviceTitle;

  /// No description provided for @liveMicLostDeviceBody.
  ///
  /// In ms, this message translates to:
  /// **'Siaran mungkin senyap. Semak mikrofon pada peranti yang menghantar siaran.'**
  String get liveMicLostDeviceBody;

  /// No description provided for @liveRecordingStopped.
  ///
  /// In ms, this message translates to:
  /// **'Dihentikan, fail setakat ini disimpan'**
  String get liveRecordingStopped;

  /// No description provided for @liveRetrying.
  ///
  /// In ms, this message translates to:
  /// **'Menyambung semula'**
  String get liveRetrying;

  /// No description provided for @liveDestYoutubeLive.
  ///
  /// In ms, this message translates to:
  /// **'Boleh dihidupkan semasa siaran, tidak boleh dimatikan'**
  String get liveDestYoutubeLive;

  /// No description provided for @liveSyncRangeSaved.
  ///
  /// In ms, this message translates to:
  /// **'0 hingga 2000 ms, langkah 50 ms. Disimpan untuk siaran seterusnya di MAXCOM ini.'**
  String get liveSyncRangeSaved;

  /// No description provided for @liveDestLiveYt.
  ///
  /// In ms, this message translates to:
  /// **'Ke YouTube sahaja'**
  String get liveDestLiveYt;

  /// No description provided for @liveDestLiveRec.
  ///
  /// In ms, this message translates to:
  /// **'Merakam sahaja, tiada siaran ke TV surau atau YouTube'**
  String get liveDestLiveRec;

  /// No description provided for @liveCtlSubMicLost.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dikesan'**
  String get liveCtlSubMicLost;

  /// No description provided for @liveTvShowTitle.
  ///
  /// In ms, this message translates to:
  /// **'Paparkan siaran langsung'**
  String get liveTvShowTitle;

  /// No description provided for @liveTvShowHint.
  ///
  /// In ms, this message translates to:
  /// **'Matikan bagi Box yang perlahan semasa siaran. TV Box itu kekal dengan paparan biasa.'**
  String get liveTvShowHint;

  /// No description provided for @liveTvShowServer.
  ///
  /// In ms, this message translates to:
  /// **'Pelayan siaran'**
  String get liveTvShowServer;

  /// No description provided for @liveTvShowOff.
  ///
  /// In ms, this message translates to:
  /// **'Paparan biasa semasa siaran'**
  String get liveTvShowOff;

  /// No description provided for @liveTvShowAllOff.
  ///
  /// In ms, this message translates to:
  /// **'Tiada TV akan memaparkan siaran.'**
  String get liveTvShowAllOff;

  /// No description provided for @liveTvShowSwitch.
  ///
  /// In ms, this message translates to:
  /// **'Paparkan siaran langsung, {name}'**
  String liveTvShowSwitch(String name);

  /// No description provided for @liveTvShowCpuNow.
  ///
  /// In ms, this message translates to:
  /// **'CPU {n}%'**
  String liveTvShowCpuNow(int n);

  /// No description provided for @liveTvShowCpuLast.
  ///
  /// In ms, this message translates to:
  /// **'CPU {n}% semasa siaran lepas'**
  String liveTvShowCpuLast(int n);

  /// No description provided for @liveCtlTvsShowing.
  ///
  /// In ms, this message translates to:
  /// **'TV memaparkan siaran: {n} ({names})'**
  String liveCtlTvsShowing(int n, String names);

  /// No description provided for @liveCtlTvNormal.
  ///
  /// In ms, this message translates to:
  /// **'{name}: paparan biasa'**
  String liveCtlTvNormal(String name);

  /// No description provided for @liveViewerShowing.
  ///
  /// In ms, this message translates to:
  /// **'memaparkan siaran'**
  String get liveViewerShowing;

  /// No description provided for @liveViewerNormal.
  ///
  /// In ms, this message translates to:
  /// **'paparan biasa'**
  String get liveViewerNormal;

  /// No description provided for @liveViewersHint.
  ///
  /// In ms, this message translates to:
  /// **'Tukar dalam Tetapan siaran, Paparkan siaran langsung.'**
  String get liveViewersHint;

  /// No description provided for @liveBusyTitle.
  ///
  /// In ms, this message translates to:
  /// **'{name} terlalu sibuk'**
  String liveBusyTitle(String name, int n);

  /// No description provided for @liveBusyBody.
  ///
  /// In ms, this message translates to:
  /// **'Gambar mungkin tersekat di TV dan YouTube. TV lain memaparkan siaran, jadi TV Box ini boleh kembali ke paparan biasa. Boleh dihidupkan semula dalam Tetapan siaran.'**
  String get liveBusyBody;

  /// No description provided for @liveBusyAction.
  ///
  /// In ms, this message translates to:
  /// **'Matikan paparan siaran pada Box ini'**
  String get liveBusyAction;

  /// No description provided for @liveBusyLater.
  ///
  /// In ms, this message translates to:
  /// **'Bukan sekarang'**
  String get liveBusyLater;

  /// No description provided for @liveMicSilentTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tiada bunyi dari mikrofon MAXCOM'**
  String get liveMicSilentTitle;

  /// No description provided for @liveMicSilentBody.
  ///
  /// In ms, this message translates to:
  /// **'Siaran sudah {n} minit ke udara tanpa bunyi daripada penceramah.'**
  String liveMicSilentBody(int n);

  /// No description provided for @liveMicSilentTip1.
  ///
  /// In ms, this message translates to:
  /// **'Semak kabel mikrofon pada lubang mikrofon MAXCOM.'**
  String get liveMicSilentTip1;

  /// No description provided for @liveMicSilentTip2.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan kad bunyi USB yang ada input mikrofon.'**
  String get liveMicSilentTip2;

  /// No description provided for @liveMicSilentTip3.
  ///
  /// In ms, this message translates to:
  /// **'Atau pilih bunyi kamera luaran.'**
  String get liveMicSilentTip3;

  /// No description provided for @liveMicSilentUseCamera.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan bunyi kamera'**
  String get liveMicSilentUseCamera;

  /// No description provided for @liveMicSilentRow.
  ///
  /// In ms, this message translates to:
  /// **'Ke udara, tiada bunyi sejak {time}'**
  String liveMicSilentRow(String time);

  /// No description provided for @liveMicSilentCamTitle.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi kamera digunakan'**
  String get liveMicSilentCamTitle;

  /// No description provided for @liveMicSilentCamBody.
  ///
  /// In ms, this message translates to:
  /// **'Siaran kini ada bunyi dari kamera luaran. Jika mikrofon MAXCOM kembali berbunyi, ia didengar semula.'**
  String get liveMicSilentCamBody;

  /// No description provided for @liveMicTestHint.
  ///
  /// In ms, this message translates to:
  /// **'Bercakap ke mikrofon semasa ujian 5 saat. Pilih input yang ada bunyi.'**
  String get liveMicTestHint;

  /// No description provided for @liveMicTestBusy.
  ///
  /// In ms, this message translates to:
  /// **'Menguji...'**
  String get liveMicTestBusy;

  /// No description provided for @liveMicTestSound.
  ///
  /// In ms, this message translates to:
  /// **'Diuji: ada bunyi'**
  String get liveMicTestSound;

  /// No description provided for @liveMicTestSilent.
  ///
  /// In ms, this message translates to:
  /// **'Diuji: senyap'**
  String get liveMicTestSilent;

  /// No description provided for @liveMicTestFailed.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat diuji'**
  String get liveMicTestFailed;

  /// No description provided for @liveMicTestNone.
  ///
  /// In ms, this message translates to:
  /// **'Belum diuji'**
  String get liveMicTestNone;

  /// No description provided for @liveMicTestAgain.
  ///
  /// In ms, this message translates to:
  /// **'Uji semula (5 saat)'**
  String get liveMicTestAgain;

  /// No description provided for @liveMicTestAt.
  ///
  /// In ms, this message translates to:
  /// **'Diuji pada {time}.'**
  String liveMicTestAt(String time);

  /// No description provided for @liveMicTestSilentTitle.
  ///
  /// In ms, this message translates to:
  /// **'Input yang dipilih senyap'**
  String get liveMicTestSilentTitle;

  /// No description provided for @liveMicTestSilentBody.
  ///
  /// In ms, this message translates to:
  /// **'Siaran akan ke udara tanpa bunyi daripada penceramah. Pilih input lain atau semak kabel, kemudian uji semula.'**
  String get liveMicTestSilentBody;

  /// No description provided for @liveYoutubeLaterWhySignIn.
  ///
  /// In ms, this message translates to:
  /// **'YouTube belum disambungkan pada MAXCOM.'**
  String get liveYoutubeLaterWhySignIn;

  /// No description provided for @liveYoutubeLaterWhyUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat dihubungi.'**
  String get liveYoutubeLaterWhyUnreachable;

  /// No description provided for @liveYoutubeLaterWhyStarter.
  ///
  /// In ms, this message translates to:
  /// **'Hanya peranti yang memulakan siaran yang boleh menambah YouTube.'**
  String get liveYoutubeLaterWhyStarter;

  /// No description provided for @liveTvShowFailed.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan tidak dapat disimpan. Cuba lagi.'**
  String get liveTvShowFailed;

  /// No description provided for @liveCtlSubNoSound.
  ///
  /// In ms, this message translates to:
  /// **'Tiada bunyi'**
  String get liveCtlSubNoSound;

  /// No description provided for @liveAudioSwitchConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Tukar bunyi? Siaran berhenti seketika (2 hingga 3 saat).'**
  String get liveAudioSwitchConfirm;

  /// No description provided for @liveAudioSwitchDo.
  ///
  /// In ms, this message translates to:
  /// **'Tukar'**
  String get liveAudioSwitchDo;

  /// No description provided for @liveAudioSwitchCancel.
  ///
  /// In ms, this message translates to:
  /// **'Batal'**
  String get liveAudioSwitchCancel;

  /// No description provided for @liveWarnMicDropsTitle.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi mikrofon MAXCOM terputus-putus'**
  String get liveWarnMicDropsTitle;

  /// No description provided for @liveWarnMicDropsBody.
  ///
  /// In ms, this message translates to:
  /// **'Periksa kabel mikrofon atau pilih bunyi kamera.'**
  String get liveWarnMicDropsBody;

  /// No description provided for @liveWarnBehindTitle.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik ke YouTube perlahan'**
  String get liveWarnBehindTitle;

  /// No description provided for @liveWarnBehindBody.
  ///
  /// In ms, this message translates to:
  /// **'Siaran lewat {seconds} saat. Siaran diteruskan.'**
  String liveWarnBehindBody(int seconds);

  /// No description provided for @liveWarnQualityTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kualiti gambar diturunkan (480p)'**
  String get liveWarnQualityTitle;

  /// No description provided for @liveWarnQualityBody.
  ///
  /// In ms, this message translates to:
  /// **'Internet perlahan. Kualiti kembali sendiri apabila internet pulih.'**
  String get liveWarnQualityBody;

  /// No description provided for @liveWarnTvSoundTitle.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi TV tidak dapat dipulihkan'**
  String get liveWarnTvSoundTitle;

  /// No description provided for @liveWarnTvSoundBody.
  ///
  /// In ms, this message translates to:
  /// **'Gambar siaran masih berjalan. MAXCOM cuba memulihkan bunyi TV sendiri.'**
  String get liveWarnTvSoundBody;

  /// No description provided for @liveRelayReconnects.
  ///
  /// In ms, this message translates to:
  /// **'Sambungan ke YouTube disambung semula {count} kali'**
  String liveRelayReconnects(int count);

  /// No description provided for @kimpEntryButton.
  ///
  /// In ms, this message translates to:
  /// **'Import jadual'**
  String get kimpEntryButton;

  /// No description provided for @kimpEntryButtonHint.
  ///
  /// In ms, this message translates to:
  /// **'Gambar atau PDF jadual bulanan, dibaca secara automatik'**
  String get kimpEntryButtonHint;

  /// No description provided for @kimpRecordsLink.
  ///
  /// In ms, this message translates to:
  /// **'Rekod import'**
  String get kimpRecordsLink;

  /// No description provided for @kimpStripReadingTitle.
  ///
  /// In ms, this message translates to:
  /// **'Jadual sedang dibaca'**
  String get kimpStripReadingTitle;

  /// No description provided for @kimpStripReadingBody.
  ///
  /// In ms, this message translates to:
  /// **'{file}, dihantar {time}. Anda boleh terus menggunakan aplikasi. Senarai semakan muncul di sini apabila siap.'**
  String kimpStripReadingBody(String file, String time);

  /// No description provided for @kimpStripReadyTitle.
  ///
  /// In ms, this message translates to:
  /// **'Jadual sudah dibaca'**
  String get kimpStripReadyTitle;

  /// No description provided for @kimpStripReadyBody.
  ///
  /// In ms, this message translates to:
  /// **'{file}: {count} baris menunggu semakan. Disimpan hingga {time}.'**
  String kimpStripReadyBody(String file, int count, String time);

  /// No description provided for @kimpStripReadyAction.
  ///
  /// In ms, this message translates to:
  /// **'Semak sekarang'**
  String get kimpStripReadyAction;

  /// No description provided for @kimpTitle.
  ///
  /// In ms, this message translates to:
  /// **'Import jadual kuliah'**
  String get kimpTitle;

  /// No description provided for @kimpTargetLabel.
  ///
  /// In ms, this message translates to:
  /// **'SASARAN IMPORT'**
  String get kimpTargetLabel;

  /// No description provided for @kimpTargetWhere.
  ///
  /// In ms, this message translates to:
  /// **'Kandungan, Kuliah'**
  String get kimpTargetWhere;

  /// No description provided for @kimpStepPick.
  ///
  /// In ms, this message translates to:
  /// **'Pilih fail'**
  String get kimpStepPick;

  /// No description provided for @kimpStepRead.
  ///
  /// In ms, this message translates to:
  /// **'Dibaca'**
  String get kimpStepRead;

  /// No description provided for @kimpStepReview.
  ///
  /// In ms, this message translates to:
  /// **'Semakan'**
  String get kimpStepReview;

  /// No description provided for @kimpStepConfirm.
  ///
  /// In ms, this message translates to:
  /// **'Sahkan'**
  String get kimpStepConfirm;

  /// No description provided for @kimpIntroTitle.
  ///
  /// In ms, this message translates to:
  /// **'Baca jadual secara automatik'**
  String get kimpIntroTitle;

  /// No description provided for @kimpIntroBody.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik gambar atau PDF jadual kuliah bulanan. MAXCOM membaca tarikh, penceramah dan tajuk, kemudian anda semak senarainya sebelum apa-apa disimpan.'**
  String get kimpIntroBody;

  /// No description provided for @kimpPickCamera.
  ///
  /// In ms, this message translates to:
  /// **'Ambil gambar'**
  String get kimpPickCamera;

  /// No description provided for @kimpPickCameraHint.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan kamera telefon'**
  String get kimpPickCameraHint;

  /// No description provided for @kimpPickGallery.
  ///
  /// In ms, this message translates to:
  /// **'Pilih dari galeri'**
  String get kimpPickGallery;

  /// No description provided for @kimpPickGalleryHint.
  ///
  /// In ms, this message translates to:
  /// **'Gambar yang sudah ada di peranti'**
  String get kimpPickGalleryHint;

  /// No description provided for @kimpPickPdf.
  ///
  /// In ms, this message translates to:
  /// **'Pilih fail PDF'**
  String get kimpPickPdf;

  /// No description provided for @kimpPickPdfHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: jadual yang dihantar dalam WhatsApp'**
  String get kimpPickPdfHint;

  /// No description provided for @kimpLimitsTitle.
  ///
  /// In ms, this message translates to:
  /// **'Had fail'**
  String get kimpLimitsTitle;

  /// No description provided for @kimpLimitsImage.
  ///
  /// In ms, this message translates to:
  /// **'Gambar JPEG, PNG atau WebP, hingga 8 MB.'**
  String get kimpLimitsImage;

  /// No description provided for @kimpLimitsPdf.
  ///
  /// In ms, this message translates to:
  /// **'PDF hingga 10 MB dan 6 halaman.'**
  String get kimpLimitsPdf;

  /// No description provided for @kimpLimitsNote.
  ///
  /// In ms, this message translates to:
  /// **'Satu jadual untuk surau ini. Tulisan tangan belum boleh dibaca.'**
  String get kimpLimitsNote;

  /// No description provided for @kimpQuotaTitle.
  ///
  /// In ms, this message translates to:
  /// **'Baki untuk surau ini'**
  String get kimpQuotaTitle;

  /// No description provided for @kimpQuotaMonth.
  ///
  /// In ms, this message translates to:
  /// **'{left} daripada {max} fail bulan ini'**
  String kimpQuotaMonth(int left, int max);

  /// No description provided for @kimpQuotaDay.
  ///
  /// In ms, this message translates to:
  /// **'{left} daripada {max} fail hari ini'**
  String kimpQuotaDay(int left, int max);

  /// No description provided for @kimpPrivacy.
  ///
  /// In ms, this message translates to:
  /// **'Fail dihantar ke awan MAXCOM untuk dibaca secara automatik. Fail dipadam sebaik sahaja anda mengesahkannya, atau selepas 24 jam.'**
  String get kimpPrivacy;

  /// No description provided for @kimpChosenOther.
  ///
  /// In ms, this message translates to:
  /// **'Pilih fail lain'**
  String get kimpChosenOther;

  /// No description provided for @kimpChosenSend.
  ///
  /// In ms, this message translates to:
  /// **'Muat naik dan baca'**
  String get kimpChosenSend;

  /// No description provided for @kimpRefusedPages.
  ///
  /// In ms, this message translates to:
  /// **'PDF ini ada {pages} halaman. Had 6 halaman. Simpan halaman jadual sahaja sebagai PDF baharu, atau ambil gambar jadual.'**
  String kimpRefusedPages(int pages);

  /// No description provided for @kimpRefusedBig.
  ///
  /// In ms, this message translates to:
  /// **'Fail ini melebihi 8 MB.'**
  String get kimpRefusedBig;

  /// No description provided for @kimpRefusedBigPdf.
  ///
  /// In ms, this message translates to:
  /// **'Fail PDF ini melebihi 10 MB.'**
  String get kimpRefusedBigPdf;

  /// No description provided for @kimpRefusedType.
  ///
  /// In ms, this message translates to:
  /// **'Fail ini bukan gambar atau PDF yang boleh dibaca.'**
  String get kimpRefusedType;

  /// No description provided for @kimpRefusedNotCounted.
  ///
  /// In ms, this message translates to:
  /// **'Fail ini tidak dikira dalam baki bulan ini.'**
  String get kimpRefusedNotCounted;

  /// No description provided for @kimpNoCloudTitle.
  ///
  /// In ms, this message translates to:
  /// **'Surau ini belum dipautkan ke awan MAXCOM'**
  String get kimpNoCloudTitle;

  /// No description provided for @kimpNoCloudBody.
  ///
  /// In ms, this message translates to:
  /// **'Jadual dibaca secara automatik di awan MAXCOM. Surau perlu dipautkan ke awan dahulu. Kuliah masih boleh ditambah satu per satu.'**
  String get kimpNoCloudBody;

  /// No description provided for @kimpNoCloudHowTitle.
  ///
  /// In ms, this message translates to:
  /// **'Cara memautkan'**
  String get kimpNoCloudHowTitle;

  /// No description provided for @kimpNoCloudHow1.
  ///
  /// In ms, this message translates to:
  /// **'Buka Tetapan, Awan.'**
  String get kimpNoCloudHow1;

  /// No description provided for @kimpNoCloudHow2.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan Penyelarasan awan dan ikut langkahnya.'**
  String get kimpNoCloudHow2;

  /// No description provided for @kimpNoCloudHow3.
  ///
  /// In ms, this message translates to:
  /// **'Kembali ke sini dan pilih Import jadual.'**
  String get kimpNoCloudHow3;

  /// No description provided for @kimpNoCloudOpenSettings.
  ///
  /// In ms, this message translates to:
  /// **'Buka Tetapan awan'**
  String get kimpNoCloudOpenSettings;

  /// No description provided for @kimpNoCloudMedia.
  ///
  /// In ms, this message translates to:
  /// **'Hanya Pentadbir surau yang boleh memautkan surau ke awan. Minta Pentadbir buka Tetapan, Awan.'**
  String get kimpNoCloudMedia;

  /// No description provided for @kimpOfflineTitle.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM tidak dapat dihubungi'**
  String get kimpOfflineTitle;

  /// No description provided for @kimpOfflineBody.
  ///
  /// In ms, this message translates to:
  /// **'Jadual dibaca di awan MAXCOM, jadi peranti ini memerlukan internet. Semak sambungan internet dan cuba lagi.'**
  String get kimpOfflineBody;

  /// No description provided for @kimpAddOneByOne.
  ///
  /// In ms, this message translates to:
  /// **'Tambah kuliah satu per satu'**
  String get kimpAddOneByOne;

  /// No description provided for @kimpTryAgain.
  ///
  /// In ms, this message translates to:
  /// **'Cuba lagi'**
  String get kimpTryAgain;

  /// No description provided for @kimpBackToKuliah.
  ///
  /// In ms, this message translates to:
  /// **'Kembali ke Kuliah'**
  String get kimpBackToKuliah;

  /// No description provided for @kimpWaitUploadTitle.
  ///
  /// In ms, this message translates to:
  /// **'Memuat naik jadual'**
  String get kimpWaitUploadTitle;

  /// No description provided for @kimpWaitUploadSize.
  ///
  /// In ms, this message translates to:
  /// **'{sent} daripada {total}'**
  String kimpWaitUploadSize(String sent, String total);

  /// No description provided for @kimpWaitCloudTitle.
  ///
  /// In ms, this message translates to:
  /// **'Menyediakan awan MAXCOM'**
  String get kimpWaitCloudTitle;

  /// No description provided for @kimpWaitCloudBody.
  ///
  /// In ms, this message translates to:
  /// **'Awan sedang dihidupkan. Kali pertama hari ini boleh mengambil masa hingga seminit.'**
  String get kimpWaitCloudBody;

  /// No description provided for @kimpWaitReadTitle.
  ///
  /// In ms, this message translates to:
  /// **'Membaca jadual'**
  String get kimpWaitReadTitle;

  /// No description provided for @kimpWaitReadBody.
  ///
  /// In ms, this message translates to:
  /// **'Biasanya kurang daripada dua minit.'**
  String get kimpWaitReadBody;

  /// No description provided for @kimpWaitStep1.
  ///
  /// In ms, this message translates to:
  /// **'Fail diterima'**
  String get kimpWaitStep1;

  /// No description provided for @kimpWaitStep2.
  ///
  /// In ms, this message translates to:
  /// **'Halaman disediakan'**
  String get kimpWaitStep2;

  /// No description provided for @kimpWaitStep3.
  ///
  /// In ms, this message translates to:
  /// **'Membaca tarikh, penceramah dan tajuk'**
  String get kimpWaitStep3;

  /// No description provided for @kimpWaitStep4.
  ///
  /// In ms, this message translates to:
  /// **'Memadankan penceramah sedia ada'**
  String get kimpWaitStep4;

  /// No description provided for @kimpWaitMayClose.
  ///
  /// In ms, this message translates to:
  /// **'Anda boleh tutup aplikasi atau skrin ini. Bacaan diteruskan di awan, dan senarai semakan menunggu di Kandungan, Kuliah.'**
  String get kimpWaitMayClose;

  /// No description provided for @kimpWaitClose.
  ///
  /// In ms, this message translates to:
  /// **'Tutup, saya semak nanti'**
  String get kimpWaitClose;

  /// No description provided for @kimpWaitCancel.
  ///
  /// In ms, this message translates to:
  /// **'Batalkan bacaan'**
  String get kimpWaitCancel;

  /// No description provided for @kimpFailNoneTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tiada jadual kuliah dijumpai'**
  String get kimpFailNoneTitle;

  /// No description provided for @kimpFailNoneBody.
  ///
  /// In ms, this message translates to:
  /// **'Fail ini tidak mempunyai tarikh dan nama penceramah yang boleh dibaca.'**
  String get kimpFailNoneBody;

  /// No description provided for @kimpFailNoneWhy.
  ///
  /// In ms, this message translates to:
  /// **'Sebab biasa'**
  String get kimpFailNoneWhy;

  /// No description provided for @kimpFailNoneWhy1.
  ///
  /// In ms, this message translates to:
  /// **'Gambar terpotong: seluruh jadual tidak kelihatan.'**
  String get kimpFailNoneWhy1;

  /// No description provided for @kimpFailNoneWhy2.
  ///
  /// In ms, this message translates to:
  /// **'Gambar kabur, gelap atau diambil dari sudut senget.'**
  String get kimpFailNoneWhy2;

  /// No description provided for @kimpFailNoneWhy3.
  ///
  /// In ms, this message translates to:
  /// **'Fail bukan jadual kuliah, contohnya poster program.'**
  String get kimpFailNoneWhy3;

  /// No description provided for @kimpFailNoneWhy4.
  ///
  /// In ms, this message translates to:
  /// **'Jadual ditulis tangan.'**
  String get kimpFailNoneWhy4;

  /// No description provided for @kimpFailRetryTitle.
  ///
  /// In ms, this message translates to:
  /// **'Bacaan tidak selesai'**
  String get kimpFailRetryTitle;

  /// No description provided for @kimpFailRetryBody.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM tidak dapat menyiapkan bacaan jadual ini sekarang. Fail anda masih disimpan hingga {time}.'**
  String kimpFailRetryBody(String time);

  /// No description provided for @kimpFailRetryNote.
  ///
  /// In ms, this message translates to:
  /// **'Cuba lagi tidak dikira sebagai fail baharu.'**
  String get kimpFailRetryNote;

  /// No description provided for @kimpFailMonthTitle.
  ///
  /// In ms, this message translates to:
  /// **'Had bulanan surau ini sudah dicapai'**
  String get kimpFailMonthTitle;

  /// No description provided for @kimpFailMonthBody.
  ///
  /// In ms, this message translates to:
  /// **'Surau ini sudah menghantar {max} fail bulan ini. Import jadual boleh digunakan semula pada {when}.'**
  String kimpFailMonthBody(int max, String when);

  /// No description provided for @kimpFailDayTitle.
  ///
  /// In ms, this message translates to:
  /// **'Had harian sudah dicapai'**
  String get kimpFailDayTitle;

  /// No description provided for @kimpFailDayBody.
  ///
  /// In ms, this message translates to:
  /// **'Surau ini sudah menghantar {max} fail hari ini. Cuba semula {when}.'**
  String kimpFailDayBody(int max, String when);

  /// No description provided for @kimpFailBusyTitle.
  ///
  /// In ms, this message translates to:
  /// **'Satu jadual lain sedang dibaca'**
  String get kimpFailBusyTitle;

  /// No description provided for @kimpFailBusyBody.
  ///
  /// In ms, this message translates to:
  /// **'{name} menghantar {file} pada {time}. Satu jadual dibaca pada satu masa untuk setiap surau.'**
  String kimpFailBusyBody(String name, String file, String time);

  /// No description provided for @kimpFailBusyOpen.
  ///
  /// In ms, this message translates to:
  /// **'Lihat bacaan itu'**
  String get kimpFailBusyOpen;

  /// No description provided for @kimpFailOffTitle.
  ///
  /// In ms, this message translates to:
  /// **'Import jadual dimatikan sementara'**
  String get kimpFailOffTitle;

  /// No description provided for @kimpFailOffBody.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM sedang menyelenggara bacaan jadual. Kuliah masih boleh ditambah satu per satu.'**
  String get kimpFailOffBody;

  /// No description provided for @kimpSummaryFound.
  ///
  /// In ms, this message translates to:
  /// **'{found} baris dijumpai: {lectures} kuliah dan {other} bukan kuliah.'**
  String kimpSummaryFound(int found, int lectures, int other);

  /// No description provided for @kimpSummaryRest.
  ///
  /// In ms, this message translates to:
  /// **'{newLecturers} penceramah baharu, {duplicates} sudah ada, {attention} memerlukan perhatian. Belum disimpan.'**
  String kimpSummaryRest(int newLecturers, int duplicates, int attention);

  /// No description provided for @kimpFilterAll.
  ///
  /// In ms, this message translates to:
  /// **'Semua baris'**
  String get kimpFilterAll;

  /// No description provided for @kimpFilterAttention.
  ///
  /// In ms, this message translates to:
  /// **'Perlu perhatian'**
  String get kimpFilterAttention;

  /// No description provided for @kimpFilterNotLecture.
  ///
  /// In ms, this message translates to:
  /// **'Bukan kuliah'**
  String get kimpFilterNotLecture;

  /// No description provided for @kimpPosterTapRow.
  ///
  /// In ms, this message translates to:
  /// **'Ketik baris untuk membetulkan'**
  String get kimpPosterTapRow;

  /// No description provided for @kimpPosterZoom.
  ///
  /// In ms, this message translates to:
  /// **'Besarkan'**
  String get kimpPosterZoom;

  /// No description provided for @kimpChipDup.
  ///
  /// In ms, this message translates to:
  /// **'Sudah ada'**
  String get kimpChipDup;

  /// No description provided for @kimpChipNew.
  ///
  /// In ms, this message translates to:
  /// **'Baharu'**
  String get kimpChipNew;

  /// No description provided for @kimpChipComputed.
  ///
  /// In ms, this message translates to:
  /// **'dikira'**
  String get kimpChipComputed;

  /// No description provided for @kimpChipSet.
  ///
  /// In ms, this message translates to:
  /// **'ditetapkan'**
  String get kimpChipSet;

  /// No description provided for @kimpChipLow.
  ///
  /// In ms, this message translates to:
  /// **'Kurang pasti'**
  String get kimpChipLow;

  /// No description provided for @kimpWhyDup.
  ///
  /// In ms, this message translates to:
  /// **'Sudah ada dalam jadual. Tidak diimport.'**
  String get kimpWhyDup;

  /// No description provided for @kimpWhyNewFace.
  ///
  /// In ms, this message translates to:
  /// **'Penceramah baharu. Gambar dari poster menunggu diterima.'**
  String get kimpWhyNewFace;

  /// No description provided for @kimpWhyNewNoFace.
  ///
  /// In ms, this message translates to:
  /// **'Penceramah baharu. Tiada gambar dijumpai di poster.'**
  String get kimpWhyNewNoFace;

  /// No description provided for @kimpNameShort.
  ///
  /// In ms, this message translates to:
  /// **'Nama penceramah mesti sekurang-kurangnya 3 huruf.'**
  String get kimpNameShort;

  /// No description provided for @kimpDupOtherTime.
  ///
  /// In ms, this message translates to:
  /// **'Sudah ada pada masa lain? Tukar masa untuk menyimpannya sebagai kuliah baharu.'**
  String get kimpDupOtherTime;

  /// No description provided for @kimpWhyNear.
  ///
  /// In ms, this message translates to:
  /// **'Pilih penceramah yang dimaksudkan.'**
  String get kimpWhyNear;

  /// No description provided for @kimpWhyOutside.
  ///
  /// In ms, this message translates to:
  /// **'Tarikh ini mungkin bukan dalam bulan jadual ini. Semak tarikh sebelum menanda.'**
  String get kimpWhyOutside;

  /// No description provided for @kimpWhyNoTime.
  ///
  /// In ms, this message translates to:
  /// **'Tiada waktu solat untuk tarikh ini. Masukkan masa.'**
  String get kimpWhyNoTime;

  /// No description provided for @kimpWhyBadDate.
  ///
  /// In ms, this message translates to:
  /// **'Tarikh tidak sah. Betulkan tarikh.'**
  String get kimpWhyBadDate;

  /// No description provided for @kimpWhyNoLecturer.
  ///
  /// In ms, this message translates to:
  /// **'Tiada nama penceramah. Pilih penceramah.'**
  String get kimpWhyNoLecturer;

  /// No description provided for @kimpWhyNotLecture.
  ///
  /// In ms, this message translates to:
  /// **'Bukan kuliah. Tidak disimpan.'**
  String get kimpWhyNotLecture;

  /// No description provided for @kimpWhyChooseSlot.
  ///
  /// In ms, this message translates to:
  /// **'Jadual tidak menyatakan waktu kuliah ini. Pilih Subuh, Maghrib atau waktu lain.'**
  String get kimpWhyChooseSlot;

  /// No description provided for @kimpContinue.
  ///
  /// In ms, this message translates to:
  /// **'Teruskan'**
  String get kimpContinue;

  /// No description provided for @kimpContinueBlocked.
  ///
  /// In ms, this message translates to:
  /// **'Betulkan atau nyahtanda {count} baris merah dahulu'**
  String kimpContinueBlocked(int count);

  /// No description provided for @kimpEditTitle.
  ///
  /// In ms, this message translates to:
  /// **'Betulkan baris'**
  String get kimpEditTitle;

  /// No description provided for @kimpEditDate.
  ///
  /// In ms, this message translates to:
  /// **'Tarikh'**
  String get kimpEditDate;

  /// No description provided for @kimpEditLabel.
  ///
  /// In ms, this message translates to:
  /// **'Nama kuliah'**
  String get kimpEditLabel;

  /// No description provided for @kimpEditTime.
  ///
  /// In ms, this message translates to:
  /// **'Masa'**
  String get kimpEditTime;

  /// No description provided for @kimpEditTopic.
  ///
  /// In ms, this message translates to:
  /// **'Tajuk'**
  String get kimpEditTopic;

  /// No description provided for @kimpEditLecturer.
  ///
  /// In ms, this message translates to:
  /// **'Penceramah'**
  String get kimpEditLecturer;

  /// No description provided for @kimpEditTimeComputed.
  ///
  /// In ms, this message translates to:
  /// **'Dikira: waktu {prayer} {time} tambah {gap} minit, dibundarkan ke {round} minit. Tukar untuk menetapkannya sendiri.'**
  String kimpEditTimeComputed(String prayer, String time, int gap, int round);

  /// No description provided for @kimpEditTimeHow.
  ///
  /// In ms, this message translates to:
  /// **'Cara masa dikira'**
  String get kimpEditTimeHow;

  /// No description provided for @kimpNearTitle.
  ///
  /// In ms, this message translates to:
  /// **'Adakah maksud anda'**
  String get kimpNearTitle;

  /// No description provided for @kimpNearExisting.
  ///
  /// In ms, this message translates to:
  /// **'Penceramah sedia ada'**
  String get kimpNearExisting;

  /// No description provided for @kimpNearNew.
  ///
  /// In ms, this message translates to:
  /// **'Penceramah baharu: {name}'**
  String kimpNearNew(String name);

  /// No description provided for @kimpNearPickOther.
  ///
  /// In ms, this message translates to:
  /// **'Pilih penceramah lain'**
  String get kimpNearPickOther;

  /// No description provided for @kimpNewNote.
  ///
  /// In ms, this message translates to:
  /// **'Rekod penceramah baharu dicipta semasa disimpan'**
  String get kimpNewNote;

  /// No description provided for @kimpFaceTitle.
  ///
  /// In ms, this message translates to:
  /// **'Gambar penceramah dari poster'**
  String get kimpFaceTitle;

  /// No description provided for @kimpFaceOnTv.
  ///
  /// In ms, this message translates to:
  /// **'Begini di TV'**
  String get kimpFaceOnTv;

  /// No description provided for @kimpFaceFrom.
  ///
  /// In ms, this message translates to:
  /// **'Dipotong dari sel {date}. Gambar boleh ditukar kemudian di Penceramah.'**
  String kimpFaceFrom(String date);

  /// No description provided for @kimpFaceAccept.
  ///
  /// In ms, this message translates to:
  /// **'Terima gambar'**
  String get kimpFaceAccept;

  /// No description provided for @kimpFaceReject.
  ///
  /// In ms, this message translates to:
  /// **'Tolak gambar'**
  String get kimpFaceReject;

  /// No description provided for @kimpHowTitle.
  ///
  /// In ms, this message translates to:
  /// **'Cara masa kuliah dikira'**
  String get kimpHowTitle;

  /// No description provided for @kimpHowBody.
  ///
  /// In ms, this message translates to:
  /// **'Jadual ini tidak menulis masa. Masa diambil daripada waktu solat surau ini pada tarikh itu, termasuk pembetulan, kemudian ditambah jarak.'**
  String get kimpHowBody;

  /// No description provided for @kimpHowPrayer.
  ///
  /// In ms, this message translates to:
  /// **'Waktu {prayer}, {date}'**
  String kimpHowPrayer(String prayer, String date);

  /// No description provided for @kimpHowGap.
  ///
  /// In ms, this message translates to:
  /// **'Tambah jarak'**
  String get kimpHowGap;

  /// No description provided for @kimpHowTotal.
  ///
  /// In ms, this message translates to:
  /// **'Jumlah'**
  String get kimpHowTotal;

  /// No description provided for @kimpHowRounded.
  ///
  /// In ms, this message translates to:
  /// **'Dibundarkan ke atas ke {round} minit'**
  String kimpHowRounded(int round);

  /// No description provided for @kimpHowLegendComputed.
  ///
  /// In ms, this message translates to:
  /// **'Dikira daripada waktu solat'**
  String get kimpHowLegendComputed;

  /// No description provided for @kimpHowLegendPoster.
  ///
  /// In ms, this message translates to:
  /// **'Ditulis di poster, sentiasa diguna'**
  String get kimpHowLegendPoster;

  /// No description provided for @kimpHowLegendSet.
  ///
  /// In ms, this message translates to:
  /// **'Ditukar oleh anda'**
  String get kimpHowLegendSet;

  /// No description provided for @kimpHowLegendMissing.
  ///
  /// In ms, this message translates to:
  /// **'Tiada waktu solat untuk tarikh itu'**
  String get kimpHowLegendMissing;

  /// No description provided for @kimpNoPrayerBody.
  ///
  /// In ms, this message translates to:
  /// **'Tiada waktu solat untuk {date}. Data waktu solat surau ini sampai {last}, jadi masa tidak dapat dikira.'**
  String kimpNoPrayerBody(String date, String last);

  /// No description provided for @kimpNoPrayerAction.
  ///
  /// In ms, this message translates to:
  /// **'Import waktu solat {year} dahulu'**
  String kimpNoPrayerAction(String year);

  /// No description provided for @kimpNoPrayerActionHint.
  ///
  /// In ms, this message translates to:
  /// **'Selepas itu masa dikira sendiri. Senarai semakan ini disimpan hingga {time}.'**
  String kimpNoPrayerActionHint(String time);

  /// No description provided for @kimpConfirmTitle.
  ///
  /// In ms, this message translates to:
  /// **'Simpan kuliah ini?'**
  String get kimpConfirmTitle;

  /// No description provided for @kimpConfirmNew.
  ///
  /// In ms, this message translates to:
  /// **'Kuliah baharu'**
  String get kimpConfirmNew;

  /// No description provided for @kimpConfirmRange.
  ///
  /// In ms, this message translates to:
  /// **'{from} hingga {to}'**
  String kimpConfirmRange(String from, String to);

  /// No description provided for @kimpConfirmLecturers.
  ///
  /// In ms, this message translates to:
  /// **'Penceramah baharu'**
  String get kimpConfirmLecturers;

  /// No description provided for @kimpConfirmSkipDup.
  ///
  /// In ms, this message translates to:
  /// **'Dilangkau: sudah ada'**
  String get kimpConfirmSkipDup;

  /// No description provided for @kimpConfirmSkipOther.
  ///
  /// In ms, this message translates to:
  /// **'Dilangkau: bukan kuliah'**
  String get kimpConfirmSkipOther;

  /// No description provided for @kimpConfirmNote.
  ///
  /// In ms, this message translates to:
  /// **'Satu rekod import dicipta dan boleh dibatalkan kemudian di Rekod import.'**
  String get kimpConfirmNote;

  /// No description provided for @kimpConfirmSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan'**
  String get kimpConfirmSave;

  /// No description provided for @kimpSaving.
  ///
  /// In ms, this message translates to:
  /// **'Menyimpan'**
  String get kimpSaving;

  /// No description provided for @kimpDoneTitle.
  ///
  /// In ms, this message translates to:
  /// **'{count} kuliah disimpan'**
  String kimpDoneTitle(int count);

  /// No description provided for @kimpDoneTv.
  ///
  /// In ms, this message translates to:
  /// **'Kuliah ini akan dipaparkan di TV dalam masa kira-kira dua minit.'**
  String get kimpDoneTv;

  /// No description provided for @kimpDoneSee.
  ///
  /// In ms, this message translates to:
  /// **'Lihat jadual kuliah'**
  String get kimpDoneSee;

  /// No description provided for @kimpDoneRecords.
  ///
  /// In ms, this message translates to:
  /// **'Lihat Rekod import'**
  String get kimpDoneRecords;

  /// No description provided for @kimpRecIntro.
  ///
  /// In ms, this message translates to:
  /// **'Setiap import jadual kuliah untuk surau ini sahaja. Kuliah yang ditambah satu per satu tidak disenaraikan di sini.'**
  String get kimpRecIntro;

  /// No description provided for @kimpRecActive.
  ///
  /// In ms, this message translates to:
  /// **'Aktif'**
  String get kimpRecActive;

  /// No description provided for @kimpRecUndone.
  ///
  /// In ms, this message translates to:
  /// **'Dibatalkan {date}'**
  String kimpRecUndone(String date);

  /// No description provided for @kimpRecLectures.
  ///
  /// In ms, this message translates to:
  /// **'Kuliah'**
  String get kimpRecLectures;

  /// No description provided for @kimpRecNewLecturers.
  ///
  /// In ms, this message translates to:
  /// **'Penceramah baharu'**
  String get kimpRecNewLecturers;

  /// No description provided for @kimpRecRange.
  ///
  /// In ms, this message translates to:
  /// **'Julat'**
  String get kimpRecRange;

  /// No description provided for @kimpRecBy.
  ///
  /// In ms, this message translates to:
  /// **'Oleh'**
  String get kimpRecBy;

  /// No description provided for @kimpRecWhen.
  ///
  /// In ms, this message translates to:
  /// **'Bila'**
  String get kimpRecWhen;

  /// No description provided for @kimpRecUndo.
  ///
  /// In ms, this message translates to:
  /// **'Batalkan import'**
  String get kimpRecUndo;

  /// No description provided for @kimpUndoTitle.
  ///
  /// In ms, this message translates to:
  /// **'Batalkan import?'**
  String get kimpUndoTitle;

  /// No description provided for @kimpUndoBody.
  ///
  /// In ms, this message translates to:
  /// **'{count} kuliah dari {file} dibuang dari jadual dan TV.'**
  String kimpUndoBody(int count, String file);

  /// No description provided for @kimpUndoBody2.
  ///
  /// In ms, this message translates to:
  /// **'Penceramah baharu dari import ini juga dibuang jika tiada kuliah lain menggunakannya. Kuliah yang ada sebelum import ini tidak disentuh.'**
  String get kimpUndoBody2;

  /// No description provided for @kimpUndoBlockedTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tidak boleh dibatalkan lagi'**
  String get kimpUndoBlockedTitle;

  /// No description provided for @kimpUndoBlockedBody.
  ///
  /// In ms, this message translates to:
  /// **'Import ini tidak boleh dibatalkan kerana kuliah {date} telah dibetulkan oleh {name} pada {when}, selepas import.'**
  String kimpUndoBlockedBody(String date, String name, String when);

  /// No description provided for @kimpUndoBlockedBody2.
  ///
  /// In ms, this message translates to:
  /// **'Kuliah lain dari import ini kekal. Jika perlu, padam atau betulkan kuliah satu per satu di Kuliah.'**
  String get kimpUndoBlockedBody2;

  /// No description provided for @kimpUndoBlockedOpen.
  ///
  /// In ms, this message translates to:
  /// **'Buka kuliah {date}'**
  String kimpUndoBlockedOpen(String date);

  /// No description provided for @kimpUnderstood.
  ///
  /// In ms, this message translates to:
  /// **'Faham'**
  String get kimpUnderstood;

  /// No description provided for @kimpUndoDone.
  ///
  /// In ms, this message translates to:
  /// **'Import dibatalkan. {lectures} kuliah dan {lecturers} penceramah dibuang.'**
  String kimpUndoDone(int lectures, int lecturers);

  /// No description provided for @kimpPinTitle.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan PIN'**
  String get kimpPinTitle;

  /// No description provided for @kimpPinBody.
  ///
  /// In ms, this message translates to:
  /// **'Untuk menghantar jadual ke awan MAXCOM, masukkan PIN aplikasi sekali lagi.'**
  String get kimpPinBody;

  /// No description provided for @kimpAddHint.
  ///
  /// In ms, this message translates to:
  /// **'Satu kuliah pada satu masa'**
  String get kimpAddHint;

  /// No description provided for @kimpChosenInfo.
  ///
  /// In ms, this message translates to:
  /// **'Pastikan seluruh jadual kelihatan dan tulisan boleh dibaca. Tiada apa-apa disimpan sebelum anda semak dan sahkan.'**
  String get kimpChosenInfo;

  /// No description provided for @kimpFailRetryBodyPlain.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM tidak dapat menyiapkan bacaan jadual ini sekarang. Sila cuba lagi.'**
  String get kimpFailRetryBodyPlain;

  /// No description provided for @kimpKindImage.
  ///
  /// In ms, this message translates to:
  /// **'Gambar'**
  String get kimpKindImage;

  /// No description provided for @kimpKindPdf.
  ///
  /// In ms, this message translates to:
  /// **'PDF'**
  String get kimpKindPdf;

  /// No description provided for @kimpPageCount.
  ///
  /// In ms, this message translates to:
  /// **'{count} halaman'**
  String kimpPageCount(int count);

  /// No description provided for @kimpWeekHead.
  ///
  /// In ms, this message translates to:
  /// **'Minggu {n}: {from} hingga {to}'**
  String kimpWeekHead(int n, String from, String to);

  /// No description provided for @kimpTickedCount.
  ///
  /// In ms, this message translates to:
  /// **'{count} kuliah ditanda'**
  String kimpTickedCount(int count);

  /// No description provided for @kimpReviewTitle.
  ///
  /// In ms, this message translates to:
  /// **'Semak jadual kuliah'**
  String get kimpReviewTitle;

  /// No description provided for @kimpHowChangeGap.
  ///
  /// In ms, this message translates to:
  /// **'Tukar jarak'**
  String get kimpHowChangeGap;

  /// No description provided for @kimpUseTimeForMissing.
  ///
  /// In ms, this message translates to:
  /// **'Gunakan masa ini untuk {count} baris {month}'**
  String kimpUseTimeForMissing(int count, String month);

  /// No description provided for @kimpEditTimeRequired.
  ///
  /// In ms, this message translates to:
  /// **'Masa (wajib)'**
  String get kimpEditTimeRequired;

  /// No description provided for @kimpEditTimeHint.
  ///
  /// In ms, this message translates to:
  /// **'Contoh: 19:20'**
  String get kimpEditTimeHint;

  /// No description provided for @kimpEditTimeSave.
  ///
  /// In ms, this message translates to:
  /// **'Simpan masa'**
  String get kimpEditTimeSave;

  /// No description provided for @kimpFromPoster.
  ///
  /// In ms, this message translates to:
  /// **'Dari poster'**
  String get kimpFromPoster;

  /// No description provided for @kimpPosterName.
  ///
  /// In ms, this message translates to:
  /// **'Nama di poster: {name}'**
  String kimpPosterName(String name);

  /// No description provided for @kimpConfirmFailed.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat menyimpan sekarang. Semak sambungan internet dan cuba lagi. Mengetik Cuba lagi tidak menyimpan dua kali.'**
  String get kimpConfirmFailed;

  /// No description provided for @kimpUndoFailedTitle.
  ///
  /// In ms, this message translates to:
  /// **'Import belum dibatalkan'**
  String get kimpUndoFailedTitle;

  /// No description provided for @kimpUndoFailed.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat membatalkan import sekarang. Semak sambungan internet dan cuba lagi.'**
  String get kimpUndoFailed;

  /// No description provided for @kimpConfirmLecturerFace.
  ///
  /// In ms, this message translates to:
  /// **'{name} dengan gambar'**
  String kimpConfirmLecturerFace(String name);

  /// No description provided for @kimpConfirmLecturerNoFace.
  ///
  /// In ms, this message translates to:
  /// **'{name} tanpa gambar'**
  String kimpConfirmLecturerNoFace(String name);

  /// No description provided for @capTitle.
  ///
  /// In ms, this message translates to:
  /// **'Keupayaan Box'**
  String get capTitle;

  /// No description provided for @capLevelLabel.
  ///
  /// In ms, this message translates to:
  /// **'Tahap'**
  String get capLevelLabel;

  /// No description provided for @capLevelBasic.
  ///
  /// In ms, this message translates to:
  /// **'Asas'**
  String get capLevelBasic;

  /// No description provided for @capLevelReencode.
  ///
  /// In ms, this message translates to:
  /// **'Kod semula'**
  String get capLevelReencode;

  /// No description provided for @capLevelPip.
  ///
  /// In ms, this message translates to:
  /// **'Dua gambar'**
  String get capLevelPip;

  /// No description provided for @capMeasuredLabel.
  ///
  /// In ms, this message translates to:
  /// **'Ukuran terakhir'**
  String get capMeasuredLabel;

  /// No description provided for @capNotMeasured.
  ///
  /// In ms, this message translates to:
  /// **'Belum diukur'**
  String get capNotMeasured;

  /// No description provided for @capMeasuring.
  ///
  /// In ms, this message translates to:
  /// **'Sedang diukur'**
  String get capMeasuring;

  /// No description provided for @capMeasureQueued.
  ///
  /// In ms, this message translates to:
  /// **'Akan diukur apabila Box tidak sibuk'**
  String get capMeasureQueued;

  /// No description provided for @capReportedNote.
  ///
  /// In ms, this message translates to:
  /// **'Seperti yang dilaporkan oleh Box kali terakhir'**
  String get capReportedNote;

  /// No description provided for @capUnavailableHeading.
  ///
  /// In ms, this message translates to:
  /// **'Tidak tersedia'**
  String get capUnavailableHeading;

  /// No description provided for @capLimitTitle.
  ///
  /// In ms, this message translates to:
  /// **'Had Box ini'**
  String get capLimitTitle;

  /// No description provided for @capLimitFollow.
  ///
  /// In ms, this message translates to:
  /// **'Ikut ukuran'**
  String get capLimitFollow;

  /// No description provided for @capLimitHelp.
  ///
  /// In ms, this message translates to:
  /// **'Had hanya boleh diturunkan, tidak boleh melebihi tahap yang diukur.'**
  String get capLimitHelp;

  /// No description provided for @capLimitAtSurau.
  ///
  /// In ms, this message translates to:
  /// **'Had ini hanya boleh diubah di Wi-Fi surau.'**
  String get capLimitAtSurau;

  /// No description provided for @capMeasureAgain.
  ///
  /// In ms, this message translates to:
  /// **'Ukur semula'**
  String get capMeasureAgain;

  /// No description provided for @capNumRow.
  ///
  /// In ms, this message translates to:
  /// **'{trial}: {what}'**
  String capNumRow(String trial, String what);

  /// No description provided for @capNumTrialReencode.
  ///
  /// In ms, this message translates to:
  /// **'Ujian kod semula'**
  String get capNumTrialReencode;

  /// No description provided for @capNumTrialPip.
  ///
  /// In ms, this message translates to:
  /// **'Ujian dua gambar'**
  String get capNumTrialPip;

  /// No description provided for @capNumProcessors.
  ///
  /// In ms, this message translates to:
  /// **'Pemproses'**
  String get capNumProcessors;

  /// No description provided for @capNumMemory.
  ///
  /// In ms, this message translates to:
  /// **'Memori'**
  String get capNumMemory;

  /// No description provided for @capNumEncoder.
  ///
  /// In ms, this message translates to:
  /// **'Pengekod perkakasan'**
  String get capNumEncoder;

  /// No description provided for @capNumNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada'**
  String get capNumNone;

  /// No description provided for @capNumOutcome.
  ///
  /// In ms, this message translates to:
  /// **'Keputusan'**
  String get capNumOutcome;

  /// No description provided for @capOutcomeDone.
  ///
  /// In ms, this message translates to:
  /// **'Selesai'**
  String get capOutcomeDone;

  /// No description provided for @capOutcomeTimeout.
  ///
  /// In ms, this message translates to:
  /// **'Tamat masa'**
  String get capOutcomeTimeout;

  /// No description provided for @capOutcomeError.
  ///
  /// In ms, this message translates to:
  /// **'Ralat'**
  String get capOutcomeError;

  /// No description provided for @capNumFrames.
  ///
  /// In ms, this message translates to:
  /// **'Bingkai'**
  String get capNumFrames;

  /// No description provided for @capNumGap.
  ///
  /// In ms, this message translates to:
  /// **'Selang terpanjang antara bingkai'**
  String get capNumGap;

  /// No description provided for @capNumLoop.
  ///
  /// In ms, this message translates to:
  /// **'Kelewatan Box'**
  String get capNumLoop;

  /// No description provided for @capNumHealth.
  ///
  /// In ms, this message translates to:
  /// **'Jawapan kesihatan paling lambat'**
  String get capNumHealth;

  /// No description provided for @capNumFree.
  ///
  /// In ms, this message translates to:
  /// **'Memori kosong terendah'**
  String get capNumFree;

  /// No description provided for @capReasonAndroidNoEncoder.
  ///
  /// In ms, this message translates to:
  /// **'Box Android tidak dapat mengekod video.'**
  String get capReasonAndroidNoEncoder;

  /// No description provided for @capReasonNoFfmpeg.
  ///
  /// In ms, this message translates to:
  /// **'Perisian video tiada pada Box ini.'**
  String get capReasonNoFfmpeg;

  /// No description provided for @capReasonNoEncoder.
  ///
  /// In ms, this message translates to:
  /// **'Pengekod video tiada pada Box ini.'**
  String get capReasonNoEncoder;

  /// No description provided for @capReasonNoHardwareEncoder.
  ///
  /// In ms, this message translates to:
  /// **'Box ini tidak mempunyai pengekod video perkakasan.'**
  String get capReasonNoHardwareEncoder;

  /// No description provided for @capReasonFewProcessors.
  ///
  /// In ms, this message translates to:
  /// **'Box ini mempunyai terlalu sedikit pemproses.'**
  String get capReasonFewProcessors;

  /// No description provided for @capReasonLittleMemory.
  ///
  /// In ms, this message translates to:
  /// **'Memori Box ini tidak mencukupi.'**
  String get capReasonLittleMemory;

  /// No description provided for @capReasonEncoderBehind.
  ///
  /// In ms, this message translates to:
  /// **'Semasa ujian, Box ini tidak dapat mengekod video dengan cukup pantas.'**
  String get capReasonEncoderBehind;

  /// No description provided for @capReasonBoxSlow.
  ///
  /// In ms, this message translates to:
  /// **'Semasa ujian, Box ini menjadi terlalu perlahan untuk menjawab arahan.'**
  String get capReasonBoxSlow;

  /// No description provided for @capReasonMemoryLow.
  ///
  /// In ms, this message translates to:
  /// **'Semasa ujian, memori kosong Box ini terlalu rendah.'**
  String get capReasonMemoryLow;

  /// No description provided for @capReasonNotMeasured.
  ///
  /// In ms, this message translates to:
  /// **'Box ini belum diukur.'**
  String get capReasonNotMeasured;

  /// No description provided for @capReasonUnreliable.
  ///
  /// In ms, this message translates to:
  /// **'Tahap ini terpaksa diturunkan beberapa kali dalam siaran langsung baru-baru ini.'**
  String get capReasonUnreliable;

  /// No description provided for @capReasonLimitedByAdmin.
  ///
  /// In ms, this message translates to:
  /// **'Pentadbir menetapkan had yang lebih rendah untuk Box ini.'**
  String get capReasonLimitedByAdmin;

  /// No description provided for @errcCapabilityUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Box ini tidak mengukur keupayaannya.'**
  String get errcCapabilityUnavailable;

  /// No description provided for @errcCapabilityNotReady.
  ///
  /// In ms, this message translates to:
  /// **'Box ini belum selesai membaca butirannya. Cuba lagi sebentar lagi.'**
  String get errcCapabilityNotReady;

  /// No description provided for @settingsReencodeUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Kod semula tidak tersedia. {reason} Gunakan Salin terus.'**
  String settingsReencodeUnavailable(String reason);

  /// No description provided for @liveWarnStepDownTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kod semula dihentikan'**
  String get liveWarnStepDownTitle;

  /// No description provided for @liveWarnStepDownBody.
  ///
  /// In ms, this message translates to:
  /// **'Box tidak cukup pantas untuk kod semula. Gambar ke YouTube kini disalin terus sehingga siaran ini tamat.'**
  String get liveWarnStepDownBody;

  /// No description provided for @errcScanRunning.
  ///
  /// In ms, this message translates to:
  /// **'Semakan kamera sedang berjalan. Cuba sebentar lagi.'**
  String get errcScanRunning;

  /// No description provided for @errcCameraChanged.
  ///
  /// In ms, this message translates to:
  /// **'Alamat kamera berubah semasa semakan. Semak semula.'**
  String get errcCameraChanged;

  /// No description provided for @liveCamCtlUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'Kamera tidak menjawab semasa semakan'**
  String get liveCamCtlUnreachable;

  /// No description provided for @liveCamCtlLoginHint.
  ///
  /// In ms, this message translates to:
  /// **'Betulkan alamat atau log masuk kamera, kemudian semak semula.'**
  String get liveCamCtlLoginHint;

  /// No description provided for @liveAutoFrameTitle.
  ///
  /// In ms, this message translates to:
  /// **'Besarkan penceramah secara automatik'**
  String get liveAutoFrameTitle;

  /// No description provided for @liveAutoFrameHint.
  ///
  /// In ms, this message translates to:
  /// **'Gambar siaran dipotong supaya penceramah memenuhi skrin. Untuk TV, YouTube dan rakaman.'**
  String get liveAutoFrameHint;

  /// No description provided for @liveAutoFrameNoAndroid.
  ///
  /// In ms, this message translates to:
  /// **'Tidak tersedia pada MAXCOM ini. Box Android tidak boleh menyediakan gambar yang dipotong.'**
  String get liveAutoFrameNoAndroid;

  /// No description provided for @liveAutoFrameNoLevel.
  ///
  /// In ms, this message translates to:
  /// **'Tidak tersedia pada MAXCOM ini. Perlu tahap \"Dua gambar\", yang belum dicapai oleh Box ini.'**
  String get liveAutoFrameNoLevel;

  /// No description provided for @liveAutoFrameNoWeak.
  ///
  /// In ms, this message translates to:
  /// **'Tidak tersedia pada MAXCOM ini. Box ini kurang kuat untuk membesarkan penceramah semasa siaran.'**
  String get liveAutoFrameNoWeak;

  /// No description provided for @liveAutoFrameChecking.
  ///
  /// In ms, this message translates to:
  /// **'Sedang menyemak. Pilihan ini berubah sendiri apabila semakan selesai.'**
  String get liveAutoFrameChecking;

  /// No description provided for @liveAutoFrameNoDetector.
  ///
  /// In ms, this message translates to:
  /// **'Pengesan penceramah tidak bersedia pada Box ini.'**
  String get liveAutoFrameNoDetector;

  /// No description provided for @liveAutoFrameNo.
  ///
  /// In ms, this message translates to:
  /// **'Tidak tersedia pada MAXCOM ini.'**
  String get liveAutoFrameNo;

  /// No description provided for @liveYoutubePipTitle.
  ///
  /// In ms, this message translates to:
  /// **'Gambar kecil di YouTube'**
  String get liveYoutubePipTitle;

  /// No description provided for @liveYoutubePipOff.
  ///
  /// In ms, this message translates to:
  /// **'YouTube memaparkan gambar utama sahaja.'**
  String get liveYoutubePipOff;

  /// No description provided for @liveYoutubePipOn.
  ///
  /// In ms, this message translates to:
  /// **'Kedua-dua gambar dihantar ke YouTube.'**
  String get liveYoutubePipOn;

  /// No description provided for @liveYoutubePipNote.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM bekerja lebih kuat. Jika terlalu sibuk, YouTube kembali kepada gambar utama dan TV tidak terjejas.'**
  String get liveYoutubePipNote;

  /// No description provided for @liveYoutubePipNo.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini tidak cukup kuat untuk menggabungkan dua gambar.'**
  String get liveYoutubePipNo;

  /// No description provided for @liveYoutubePipPhone.
  ///
  /// In ms, this message translates to:
  /// **'Telefon menghantar gambar terus ke YouTube dalam siaran ini.'**
  String get liveYoutubePipPhone;

  /// No description provided for @liveYoutubePipDownTitle.
  ///
  /// In ms, this message translates to:
  /// **'YouTube kembali kepada gambar utama'**
  String get liveYoutubePipDownTitle;

  /// No description provided for @liveYoutubePipDownBody.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat terus menggabungkan dua gambar. Siaran diteruskan dan TV tidak terjejas.'**
  String get liveYoutubePipDownBody;

  /// No description provided for @liveYoutubePipLoad.
  ///
  /// In ms, this message translates to:
  /// **'Matikan paparan siaran pada Box utama untuk mengurangkan beban.'**
  String get liveYoutubePipLoad;

  /// No description provided for @liveYoutubePipLoadOpen.
  ///
  /// In ms, this message translates to:
  /// **'Buka tetapan paparan'**
  String get liveYoutubePipLoadOpen;

  /// No description provided for @liveMeasureButton.
  ///
  /// In ms, this message translates to:
  /// **'Ukur oleh MAXCOM'**
  String get liveMeasureButton;

  /// No description provided for @liveMeasureRunning.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM menyemak. Bercakap berhampiran mikrofon selama kira-kira 10 saat.'**
  String get liveMeasureRunning;

  /// No description provided for @liveMeasureDone.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi sudah dipadankan dengan gambar.'**
  String get liveMeasureDone;

  /// No description provided for @errcMeasureUnsupported.
  ///
  /// In ms, this message translates to:
  /// **'Pengukuran tidak tersedia bagi mikrofon ini. Guna dua butang itu.'**
  String get errcMeasureUnsupported;

  /// No description provided for @errcMeasureNoMic.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak mempunyai mikrofon yang boleh digunakan.'**
  String get errcMeasureNoMic;

  /// No description provided for @errcMeasureBusy.
  ///
  /// In ms, this message translates to:
  /// **'Kamera sedang digunakan untuk semakan lain. Cuba sebentar lagi.'**
  String get errcMeasureBusy;

  /// No description provided for @errcMeasureNoCameraSound.
  ///
  /// In ms, this message translates to:
  /// **'Kamera ini tidak mempunyai bunyi sendiri. Guna dua butang itu.'**
  String get errcMeasureNoCameraSound;

  /// No description provided for @errcMeasureCameraUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'Kamera tidak dapat dicapai. Semak alamat dan log masuk kamera.'**
  String get errcMeasureCameraUnreachable;

  /// No description provided for @errcMeasureNoSound.
  ///
  /// In ms, this message translates to:
  /// **'Tiada bunyi yang jelas di dalam bilik. Bercakap berhampiran mikrofon, kemudian cuba lagi.'**
  String get errcMeasureNoSound;

  /// No description provided for @errcMeasureOutOfRange.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi mikrofon lebih lewat daripada kamera, dan penundaan tidak dapat membetulkannya. Guna dua butang itu.'**
  String get errcMeasureOutOfRange;

  /// No description provided for @errcMeasureRate.
  ///
  /// In ms, this message translates to:
  /// **'Tunggu 15 saat, kemudian cuba lagi.'**
  String get errcMeasureRate;

  /// No description provided for @errcMeasureFailed.
  ///
  /// In ms, this message translates to:
  /// **'Pengukuran gagal. Cuba lagi.'**
  String get errcMeasureFailed;

  /// No description provided for @cameraUseTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tawarkan kamera luaran'**
  String get cameraUseTitle;

  /// No description provided for @cameraUseOn.
  ///
  /// In ms, this message translates to:
  /// **'Dipaparkan sebagai pilihan sebelum siaran'**
  String get cameraUseOn;

  /// No description provided for @cameraUseOff.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dipaparkan sebagai pilihan siaran'**
  String get cameraUseOff;

  /// No description provided for @cameraUrlLabel.
  ///
  /// In ms, this message translates to:
  /// **'Alamat RTSP'**
  String get cameraUrlLabel;

  /// No description provided for @cameraUrlHelp.
  ///
  /// In ms, this message translates to:
  /// **'Dari manual atau aplikasi kamera. Jika alamat sudah mengandungi nama pengguna dan kata laluan, ia disimpan seperti dimasukkan dan medan di bawah boleh dibiarkan kosong.'**
  String get cameraUrlHelp;

  /// No description provided for @cameraDiscover.
  ///
  /// In ms, this message translates to:
  /// **'Cari kamera di rangkaian'**
  String get cameraDiscover;

  /// No description provided for @cameraDiscoverTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kamera di rangkaian surau'**
  String get cameraDiscoverTitle;

  /// No description provided for @cameraDiscoverSearching.
  ///
  /// In ms, this message translates to:
  /// **'Mencari kamera di rangkaian surau'**
  String get cameraDiscoverSearching;

  /// No description provided for @cameraDiscoverHelp.
  ///
  /// In ms, this message translates to:
  /// **'Ketik satu kamera untuk mengisi alamatnya.'**
  String get cameraDiscoverHelp;

  /// No description provided for @cameraDiscoverNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada kamera ditemui'**
  String get cameraDiscoverNone;

  /// No description provided for @cameraDiscoverNoneHelp.
  ///
  /// In ms, this message translates to:
  /// **'Tiada kamera dijumpai pada rangkaian surau. Pastikan kamera hidup dan ONVIF dihidupkan, atau tampal alamat RTSP.'**
  String get cameraDiscoverNoneHelp;

  /// No description provided for @cameraDiscoverAgain.
  ///
  /// In ms, this message translates to:
  /// **'Cari lagi'**
  String get cameraDiscoverAgain;

  /// No description provided for @cameraDiscoverClose.
  ///
  /// In ms, this message translates to:
  /// **'Tutup'**
  String get cameraDiscoverClose;

  /// No description provided for @cameraDiscoverNoName.
  ///
  /// In ms, this message translates to:
  /// **'Kamera'**
  String get cameraDiscoverNoName;

  /// No description provided for @cameraLoginTitle.
  ///
  /// In ms, this message translates to:
  /// **'Log masuk kamera'**
  String get cameraLoginTitle;

  /// No description provided for @cameraLoginHelp.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan nama pengguna dan kata laluan kamera ini, jika ada. MAXCOM menggunakannya untuk mendapatkan alamat RTSP.'**
  String get cameraLoginHelp;

  /// No description provided for @cameraLoginFill.
  ///
  /// In ms, this message translates to:
  /// **'Isi alamat'**
  String get cameraLoginFill;

  /// No description provided for @cameraLoginBack.
  ///
  /// In ms, this message translates to:
  /// **'Kembali'**
  String get cameraLoginBack;

  /// No description provided for @cameraLoginFilling.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM sedang bertanya kepada kamera'**
  String get cameraLoginFilling;

  /// No description provided for @cameraUserLabel.
  ///
  /// In ms, this message translates to:
  /// **'Nama pengguna'**
  String get cameraUserLabel;

  /// No description provided for @cameraOptional.
  ///
  /// In ms, this message translates to:
  /// **'pilihan'**
  String get cameraOptional;

  /// No description provided for @cameraPassLabel.
  ///
  /// In ms, this message translates to:
  /// **'Kata laluan'**
  String get cameraPassLabel;

  /// No description provided for @cameraPassAgain.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan kata laluan semula untuk alamat baharu'**
  String get cameraPassAgain;

  /// No description provided for @cameraUserMissing.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan nama pengguna bersama kata laluan.'**
  String get cameraUserMissing;

  /// No description provided for @externalMixFailedMessage.
  ///
  /// In ms, this message translates to:
  /// **'Pencampur bunyi MAXCOM gagal. Siaran mungkin tiada gambar atau bunyi; cuba hentikan dan mulakan semula.'**
  String get externalMixFailedMessage;

  /// No description provided for @cameraPassShow.
  ///
  /// In ms, this message translates to:
  /// **'Tunjuk kata laluan'**
  String get cameraPassShow;

  /// No description provided for @cameraPassHide.
  ///
  /// In ms, this message translates to:
  /// **'Sembunyikan kata laluan'**
  String get cameraPassHide;

  /// No description provided for @cameraPassHelpKept.
  ///
  /// In ms, this message translates to:
  /// **'Disimpan bersulit di MAXCOM sahaja, tidak di awan. Tidak dipaparkan semula.'**
  String get cameraPassHelpKept;

  /// No description provided for @cameraPassHelpNew.
  ///
  /// In ms, this message translates to:
  /// **'Disimpan bersulit di MAXCOM sahaja, tidak di awan.'**
  String get cameraPassHelpNew;

  /// No description provided for @cameraTest.
  ///
  /// In ms, this message translates to:
  /// **'Uji sambungan'**
  String get cameraTest;

  /// No description provided for @cameraTestRunning.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM sedang menyambung ke kamera'**
  String get cameraTestRunning;

  /// No description provided for @cameraTestRunningDetail.
  ///
  /// In ms, this message translates to:
  /// **'Menghubungi {host}. Ini mengambil masa hingga 15 saat.'**
  String cameraTestRunningDetail(String host);

  /// No description provided for @cameraTestOk.
  ///
  /// In ms, this message translates to:
  /// **'Berjaya. MAXCOM menerima gambar dari kamera.'**
  String get cameraTestOk;

  /// No description provided for @cameraTestUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'Gagal: kamera tidak dapat dihubungi'**
  String get cameraTestUnreachable;

  /// No description provided for @cameraTestUnreachableDetail.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak mendapat jawapan dari {host}. Semak alamat, pastikan kamera dihidupkan dan berada pada Wi-Fi atau rangkaian surau yang sama.'**
  String cameraTestUnreachableDetail(String host);

  /// No description provided for @cameraTestLogin.
  ///
  /// In ms, this message translates to:
  /// **'Gagal: nama pengguna atau kata laluan salah'**
  String get cameraTestLogin;

  /// No description provided for @cameraTestLoginDetail.
  ///
  /// In ms, this message translates to:
  /// **'Kamera menolak log masuk. Semak nama pengguna dan kata laluan di sini atau di dalam alamat RTSP. Sesetengah kamera mengunci akaun selepas beberapa cubaan salah.'**
  String get cameraTestLoginDetail;

  /// No description provided for @cameraTestPath.
  ///
  /// In ms, this message translates to:
  /// **'Gagal: alamat strim tidak dijumpai'**
  String get cameraTestPath;

  /// No description provided for @cameraTestPathDetail.
  ///
  /// In ms, this message translates to:
  /// **'Kamera menjawab tetapi tiada strim di alamat ini. Semak laluan dalam manual kamera, contohnya /stream1 atau /live/ch0.'**
  String get cameraTestPathDetail;

  /// No description provided for @cameraTestCodec.
  ///
  /// In ms, this message translates to:
  /// **'Gagal: format video tidak disokong, guna H.264'**
  String get cameraTestCodec;

  /// No description provided for @cameraTestCodecDetail.
  ///
  /// In ms, this message translates to:
  /// **'Kamera menghantar format video yang tidak dapat dibaca. Tukar pengekodan strim utama kepada H.264 dalam tetapan kamera, kemudian uji semula.'**
  String get cameraTestCodecDetail;

  /// No description provided for @cameraTestNeedUrl.
  ///
  /// In ms, this message translates to:
  /// **'Masukkan alamat kamera dahulu.'**
  String get cameraTestNeedUrl;

  /// No description provided for @cameraTestOther.
  ///
  /// In ms, this message translates to:
  /// **'Ujian tidak dapat dijalankan'**
  String get cameraTestOther;

  /// No description provided for @cameraTestBoxAway.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat dihubungi. Cuba lagi di surau.'**
  String get cameraTestBoxAway;

  /// No description provided for @cameraTransportHelp.
  ///
  /// In ms, this message translates to:
  /// **'Automatik cuba TCP dahulu, kemudian UDP jika gambar tidak sampai. Pilih TCP atau UDP hanya jika Automatik tidak berjaya.'**
  String get cameraTransportHelp;

  /// No description provided for @cameraBrightnessHelp.
  ///
  /// In ms, this message translates to:
  /// **'Automatik mencerahkan gambar hanya apabila hari gelap, seperti waktu senja. Pilih Cerah atau Lebih cerah jika gambar sentiasa terlalu gelap.'**
  String get cameraBrightnessHelp;

  /// No description provided for @cameraTestSurauOnly.
  ///
  /// In ms, this message translates to:
  /// **'Uji kamera hanya di Wi-Fi surau.'**
  String get cameraTestSurauOnly;

  /// No description provided for @cameraCloudNoBox.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM belum disambung ke awan, jadi kamera hanya boleh ditetapkan di Wi-Fi surau.'**
  String get cameraCloudNoBox;

  /// No description provided for @cameraCloudUnsigned.
  ///
  /// In ms, this message translates to:
  /// **'Telefon ini tidak dibenarkan membuat perubahan ini dari jauh. Log masuk semula atau kemas kini MAX Admin Client, atau minta bantuan Pentadbir.'**
  String get cameraCloudUnsigned;

  /// No description provided for @cameraLoadFailed.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan kamera tidak dapat dimuatkan.'**
  String get cameraLoadFailed;

  /// No description provided for @liveSourceVideoTitle.
  ///
  /// In ms, this message translates to:
  /// **'Sumber video'**
  String get liveSourceVideoTitle;

  /// No description provided for @liveSourcePhoneCamera.
  ///
  /// In ms, this message translates to:
  /// **'Kamera telefon'**
  String get liveSourcePhoneCamera;

  /// No description provided for @liveSourceIpadCamera.
  ///
  /// In ms, this message translates to:
  /// **'Kamera iPad'**
  String get liveSourceIpadCamera;

  /// No description provided for @liveSourceExternalCamera.
  ///
  /// In ms, this message translates to:
  /// **'Kamera luaran'**
  String get liveSourceExternalCamera;

  /// No description provided for @liveAudioTitle.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi'**
  String get liveAudioTitle;

  /// No description provided for @liveAudioCameraRow.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi kamera luaran'**
  String get liveAudioCameraRow;

  /// No description provided for @liveAudioPhoneMicRow.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon telefon ini'**
  String get liveAudioPhoneMicRow;

  /// No description provided for @liveAudioIpadMicRow.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon iPad ini'**
  String get liveAudioIpadMicRow;

  /// No description provided for @liveAudioPhoneMicShort.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon telefon'**
  String get liveAudioPhoneMicShort;

  /// No description provided for @liveAudioIpadMicShort.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon iPad'**
  String get liveAudioIpadMicShort;

  /// No description provided for @liveAudioBoxInputRow.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon MAXCOM'**
  String get liveAudioBoxInputRow;

  /// No description provided for @liveAudioVolume.
  ///
  /// In ms, this message translates to:
  /// **'Kelantangan'**
  String get liveAudioVolume;

  /// No description provided for @liveAudioBoxInputMissing.
  ///
  /// In ms, this message translates to:
  /// **'Tiada input bunyi pada MAXCOM ini'**
  String get liveAudioBoxInputMissing;

  /// No description provided for @liveAudioCameraNone.
  ///
  /// In ms, this message translates to:
  /// **'Kamera ini tiada bunyi'**
  String get liveAudioCameraNone;

  /// No description provided for @liveAudioPhoneNearSpeaker.
  ///
  /// In ms, this message translates to:
  /// **'Letak telefon dekat penceramah dan kekalkan skrin terbuka.'**
  String get liveAudioPhoneNearSpeaker;

  /// No description provided for @liveAudioCameraVolumeHint.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon kamera biasanya jauh dan bising. Rendahkan kelantangannya jika bunyi kurang jelas.'**
  String get liveAudioCameraVolumeHint;

  /// No description provided for @liveAudioAllMuted.
  ///
  /// In ms, this message translates to:
  /// **'Semua sumber bunyi disenyapkan. Siaran tiada bunyi.'**
  String get liveAudioAllMuted;

  /// No description provided for @liveAudioBoxInputInPhoneLive.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman di telefon tidak mengandungi bunyi mikrofon MAXCOM.'**
  String get liveAudioBoxInputInPhoneLive;

  /// No description provided for @liveAudioNoCameraNoneAdded.
  ///
  /// In ms, this message translates to:
  /// **'Kamera ini tiada bunyi. Pilih mikrofon daripada senarai, atau siaran tiada bunyi.'**
  String get liveAudioNoCameraNoneAdded;

  /// No description provided for @liveAudioSourceLostAudible.
  ///
  /// In ms, this message translates to:
  /// **'{source} terputus. Siaran diteruskan dengan bunyi kamera.'**
  String liveAudioSourceLostAudible(String source);

  /// No description provided for @liveAudioSourceLostMuted.
  ///
  /// In ms, this message translates to:
  /// **'{source} terputus. Siaran diteruskan tanpa bunyi.'**
  String liveAudioSourceLostMuted(String source);

  /// No description provided for @liveSourceSwitchFailed.
  ///
  /// In ms, this message translates to:
  /// **'Sumber video tidak dapat ditukar. Sumber sebelumnya masih digunakan.'**
  String get liveSourceSwitchFailed;

  /// No description provided for @liveSoundChangeFailed.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi tidak dapat ditukar. Bunyi sebelumnya masih digunakan.'**
  String get liveSoundChangeFailed;

  /// No description provided for @liveCameraSourceFailed.
  ///
  /// In ms, this message translates to:
  /// **'Alamat kamera luaran tidak dapat diambil dari MAXCOM. Kamera telefon digunakan.'**
  String get liveCameraSourceFailed;

  /// No description provided for @liveAudioStatusReceived.
  ///
  /// In ms, this message translates to:
  /// **'Diterima'**
  String get liveAudioStatusReceived;

  /// No description provided for @liveMicNewToast.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon baharu: {name}. Digunakan untuk siaran.'**
  String liveMicNewToast(String name);

  /// No description provided for @liveMicUnplugged.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon {name} dicabut. Kembali ke mikrofon peranti.'**
  String liveMicUnplugged(String name);

  /// No description provided for @liveMicBuiltinName.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon peranti'**
  String get liveMicBuiltinName;

  /// No description provided for @liveMicExternalName.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon luaran'**
  String get liveMicExternalName;

  /// No description provided for @liveMicUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon {name} tidak dapat digunakan; siaran menggunakan mikrofon peranti.'**
  String liveMicUnavailable(String name);

  /// No description provided for @liveMicTrrsHint.
  ///
  /// In ms, this message translates to:
  /// **'Fon kepala dikesan tanpa mikrofon. Gunakan mikrofon 4-kutub (TRRS) atau penyesuai TRRS.'**
  String get liveMicTrrsHint;

  /// No description provided for @liveMicUndo.
  ///
  /// In ms, this message translates to:
  /// **'Batal'**
  String get liveMicUndo;

  /// No description provided for @liveAudioLift.
  ///
  /// In ms, this message translates to:
  /// **'Naikkan bunyi perlahan'**
  String get liveAudioLift;

  /// No description provided for @liveAudioInputUse.
  ///
  /// In ms, this message translates to:
  /// **'Guna sumber ini'**
  String get liveAudioInputUse;

  /// No description provided for @liveAudioStatusOff.
  ///
  /// In ms, this message translates to:
  /// **'Tidak digunakan'**
  String get liveAudioStatusOff;

  /// No description provided for @liveAudioInputGone.
  ///
  /// In ms, this message translates to:
  /// **'Tidak disambungkan'**
  String get liveAudioInputGone;

  /// No description provided for @liveAudioOnePhoneInput.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini hanya boleh menggunakan satu mikrofon pada satu masa. Menghidupkan yang ini mematikan mikrofon lain.'**
  String get liveAudioOnePhoneInput;

  /// No description provided for @liveAudioBluetoothQuality.
  ///
  /// In ms, this message translates to:
  /// **'Kualiti bunyi Bluetooth setaraf panggilan telefon.'**
  String get liveAudioBluetoothQuality;

  /// No description provided for @liveAudioBluetoothDenied.
  ///
  /// In ms, this message translates to:
  /// **'Kebenaran Bluetooth diperlukan untuk mikrofon ini. Benarkan di tetapan telefon. Siaran diteruskan dengan mikrofon sedia ada.'**
  String get liveAudioBluetoothDenied;

  /// No description provided for @liveMicBluetoothName.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon Bluetooth'**
  String get liveMicBluetoothName;

  /// No description provided for @liveAudioMuteSource.
  ///
  /// In ms, this message translates to:
  /// **'Senyapkan sumber ini'**
  String get liveAudioMuteSource;

  /// No description provided for @liveAudioUnmuteSource.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan bunyi sumber ini'**
  String get liveAudioUnmuteSource;

  /// No description provided for @liveAudioStatusReady.
  ///
  /// In ms, this message translates to:
  /// **'Sedia'**
  String get liveAudioStatusReady;

  /// No description provided for @liveCameraUnreachableShort.
  ///
  /// In ms, this message translates to:
  /// **'Kamera tidak dapat dihubungi'**
  String get liveCameraUnreachableShort;

  /// No description provided for @liveAudioStatusCameraLost.
  ///
  /// In ms, this message translates to:
  /// **'Terputus bersama gambar'**
  String get liveAudioStatusCameraLost;

  /// No description provided for @liveAudioStatusCameraBack.
  ///
  /// In ms, this message translates to:
  /// **'Kembali'**
  String get liveAudioStatusCameraBack;

  /// No description provided for @liveAudioStatusMuted.
  ///
  /// In ms, this message translates to:
  /// **'Disenyapkan'**
  String get liveAudioStatusMuted;

  /// No description provided for @liveAudioStatusBoxSignal.
  ///
  /// In ms, this message translates to:
  /// **'Isyarat dikesan pada MAXCOM'**
  String get liveAudioStatusBoxSignal;

  /// No description provided for @liveAudioOffsetChip.
  ///
  /// In ms, this message translates to:
  /// **'Imbangan +{ms} ms'**
  String liveAudioOffsetChip(int ms);

  /// No description provided for @liveAudioStatusAlone.
  ///
  /// In ms, this message translates to:
  /// **'Digunakan bersendirian'**
  String get liveAudioStatusAlone;

  /// No description provided for @liveAudioStatusMicLost.
  ///
  /// In ms, this message translates to:
  /// **'Terputus. Menyambung semula'**
  String get liveAudioStatusMicLost;

  /// No description provided for @liveAudioAllMutedBody.
  ///
  /// In ms, this message translates to:
  /// **'Naikkan kelantangan sekurang-kurangnya satu sumber jika siaran perlu bunyi.'**
  String get liveAudioAllMutedBody;

  /// No description provided for @liveBoxLateNote.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi mikrofon ini diproses oleh MAXCOM dahulu, jadi siaran sampai ke TV surau dan YouTube 1 hingga 2 saat lewat.'**
  String get liveBoxLateNote;

  /// No description provided for @liveBoxPullNote.
  ///
  /// In ms, this message translates to:
  /// **'Di iPad, MAXCOM yang menarik gambar dan bunyi dari {cameraName} dan menghantar pratonton ke iPad ini. Siaran melalui MAXCOM sampai ke TV surau dan YouTube 1 hingga 2 saat lewat.'**
  String liveBoxPullNote(String cameraName);

  /// No description provided for @liveAudioSummaryMuted.
  ///
  /// In ms, this message translates to:
  /// **'Semua sumber disenyapkan'**
  String get liveAudioSummaryMuted;

  /// No description provided for @liveAudioSummaryCamera.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi kamera'**
  String get liveAudioSummaryCamera;

  /// No description provided for @liveAudioSummaryNoCameraAudio.
  ///
  /// In ms, this message translates to:
  /// **', kamera tiada bunyi'**
  String get liveAudioSummaryNoCameraAudio;

  /// No description provided for @liveAudioSummaryNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada bunyi'**
  String get liveAudioSummaryNone;

  /// No description provided for @liveAudioMute.
  ///
  /// In ms, this message translates to:
  /// **'Senyapkan mikrofon'**
  String get liveAudioMute;

  /// No description provided for @liveAudioUnmute.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan mikrofon'**
  String get liveAudioUnmute;

  /// No description provided for @liveSectionOutputsNoRecording.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman: Tidak tersedia, video diambil oleh MAXCOM Kiosk Box'**
  String get liveSectionOutputsNoRecording;

  /// No description provided for @liveSectionSettings.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan siaran'**
  String get liveSectionSettings;

  /// No description provided for @liveSettingsMovedRow.
  ///
  /// In ms, this message translates to:
  /// **'Tetapan siaran kini di menu Siaran langsung'**
  String get liveSettingsMovedRow;

  /// No description provided for @liveSettingsMovedHint.
  ///
  /// In ms, this message translates to:
  /// **'Sumber video dan audio, siaran di TV surau, YouTube dan rakaman'**
  String get liveSettingsMovedHint;

  /// No description provided for @liveSettingsCameraRow.
  ///
  /// In ms, this message translates to:
  /// **'Kamera luaran'**
  String get liveSettingsCameraRow;

  /// No description provided for @liveSettingsKioskRow.
  ///
  /// In ms, this message translates to:
  /// **'Siaran langsung di TV surau'**
  String get liveSettingsKioskRow;

  /// No description provided for @liveSettingsAudioRow.
  ///
  /// In ms, this message translates to:
  /// **'Sumber audio'**
  String get liveSettingsAudioRow;

  /// No description provided for @liveSettingsAudioHint.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon MAXCOM dan bunyi perlahan'**
  String get liveSettingsAudioHint;

  /// No description provided for @liveAudioSetupMicTitle.
  ///
  /// In ms, this message translates to:
  /// **'Mikrofon MAXCOM'**
  String get liveAudioSetupMicTitle;

  /// No description provided for @liveAudioSetupNoMic.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini tiada mikrofon yang boleh diuji.'**
  String get liveAudioSetupNoMic;

  /// No description provided for @liveAudioSetupLiftHelp.
  ///
  /// In ms, this message translates to:
  /// **'Menaikkan suara penceramah yang perlahan. Pilihan ini disimpan pada telefon ini.'**
  String get liveAudioSetupLiftHelp;

  /// No description provided for @liveSetupAllAdmins.
  ///
  /// In ms, this message translates to:
  /// **'Perubahan di sini digunakan oleh semua pentadbir pada siaran seterusnya.'**
  String get liveSetupAllAdmins;

  /// No description provided for @liveSettingsKioskHint.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi, kelantangan, isi skrin'**
  String get liveSettingsKioskHint;

  /// No description provided for @liveSettingsYoutubeRow.
  ///
  /// In ms, this message translates to:
  /// **'Siaran langsung YouTube'**
  String get liveSettingsYoutubeRow;

  /// No description provided for @liveSettingsYoutubeHint.
  ///
  /// In ms, this message translates to:
  /// **'Keterlihatan, tajuk dan keterangan'**
  String get liveSettingsYoutubeHint;

  /// No description provided for @liveSettingsRecordingRow.
  ///
  /// In ms, this message translates to:
  /// **'Rakaman'**
  String get liveSettingsRecordingRow;

  /// No description provided for @liveSettingsRecordingHint.
  ///
  /// In ms, this message translates to:
  /// **'Panjang fail dan simpanan'**
  String get liveSettingsRecordingHint;

  /// No description provided for @liveSettingsCameraOn.
  ///
  /// In ms, this message translates to:
  /// **'Ditawarkan sebagai pilihan'**
  String get liveSettingsCameraOn;

  /// No description provided for @liveSettingsCameraOff.
  ///
  /// In ms, this message translates to:
  /// **'Tidak ditawarkan'**
  String get liveSettingsCameraOff;

  /// No description provided for @liveSourcesRemembered.
  ///
  /// In ms, this message translates to:
  /// **'Sumber video dan bunyi siaran terakhir diingat untuk siaran seterusnya.'**
  String get liveSourcesRemembered;

  /// No description provided for @liveSourcePhoneCameraHint.
  ///
  /// In ms, this message translates to:
  /// **'Kamera belakang telefon ini, dengan mikrofonnya'**
  String get liveSourcePhoneCameraHint;

  /// No description provided for @liveSourceIpadCameraHint.
  ///
  /// In ms, this message translates to:
  /// **'Kamera belakang iPad ini, dengan mikrofonnya'**
  String get liveSourceIpadCameraHint;

  /// No description provided for @liveSourceExternalHint.
  ///
  /// In ms, this message translates to:
  /// **'Gambar dan bunyi kamera bersama'**
  String get liveSourceExternalHint;

  /// No description provided for @liveSourceExternalOffTitle.
  ///
  /// In ms, this message translates to:
  /// **'Kamera luaran dimatikan'**
  String get liveSourceExternalOffTitle;

  /// No description provided for @liveSourceExternalOffBody.
  ///
  /// In ms, this message translates to:
  /// **'{name} tidak dipaparkan kerana suisnya dimatikan di Tetapan siaran. Tetapannya masih disimpan.'**
  String liveSourceExternalOffBody(String name);

  /// No description provided for @liveSourceOpenCamera.
  ///
  /// In ms, this message translates to:
  /// **'Buka Kamera luaran'**
  String get liveSourceOpenCamera;

  /// No description provided for @liveSourceCameraUnreachableNote.
  ///
  /// In ms, this message translates to:
  /// **'{name} tidak dapat dihubungi sekarang. Siaran akan bermula tanpa gambar kamera sehingga ia disambung; TV surau dan YouTube memaparkan \"Siaran akan bersambung sebentar lagi\".'**
  String liveSourceCameraUnreachableNote(String name);

  /// No description provided for @liveSourceCameraReady.
  ///
  /// In ms, this message translates to:
  /// **'Sedia'**
  String get liveSourceCameraReady;

  /// No description provided for @liveSourceCameraUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat dihubungi'**
  String get liveSourceCameraUnreachable;

  /// No description provided for @liveSourceCameraUntested.
  ///
  /// In ms, this message translates to:
  /// **'Belum diuji'**
  String get liveSourceCameraUntested;

  /// No description provided for @liveNoSound.
  ///
  /// In ms, this message translates to:
  /// **'Tiada bunyi'**
  String get liveNoSound;

  /// No description provided for @liveCameraLostTitle.
  ///
  /// In ms, this message translates to:
  /// **'Gambar dari kamera terputus seketika'**
  String get liveCameraLostTitle;

  /// No description provided for @liveSwitchToPhone.
  ///
  /// In ms, this message translates to:
  /// **'Tukar ke kamera telefon'**
  String get liveSwitchToPhone;

  /// No description provided for @liveSwitchToPhoneHint.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi bertukar kepada Mikrofon telefon ini sahaja. Siaran YouTube tidak terhenti.'**
  String get liveSwitchToPhoneHint;

  /// No description provided for @liveSwitchToIpad.
  ///
  /// In ms, this message translates to:
  /// **'Tukar ke kamera iPad'**
  String get liveSwitchToIpad;

  /// No description provided for @liveSwitchToExternal.
  ///
  /// In ms, this message translates to:
  /// **'Tukar ke kamera luaran'**
  String get liveSwitchToExternal;

  /// No description provided for @liveEmergencyStop.
  ///
  /// In ms, this message translates to:
  /// **'Henti kecemasan'**
  String get liveEmergencyStop;

  /// No description provided for @liveEmergencyTitle.
  ///
  /// In ms, this message translates to:
  /// **'Hentikan siaran {starter}?'**
  String liveEmergencyTitle(String starter);

  /// No description provided for @liveEmergencyBody.
  ///
  /// In ms, this message translates to:
  /// **'Siaran ini dimulakan oleh {starter}. TV surau dan YouTube akan berhenti menerima siaran. Penghentian ini dicatat dalam log perubahan.'**
  String liveEmergencyBody(String starter);

  /// No description provided for @liveOtherDeviceTitle.
  ///
  /// In ms, this message translates to:
  /// **'Siaran sedang berjalan dari {starter}'**
  String liveOtherDeviceTitle(String starter);

  /// No description provided for @liveOtherDeviceBody.
  ///
  /// In ms, this message translates to:
  /// **'Hanya peranti itu boleh mengubah kelantangan atau menghentikan siaran.'**
  String get liveOtherDeviceBody;

  /// No description provided for @liveOnlyStarterStops.
  ///
  /// In ms, this message translates to:
  /// **'Hanya {starter} boleh menghentikan siaran ini.'**
  String liveOnlyStarterStops(String starter);

  /// No description provided for @liveAudioUseOnlyNote.
  ///
  /// In ms, this message translates to:
  /// **'Kelantangan bunyi kamera ditetapkan ke 0%. Penyelarasan diteruskan di latar.'**
  String get liveAudioUseOnlyNote;

  /// No description provided for @liveCameraBackTitle.
  ///
  /// In ms, this message translates to:
  /// **'Gambar dari {name} kembali'**
  String liveCameraBackTitle(String name);

  /// No description provided for @liveCameraBackBody.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi siaran kekal {source}.'**
  String liveCameraBackBody(String source);

  /// No description provided for @liveCamLinkLost.
  ///
  /// In ms, this message translates to:
  /// **'Terputus'**
  String get liveCamLinkLost;

  /// No description provided for @liveCamLinkReconnecting.
  ///
  /// In ms, this message translates to:
  /// **'Menyambung semula'**
  String get liveCamLinkReconnecting;

  /// No description provided for @liveCamLinkBack.
  ///
  /// In ms, this message translates to:
  /// **'Kembali'**
  String get liveCamLinkBack;

  /// No description provided for @liveCamLinkReceived.
  ///
  /// In ms, this message translates to:
  /// **'Diterima'**
  String get liveCamLinkReceived;

  /// No description provided for @liveCamPulledByBox.
  ///
  /// In ms, this message translates to:
  /// **'Ditarik oleh MAXCOM'**
  String get liveCamPulledByBox;

  /// No description provided for @liveCamLastPicture.
  ///
  /// In ms, this message translates to:
  /// **'Gambar terakhir'**
  String get liveCamLastPicture;

  /// No description provided for @liveLipSyncTitle.
  ///
  /// In ms, this message translates to:
  /// **'Padankan bunyi dengan gambar'**
  String get liveLipSyncTitle;

  /// No description provided for @liveLipSyncHelp.
  ///
  /// In ms, this message translates to:
  /// **'Jika suara penceramah tidak sepadan dengan gerak bibir, tekan satu butang sehingga sepadan. MAXCOM mengingatnya untuk mikrofon dan kamera ini.'**
  String get liveLipSyncHelp;

  /// No description provided for @liveLipSyncEarly.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi terlalu awal'**
  String get liveLipSyncEarly;

  /// No description provided for @liveLipSyncLate.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi terlalu lewat'**
  String get liveLipSyncLate;

  /// No description provided for @srcPageTitle.
  ///
  /// In ms, this message translates to:
  /// **'Sumber video'**
  String get srcPageTitle;

  /// No description provided for @srcAdd.
  ///
  /// In ms, this message translates to:
  /// **'Tambah sumber'**
  String get srcAdd;

  /// No description provided for @srcCount.
  ///
  /// In ms, this message translates to:
  /// **'{n} daripada {max} sumber digunakan.'**
  String srcCount(int n, int max);

  /// No description provided for @srcFull.
  ///
  /// In ms, this message translates to:
  /// **'Lapan sumber sudah disimpan. Padam satu untuk menambah yang baharu.'**
  String get srcFull;

  /// No description provided for @srcEmptyTitle.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada sumber video'**
  String get srcEmptyTitle;

  /// No description provided for @srcEmptyBody.
  ///
  /// In ms, this message translates to:
  /// **'Tambah kamera surau atau laptop untuk slaid supaya ia boleh dipilih sebelum siaran. Kamera telefon sentiasa boleh digunakan tanpa ditambah di sini.'**
  String get srcEmptyBody;

  /// No description provided for @srcNetworkNote.
  ///
  /// In ms, this message translates to:
  /// **'Kamera dan laptop mesti berada pada Wi-Fi atau rangkaian surau yang sama dengan MAXCOM. Internet tidak diperlukan untuk siaran ke TV surau.'**
  String get srcNetworkNote;

  /// No description provided for @srcStateReady.
  ///
  /// In ms, this message translates to:
  /// **'Sedia'**
  String get srcStateReady;

  /// No description provided for @srcStateUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat dihubungi'**
  String get srcStateUnreachable;

  /// No description provided for @srcStateWaitingLaptop.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu laptop menghantar'**
  String get srcStateWaitingLaptop;

  /// No description provided for @srcStateWaitingCamera.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu kamera menghantar'**
  String get srcStateWaitingCamera;

  /// No description provided for @srcPickTitle.
  ///
  /// In ms, this message translates to:
  /// **'Apa yang anda ada?'**
  String get srcPickTitle;

  /// No description provided for @srcPickBody.
  ///
  /// In ms, this message translates to:
  /// **'Pilih yang paling hampir. Anda boleh menukarnya kemudian.'**
  String get srcPickBody;

  /// No description provided for @srcPickHint.
  ///
  /// In ms, this message translates to:
  /// **'Tidak pasti? Cari perkataan RTSP, RTMP atau SRT dalam manual atau menu kamera.'**
  String get srcPickHint;

  /// No description provided for @srcKindIpCamera.
  ///
  /// In ms, this message translates to:
  /// **'Kamera IP atau CCTV'**
  String get srcKindIpCamera;

  /// No description provided for @srcKindIpCameraSub.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM mengambil gambar dari kamera pada rangkaian surau.'**
  String get srcKindIpCameraSub;

  /// No description provided for @srcKindLaptop.
  ///
  /// In ms, this message translates to:
  /// **'Laptop atau komputer'**
  String get srcKindLaptop;

  /// No description provided for @srcKindLaptopSub.
  ///
  /// In ms, this message translates to:
  /// **'Untuk slaid. Aplikasi siaran pada laptop menghantar gambar ke MAXCOM.'**
  String get srcKindLaptopSub;

  /// No description provided for @srcKindPushCamera.
  ///
  /// In ms, this message translates to:
  /// **'Kamera yang boleh menghantar siaran'**
  String get srcKindPushCamera;

  /// No description provided for @srcKindPushCameraSub.
  ///
  /// In ms, this message translates to:
  /// **'Salin alamat MAXCOM ke dalam menu kamera.'**
  String get srcKindPushCameraSub;

  /// No description provided for @srcKindSrtCamera.
  ///
  /// In ms, this message translates to:
  /// **'Kamera yang memberi alamat SRT'**
  String get srcKindSrtCamera;

  /// No description provided for @srcKindSrtCameraSub.
  ///
  /// In ms, this message translates to:
  /// **'Salin alamat dari kamera ke MAXCOM.'**
  String get srcKindSrtCameraSub;

  /// No description provided for @srcKindNdi.
  ///
  /// In ms, this message translates to:
  /// **'Kamera rangkaian NDI'**
  String get srcKindNdi;

  /// No description provided for @srcSoon.
  ///
  /// In ms, this message translates to:
  /// **'Akan datang'**
  String get srcSoon;

  /// No description provided for @srcChange.
  ///
  /// In ms, this message translates to:
  /// **'Tukar'**
  String get srcChange;

  /// No description provided for @srcName.
  ///
  /// In ms, this message translates to:
  /// **'Nama sumber'**
  String get srcName;

  /// No description provided for @srcNameHint.
  ///
  /// In ms, this message translates to:
  /// **'Nama ini dipaparkan sebagai pilihan sebelum siaran.'**
  String get srcNameHint;

  /// No description provided for @srcNameTaken.
  ///
  /// In ms, this message translates to:
  /// **'Nama ini sudah digunakan.'**
  String get srcNameTaken;

  /// No description provided for @srcOffer.
  ///
  /// In ms, this message translates to:
  /// **'Tawarkan sumber ini'**
  String get srcOffer;

  /// No description provided for @srcSrtAddress.
  ///
  /// In ms, this message translates to:
  /// **'Alamat SRT'**
  String get srcSrtAddress;

  /// No description provided for @srcStepCopyAddress.
  ///
  /// In ms, this message translates to:
  /// **'Salin alamat ini ke aplikasi siaran'**
  String get srcStepCopyAddress;

  /// No description provided for @srcStepCopyKey.
  ///
  /// In ms, this message translates to:
  /// **'Salin kunci strim ini'**
  String get srcStepCopyKey;

  /// No description provided for @srcKeyNote.
  ///
  /// In ms, this message translates to:
  /// **'Kunci ini untuk {name} sahaja. Sesiapa yang ada kunci ini pada rangkaian surau boleh menghantar gambar.'**
  String srcKeyNote(String name);

  /// No description provided for @srcStepStartLaptop.
  ///
  /// In ms, this message translates to:
  /// **'Mula menghantar dari laptop'**
  String get srcStepStartLaptop;

  /// No description provided for @srcStepStartCamera.
  ///
  /// In ms, this message translates to:
  /// **'Mula menghantar dari kamera'**
  String get srcStepStartCamera;

  /// No description provided for @srcWaitingLaptopPicture.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu gambar dari laptop'**
  String get srcWaitingLaptopPicture;

  /// No description provided for @srcWaitingCameraPicture.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu gambar dari kamera'**
  String get srcWaitingCameraPicture;

  /// No description provided for @srcCopy.
  ///
  /// In ms, this message translates to:
  /// **'Salin'**
  String get srcCopy;

  /// No description provided for @srcCopied.
  ///
  /// In ms, this message translates to:
  /// **'Disalin'**
  String get srcCopied;

  /// No description provided for @srcNewKey.
  ///
  /// In ms, this message translates to:
  /// **'Buat kunci baharu'**
  String get srcNewKey;

  /// No description provided for @srcNewKeyAsk.
  ///
  /// In ms, this message translates to:
  /// **'Kunci lama akan berhenti berfungsi serta-merta. Teruskan?'**
  String get srcNewKeyAsk;

  /// No description provided for @srcKeyRemade.
  ///
  /// In ms, this message translates to:
  /// **'Kunci baharu dibuat. Salin semula ke laptop atau kamera.'**
  String get srcKeyRemade;

  /// No description provided for @srcCameraMenuSays.
  ///
  /// In ms, this message translates to:
  /// **'Menu kamera menyebut'**
  String get srcCameraMenuSays;

  /// No description provided for @srcPreferSrt.
  ///
  /// In ms, this message translates to:
  /// **'Jika kedua-duanya ada, pilih SRT.'**
  String get srcPreferSrt;

  /// No description provided for @srcStepCopyIntoCamera.
  ///
  /// In ms, this message translates to:
  /// **'Salin ke dalam menu kamera'**
  String get srcStepCopyIntoCamera;

  /// No description provided for @srcAddress.
  ///
  /// In ms, this message translates to:
  /// **'Alamat'**
  String get srcAddress;

  /// No description provided for @srcStreamId.
  ///
  /// In ms, this message translates to:
  /// **'ID strim'**
  String get srcStreamId;

  /// No description provided for @srcPassphrase.
  ///
  /// In ms, this message translates to:
  /// **'Kata laluan'**
  String get srcPassphrase;

  /// No description provided for @srcTestOk.
  ///
  /// In ms, this message translates to:
  /// **'Berjaya. MAXCOM menerima gambar dari {name}.'**
  String srcTestOk(String name);

  /// No description provided for @srcHasPicture.
  ///
  /// In ms, this message translates to:
  /// **'Ada gambar'**
  String get srcHasPicture;

  /// No description provided for @srcHasSound.
  ///
  /// In ms, this message translates to:
  /// **'Ada bunyi'**
  String get srcHasSound;

  /// No description provided for @srcNoSound.
  ///
  /// In ms, this message translates to:
  /// **'Tiada bunyi'**
  String get srcNoSound;

  /// No description provided for @srcNoSoundNote.
  ///
  /// In ms, this message translates to:
  /// **'Tidak mengapa jika laptop tiada bunyi. Bunyi siaran dipilih sebelum siaran, contohnya Mikrofon MAXCOM.'**
  String get srcNoSoundNote;

  /// No description provided for @srcTestFailPush.
  ///
  /// In ms, this message translates to:
  /// **'Gagal: belum ada gambar dari {name}'**
  String srcTestFailPush(String name);

  /// No description provided for @srcCheckLaptop.
  ///
  /// In ms, this message translates to:
  /// **'Semak pada laptop:'**
  String get srcCheckLaptop;

  /// No description provided for @srcCheck1.
  ///
  /// In ms, this message translates to:
  /// **'Aplikasi siaran sudah mula menghantar.'**
  String get srcCheck1;

  /// No description provided for @srcCheck2.
  ///
  /// In ms, this message translates to:
  /// **'Alamat dan kunci disalin dengan tepat.'**
  String get srcCheck2;

  /// No description provided for @srcCheck3.
  ///
  /// In ms, this message translates to:
  /// **'Laptop pada Wi-Fi surau yang sama.'**
  String get srcCheck3;

  /// No description provided for @srcShowAddressKey.
  ///
  /// In ms, this message translates to:
  /// **'Lihat alamat dan kunci'**
  String get srcShowAddressKey;

  /// No description provided for @srcSaveFirstNote.
  ///
  /// In ms, this message translates to:
  /// **'Sumber boleh disimpan dahulu dan diuji kemudian.'**
  String get srcSaveFirstNote;

  /// No description provided for @srcDelete.
  ///
  /// In ms, this message translates to:
  /// **'Padam sumber ini'**
  String get srcDelete;

  /// No description provided for @srcInUse.
  ///
  /// In ms, this message translates to:
  /// **'Sumber ini sedang digunakan dalam siaran. Hentikan siaran dahulu.'**
  String get srcInUse;

  /// No description provided for @srcWrongKey.
  ///
  /// In ms, this message translates to:
  /// **'Ada percubaan menghantar dengan kunci yang salah.'**
  String get srcWrongKey;

  /// No description provided for @srcRtmpAfterLive.
  ///
  /// In ms, this message translates to:
  /// **'Sumber laptop ini boleh menghantar selepas siaran tamat.'**
  String get srcRtmpAfterLive;

  /// No description provided for @srcRtmpPortBlocked.
  ///
  /// In ms, this message translates to:
  /// **'Laptop belum dapat menyambung ke MAXCOM. Jalankan Semak MAXCOM pada komputer MAXCOM.'**
  String get srcRtmpPortBlocked;

  /// No description provided for @srcIdentityTitle.
  ///
  /// In ms, this message translates to:
  /// **'Nama, alamat dan kata laluan'**
  String get srcIdentityTitle;

  /// No description provided for @srcIdentitySrtTitle.
  ///
  /// In ms, this message translates to:
  /// **'Nama dan alamat'**
  String get srcIdentitySrtTitle;

  /// No description provided for @srcIdentityMore.
  ///
  /// In ms, this message translates to:
  /// **'Juga protokol rangkaian'**
  String get srcIdentityMore;

  /// No description provided for @srcFirewallNote.
  ///
  /// In ms, this message translates to:
  /// **'Jika laptop tidak dapat menyambung, jalankan Semak MAXCOM pada komputer MAXCOM.'**
  String get srcFirewallNote;

  /// No description provided for @srcSrtBad.
  ///
  /// In ms, this message translates to:
  /// **'Alamat SRT tidak sah. Mulakan dengan srt://, guna alamat peribadi dan masukkan port, contohnya srt://10.168.1.60:9000.'**
  String get srcSrtBad;

  /// No description provided for @srcDeleteAskTitle.
  ///
  /// In ms, this message translates to:
  /// **'Padam sumber ini?'**
  String get srcDeleteAskTitle;

  /// No description provided for @srcDeleteAskBody.
  ///
  /// In ms, this message translates to:
  /// **'{name} dipadam dari MAXCOM. Anda perlu menambahnya semula untuk menggunakannya.'**
  String srcDeleteAskBody(String name);

  /// No description provided for @srcSecretAgain.
  ///
  /// In ms, this message translates to:
  /// **'Kata laluan kamera perlu ditaip semula.'**
  String get srcSecretAgain;

  /// No description provided for @srcLoadFailed.
  ///
  /// In ms, this message translates to:
  /// **'Senarai sumber tidak dapat dimuatkan.'**
  String get srcLoadFailed;

  /// No description provided for @srcViaCloudSent.
  ///
  /// In ms, this message translates to:
  /// **'Perubahan dihantar. MAXCOM di surau akan menggunakannya pada semakan seterusnya.'**
  String get srcViaCloudSent;

  /// No description provided for @srcKeyOnlyAtSurau.
  ///
  /// In ms, this message translates to:
  /// **'Alamat dan kunci hanya boleh dilihat apabila anda berada pada rangkaian surau.'**
  String get srcKeyOnlyAtSurau;

  /// No description provided for @srcSavedFirst.
  ///
  /// In ms, this message translates to:
  /// **'Simpan sumber dahulu untuk mendapatkan alamat dan kunci.'**
  String get srcSavedFirst;

  /// No description provided for @picMain.
  ///
  /// In ms, this message translates to:
  /// **'Gambar utama'**
  String get picMain;

  /// No description provided for @picPhone.
  ///
  /// In ms, this message translates to:
  /// **'Kamera telefon'**
  String get picPhone;

  /// No description provided for @picPhoneSub.
  ///
  /// In ms, this message translates to:
  /// **'Kamera belakang telefon ini'**
  String get picPhoneSub;

  /// No description provided for @picChoose.
  ///
  /// In ms, this message translates to:
  /// **'Pilih'**
  String get picChoose;

  /// No description provided for @picReceived.
  ///
  /// In ms, this message translates to:
  /// **'Diterima'**
  String get picReceived;

  /// No description provided for @picLost.
  ///
  /// In ms, this message translates to:
  /// **'Terputus'**
  String get picLost;

  /// No description provided for @picChooseMainTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pilih gambar utama'**
  String get picChooseMainTitle;

  /// No description provided for @picChooseMainBody.
  ///
  /// In ms, this message translates to:
  /// **'TV dan YouTube bertukar bersama. Bunyi tidak berubah.'**
  String get picChooseMainBody;

  /// No description provided for @picChooseMainBodyTogether.
  ///
  /// In ms, this message translates to:
  /// **'TV dan YouTube bertukar bersama.'**
  String get picChooseMainBodyTogether;

  /// No description provided for @picMainSoundNote.
  ///
  /// In ms, this message translates to:
  /// **'Bunyi kamera juga akan bertukar kepada {name}.'**
  String picMainSoundNote(String name);

  /// No description provided for @picInUse.
  ///
  /// In ms, this message translates to:
  /// **'Sedang digunakan'**
  String get picInUse;

  /// No description provided for @picChangeBtn.
  ///
  /// In ms, this message translates to:
  /// **'Tukar gambar'**
  String get picChangeBtn;

  /// No description provided for @picUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Tidak tersedia pada MAXCOM ini'**
  String get picUnavailable;

  /// No description provided for @picRefuseGone.
  ///
  /// In ms, this message translates to:
  /// **'Sumber ini sudah tiada. Pilih sumber lain.'**
  String get picRefuseGone;

  /// No description provided for @picRefuseOff.
  ///
  /// In ms, this message translates to:
  /// **'Sumber ini tidak ditawarkan lagi. Pilih sumber lain.'**
  String get picRefuseOff;

  /// No description provided for @picRefuseNotSet.
  ///
  /// In ms, this message translates to:
  /// **'Sumber ini belum disediakan. Pilih sumber lain.'**
  String get picRefuseNotSet;

  /// No description provided for @picRefuseTestBusy.
  ///
  /// In ms, this message translates to:
  /// **'Ujian sambungan kamera sedang berjalan. Cuba sebentar lagi.'**
  String get picRefuseTestBusy;

  /// No description provided for @picRefuseH265.
  ///
  /// In ms, this message translates to:
  /// **'Kamera ini menghantar H.265 dan MAXCOM tidak boleh menariknya. Tukar kamera kepada H.264.'**
  String get picRefuseH265;

  /// No description provided for @picRefuseNotPulled.
  ///
  /// In ms, this message translates to:
  /// **'Gambar siaran ini tidak boleh ditukar semasa siaran berjalan.'**
  String get picRefuseNotPulled;

  /// No description provided for @picRefuseServerDown.
  ///
  /// In ms, this message translates to:
  /// **'Pelayan siaran MAXCOM tidak berjalan. Cuba sebentar lagi.'**
  String get picRefuseServerDown;

  /// No description provided for @picRefuseFailed.
  ///
  /// In ms, this message translates to:
  /// **'Gambar tidak dapat ditukar. Gambar lama diteruskan.'**
  String get picRefuseFailed;

  /// No description provided for @picRefuseAway.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat dihubungi. Gambar lama diteruskan.'**
  String get picRefuseAway;

  /// No description provided for @picSmall.
  ///
  /// In ms, this message translates to:
  /// **'Gambar kecil'**
  String get picSmall;

  /// No description provided for @picNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada'**
  String get picNone;

  /// No description provided for @picNoneSub.
  ///
  /// In ms, this message translates to:
  /// **'Gambar utama sahaja'**
  String get picNoneSub;

  /// No description provided for @picAlreadyMain.
  ///
  /// In ms, this message translates to:
  /// **'Sudah dipilih sebagai gambar utama'**
  String get picAlreadyMain;

  /// No description provided for @picCorner.
  ///
  /// In ms, this message translates to:
  /// **'Kedudukan gambar kecil'**
  String get picCorner;

  /// No description provided for @picCornerTl.
  ///
  /// In ms, this message translates to:
  /// **'Kiri atas'**
  String get picCornerTl;

  /// No description provided for @picCornerTr.
  ///
  /// In ms, this message translates to:
  /// **'Kanan atas'**
  String get picCornerTr;

  /// No description provided for @picCornerBl.
  ///
  /// In ms, this message translates to:
  /// **'Kiri bawah'**
  String get picCornerBl;

  /// No description provided for @picCornerBr.
  ///
  /// In ms, this message translates to:
  /// **'Kanan bawah'**
  String get picCornerBr;

  /// No description provided for @picSideRight.
  ///
  /// In ms, this message translates to:
  /// **'Bersebelahan, kecil di kanan'**
  String get picSideRight;

  /// No description provided for @picSideLeft.
  ///
  /// In ms, this message translates to:
  /// **'Bersebelahan, kecil di kiri'**
  String get picSideLeft;

  /// No description provided for @picSwap.
  ///
  /// In ms, this message translates to:
  /// **'Tukar tempat'**
  String get picSwap;

  /// No description provided for @picShowSmall.
  ///
  /// In ms, this message translates to:
  /// **'Tunjukkan gambar kecil'**
  String get picShowSmall;

  /// No description provided for @picHidden.
  ///
  /// In ms, this message translates to:
  /// **'Disembunyikan'**
  String get picHidden;

  /// No description provided for @picSmallLostTitle.
  ///
  /// In ms, this message translates to:
  /// **'Gambar kecil terputus, siaran diteruskan'**
  String get picSmallLostTitle;

  /// No description provided for @picSmallLostBody.
  ///
  /// In ms, this message translates to:
  /// **'TV dan YouTube memaparkan gambar utama sahaja. Bunyi tidak terjejas. {name} kembali sendiri apabila bersambung semula.'**
  String picSmallLostBody(String name);

  /// No description provided for @picInUseAsSmall.
  ///
  /// In ms, this message translates to:
  /// **'Sedang digunakan sebagai gambar kecil'**
  String get picInUseAsSmall;

  /// No description provided for @picOneOnlyTitle.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini memaparkan satu gambar sahaja'**
  String get picOneOnlyTitle;

  /// No description provided for @picOneOnlyBody.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM utama surau ini ialah Box Android. Untuk slaid dan penceramah serentak, MAXCOM utama perlu komputer Windows yang sesuai.'**
  String get picOneOnlyBody;

  /// No description provided for @picOneOnlyBodyPc.
  ///
  /// In ms, this message translates to:
  /// **'Komputer MAXCOM ini tidak dapat menggabungkan dua gambar.'**
  String get picOneOnlyBodyPc;

  /// No description provided for @picChooseSmallTitle.
  ///
  /// In ms, this message translates to:
  /// **'Pilih gambar kecil'**
  String get picChooseSmallTitle;

  /// No description provided for @picSmallAddWarning.
  ///
  /// In ms, this message translates to:
  /// **'Gambar dan bunyi terhenti seketika apabila gambar kecil ditambah.'**
  String get picSmallAddWarning;

  /// No description provided for @liveMsgMore.
  ///
  /// In ms, this message translates to:
  /// **'dan {n} lagi'**
  String liveMsgMore(int n);

  /// No description provided for @liveMsgAllTitle.
  ///
  /// In ms, this message translates to:
  /// **'Perlu perhatian'**
  String get liveMsgAllTitle;

  /// No description provided for @liveMsgGenericTitle.
  ///
  /// In ms, this message translates to:
  /// **'Ada perkara yang perlu diperhatikan'**
  String get liveMsgGenericTitle;

  /// No description provided for @liveMsgGenericBody.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM masih menyiarkan. Buka Destinasi siaran untuk butirannya.'**
  String get liveMsgGenericBody;

  /// No description provided for @liveMsgPicLostTitle.
  ///
  /// In ms, this message translates to:
  /// **'Gambar terputus'**
  String get liveMsgPicLostTitle;

  /// No description provided for @liveMsgPicLostBody.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM sedang menyambung semula. Siaran diteruskan dan gambar terakhir kekal dipaparkan.'**
  String get liveMsgPicLostBody;

  /// No description provided for @liveMsgPipTitle.
  ///
  /// In ms, this message translates to:
  /// **'Dua gambar dihentikan, siaran diteruskan'**
  String get liveMsgPipTitle;

  /// No description provided for @liveMsgPipBody.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM tidak dapat menggabungkan dua gambar. TV dan YouTube memaparkan gambar utama sahaja.'**
  String get liveMsgPipBody;

  /// No description provided for @srcFindManual.
  ///
  /// In ms, this message translates to:
  /// **'Tidak jumpa kamera anda?'**
  String get srcFindManual;

  /// No description provided for @srcFindManualSub.
  ///
  /// In ms, this message translates to:
  /// **'Pilih jenis sumber dan masukkan alamatnya sendiri.'**
  String get srcFindManualSub;

  /// No description provided for @srcLegacyUpdate.
  ///
  /// In ms, this message translates to:
  /// **'Kemas kini MAXCOM'**
  String get srcLegacyUpdate;

  /// No description provided for @srcLegacyOldBody.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM ini belum boleh menyimpan beberapa sumber video. Kamera yang disimpan masih digunakan dalam siaran. Kemas kini MAXCOM untuk menambah atau menukar kamera.'**
  String get srcLegacyOldBody;

  /// No description provided for @srcLegacyCloudBody.
  ///
  /// In ms, this message translates to:
  /// **'Kamera ini ditukar apabila telefon berada pada Wi-Fi surau. Sambungan jauh hanya menunjukkannya.'**
  String get srcLegacyCloudBody;

  /// No description provided for @srcLegacyNone.
  ///
  /// In ms, this message translates to:
  /// **'Belum ada kamera disimpan'**
  String get srcLegacyNone;

  /// No description provided for @phoneTileName.
  ///
  /// In ms, this message translates to:
  /// **'Kamera telefon ini'**
  String get phoneTileName;

  /// No description provided for @phoneTileOffAir.
  ///
  /// In ms, this message translates to:
  /// **'Tidak disiarkan'**
  String get phoneTileOffAir;

  /// No description provided for @phoneTileSmallOn.
  ///
  /// In ms, this message translates to:
  /// **'Gambar kecil, disiarkan'**
  String get phoneTileSmallOn;

  /// No description provided for @phoneTileMainOn.
  ///
  /// In ms, this message translates to:
  /// **'Gambar utama, disiarkan'**
  String get phoneTileMainOn;

  /// No description provided for @phoneTileMake.
  ///
  /// In ms, this message translates to:
  /// **'Jadikan gambar kecil'**
  String get phoneTileMake;

  /// No description provided for @phoneTileTakeOff.
  ///
  /// In ms, this message translates to:
  /// **'Keluarkan dari siaran'**
  String get phoneTileTakeOff;

  /// No description provided for @phoneTileSwitch.
  ///
  /// In ms, this message translates to:
  /// **'Tutup kamera telefon'**
  String get phoneTileSwitch;

  /// No description provided for @phoneTileSwitchSave.
  ///
  /// In ms, this message translates to:
  /// **'Jimat bateri semasa tidak disiarkan.'**
  String get phoneTileSwitchSave;

  /// No description provided for @phoneTileSwitchLocked.
  ///
  /// In ms, this message translates to:
  /// **'Keluarkan dari siaran dahulu.'**
  String get phoneTileSwitchLocked;

  /// No description provided for @phoneTileCameraOff.
  ///
  /// In ms, this message translates to:
  /// **'Kamera ditutup'**
  String get phoneTileCameraOff;

  /// No description provided for @phoneTileKeepScreen.
  ///
  /// In ms, this message translates to:
  /// **'Biarkan skrin terbuka. Gambar berhenti jika telefon dikunci.'**
  String get phoneTileKeepScreen;

  /// No description provided for @webTitle.
  ///
  /// In ms, this message translates to:
  /// **'WEB API'**
  String get webTitle;

  /// No description provided for @webIntro.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan maklumat yang mahu dipaparkan di laman web. Setiap satu ada API dan kod sematan sendiri.'**
  String get webIntro;

  /// No description provided for @webItemSolatToday.
  ///
  /// In ms, this message translates to:
  /// **'Waktu solat hari ini'**
  String get webItemSolatToday;

  /// No description provided for @webItemSolatMonth.
  ///
  /// In ms, this message translates to:
  /// **'Jadual waktu solat bulan ini'**
  String get webItemSolatMonth;

  /// No description provided for @webItemKuliahToday.
  ///
  /// In ms, this message translates to:
  /// **'Kuliah hari ini'**
  String get webItemKuliahToday;

  /// No description provided for @webItemKuliahMonth.
  ///
  /// In ms, this message translates to:
  /// **'Jadual kuliah bulan ini'**
  String get webItemKuliahMonth;

  /// No description provided for @webItemLive.
  ///
  /// In ms, this message translates to:
  /// **'Siaran langsung sekarang'**
  String get webItemLive;

  /// No description provided for @webPublic.
  ///
  /// In ms, this message translates to:
  /// **'Awam'**
  String get webPublic;

  /// No description provided for @webNotShared.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dikongsi'**
  String get webNotShared;

  /// No description provided for @webCopyApi.
  ///
  /// In ms, this message translates to:
  /// **'Salin API'**
  String get webCopyApi;

  /// No description provided for @webCopyEmbed.
  ///
  /// In ms, this message translates to:
  /// **'Salin kod sematan'**
  String get webCopyEmbed;

  /// No description provided for @webCopiedApi.
  ///
  /// In ms, this message translates to:
  /// **'API {item} disalin.'**
  String webCopiedApi(String item);

  /// No description provided for @webCopiedEmbed.
  ///
  /// In ms, this message translates to:
  /// **'Kod sematan {item} disalin.'**
  String webCopiedEmbed(String item);

  /// No description provided for @webOnTitle.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan {item}?'**
  String webOnTitle(String item);

  /// No description provided for @webOnBody.
  ///
  /// In ms, this message translates to:
  /// **'Sesiapa yang mempunyai alamat ini boleh membacanya.'**
  String get webOnBody;

  /// No description provided for @webOnNames.
  ///
  /// In ms, this message translates to:
  /// **'Nama dan gambar penceramah akan menjadi awam.'**
  String get webOnNames;

  /// No description provided for @webLiveNote.
  ///
  /// In ms, this message translates to:
  /// **'Hanya siaran Awam memaparkan video, dan siaran Peribadi tidak dipaparkan.'**
  String get webLiveNote;

  /// No description provided for @webWaiting.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu dihantar'**
  String get webWaiting;

  /// No description provided for @webNotArrived.
  ///
  /// In ms, this message translates to:
  /// **'Belum sampai ke laman web. MAXCOM akan cuba lagi.'**
  String get webNotArrived;

  /// No description provided for @webTurnOn.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan'**
  String get webTurnOn;

  /// No description provided for @webOffTitle.
  ///
  /// In ms, this message translates to:
  /// **'Matikan {item}?'**
  String webOffTitle(String item);

  /// No description provided for @webOffBody.
  ///
  /// In ms, this message translates to:
  /// **'Laman web yang menggunakan maklumat ini tidak lagi menerimanya. Maklumat lain tidak terjejas.'**
  String get webOffBody;

  /// No description provided for @webOffBodyToday.
  ///
  /// In ms, this message translates to:
  /// **'Laman web yang menggunakan maklumat ini tidak lagi menerimanya. Hari ini di surau menggunakan maklumat ini juga dan akan berhenti. Maklumat lain tidak terjejas.'**
  String get webOffBodyToday;

  /// No description provided for @webTurnOff.
  ///
  /// In ms, this message translates to:
  /// **'Matikan'**
  String get webTurnOff;

  /// No description provided for @webPinBody.
  ///
  /// In ms, this message translates to:
  /// **'PIN diperlukan untuk mengubah maklumat yang dikongsi di laman web.'**
  String get webPinBody;

  /// No description provided for @webPinOpen.
  ///
  /// In ms, this message translates to:
  /// **'PIN diperlukan untuk membuka awan MAXCOM.'**
  String get webPinOpen;

  /// No description provided for @webApi.
  ///
  /// In ms, this message translates to:
  /// **'API'**
  String get webApi;

  /// No description provided for @webEmbed.
  ///
  /// In ms, this message translates to:
  /// **'Kod sematan'**
  String get webEmbed;

  /// No description provided for @webView.
  ///
  /// In ms, this message translates to:
  /// **'Paparan'**
  String get webView;

  /// No description provided for @webViewTable.
  ///
  /// In ms, this message translates to:
  /// **'Jadual'**
  String get webViewTable;

  /// No description provided for @webViewCalendar.
  ///
  /// In ms, this message translates to:
  /// **'Kalendar'**
  String get webViewCalendar;

  /// No description provided for @webLanguage.
  ///
  /// In ms, this message translates to:
  /// **'Bahasa'**
  String get webLanguage;

  /// No description provided for @webLook.
  ///
  /// In ms, this message translates to:
  /// **'Rupa'**
  String get webLook;

  /// No description provided for @webLight.
  ///
  /// In ms, this message translates to:
  /// **'Cerah'**
  String get webLight;

  /// No description provided for @webDark.
  ///
  /// In ms, this message translates to:
  /// **'Gelap'**
  String get webDark;

  /// No description provided for @webItemHariIni.
  ///
  /// In ms, this message translates to:
  /// **'Hari ini di surau'**
  String get webItemHariIni;

  /// No description provided for @webHariIniHint.
  ///
  /// In ms, this message translates to:
  /// **'Kod sematan. Guna waktu solat hari ini dan kuliah hari ini, kedua-duanya mesti dihidupkan.'**
  String get webHariIniHint;

  /// No description provided for @webHariIniTurnOn.
  ///
  /// In ms, this message translates to:
  /// **'Hidupkan {item} dahulu.'**
  String webHariIniTurnOn(String item);

  /// No description provided for @webHariIniNoAddress.
  ///
  /// In ms, this message translates to:
  /// **'Alamat {item} tidak dapat dipaparkan. Tukar alamatnya.'**
  String webHariIniNoAddress(String item);

  /// No description provided for @webHariIniMismatch.
  ///
  /// In ms, this message translates to:
  /// **'Kedua-dua alamat tidak sepadan. Tukar kedua-duanya untuk mendapat yang baharu.'**
  String get webHariIniMismatch;

  /// No description provided for @webViewList.
  ///
  /// In ms, this message translates to:
  /// **'Senarai'**
  String get webViewList;

  /// No description provided for @webViewBox.
  ///
  /// In ms, this message translates to:
  /// **'Kad hijau'**
  String get webViewBox;

  /// No description provided for @webViewNext.
  ///
  /// In ms, this message translates to:
  /// **'Seterusnya'**
  String get webViewNext;

  /// No description provided for @webPreview.
  ///
  /// In ms, this message translates to:
  /// **'Pratonton'**
  String get webPreview;

  /// No description provided for @webPreviewFailed.
  ///
  /// In ms, this message translates to:
  /// **'Pelayar tidak dapat dibuka.'**
  String get webPreviewFailed;

  /// No description provided for @webSites.
  ///
  /// In ms, this message translates to:
  /// **'Laman web yang dibenarkan'**
  String get webSites;

  /// No description provided for @webSitesAll.
  ///
  /// In ms, this message translates to:
  /// **'Semua laman web'**
  String get webSitesAll;

  /// No description provided for @webSitesHint.
  ///
  /// In ms, this message translates to:
  /// **'Satu nama laman web pada setiap baris, contohnya www.contoh.my. Biarkan kosong untuk semua laman web.'**
  String get webSitesHint;

  /// No description provided for @webSitesNote.
  ///
  /// In ms, this message translates to:
  /// **'Ini mengehadkan tempat kad boleh dipaparkan. Ia tidak menghalang orang menyalin maklumat awam dan tidak melindungi API.'**
  String get webSitesNote;

  /// No description provided for @webSitesBad.
  ///
  /// In ms, this message translates to:
  /// **'Alamat laman web tidak diterima. Taip nama laman web seperti www.contoh.my.'**
  String get webSitesBad;

  /// No description provided for @webSitesNotSecure.
  ///
  /// In ms, this message translates to:
  /// **'Laman web mesti bermula dengan https: {line}'**
  String webSitesNotSecure(String line);

  /// No description provided for @webSitesUnclear.
  ///
  /// In ms, this message translates to:
  /// **'Alamat ini tidak difahami: {line}. Taip nama laman web seperti www.contoh.my.'**
  String webSitesUnclear(String line);

  /// No description provided for @webSitesTooMany.
  ///
  /// In ms, this message translates to:
  /// **'Paling banyak 10 laman web.'**
  String get webSitesTooMany;

  /// No description provided for @webRotate.
  ///
  /// In ms, this message translates to:
  /// **'Tukar alamat'**
  String get webRotate;

  /// No description provided for @webRotateHint.
  ///
  /// In ms, this message translates to:
  /// **'Hanya untuk maklumat ini'**
  String get webRotateHint;

  /// No description provided for @webRotateTitle.
  ///
  /// In ms, this message translates to:
  /// **'Tukar alamat {item}?'**
  String webRotateTitle(String item);

  /// No description provided for @webRotateBody.
  ///
  /// In ms, this message translates to:
  /// **'Alamat lama tidak lagi berfungsi. Salin kod baharu ke laman web anda. Maklumat lain tidak terjejas.'**
  String get webRotateBody;

  /// No description provided for @webRotateBodyToday.
  ///
  /// In ms, this message translates to:
  /// **'Alamat lama tidak lagi berfungsi. Salin kod baharu ke laman web anda. Hari ini di surau menggunakan alamat ini juga, jadi salin semula kodnya. Maklumat lain tidak terjejas.'**
  String get webRotateBodyToday;

  /// No description provided for @webOffItem.
  ///
  /// In ms, this message translates to:
  /// **'Maklumat ini belum dihidupkan.'**
  String get webOffItem;

  /// No description provided for @webNoAddress.
  ///
  /// In ms, this message translates to:
  /// **'Alamat tidak dapat dipaparkan. Tukar alamat untuk mendapat yang baharu.'**
  String get webNoAddress;

  /// No description provided for @webNoCloudBody.
  ///
  /// In ms, this message translates to:
  /// **'Laman web surau memerlukan awan MAXCOM. Pautkan surau di Tetapan awan dahulu.'**
  String get webNoCloudBody;

  /// No description provided for @webOfflineBody.
  ///
  /// In ms, this message translates to:
  /// **'Halaman ini memerlukan internet. Semak sambungan internet dan cuba lagi. Tiada apa-apa diubah.'**
  String get webOfflineBody;

  /// No description provided for @webOldTitle.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM perlu dikemas kini'**
  String get webOldTitle;

  /// No description provided for @webOldBody.
  ///
  /// In ms, this message translates to:
  /// **'Awan surau ini belum menyokong laman web surau. Cuba lagi selepas awan dikemas kini.'**
  String get webOldBody;

  /// No description provided for @webOldRelayBody.
  ///
  /// In ms, this message translates to:
  /// **'Halaman ini menghubungi awan MAXCOM melalui Box, dan awan surau ini belum menyokongnya. Guna aplikasi Android MAXCOM buat sementara.'**
  String get webOldRelayBody;

  /// No description provided for @webBlockedTitle.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM tidak dapat dihubungi dari sini'**
  String get webBlockedTitle;

  /// No description provided for @webBlockedBody.
  ///
  /// In ms, this message translates to:
  /// **'Peranti ini tidak dapat menghubungi awan MAXCOM terus. Guna aplikasi Android MAXCOM buat sementara.'**
  String get webBlockedBody;

  /// No description provided for @webRefusedTitle.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM tidak menerima permintaan ini'**
  String get webRefusedTitle;

  /// No description provided for @webRefusedBody.
  ///
  /// In ms, this message translates to:
  /// **'Semak peranan anda serta tarikh dan masa Box, kemudian cuba lagi. Tiada apa-apa diubah.'**
  String get webRefusedBody;

  /// No description provided for @webUnreachable.
  ///
  /// In ms, this message translates to:
  /// **'Awan MAXCOM tidak dapat dihubungi. Cuba lagi.'**
  String get webUnreachable;

  /// No description provided for @webAlreadyOff.
  ///
  /// In ms, this message translates to:
  /// **'Maklumat ini sudah dimatikan.'**
  String get webAlreadyOff;

  /// No description provided for @webUnavailable.
  ///
  /// In ms, this message translates to:
  /// **'Perkongsian laman web belum tersedia di awan MAXCOM. Cuba lagi kemudian.'**
  String get webUnavailable;

  /// No description provided for @webAsleep.
  ///
  /// In ms, this message translates to:
  /// **'Box surau ini kini mengikut Box utama lain, jadi maklumat laman web tidak boleh diubah di sini.'**
  String get webAsleep;

  /// No description provided for @webTooManyChanges.
  ///
  /// In ms, this message translates to:
  /// **'Terlalu banyak perubahan untuk laman web. Cuba lagi kemudian. Anda masih boleh mengeluarkan sesuatu daripada laman web.'**
  String get webTooManyChanges;

  /// No description provided for @webFailed.
  ///
  /// In ms, this message translates to:
  /// **'Perubahan tidak disimpan. Cuba lagi.'**
  String get webFailed;

  /// No description provided for @liveAudioBoxMicNone.
  ///
  /// In ms, this message translates to:
  /// **'Tiada mikrofon dikesan pada MAXCOM'**
  String get liveAudioBoxMicNone;

  /// No description provided for @liveAudioBoxMicUnchecked.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dapat disemak dengan MAXCOM buat masa ini'**
  String get liveAudioBoxMicUnchecked;

  /// No description provided for @liveAudioCheckAgain.
  ///
  /// In ms, this message translates to:
  /// **'Semak semula'**
  String get liveAudioCheckAgain;

  /// No description provided for @liveChoiceNotSaved.
  ///
  /// In ms, this message translates to:
  /// **'Pilihan ini tidak dapat disimpan pada MAXCOM.'**
  String get liveChoiceNotSaved;

  /// No description provided for @liveVideoByOnlyIp.
  ///
  /// In ms, this message translates to:
  /// **'Hanya untuk kamera IP.'**
  String get liveVideoByOnlyIp;

  /// No description provided for @liveVideoByWaiting.
  ///
  /// In ms, this message translates to:
  /// **'MAXCOM belum menjawab. Pilihan terakhir dikekalkan.'**
  String get liveVideoByWaiting;

  /// No description provided for @liveVideoByLive.
  ///
  /// In ms, this message translates to:
  /// **'Tidak boleh ditukar semasa siaran.'**
  String get liveVideoByLive;

  /// No description provided for @liveVideoByOther.
  ///
  /// In ms, this message translates to:
  /// **'Diambil oleh peranti lain.'**
  String get liveVideoByOther;

  /// No description provided for @liveAudioBoxMicBeforeStart.
  ///
  /// In ms, this message translates to:
  /// **'Pilih sebelum siaran bermula.'**
  String get liveAudioBoxMicBeforeStart;

  /// No description provided for @liveAudioPhoneMicNotSent.
  ///
  /// In ms, this message translates to:
  /// **'Tidak dihantar apabila MAXCOM mengambil video'**
  String get liveAudioPhoneMicNotSent;

  /// No description provided for @liveYoutubePipDirectNote.
  ///
  /// In ms, this message translates to:
  /// **'Tiada kesan jika gambar utama ialah kamera telefon yang menghantar terus ke YouTube.'**
  String get liveYoutubePipDirectNote;

  /// No description provided for @webItemHebahan.
  ///
  /// In ms, this message translates to:
  /// **'Hebahan surau'**
  String get webItemHebahan;

  /// No description provided for @webPublicShown.
  ///
  /// In ms, this message translates to:
  /// **'Awam, {count} hebahan semasa dan akan datang'**
  String webPublicShown(int count);

  /// No description provided for @webOfflineRow.
  ///
  /// In ms, this message translates to:
  /// **'Memerlukan internet untuk menghubungi awan MAXCOM.'**
  String get webOfflineRow;

  /// No description provided for @postWebShow.
  ///
  /// In ms, this message translates to:
  /// **'Papar di laman web'**
  String get postWebShow;

  /// No description provided for @postWebYes.
  ///
  /// In ms, this message translates to:
  /// **'Ya'**
  String get postWebYes;

  /// No description provided for @postWebNo.
  ///
  /// In ms, this message translates to:
  /// **'Tidak'**
  String get postWebNo;

  /// No description provided for @postWebHelp.
  ///
  /// In ms, this message translates to:
  /// **'Ya: sesiapa boleh melihat tajuk, teks, tarikh dan gambarnya di laman web surau. Semak dahulu jika ada nombor telefon atau akaun bank.'**
  String get postWebHelp;

  /// No description provided for @postWebEdits.
  ///
  /// In ms, this message translates to:
  /// **'Perubahan pada hebahan ini turut dipaparkan di laman web, beberapa minit selepas sampai ke awan MAXCOM.'**
  String get postWebEdits;

  /// No description provided for @postWebItemOff.
  ///
  /// In ms, this message translates to:
  /// **'Ia muncul selepas Hebahan surau dihidupkan di WEB API.'**
  String get postWebItemOff;

  /// No description provided for @postWebPictureFailed.
  ///
  /// In ms, this message translates to:
  /// **'Gambar ini tidak dapat diletakkan di laman web. Cuba JPG atau PNG yang lebih kecil.'**
  String get postWebPictureFailed;

  /// No description provided for @postWebPosterHidden.
  ///
  /// In ms, this message translates to:
  /// **'Poster tanpa gambarnya tidak dipaparkan di laman web.'**
  String get postWebPosterHidden;

  /// No description provided for @postWebFull.
  ///
  /// In ms, this message translates to:
  /// **'Sudah ada 30 hebahan semasa dan akan datang untuk laman web. Pilih Tidak pada salah satu dahulu.'**
  String get postWebFull;

  /// No description provided for @postWebWaiting.
  ///
  /// In ms, this message translates to:
  /// **'Disimpan. Pilihan untuk laman web masih dihantar. Biarkan aplikasi ini terbuka beberapa minit sehingga ada pengesahan.'**
  String get postWebWaiting;

  /// No description provided for @postWebNotYet.
  ///
  /// In ms, this message translates to:
  /// **'Disimpan, tetapi belum dipaparkan di laman web. Buka hebahan ini semula, pilih Ya dan tekan Simpan.'**
  String get postWebNotYet;

  /// No description provided for @postWebNotChanged.
  ///
  /// In ms, this message translates to:
  /// **'Disimpan, tetapi belum dipaparkan di laman web. {reason}'**
  String postWebNotChanged(String reason);

  /// No description provided for @postWebStillShown.
  ///
  /// In ms, this message translates to:
  /// **'Disimpan, tetapi masih dipaparkan di laman web. {reason}'**
  String postWebStillShown(String reason);

  /// No description provided for @postWebItemOffAsk.
  ///
  /// In ms, this message translates to:
  /// **'Ia muncul selepas Pentadbir menghidupkan Hebahan surau di WEB API.'**
  String get postWebItemOffAsk;

  /// No description provided for @postWebLate.
  ///
  /// In ms, this message translates to:
  /// **'Laman web belum menerima perubahan terkini. MAXCOM akan terus mencuba.'**
  String get postWebLate;

  /// No description provided for @postWebWaitingRow.
  ///
  /// In ms, this message translates to:
  /// **'Menunggu pengesahan awan MAXCOM. Biarkan aplikasi ini terbuka beberapa minit.'**
  String get postWebWaitingRow;

  /// No description provided for @postWebSession.
  ///
  /// In ms, this message translates to:
  /// **'Sesi awan MAXCOM tamat sebelum ia selesai. Buka hebahan ini semula dan cuba lagi.'**
  String get postWebSession;

  /// No description provided for @postWebOpenAgain.
  ///
  /// In ms, this message translates to:
  /// **'Buka hebahan ini semula dan cuba lagi.'**
  String get postWebOpenAgain;

  /// No description provided for @postWebUnknown.
  ///
  /// In ms, this message translates to:
  /// **'Disimpan, tetapi tidak pasti sama ada laman web sudah berubah. Buka hebahan ini semula sebentar lagi untuk menyemak.'**
  String get postWebUnknown;

  /// No description provided for @postWebDeletedShown.
  ///
  /// In ms, this message translates to:
  /// **'Dipadam, tetapi masih dipaparkan di laman web sehingga awan MAXCOM menerima pemadaman ini.'**
  String get postWebDeletedShown;

  /// No description provided for @postWebDeletedUnknown.
  ///
  /// In ms, this message translates to:
  /// **'Dipadam, tetapi tidak pasti sama ada ia sudah hilang dari laman web. Ia dibuang sebaik sahaja awan MAXCOM menerima pemadaman ini.'**
  String get postWebDeletedUnknown;

  /// No description provided for @postWebWaitingNo.
  ///
  /// In ms, this message translates to:
  /// **'Disimpan. Hebahan ini masih dalam proses dikeluarkan daripada laman web. Biarkan aplikasi ini terbuka beberapa minit sehingga ada pengesahan.'**
  String get postWebWaitingNo;

  /// No description provided for @postWebWaitingDeleted.
  ///
  /// In ms, this message translates to:
  /// **'Dipadam. Hebahan ini masih dalam proses dikeluarkan daripada laman web. Biarkan aplikasi ini terbuka beberapa minit sehingga ada pengesahan.'**
  String get postWebWaitingDeleted;

  /// No description provided for @postWebSending.
  ///
  /// In ms, this message translates to:
  /// **'Menghantar pilihan laman web ke awan MAXCOM.'**
  String get postWebSending;

  /// No description provided for @postWebRemoving.
  ///
  /// In ms, this message translates to:
  /// **'Mengeluarkan hebahan ini daripada laman web.'**
  String get postWebRemoving;

  /// No description provided for @postWebOnNow.
  ///
  /// In ms, this message translates to:
  /// **'Hebahan ini sudah ditandakan untuk laman web.'**
  String get postWebOnNow;

  /// No description provided for @postWebOffNow.
  ///
  /// In ms, this message translates to:
  /// **'Hebahan ini sudah tidak dipaparkan di laman web.'**
  String get postWebOffNow;

  /// No description provided for @postWebStillOn.
  ///
  /// In ms, this message translates to:
  /// **'Hebahan ini masih dipaparkan di laman web.'**
  String get postWebStillOn;

  /// No description provided for @postWebMaybeOn.
  ///
  /// In ms, this message translates to:
  /// **'Tidak pasti sama ada hebahan ini masih dipaparkan di laman web.'**
  String get postWebMaybeOn;

  /// No description provided for @postWebKeptTitle.
  ///
  /// In ms, this message translates to:
  /// **'Masih di laman web'**
  String get postWebKeptTitle;

  /// No description provided for @postWebKeptBody.
  ///
  /// In ms, this message translates to:
  /// **'Hebahan ini belum dikeluarkan daripada laman web. Jika disimpan sekarang, perubahan anda mungkin dipaparkan di sana.'**
  String get postWebKeptBody;

  /// No description provided for @postWebSaveAnyway.
  ///
  /// In ms, this message translates to:
  /// **'Simpan juga'**
  String get postWebSaveAnyway;

  /// No description provided for @contentSessionChanged.
  ///
  /// In ms, this message translates to:
  /// **'Sesi anda berubah sebelum ia selesai. Masuk semula dan cuba lagi.'**
  String get contentSessionChanged;

  /// No description provided for @contentNotSaved.
  ///
  /// In ms, this message translates to:
  /// **'{kind} tidak disimpan. {reason}'**
  String contentNotSaved(String kind, String reason);

  /// No description provided for @contentNotDeleted.
  ///
  /// In ms, this message translates to:
  /// **'{kind} tidak dipadam. {reason}'**
  String contentNotDeleted(String kind, String reason);
}

class _SDelegate extends LocalizationsDelegate<S> {
  const _SDelegate();

  @override
  Future<S> load(Locale locale) {
    return SynchronousFuture<S>(lookupS(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'en', 'ms'].contains(locale.languageCode);

  @override
  bool shouldReload(_SDelegate old) => false;
}

S lookupS(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return SAr();
    case 'en':
      return SEn();
    case 'ms':
      return SMs();
  }

  throw FlutterError(
    'S.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
