// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 's.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class SEn extends S {
  SEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'MAX Admin Client';

  @override
  String get actionSave => 'Save changes';

  @override
  String get actionCancel => 'Cancel';

  @override
  String get actionBack => 'Back';

  @override
  String get actionRetry => 'Try again';

  @override
  String get actionDelete => 'Delete';

  @override
  String get actionClose => 'Close';

  @override
  String get actionContinue => 'Continue';

  @override
  String get actionAdd => 'Add';

  @override
  String get actionEdit => 'Edit';

  @override
  String get actionUpload => 'Upload';

  @override
  String get actionDownload => 'Download';

  @override
  String get actionLogout => 'Sign out';

  @override
  String get actionEnrolAgain => 'Enrol again';

  @override
  String get savedToast => 'Changes saved';

  @override
  String get navDashboard => 'Dashboard';

  @override
  String get navSettings => 'Configuration';

  @override
  String get navContent => 'Content';

  @override
  String get navPreview => 'Preview';

  @override
  String get navIslamic => 'Islamic content';

  @override
  String get navPrayerData => 'Prayer times';

  @override
  String get navUsers => 'Users';

  @override
  String get navDevices => 'Devices';

  @override
  String get navPairing => 'Kiosk pairing';

  @override
  String get navAudit => 'Change log';

  @override
  String get navFinance => 'Finance';

  @override
  String get navLive => 'Live broadcast';

  @override
  String get navJemaah => 'Congregation';

  @override
  String get navThisDevice => 'This device';

  @override
  String get navMore => 'More';

  @override
  String get dashboardTitle => 'Dashboard';

  @override
  String get settingsTitle => 'Configuration';

  @override
  String get enrolTitle => 'Enrol this device';

  @override
  String get unlockTitle => 'Unlock';

  @override
  String get previewRibbon => 'PREVIEW';

  @override
  String get enrolScanHint => 'Scan the QR code shown by the admin';

  @override
  String get enrolManualHint => 'Or paste the enrolment code here';

  @override
  String get enrolPinHaveOne => 'I already have a PIN';

  @override
  String get enrolPinCreate => 'Create a new PIN';

  @override
  String get pinLabel => 'PIN';

  @override
  String get pinHint => 'Enter your PIN';

  @override
  String get pinConfirmHint => 'Enter the PIN again';

  @override
  String get pinMismatch => 'The PINs do not match';

  @override
  String get biometricUse => 'Use fingerprint';

  @override
  String get unlockButton => 'Unlock';

  @override
  String get errorForbidden => 'You do not have permission for this action';

  @override
  String get errorBoxUnreachable => 'Cannot reach MAXCOM';

  @override
  String get errorDeviceRevoked => 'This device has been revoked';

  @override
  String get errorCaMismatch => 'The root certificate does not match';

  @override
  String get errorDeviceKeyMissing => 'The device key is missing';

  @override
  String get errorSessionExpired => 'Your session has ended. Unlock again.';

  @override
  String get errorUnknown => 'Something went wrong. Try again.';

  @override
  String get offlineBanner => 'Cannot reach MAXCOM. Showing the last data.';

  @override
  String get offlineWriteRefused =>
      'Cannot reach MAXCOM. Try again at the musalla.';

  @override
  String get loading => 'Loading';

  @override
  String get emptyList => 'Nothing here yet';

  @override
  String get readOnlyHint => 'View only';

  @override
  String get featureOn => 'On';

  @override
  String get featureOff => 'Off';

  @override
  String get featureLocked => 'Always on';

  @override
  String get deviceLockAlwaysOn => 'Lock on this device';

  @override
  String get roleSuperadmin => 'MAXCOM Administrator';

  @override
  String get roleSuperadminHint =>
      'Everything an Admin can do, plus the MAXCOM system settings (Advanced). Managed through the MAXCOM cloud only';

  @override
  String get superadminBadgeTooltip => 'You are a MAXCOM Administrator';

  @override
  String get roleAdmin => 'Admin';

  @override
  String get roleTreasurer => 'Treasurer';

  @override
  String get roleMedia => 'Media';

  @override
  String get roleAjk => 'Committee member';

  @override
  String get enrolScanButton => 'Scan the QR code';

  @override
  String get enrolManualButton => 'Enter the code manually';

  @override
  String get enrolPasteLabel => 'Enrolment code';

  @override
  String get enrolPasteHint => 'surau1:...';

  @override
  String get enrolCodeShow => 'Show the code';

  @override
  String get enrolCodeHide => 'Hide the code';

  @override
  String get enrolCameraUnavailable =>
      'The camera is not available here. Paste the enrolment code the admin gave you.';

  @override
  String get enrolCameraStarting => 'Opening the camera';

  @override
  String get enrolBoxLabel => 'MAXCOM address';

  @override
  String get enrolUserLabel => 'User';

  @override
  String get enrolCaLabel => 'Certificate fingerprint';

  @override
  String get enrolCaCompare =>
      'Compare it with the admin\'s printout before continuing.';

  @override
  String get enrolCaNone => 'No certificate (local test connection)';

  @override
  String get enrolDeviceNameLabel => 'Device name';

  @override
  String get enrolDeviceNameHint => 'Example: Ali\'s phone';

  @override
  String get enrolDeviceNameRequired => 'Enter a device name';

  @override
  String get enrolPinChoiceTitle => 'Your PIN';

  @override
  String get enrolPinHaveOneHint => 'The same PIN as on your other devices';

  @override
  String get enrolPinCreateHint =>
      '6 digits. Not all the same digit and not in sequence.';

  @override
  String get enrolPinNewHint => 'New PIN';

  @override
  String get enrolPinAgainLabel => 'Once more';

  @override
  String get enrolSubmit => 'Enrol device';

  @override
  String get enrolWorking => 'Enrolling';

  @override
  String get enrolDone => 'Device enrolled';

  @override
  String get enrolExpired =>
      'The enrolment code has expired. Ask the admin for a new one.';

  @override
  String get enrolPinExists =>
      'You already have a PIN. Choose \"I already have a PIN\".';

  @override
  String get enrolPinKnownSet => 'Use the same PIN as on your other devices';

  @override
  String get enrolPinKnownNew => 'Create a 6-digit PIN for your account';

  @override
  String get enrolAlreadyEnrolled =>
      'This device is already enrolled. To enrol again, choose \"Enrol again\" on the unlock screen.';

  @override
  String get enrolPinPending =>
      'No PIN is set yet. You will be asked to set a new PIN when you unlock.';

  @override
  String get enrolAnother => 'Scan another code';

  @override
  String get pinTooWeak =>
      'This PIN is too easy. Choose 6 digits that are not all the same and not in sequence.';

  @override
  String get pinNewTitle => 'Set a new PIN';

  @override
  String get pinNewHint => 'The admin has reset your PIN. Choose 6 new digits.';

  @override
  String get pinConfirmTitle => 'Enter the PIN again';

  @override
  String get pinDeleteDigit => 'Delete digit';

  @override
  String get unlockHint => 'Enter your PIN to continue';

  @override
  String get unlockChecking => 'Checking';

  @override
  String get unlockRevokedHint =>
      'This device is no longer allowed. Enrol again with a new code from the admin.';

  @override
  String get unlockNoKeyHint =>
      'This device\'s key is missing. Enrol again with a new code from the admin.';

  @override
  String get biometricFailed => 'Fingerprint not recognised. Enter your PIN.';

  @override
  String get biometricLocked => 'Fingerprint is locked for now. Use your PIN.';

  @override
  String get unlockNotVerified =>
      'MAXCOM could not verify this device. Try again.';

  @override
  String get biometricChecking => 'Waiting for your fingerprint';

  @override
  String get productName => 'MAXCOM';

  @override
  String greeting(String name) {
    return 'Assalamualaikum, $name';
  }

  @override
  String rolesJoin(String head, String last) {
    return '$head and $last';
  }

  @override
  String invitedByUntil(String admin, String when) {
    return 'Invited by $admin. The invitation is valid until $when.';
  }

  @override
  String validUntil(String when) {
    return 'The invitation is valid until $when.';
  }

  @override
  String get enrolStepScan => 'Scan code';

  @override
  String get enrolStepReview => 'Check';

  @override
  String get enrolStepPin => 'Set PIN';

  @override
  String get enrolReviewHint =>
      'Check your name and this musalla before continuing.';

  @override
  String get enrolDoneHint => 'Next time, open this app and enter your PIN.';

  @override
  String get helpTitle => 'Need help?';

  @override
  String helpContact(String name) {
    return 'Contact $name';
  }

  @override
  String get helpContactAnyone => 'Contact the musalla admin';

  @override
  String get helpNoContact => 'Ask your musalla admin for help.';

  @override
  String get helpCall => 'Call';

  @override
  String get helpWhatsApp => 'WhatsApp';

  @override
  String get helpEmail => 'Email';

  @override
  String get techDetailsTitle => 'Technical details';

  @override
  String get unlockForgotPin => 'Forgot your PIN?';

  @override
  String get unlockForgotPinBody =>
      'The admin can reset your PIN. After that, open this app and set a new PIN.';

  @override
  String get unlockNotYou => 'Not you? Enrol this device again';

  @override
  String get unlockNotYouTitle => 'Enrol this device again?';

  @override
  String get unlockNotYouBody =>
      'You need a new QR code from the admin. The current enrolment on this device will be replaced.';

  @override
  String get unlockLockedTitle => 'PIN locked for now';

  @override
  String unlockLockedUntil(String when) {
    return 'Try again at $when';
  }

  @override
  String errorUnreachableNamed(String name) {
    return 'Cannot reach $name';
  }

  @override
  String get errorUnreachableHint => 'Make sure you are on the musalla Wi-Fi.';

  @override
  String get navPeople => 'Users & devices';

  @override
  String offlineBannerAt(String when) {
    return 'Cannot reach MAXCOM. Showing the last data ($when).';
  }

  @override
  String get offlineNoData => 'Cannot reach MAXCOM. No data to show yet.';

  @override
  String get statusTitle => 'MAXCOM status';

  @override
  String statusReachedAt(String when) {
    return 'Reached $when';
  }

  @override
  String get statusChecking => 'Reaching MAXCOM';

  @override
  String get statusUnreachable => 'Cannot be reached';

  @override
  String get statusPrayerData => 'Prayer time data';

  @override
  String get statusLockedUsers => 'Locked users';

  @override
  String get statusDataVersion => 'Data version';

  @override
  String daysLeft(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n days left',
      one: '1 day left',
    );
    return '$_temp0';
  }

  @override
  String get statusPrayerDataWarning =>
      'Upload next year\'s prayer time data before it runs out.';

  @override
  String get statusUnknown => 'Not known yet';

  @override
  String techCheckLine(String contact) {
    return 'MAXCOM needs a technical check. Contact $contact.';
  }

  @override
  String get techCheckContactAnyone => 'the musalla admin';

  @override
  String get techCheckDaysLeft => 'MAXCOM certificate expires in';

  @override
  String get techCheckLastRenew => 'Last automatic renewal';

  @override
  String techCheckRenewFailed(String when) {
    return 'Failed $when';
  }

  @override
  String get techCheckRenewNever => 'Never succeeded';

  @override
  String get techCheckExplain =>
      'Renewal runs automatically every day. If it keeps failing, MAXCOM needs to be checked before the date above.';

  @override
  String get previewShortcut => 'Preview the screen';

  @override
  String get previewShortcutHint =>
      'See what the musalla TV is showing right now.';

  @override
  String get dashAttention => 'Needs attention';

  @override
  String dashPrayerDaysLeft(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Prayer time data runs out in $n days',
      one: 'Prayer time data runs out in 1 day',
    );
    return '$_temp0';
  }

  @override
  String get dashPrayerNone => 'No prayer time data';

  @override
  String dashLockedUsers(int n) {
    return 'Users locked out: $n';
  }

  @override
  String get dashLockedHint => 'Unlock them in Users & devices.';

  @override
  String get dashOnTv => 'On the TV screen now';

  @override
  String get dashSeeTv => 'See the TV screen';

  @override
  String get dashSystem => 'System details';

  @override
  String get dashAppVersion => 'App version';

  @override
  String get comingBody =>
      'This section is being built and will arrive in a coming update.';

  @override
  String comingPlanned(String plan) {
    return 'Scheduled: $plan';
  }

  @override
  String get backHome => 'Back to the dashboard';

  @override
  String get comingSettings =>
      'Switch every MAXCOM feature on or off and adjust its settings: iqamah times, backgrounds, content, audio and more.';

  @override
  String get comingContent =>
      'Manage lectures, speakers, announcements, posters, the calendar and other content shown on the TV.';

  @override
  String get comingPreview => 'See the musalla TV live from this device.';

  @override
  String get comingIslamic =>
      'Check and refresh the Islamic content kept on MAXCOM: verses, hadith, zikir and tilawah.';

  @override
  String get comingPrayerData =>
      'Import JAKIM prayer time data for this musalla\'s zone.';

  @override
  String get comingUsers =>
      'Add committee members, set their roles, reset PINs and manage devices and kiosk pairing.';

  @override
  String get comingDevices => 'See enrolled devices and revoke a lost one.';

  @override
  String get comingPairing => 'Approve a new TV asking to pair with MAXCOM.';

  @override
  String get comingAudit => 'See who changed what, and when.';

  @override
  String get comingFinance =>
      'Record the musalla\'s funds, donations and spending, with the fund card on the TV.';

  @override
  String get finTotalAll => 'Total of all funds';

  @override
  String finAsOf(String date, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'As of $date, $n funds',
      one: 'As of $date, 1 fund',
    );
    return '$_temp0';
  }

  @override
  String get finMonthIn => 'In this month';

  @override
  String get finMonthOut => 'Out this month';

  @override
  String get finActionKutipan => 'Collection';

  @override
  String get finActionBayaran => 'Payment';

  @override
  String get finActionPembetulan => 'Correction';

  @override
  String get finActionLaporan => 'Report';

  @override
  String get finActionLaporanBulanan => 'Monthly report';

  @override
  String get finActionTetapan => 'Fund settings';

  @override
  String get finFundsTitle => 'Funds';

  @override
  String get finOnTv => 'On the TV screen';

  @override
  String get finSyncTitle => 'Sync';

  @override
  String finPendingTv(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n entries not on the TV screen yet',
      one: '1 entry not on the TV screen yet',
    );
    return '$_temp0';
  }

  @override
  String get finPendingHelp =>
      'Saved on this device. Shown on the TV screen once it reaches MAXCOM at the musalla.';

  @override
  String get finAllOnTv =>
      'Every entry has arrived. The TV screen is up to date.';

  @override
  String get finRecent => 'Latest entries';

  @override
  String get finNoEntries => 'No entries yet.';

  @override
  String get finViewOnly =>
      'View only. Collections, payments and corrections are entered by the Treasurer.';

  @override
  String get finSuperBanner =>
      'You are viewing Finance as the MAXCOM Administrator, with full access. Every view and action is recorded in this musalla\'s audit history.';

  @override
  String get finCorrectionsTitle => 'All corrections';

  @override
  String finCorrectionLine(String ref, String orig, String fund) {
    return '$ref for $orig, $fund';
  }

  @override
  String get finTagCorrected => 'Corrected';

  @override
  String get finTagPending => 'Waiting';

  @override
  String finCorrectionOf(String ref) {
    return 'Correction for $ref';
  }

  @override
  String get finUnavailable =>
      'Finance cannot be opened yet. Try again in a moment.';

  @override
  String get finKutipanTitle => 'New collection';

  @override
  String get finKutipanIntro =>
      'Enter the collection after the box is opened and counted. Works without internet; saved on the device and synced later.';

  @override
  String get finDate => 'Date';

  @override
  String get finToday => 'Today';

  @override
  String get finLastFriday => 'Last Friday';

  @override
  String get finPrevMonthWarn =>
      'This date is in the previous month. Make sure that month\'s report has not been closed.';

  @override
  String get finDateFuture => 'The date cannot be later than today.';

  @override
  String get finFund => 'Fund';

  @override
  String get finNoFunds =>
      'There is no fund yet. The admin must set up the funds first.';

  @override
  String get finPerihal => 'Purpose';

  @override
  String get finNoPerihal =>
      'There is no purpose yet. The admin must set it up first.';

  @override
  String get finMethod => 'How received';

  @override
  String get finMethodTunai => 'Cash';

  @override
  String get finMethodBank => 'Bank transfer';

  @override
  String get finMethodDuitnow => 'DuitNow';

  @override
  String get finMethodCek => 'Cheque';

  @override
  String get finAmount => 'Amount';

  @override
  String get finAmountInvalid => 'Invalid amount. Example: 1,356.80';

  @override
  String get finAmountZero => 'The amount must be more than RM 0.00';

  @override
  String get finDenomOpen => 'Count by notes and coins (optional)';

  @override
  String get finDenomClose => 'Hide notes and coins';

  @override
  String get finDenomCoins => 'Coins (RM)';

  @override
  String get finDenomSum => 'Total of notes and coins';

  @override
  String finDenomMismatch(String sum, String amount) {
    return 'The notes and coins add up to $sum, which differs from the amount $amount.';
  }

  @override
  String get finCounters => 'Counted by (2 people)';

  @override
  String finCountersCount(int n) {
    return '$n of 2 chosen';
  }

  @override
  String get finCounterYou => 'you';

  @override
  String get finCounterOther => 'Another name...';

  @override
  String get finCounterOtherLabel => 'Name of the person who counted';

  @override
  String get finCounterAdd => 'Add';

  @override
  String get finReference => 'Reference number';

  @override
  String get finReferenceHelp =>
      'Witnesses are not needed for money paid straight into the musalla bank account.';

  @override
  String get finReferenceShort =>
      'The reference number needs at least 3 characters.';

  @override
  String get finPhotoCount => 'Photo of the count sheet';

  @override
  String get finPhotoReceipt => 'Receipt or invoice';

  @override
  String get finPhotoVoucher => 'Acknowledgement or voucher';

  @override
  String get finOptional => 'Optional';

  @override
  String get finPhotoPick => 'Take a photo or choose a picture';

  @override
  String get finPhotoRemove => 'Remove photo';

  @override
  String finPhotoReady(int kb) {
    return 'Photo ready, $kb KB';
  }

  @override
  String get finPhotoNotImage => 'That file is not a picture that can be read.';

  @override
  String get finPhotoTooBig => 'The photo is still too large after shrinking.';

  @override
  String get finNote => 'Note';

  @override
  String get finLockedInfo =>
      'Once saved, this entry cannot be deleted or changed. A mistake is fixed with a correction that gives a reason.';

  @override
  String get finReview => 'Review and save';

  @override
  String get finConfirmTitle => 'Save this collection?';

  @override
  String get finConfirmPayTitle => 'Save this payment?';

  @override
  String get finConfirmHelp =>
      'Check once more. Once saved, the entry cannot be changed.';

  @override
  String get finBigTitle => 'Large amount';

  @override
  String finBigWarn(String limit) {
    return 'This amount is more than $limit. Check once more that there is no typing mistake.';
  }

  @override
  String get finConfirmSave => 'Save';

  @override
  String get finCountedBy => 'Counted by';

  @override
  String get finPhoto => 'Photo';

  @override
  String get finPhotoOne => '1 photo';

  @override
  String get finNone => 'None';

  @override
  String get finSavedTitle => 'Saved on this device';

  @override
  String finSavedRef(String ref) {
    return 'Reference number $ref';
  }

  @override
  String get finSavedWaiting =>
      'Waiting to sync. It is sent automatically when MAXCOM at the musalla or the cloud can be reached.';

  @override
  String get finNotOnTv => 'Not on the TV screen yet';

  @override
  String get finAnotherKutipan => 'Another collection';

  @override
  String get finAnotherBayaran => 'Another payment';

  @override
  String get finToHome => 'Back to Finance';

  @override
  String get finSaveFailed =>
      'The entry could not be saved. Check the details again.';

  @override
  String get finBayaranTitle => 'New payment';

  @override
  String get finPayPenceramah => 'Speaker';

  @override
  String get finPayOther => 'Other spending';

  @override
  String get finKuliahLabel => 'Lecture from the calendar';

  @override
  String get finKuliahPick => 'Choose a lecture';

  @override
  String get finKuliahNone => 'There is no lecture to pay for.';

  @override
  String get finKuliahPaid => 'Paid';

  @override
  String get finKuliahDue => 'Not paid yet';

  @override
  String get finKuliahTonight => 'Tonight';

  @override
  String get finKuliahFuture => 'Upcoming';

  @override
  String get finKuliahCancelled => 'Cancelled';

  @override
  String get finKuliahCancelledWarn =>
      'This lecture was cancelled. Make sure this payment is really needed.';

  @override
  String get finKuliahTonightInfo =>
      'This lecture has not happened yet (tonight).';

  @override
  String get finKuliahAlreadyPaid =>
      'This lecture is already paid. A second payment needs a clear reason in the note.';

  @override
  String get finPenceramahName => 'Speaker';

  @override
  String get finNoPenceramahPerihal =>
      'The Speaker purpose does not exist yet. Contact the admin.';

  @override
  String finSuggestFee(String amount) {
    return 'Suggested from the last payment to this speaker: $amount';
  }

  @override
  String get finPaidFrom => 'Paid from';

  @override
  String finBalanceAfter(String fund, String balance, String after) {
    return 'Balance of $fund: $balance. After this payment: $after';
  }

  @override
  String get finOverdraw =>
      'This payment is more than the fund balance. You can still save it.';

  @override
  String get finPayee => 'Paid to';

  @override
  String get finPayeeRequired => 'Enter who the payment is made to.';

  @override
  String get finPayMethod => 'How paid';

  @override
  String get finCorTitle => 'Correction';

  @override
  String get finCorIntro =>
      'Choose the entry to correct. The original entry is not changed or deleted; the correction is added as a new entry.';

  @override
  String get finCorSearch => 'Search number, fund or purpose';

  @override
  String get finCorLocked => 'Original entry, locked';

  @override
  String get finCorKind => 'Kind of correction';

  @override
  String get finCorKindAmount => 'Adjust amount';

  @override
  String get finCorKindVoid => 'Cancel entry';

  @override
  String get finCorKindFund => 'Change fund';

  @override
  String get finCorRightAmount => 'Correct amount';

  @override
  String get finCorDelta => 'Adjustment';

  @override
  String finCorVoidInfo(String ref, String delta) {
    return 'Entry $ref will count as zero with a correction of $delta. The original entry stays visible in the history and the report.';
  }

  @override
  String get finCorRightFund => 'Correct fund';

  @override
  String get finCorReason => 'Reason for the correction';

  @override
  String get finCorRequired => 'Required';

  @override
  String get finCorReasonHint =>
      'Example: a recount by 2 committee members found ...';

  @override
  String finCorReasonCount(int n) {
    return '$n / at least 15 characters';
  }

  @override
  String finCorReasonOk(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n characters',
      one: '1 character',
    );
    return '$_temp0';
  }

  @override
  String get finPresetRecount => 'Recount';

  @override
  String get finPresetRecountText => 'Recount: ';

  @override
  String get finPresetTypo => 'Typing mistake';

  @override
  String get finPresetTypoText => 'Typing mistake in the amount: ';

  @override
  String get finPresetWrongFund => 'Wrong fund';

  @override
  String get finPresetWrongFundText => 'Wrong fund: ';

  @override
  String get finCorNote =>
      'A correction is a new entry. It cannot be deleted, and every admin can see it with its reason.';

  @override
  String get finCorSave => 'Save correction';

  @override
  String get finCorFillReason => 'Enter a reason to save.';

  @override
  String finCorSaved(String ref) {
    return 'Correction saved on this device ($ref).';
  }

  @override
  String get finCorNoEntries => 'There is no entry to correct.';

  @override
  String finCorCurrent(String amount) {
    return 'Current value $amount';
  }

  @override
  String get finCorSameFund => 'Choose a different fund.';

  @override
  String get finHistTitle => 'Entry history';

  @override
  String finHistOriginal(String what) {
    return 'Original: $what';
  }

  @override
  String finHistCorrection(String ref) {
    return 'Correction $ref';
  }

  @override
  String finHistCurrent(String amount) {
    return 'Current value $amount';
  }

  @override
  String finHistAfter(int n, String amount) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Current value after $n corrections. Original $amount.',
      one: 'Current value after 1 correction. Original $amount.',
    );
    return '$_temp0';
  }

  @override
  String get finHistBy => 'By';

  @override
  String get finHistDevice => 'Device';

  @override
  String get finHistEntered => 'Entered';

  @override
  String get finHistPhoto => 'Photo of the count sheet';

  @override
  String get finHistPhotoNote => 'Seen through MAXCOM at the musalla';

  @override
  String get finHistFixAgain => 'Correct again';

  @override
  String get finHistLocked =>
      'No deleting and no editing in place. This history is the same on the phone, MAXCOM at the musalla and the cloud.';

  @override
  String get finUnknownUser => 'Unknown user';

  @override
  String get finKindIn => 'Collection';

  @override
  String get finKindOut => 'Payment';

  @override
  String get finKindAdjust => 'Correction';

  @override
  String get finKindOpening => 'Opening balance';

  @override
  String finFundChanged(String fund) {
    return 'Fund changed to $fund';
  }

  @override
  String get finVoided => 'Cancelled';

  @override
  String finKuliahOn(String title, String date) {
    return '$title, $date';
  }

  @override
  String get comingLive =>
      'Stream a lecture live to the musalla TV and YouTube.';

  @override
  String get comingJemaah =>
      'The congregation page and calendar feed to share with the community.';

  @override
  String get comingThisDevice =>
      'This device\'s name, fingerprint unlock and the MAXCOM certificate.';

  @override
  String get accountSheetHint => 'This device is enrolled in your name.';

  @override
  String get loadFailed => 'Could not load. Try again.';

  @override
  String get errorTooMany => 'Too many attempts. Wait a moment and try again.';

  @override
  String get peopleTabUsers => 'Users';

  @override
  String get peopleTabDevices => 'Devices';

  @override
  String get peopleTabPairing => 'TV screens';

  @override
  String get usersAdd => 'Add a user';

  @override
  String get usersEmpty => 'No users yet.';

  @override
  String get usersInactive => 'Inactive';

  @override
  String get usersLocked => 'PIN locked';

  @override
  String get usersPinPending => 'No PIN yet';

  @override
  String get userNameLabel => 'Name';

  @override
  String get userNameHint => 'Example: Aminah binti Yusof';

  @override
  String get userNameRequired => 'Enter the user\'s name';

  @override
  String get userRolesTitle => 'Roles';

  @override
  String get userRolesHint => 'One person can hold more than one role.';

  @override
  String get userRoleRequired => 'Choose at least one role.';

  @override
  String get roleAdminHint =>
      'Everything: settings, users, devices and the change log';

  @override
  String get roleTreasurerHint => 'Finance and the musalla funds';

  @override
  String get roleMediaHint => 'Content and posters';

  @override
  String get roleLive => 'Live Broadcast';

  @override
  String get roleLiveHint =>
      'Opens the Live menu and its settings: external camera, sound sources, musalla TV, YouTube and recording';

  @override
  String get usersMediaNoLiveHint =>
      'The Media role can no longer broadcast live. Give the Live Broadcast role to the users who need it.';

  @override
  String get roleAjkHint =>
      'View settings and content only, and Finance (view only)';

  @override
  String userCreated(String name) {
    return '$name added. Next, enrol their device.';
  }

  @override
  String get userRolesSave => 'Save roles';

  @override
  String get userRolesSaved => 'Roles saved';

  @override
  String get userEnrolDevice => 'Enrol a device';

  @override
  String userEnrolDeviceHint(String name) {
    return 'Make a QR code for $name\'s phone or iPad.';
  }

  @override
  String get userResetPin => 'Reset PIN';

  @override
  String userResetPinHint(String name) {
    return '$name will set a new PIN at the next unlock.';
  }

  @override
  String userResetPinTitle(String name) {
    return 'Reset $name\'s PIN?';
  }

  @override
  String get userResetPinLost => 'Is this phone lost?';

  @override
  String get userResetPinLostHint =>
      'Tick any lost device. It is revoked at the same time and cannot set the new PIN.';

  @override
  String userResetPinNoDevices(String name) {
    return '$name has no devices yet.';
  }

  @override
  String userResetPinDone(String name) {
    return '$name\'s PIN has been reset.';
  }

  @override
  String userResetPinDoneRevoked(String name, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'The PIN of $name has been reset. $n devices revoked.',
      one: 'The PIN of $name has been reset. 1 device revoked.',
    );
    return '$_temp0';
  }

  @override
  String get userDeactivate => 'Deactivate';

  @override
  String userDeactivateHint(String name) {
    return 'All of $name\'s devices and codes are revoked. The name stays in the log and finance records.';
  }

  @override
  String userDeactivateTitle(String name) {
    return 'Deactivate $name?';
  }

  @override
  String userDeactivated(String name) {
    return '$name deactivated.';
  }

  @override
  String get userNotFound => 'User not found.';

  @override
  String get enrolBoxOnly =>
      'Device codes must be made by MAXCOM at the musalla. Use the musalla admin\'s phone on the musalla Wi-Fi.';

  @override
  String get enrolQrTitle => 'Enrol a device';

  @override
  String enrolQrFor(String name) {
    return 'A device for $name';
  }

  @override
  String enrolQrNameHint(String name) {
    return 'Example: $name\'s phone';
  }

  @override
  String get enrolQrGenerate => 'Make the QR code';

  @override
  String enrolQrScanHint(String name) {
    return 'Ask $name to open MAX Admin Client on their device and scan this code.';
  }

  @override
  String get enrolQrCodeLabel => 'Check code';

  @override
  String enrolQrExpiresIn(String time) {
    return 'Expires in $time';
  }

  @override
  String get enrolQrExpired => 'The code has expired. Make a new one.';

  @override
  String get enrolQrNew => 'Make a new code';

  @override
  String get enrolQrCopy => 'Copy the code';

  @override
  String get enrolQrCopied => 'Code copied';

  @override
  String get enrolQrCaHint =>
      'Ask them to compare this certificate fingerprint with the one on their screen.';

  @override
  String get devicesEmpty => 'No devices enrolled yet.';

  @override
  String get devicesPair => 'Pair a TV screen';

  @override
  String get devicesRevoke => 'Delete';

  @override
  String devicesRevokeTitle(String name) {
    return 'Delete $name?';
  }

  @override
  String get devicesRevokeBody =>
      'This device will no longer unlock. To use it again, enrol it with a new QR code.';

  @override
  String get devicesRevoked => 'Deleted';

  @override
  String devicesRevokedToast(String name) {
    return '$name deleted.';
  }

  @override
  String get devicesKioskGroup => 'TV screens';

  @override
  String get platformAndroid => 'Android';

  @override
  String get platformIosWeb => 'iPad (Safari)';

  @override
  String get platformWeb => 'Web browser';

  @override
  String get platformKiosk => 'TV screen';

  @override
  String get pairingTitle => 'Pair a TV screen';

  @override
  String get pairingIntro =>
      'When it first starts, the TV shows a 6-digit code. Enter that code here to approve that screen.';

  @override
  String get pairingPendingTitle => 'Screens waiting';

  @override
  String get pairingPendingNone => 'No screen is waiting for approval.';

  @override
  String pairingPendingRow(String ip, String age) {
    return 'From $ip, $age ago';
  }

  @override
  String get pairingUnknownIp => 'unknown address';

  @override
  String get pairingCodeLabel => 'Code on the TV';

  @override
  String get pairingCodeRequired => 'Enter the 6 digits shown on the TV.';

  @override
  String get pairingNameLabel => 'Screen name (optional)';

  @override
  String get pairingNameHint => 'Example: Main screen';

  @override
  String get pairingApprove => 'Approve';

  @override
  String pairingDone(String name) {
    return 'Screen paired: $name';
  }

  @override
  String pairingDoneDetail(String ip, String age) {
    return 'Request from $ip, code $age old.';
  }

  @override
  String get pairingStrangerHint =>
      'Make sure that address is your musalla TV, not a stranger\'s device.';

  @override
  String ageSeconds(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n seconds',
      one: '1 second',
    );
    return '$_temp0';
  }

  @override
  String ageMinutes(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n minutes',
      one: '1 minute',
    );
    return '$_temp0';
  }

  @override
  String get auditEmpty => 'No changes recorded yet.';

  @override
  String get auditFilterAll => 'All';

  @override
  String get auditLoadMore => 'Load more';

  @override
  String get auditBefore => 'Before';

  @override
  String get auditAfter => 'After';

  @override
  String get auditNoDetail => 'No details';

  @override
  String get auditEmptyValue => 'empty';

  @override
  String get auditKeyEnabled => 'Switched on';

  @override
  String get auditKeyName => 'Name';

  @override
  String get auditKeyRoles => 'Roles';

  @override
  String get auditKeyActive => 'Active';

  @override
  String get auditKeyPinRequired => 'PIN must be set';

  @override
  String get auditKeyPlatform => 'Device kind';

  @override
  String get auditKeyRevoked => 'Revoked';

  @override
  String get auditKeyUser => 'User';

  @override
  String get auditKeyId => 'ID';

  @override
  String get auditEntityUsers => 'Users';

  @override
  String get auditEntityDevices => 'Devices';

  @override
  String get auditEntitySettings => 'Configuration';

  @override
  String get auditEntityContent => 'Content';

  @override
  String get auditEntityPrayer => 'Prayer times';

  @override
  String get auditEntityIslamic => 'Islamic content';

  @override
  String get auditEntityAssets => 'Files';

  @override
  String get auditEntityPrayerDays => 'Prayer time data';

  @override
  String get auditKeyCount => 'Number of days';

  @override
  String get auditKeyFrom => 'From';

  @override
  String get auditKeyTo => 'To';

  @override
  String get auditKeySummary => 'Summary';

  @override
  String get auditKeyDetail => 'Details';

  @override
  String get auditActionIslamicFetch => 'Download';

  @override
  String get auditSystem => 'System';

  @override
  String get thisDevicePlatform => 'Type';

  @override
  String get thisDeviceUser => 'Enrolled as';

  @override
  String get thisDeviceChangePin => 'Change PIN';

  @override
  String get thisDeviceChangePinHint =>
      'The same PIN is used on all your devices.';

  @override
  String get pinCurrentLabel => 'Current PIN';

  @override
  String get pinChanged => 'PIN changed';

  @override
  String get thisDeviceBiometricHint =>
      'Unlock with your fingerprint instead of typing the PIN.';

  @override
  String get thisDeviceBiometricOnTitle => 'Enter your PIN';

  @override
  String get thisDeviceBiometricOnBody =>
      'The PIN is kept securely on this device and opened only with your fingerprint.';

  @override
  String get thisDeviceBiometricOn => 'Fingerprint on';

  @override
  String get thisDeviceBiometricOff => 'Fingerprint off';

  @override
  String get thisDeviceLogoutHint =>
      'Lock this app. The device enrolment stays.';

  @override
  String get thisDeviceForget => 'Forget this device';

  @override
  String get thisDeviceForgetHint =>
      'Delete the key and enrolment on this device. You will need a new QR code to use it again.';

  @override
  String get thisDeviceForgetTitle => 'Forget this device?';

  @override
  String get thisDeviceForgetConfirm => 'Forget';

  @override
  String get settingsListHint =>
      'Switch each feature on or off and adjust its settings.';

  @override
  String get settingsReadOnlyHint =>
      'You can view the settings but not change them.';

  @override
  String get settingsLockedHint =>
      'This core feature is always on and cannot be switched off.';

  @override
  String get settingsFeatureOffHint =>
      'This feature is off. Its settings are kept and used again when it is switched on.';

  @override
  String get settingsNoSettings =>
      'This feature has no other settings. Switch it on or off only.';

  @override
  String get settingsSave => 'Save';

  @override
  String get settingsSaved => 'Settings saved';

  @override
  String get settingsChangedElsewhere =>
      'These settings were changed on another device. Saving will replace them.';

  @override
  String get settingsReset => 'Reset to defaults';

  @override
  String settingsResetTitle(String feature) {
    return 'Reset $feature?';
  }

  @override
  String get settingsResetBody =>
      'Every setting of this feature returns to the MAXCOM default.';

  @override
  String get settingsResetDone => 'Defaults restored';

  @override
  String get settingsCopyToAllDays => 'Copy to every day';

  @override
  String settingsCopiedToAllDays(String day) {
    return '$day values copied to every day';
  }

  @override
  String get settingsOptionalHint => 'Leave empty for the default.';

  @override
  String get settingsShortNameHint => 'e.g. SDM';

  @override
  String get settingsShortNameHelper => 'Leave empty to use the musalla name.';

  @override
  String get settingsDecrease => 'Less';

  @override
  String get settingsIncrease => 'More';

  @override
  String get settingsNotFound => 'Feature not found.';

  @override
  String settingsSwitchedOn(String feature) {
    return '$feature switched on';
  }

  @override
  String settingsSwitchedOff(String feature) {
    return '$feature switched off';
  }

  @override
  String get settingsBackgroundsBuiltIn => 'Built-in images';

  @override
  String get settingsBackgroundsUploaded => 'Uploaded images';

  @override
  String get settingsBackgroundsHint =>
      'Ticked images rotate on the TV according to the Change image setting.';

  @override
  String get settingsBackgroundsEmpty =>
      'No image chosen. The TV uses the first built-in image.';

  @override
  String get settingsBackgroundsNone => 'No images uploaded yet.';

  @override
  String get settingsBackgroundsOffline =>
      'The list of uploaded images cannot be read now. The built-in images can still be chosen.';

  @override
  String get settingsBackgroundsOrder =>
      'The number on a picture is its turn on the TV. Tap the pictures in the order you want.';

  @override
  String get settingsBackgroundsUpload => 'Upload a background image';

  @override
  String settingsBackgroundsShowOthers(int n) {
    return 'Show other pictures ($n)';
  }

  @override
  String get settingsBackgroundsHideOthers => 'Hide other pictures';

  @override
  String get settingsBackgroundsOthersHint =>
      'Pictures of speakers, posters and other content, and pictures that do not fit the shape of the TV screen. They can still be chosen as a background.';

  @override
  String get settingsBackgroundUploaded =>
      'Background image saved, will upload';

  @override
  String settingsBackgroundTile(int n) {
    return 'Uploaded image $n';
  }

  @override
  String settingsBackgroundRemove(String name) {
    return 'Remove $name';
  }

  @override
  String settingsBuiltInImage(int n) {
    return 'Image $n';
  }

  @override
  String get contentKindsHint => 'Choose a kind of content to view or edit.';

  @override
  String contentAdd(String kind) {
    return 'Add $kind';
  }

  @override
  String contentEmpty(String kind) {
    return 'No $kind yet.';
  }

  @override
  String get contentSearchHint => 'Search';

  @override
  String get contentZikirSettings => 'Zikir display settings';

  @override
  String get contentZikirSettingsHint =>
      'When the zikir starts, the time per zikir, the clock and the screen look';

  @override
  String get contentNoMatch => 'No match.';

  @override
  String contentCount(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n records',
      one: '1 record',
    );
    return '$_temp0';
  }

  @override
  String contentNew(String kind) {
    return 'New $kind';
  }

  @override
  String contentEdit(String kind) {
    return 'Edit $kind';
  }

  @override
  String contentSaved(String kind) {
    return '$kind saved.';
  }

  @override
  String contentDeleteTitle(String kind) {
    return 'Delete this $kind?';
  }

  @override
  String get contentDeleteBody =>
      'It is removed from the TV at once and cannot be restored.';

  @override
  String contentDeleted(String kind) {
    return '$kind deleted.';
  }

  @override
  String get contentNotFound => 'Record not found.';

  @override
  String get contentCancelledBadge => 'Cancelled';

  @override
  String get contentCancelledHint =>
      'A cancelled lecture is marked Cancelled on the TV and is not deleted.';

  @override
  String contentRefMissing(String what) {
    return '$what not found';
  }

  @override
  String contentRefUnknown(String what) {
    return 'Unknown $what';
  }

  @override
  String contentPickRef(String what) {
    return 'Choose $what';
  }

  @override
  String contentNoRefItems(String what) {
    return 'No $what yet. Add one under $what first.';
  }

  @override
  String get contentDateHint => 'Example: 2026-11-05';

  @override
  String get contentTimeHint => 'Example: 19:15';

  @override
  String get contentDateTimeHint => 'Example: 2026-11-20T20:30';

  @override
  String get contentPickDate => 'Pick a date';

  @override
  String get contentPickTime => 'Pick a time';

  @override
  String get contentDaysHint => 'Choose the days it is shown.';

  @override
  String get contentEveryDay => 'Every day';

  @override
  String get contentOptional => 'Optional';

  @override
  String get contentNone => 'None';

  @override
  String get contentUntil => 'until';

  @override
  String contentShownFromTo(String from, String to) {
    return '$from to $to';
  }

  @override
  String contentSurah(int n, String name) {
    return 'Surah $n · $name';
  }

  @override
  String contentMinutesBefore(int n, String slot) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n minutes before $slot',
      one: '1 minute before $slot',
    );
    return '$_temp0';
  }

  @override
  String get contentOff => 'Off';

  @override
  String contentOrder(int n) {
    return 'Order $n';
  }

  @override
  String contentRepeat(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n times',
      one: 'once',
    );
    return '$_temp0';
  }

  @override
  String contentCharsLeft(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n characters left',
      one: '1 character left',
    );
    return '$_temp0';
  }

  @override
  String get contentPhoneHint =>
      'This number is for the committee only and is not shown on the TV.';

  @override
  String get contentAssetHint =>
      'The image is shrunk automatically before upload.';

  @override
  String get imagePick => 'Choose image';

  @override
  String get imageChange => 'Change image';

  @override
  String get imageRemove => 'Remove image';

  @override
  String get imagePreparing => 'Preparing image';

  @override
  String get imageUploading => 'Saving image';

  @override
  String get imageQueued => 'Uploading…';

  @override
  String get imageLost => 'Upload failed';

  @override
  String get imageChooseAgain => 'Choose the picture again';

  @override
  String get imageUploaded => 'Image uploaded';

  @override
  String get imageSaved => 'Image saved, will upload';

  @override
  String get imagePickFailed =>
      'The image could not be read. Try another image.';

  @override
  String get imageFailed => 'The image could not be uploaded.';

  @override
  String get imageNone => 'No image';

  @override
  String imageSize(int w, int h) {
    return '$w x $h pixels';
  }

  @override
  String get imageAdjust => 'Adjust picture';

  @override
  String get imageAdjustLogo => 'Adjust logo';

  @override
  String get imageAdjusted => 'Picture adjusted';

  @override
  String get imageAdjustHint =>
      'Drag to move, pinch or scroll the mouse wheel to zoom. Keyboard: arrows move, plus and minus zoom, R rotates.';

  @override
  String get imageFrameHint => 'Drag the frame edges to change the area shown.';

  @override
  String get imageZoomIn => 'Zoom in';

  @override
  String get imageZoomOut => 'Zoom out';

  @override
  String get imageRotate => 'Rotate 90 degrees';

  @override
  String get imageReset => 'Reset';

  @override
  String imageStep(int n, int total) {
    return 'Step $n of $total';
  }

  @override
  String get imageStepCrop => 'Crop and background';

  @override
  String get imageStepSquare => 'Square icon';

  @override
  String get imageStepNext => 'Next';

  @override
  String get imageStepBack => 'Back';

  @override
  String get imageBgTitle => 'Background';

  @override
  String get imageBgRemove => 'Remove white background';

  @override
  String get imageBgRemoveColour => 'Remove background colour';

  @override
  String get imageBgCard => 'Put on a light card';

  @override
  String get imageBgKeep => 'Keep';

  @override
  String get imageBgNotPlain =>
      'This picture\'s background is not uniform. Removing it may look untidy.';

  @override
  String get imageBgTransparent =>
      'This picture\'s background is already transparent.';

  @override
  String get imageBefore => 'Before';

  @override
  String get imageAfter => 'After';

  @override
  String get imageSquareHint =>
      'This part becomes the app icon and the browser icon.';

  @override
  String get imageAppIcon => 'App icon';

  @override
  String get imageFavicon => 'Browser icon';

  @override
  String get logoHeaderPreview =>
      'How it looks on the TV screen and in the app';

  @override
  String get previewPhaseBiasa => 'Normal';

  @override
  String get previewPhaseAzan => 'Azan';

  @override
  String get previewPhaseIqamah => 'Iqamah';

  @override
  String get previewPhaseSolat => 'Prayer';

  @override
  String get previewPhaseJumaat => 'Friday';

  @override
  String get previewPhaseNoData => 'No data';

  @override
  String get previewIntro =>
      'The musalla TV screen as it really is. Choose a state to see how it looks; this preview is read only and changes nothing on MAXCOM.';

  @override
  String get previewPhaseNeedsData =>
      'The state buttons need prayer data from MAXCOM.';

  @override
  String get previewLive => 'Real time';

  @override
  String previewClockFrom(String when) {
    return 'Screen clock starts $when';
  }

  @override
  String get previewReload => 'Reload';

  @override
  String get previewNoSession => 'Unlock again to see the preview.';

  @override
  String get previewTlsFailed =>
      'The preview could not connect safely. Try again.';

  @override
  String get previewLoadFailed =>
      'The preview could not be shown. Check the network connection, then try again.';

  @override
  String get previewTlsExpected => 'Expected certificate (SHA-256)';

  @override
  String get previewTlsPresented => 'Presented certificate (SHA-256)';

  @override
  String get posterPreviewButton => 'Preview on TV';

  @override
  String get posterPreviewTitle => 'Poster preview';

  @override
  String get posterPreviewHint =>
      'This is how the poster looks on the musalla TV. Nothing changes on the real TV.';

  @override
  String get posterPreviewNeedsImage => 'Choose the poster picture first.';

  @override
  String get logoHint =>
      'PNG or JPEG. A wide or square logo; a white background can be removed after choosing it.';

  @override
  String get logoNotImage => 'The logo must be a PNG or JPEG picture.';

  @override
  String get logoMissing =>
      'The logo picture was not found on MAXCOM. Choose it again.';

  @override
  String get settingsPrayerDataHint => 'Download from e-Solat or upload a CSV';

  @override
  String get settingsIslamicRow => 'Quran & tilawah audio';

  @override
  String get settingsIslamicHint =>
      'Quran text and tilawah audio for the TV screen';

  @override
  String get islamicIntro =>
      'Content stored on MAXCOM so the TV screen can show it without internet.';

  @override
  String get islamicQuranTitle => 'Quran text';

  @override
  String get islamicQuranPresent => 'Quran text is ready';

  @override
  String get islamicQuranAbsent => 'Quran text not downloaded yet';

  @override
  String islamicQuranDetail(int ayat, String version) {
    String _temp0 = intl.Intl.pluralLogic(
      ayat,
      locale: localeName,
      other: '$ayat verses, version $version',
      one: '1 verse, version $version',
    );
    return '$_temp0';
  }

  @override
  String islamicQuranCount(int ayat) {
    String _temp0 = intl.Intl.pluralLogic(
      ayat,
      locale: localeName,
      other: '$ayat verses',
      one: '1 verse',
    );
    return '$_temp0';
  }

  @override
  String get islamicQuranHint =>
      'Shown on the verse card and the Quran reader on the TV screen.';

  @override
  String get islamicAudioTitle => 'Recitation (audio)';

  @override
  String islamicReciter(String reciter) {
    return 'Reciter: $reciter';
  }

  @override
  String islamicSurahsStored(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n surahs stored',
      one: '1 surah stored',
    );
    return '$_temp0';
  }

  @override
  String get islamicNoSurahs => 'No surah stored yet';

  @override
  String islamicCacheUsage(int used, int max) {
    return '$used MB of $max MB used';
  }

  @override
  String get islamicSurahPick => 'Choose a surah';

  @override
  String get islamicSurahSearch => 'Search by surah name or number';

  @override
  String get islamicSurahStored => 'Stored';

  @override
  String get islamicBusy => 'Already downloading';

  @override
  String get islamicJobQuran => 'Downloading Quran text';

  @override
  String islamicJobSurah(String surah) {
    return 'Downloading surah $surah';
  }

  @override
  String get islamicJobDone => 'Done';

  @override
  String get islamicJobDoneQuran => 'The Quran text is now stored on MAXCOM.';

  @override
  String islamicJobDoneSurah(String surah) {
    return 'Surah $surah is now stored on MAXCOM.';
  }

  @override
  String get islamicJobFailed => 'Download failed';

  @override
  String get islamicReadOnly => 'Only an admin can download content.';

  @override
  String get prayerDataDaysAhead => 'days of prayer data ahead';

  @override
  String get prayerDataDaysUnknown => 'Not known yet';

  @override
  String prayerDataZone(String zone) {
    return 'Zone $zone';
  }

  @override
  String get prayerDataZoneUnknown => 'The prayer time zone is not known yet.';

  @override
  String get prayerDataLow =>
      'Data is running low. Download next year\'s data now.';

  @override
  String prayerDataNoYear(int year) {
    return 'There is no prayer time data for $year yet.';
  }

  @override
  String get prayerDataYearChoose => 'Choose the year';

  @override
  String prayerDataReplaceNote(int year) {
    return 'Existing data for $year will be replaced.';
  }

  @override
  String get prayerDataReplaceTitle => 'Replace existing data?';

  @override
  String get prayerDataReplaceAction => 'Replace';

  @override
  String get prayerDataPickFile => 'Choose a CSV file';

  @override
  String get prayerDataFileTooBig =>
      'The file is too large. The limit is 1 MB.';

  @override
  String get prayerDataFileUnreadable => 'The file could not be read.';

  @override
  String get statusPrayerDataNone =>
      'There is no prayer time data yet. Download or upload it now.';

  @override
  String get prayerDataUpdateTitle => 'Update data';

  @override
  String prayerDataYearLine(int year) {
    return 'Data for $year';
  }

  @override
  String fetchFromSource(String source) {
    return 'Download from $source into MAXCOM';
  }

  @override
  String refetchFromSource(String source) {
    return 'Download again from $source';
  }

  @override
  String get prayerDataFetchHint =>
      'MAXCOM downloads straight from JAKIM e-Solat. Needs internet at the musalla.';

  @override
  String get prayerDataUploadCsv => 'Upload CSV';

  @override
  String get prayerDataUploadHint =>
      'The yearly CSV file from the e-Solat site for this zone.';

  @override
  String get prayerDataPasteTitle => 'Paste CSV contents';

  @override
  String get prayerDataPasteHint =>
      'Open the e-Solat CSV file, copy all of it and paste it here.';

  @override
  String get prayerDataPasteLabel => 'CSV contents';

  @override
  String get prayerDataPasteEmpty => 'Paste the CSV contents first.';

  @override
  String get prayerDataWorkingFetch => 'Downloading from e-Solat';

  @override
  String get prayerDataWorkingUpload => 'Uploading';

  @override
  String get prayerDataResultTitle => 'Prayer data updated';

  @override
  String prayerDataResult(int n, int m) {
    return 'Added $n, replaced $m';
  }

  @override
  String get liveTitle => 'Live broadcast';

  @override
  String get liveStart => 'Go live';

  @override
  String get liveStop => 'Stop';

  @override
  String get liveStopConfirm => 'Stop the broadcast?';

  @override
  String get liveStopConfirmBody =>
      'The musalla TV and YouTube stop receiving this broadcast.';

  @override
  String get liveStopConfirmAction => 'Stop';

  @override
  String get liveStarting => 'Starting';

  @override
  String get liveStopping => 'Stopping';

  @override
  String get livePreparing => 'Getting the camera ready';

  @override
  String get liveKiosk => 'Musalla TV';

  @override
  String get liveKioskHint => 'Over the musalla Wi-Fi';

  @override
  String get liveYoutube => 'YouTube';

  @override
  String get liveYoutubeHint => 'The musalla\'s YouTube channel';

  @override
  String get liveRecording => 'Recording';

  @override
  String get liveRecordingOn => 'Recording';

  @override
  String get liveRecordingOff => 'Switched off';

  @override
  String get liveRecordingWithLive => 'Starts with the broadcast';

  @override
  String liveRecordingParts(int n, String size) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n parts, $size',
      one: '1 part, $size',
    );
    return '$_temp0';
  }

  @override
  String get liveReady => 'Ready';

  @override
  String get liveNotUsed => 'Not used';

  @override
  String get liveConnecting => 'Starting';

  @override
  String get liveOn => 'On air';

  @override
  String liveRetry(int n) {
    return 'Reconnecting in $n s';
  }

  @override
  String get liveDown => 'Lost';

  @override
  String get liveDuration => 'Duration';

  @override
  String get liveBitrate => 'Bitrate';

  @override
  String get liveFps => 'Frames per second';

  @override
  String get liveKuliahToday => 'Today';

  @override
  String get liveKuliahUpcoming => 'Upcoming';

  @override
  String get liveKuliahPick => 'Choose a lecture';

  @override
  String get liveKuliahChange => 'Change';

  @override
  String get liveNoKuliah => 'No lecture today';

  @override
  String get liveNoKuliahOption => 'No lecture';

  @override
  String get liveNoKuliahHint => 'A broadcast without a lecture title';

  @override
  String get liveFlip => 'Switch camera';

  @override
  String get liveMinimise => 'Hide settings';

  @override
  String get liveExpand => 'Show settings';

  @override
  String get liveMute => 'Mute the microphone';

  @override
  String get liveUnmute => 'Unmute the microphone';

  @override
  String get liveMuted => 'Microphone muted';

  @override
  String get liveWarnBattery => 'Battery low';

  @override
  String get liveWarnHot => 'Phone is hot';

  @override
  String get liveWarnScreen =>
      'Keep the screen on. Locking the screen stops the camera.';

  @override
  String get liveWarnStorage => 'Storage almost full';

  @override
  String get liveWarnNoInternet => 'No internet: YouTube is off';

  @override
  String get liveYoutubeNeedsSignIn => 'Sign in to YouTube first';

  @override
  String get liveYoutubeAskAdmin => 'Ask an admin to sign in to YouTube';

  @override
  String get liveEnded => 'Broadcast ended';

  @override
  String liveYoutubeShort(int got, int total) {
    String _temp0 = intl.Intl.pluralLogic(
      total,
      locale: localeName,
      other: 'YouTube received $got of $total minutes',
      one: 'YouTube received $got of 1 minute',
    );
    return '$_temp0';
  }

  @override
  String get liveSaveRecording => 'Save the recording';

  @override
  String get liveRecordingSaved => 'Recording saved in Movies/MAXCOM';

  @override
  String get liveWatch => 'Watch on YouTube';

  @override
  String get liveYoutubeAccount => 'The musalla\'s YouTube account';

  @override
  String get liveSignInHint =>
      'Connect the musalla\'s YouTube channel to MAXCOM once. After that every lecture can go to YouTube.';

  @override
  String get liveSignIn => 'Sign in to YouTube';

  @override
  String get liveSignInCode =>
      'Open google.com/device on your phone and enter this code';

  @override
  String get liveSignInOpen => 'Open google.com/device';

  @override
  String get liveSignInWaiting => 'Waiting for you to sign in';

  @override
  String get errcVideoBusy =>
      'Another video is being uploaded to MAXCOM. Try again shortly.';

  @override
  String get errcCameraStale => 'The camera settings changed. Try again.';

  @override
  String get errcCameraPasswordAgain => 'Type the camera password again.';

  @override
  String get liveSignInByAdmin => 'An admin is signing in to YouTube.';

  @override
  String liveSignedInAs(String channel) {
    return 'Connected to $channel';
  }

  @override
  String get liveSignOut => 'Sign out of YouTube';

  @override
  String get liveYoutubeConnected => 'YouTube connected';

  @override
  String liveYoutubeConnectedSnack(String channel) {
    return 'YouTube connected: $channel';
  }

  @override
  String get liveYoutubeAtSurauOnly =>
      'Sign in to YouTube or change the channel on the musalla Wi-Fi only.';

  @override
  String get liveYoutubeNotConnected => 'YouTube is not connected';

  @override
  String liveDestOn(String channel) {
    return 'YouTube: Yes, $channel';
  }

  @override
  String get liveDestOff => 'YouTube: No';

  @override
  String get liveDestSkip =>
      'YouTube is not selected: the broadcast goes to the musalla TV only.';

  @override
  String get liveDestNone => 'YouTube is not connected yet';

  @override
  String liveYoutubeUnknown(String channel) {
    return 'YouTube: cannot be checked right now (last seen: $channel)';
  }

  @override
  String get liveYoutubeUnknownNoLast => 'YouTube: cannot be checked right now';

  @override
  String get liveYoutubeAskTitle => 'YouTube cannot be used';

  @override
  String liveYoutubeAskBody(String reason) {
    return 'YouTube cannot be used right now: $reason. Start the broadcast to the musalla TV only?';
  }

  @override
  String get liveYoutubeWhyNoInternet => 'there is no internet';

  @override
  String get liveYoutubeWhyRevoked => 'it needs to be connected again';

  @override
  String get liveYoutubeWhyNeedsSignIn => 'it is not signed in';

  @override
  String get liveYoutubeWhyAskAdmin =>
      'it is not signed in, ask an admin to sign in';

  @override
  String get liveYoutubeWhyUnknownNoLast =>
      'the account cannot be checked right now';

  @override
  String liveYoutubeWhyUnknown(String channel) {
    return 'the account cannot be checked right now (last seen: $channel)';
  }

  @override
  String get tvLangArNeedsUpdate => 'Update MAXCOM to use Arabic';

  @override
  String get tvLangArAskTitle => 'Change the TV screen language to Arabic?';

  @override
  String get tvLangArAskBody =>
      'The Arabic Art theme suits a TV screen in Arabic best. You can change it back under TV screen language.';

  @override
  String get tvLangArAskYes => 'Yes';

  @override
  String get tvLangArAskNo => 'No';

  @override
  String get liveYoutubeAskYes => 'Yes';

  @override
  String get liveYoutubeChoiceFailed =>
      'The YouTube choice could not be saved. Try again.';

  @override
  String get liveYoutubeRevoked => 'YouTube needs to be connected again';

  @override
  String get liveDestOnPlain => 'YouTube: Yes';

  @override
  String get liveDestLink => 'Connect';

  @override
  String get liveDestLive2 => 'To the musalla TV and YouTube';

  @override
  String get liveDestLive1 => 'To the musalla TV only';

  @override
  String get liveDestRec => 'Recording: Yes';

  @override
  String get liveDestRecOff => 'Recording: No';

  @override
  String get liveDestShortKiosk => 'Screen';

  @override
  String get liveDestShortYoutube => 'YouTube';

  @override
  String get liveDestShortRecording => 'Record';

  @override
  String get liveDestSheetTitle => 'Broadcast destinations';

  @override
  String get liveDestTapHint => 'Tap for details.';

  @override
  String get liveSignInOpenGoogle => 'Open the Google page';

  @override
  String liveSignInWaitingMin(int minutes) {
    return 'Waiting for approval… (expires in $minutes min)';
  }

  @override
  String get liveSignInDenied => 'Sign-in was cancelled';

  @override
  String get liveSignInExpired => 'The code has expired. Try again.';

  @override
  String get liveSignInRevoked =>
      'YouTube access was withdrawn or has expired. Please sign in again.';

  @override
  String get liveSignOutChange => 'Change channel / Sign out';

  @override
  String get liveSignOutConfirmTitle => 'Change channel or sign out?';

  @override
  String get liveSignOutConfirmBody =>
      'The next live broadcast will not reach YouTube until someone signs in again.';

  @override
  String get liveSignOutConfirmAction => 'Sign out';

  @override
  String liveSettingsSummaryConnected(String channel, String camera) {
    return 'YouTube connected: $channel. External camera $camera';
  }

  @override
  String get liveRecordingsPending => 'Recordings not saved yet';

  @override
  String liveRecordingsPendingBody(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n parts from the last broadcast are still on this device.',
      one: '1 part from the last broadcast is still on this device.',
    );
    return '$_temp0';
  }

  @override
  String get liveBoxUnreachable =>
      'MAXCOM cannot be reached. The broadcast to the musalla TV cannot start.';

  @override
  String get liveMediaPortsBlocked =>
      'The media ports are blocked by the MAXCOM computer\'s firewall. Video does not reach the musalla TV or YouTube. Run the installation as administrator.';

  @override
  String get liveNoVideo =>
      'No video has reached MAXCOM yet. Check that the phone and the MAXCOM computer are on the same Wi-Fi network.';

  @override
  String liveBusy(String device) {
    return 'A broadcast is running from $device';
  }

  @override
  String get appLockTitle => 'App lock';

  @override
  String get appLockOffLine => 'App lock is off';

  @override
  String get appLockOffHint =>
      'Anyone holding this device can open MAXCOM. An admin can turn the lock on in Configuration.';

  @override
  String get appLockEnrolHint =>
      'The app lock is turned off by the admin. This device opens MAXCOM without a PIN.';

  @override
  String get appLockOnTitle => 'Turn on the app lock?';

  @override
  String get appLockOnBody => 'Every user will be asked to set a PIN.';

  @override
  String get appLockOnConfirm => 'Turn on';

  @override
  String get appLockStatusOn => 'On';

  @override
  String get appLockStatusOff => 'Off';

  @override
  String get enrolDoneHintNoLock =>
      'Next time, open this app and it opens straight away, without a PIN.';

  @override
  String get unlockAuto => 'Unlocking';

  @override
  String get unlockAutoUnreachable => 'Cannot reach MAXCOM';

  @override
  String get unlockPinMissing => 'PIN required';

  @override
  String get unlockPinRequiredByAdmin =>
      'The admin turned on the app lock. Choose 6 new digits.';

  @override
  String get auditKeyAppLock => 'App lock';

  @override
  String get syncSynced => 'Synced';

  @override
  String syncSyncedAt(String time) {
    return 'Synced $time';
  }

  @override
  String syncPending(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n changes waiting',
      one: '1 change waiting',
    );
    return '$_temp0';
  }

  @override
  String syncPendingShort(int n) {
    return '$n waiting';
  }

  @override
  String get syncWakingShort => 'Connecting...';

  @override
  String get syncOffline => 'Offline, will sync later';

  @override
  String get syncOfflineShort => 'Offline';

  @override
  String get syncWaking => 'Connecting to the cloud...';

  @override
  String get syncRunning => 'Syncing';

  @override
  String get syncViaCloud => 'Through the cloud';

  @override
  String get syncViaBox => 'Through MAXCOM at the musalla';

  @override
  String syncConflicts(int n) {
    return 'Conflicts: $n';
  }

  @override
  String get linkCloudConnected => 'MAXCOM cloud: connected';

  @override
  String get linkCloudConnecting => 'MAXCOM cloud: connecting';

  @override
  String get linkCloudSyncing => 'MAXCOM cloud: sending changes';

  @override
  String get linkCloudDisconnected => 'MAXCOM cloud: not connected';

  @override
  String get linkBoxConnected => 'MAXCOM at the musalla: connected';

  @override
  String get linkBoxConnecting => 'MAXCOM at the musalla: connecting';

  @override
  String get linkBoxSyncing => 'MAXCOM at the musalla: sending changes';

  @override
  String get linkBoxDisconnected => 'MAXCOM at the musalla: cannot be reached';

  @override
  String get syncNow => 'Sync now';

  @override
  String get syncSheetTitle => 'Sync';

  @override
  String get syncConnection => 'Connection';

  @override
  String get syncNoConnection => 'No connection';

  @override
  String get syncLastSync => 'Last synced';

  @override
  String get syncNever => 'Never';

  @override
  String get syncWaitingLabel => 'Changes waiting';

  @override
  String get syncErrorLabel => 'Error';

  @override
  String get syncErrUnreachable =>
      'Neither MAXCOM nor the cloud can be reached';

  @override
  String get syncCloudUnreachable => 'The cloud cannot be reached';

  @override
  String get syncErrNeedsUnlock => 'Unlock again to sync';

  @override
  String get syncErrFailed => 'Sync did not succeed. It will try again.';

  @override
  String get syncDeviceRevoked => 'This device has been revoked';

  @override
  String get syncDeviceRevokedHint =>
      'An admin revoked this device. The local copy was erased. Enrol again with a new QR code from the admin.';

  @override
  String get syncSeeConflicts => 'See conflicts';

  @override
  String get syncOfflineHelp =>
      'Your changes are kept on this device and sent when there is a connection.';

  @override
  String get conflictsTitle => 'Conflicts';

  @override
  String get conflictsIntro =>
      'The changes below were not used. Use your version again, or discard it.';

  @override
  String conflictMine(String time) {
    return 'Your change at $time';
  }

  @override
  String conflictWinner(String name, String time) {
    return 'Kept: $name at $time';
  }

  @override
  String get conflictSomeoneElse => 'Another user';

  @override
  String get conflictRefusedForbidden => 'Refused: no permission';

  @override
  String get conflictRefusedLiveOnly => 'Refused: needs a connection';

  @override
  String get conflictRefusedTooLarge => 'Refused: file too large';

  @override
  String get conflictRefusedInvalid => 'Refused: invalid data';

  @override
  String get conflictRefusedOther => 'Refused by the server';

  @override
  String get conflictReapply => 'Use my version again';

  @override
  String get conflictDiscard => 'Discard';

  @override
  String get conflictReapplied => 'Your version was sent again';

  @override
  String get conflictDeleted => 'You deleted this item';

  @override
  String get conflictEntitySettings => 'Configuration';

  @override
  String get conflictEntityUser => 'User';

  @override
  String get conflictEntityAsset => 'Picture';

  @override
  String get conflictEntityDevice => 'Device';

  @override
  String get conflictsEmpty => 'No conflicts';

  @override
  String get conflictsEmptyHint => 'All your changes were accepted.';

  @override
  String get liveOnlyTitle => 'Needs a connection';

  @override
  String liveOnlyBody(String action) {
    return 'This action needs a connection to MAXCOM at the musalla or the cloud: $action. Try again when there is a network.';
  }

  @override
  String get liveOnlyNeedsConnection =>
      'Needs a connection to MAXCOM or the cloud';

  @override
  String get liveOnlyOk => 'Understood';

  @override
  String get assetTooLarge =>
      'The picture is too large. Choose a smaller picture.';

  @override
  String get syncSettingsTitle => 'Cloud sync';

  @override
  String get syncSettingsEnabled => 'Turn on cloud sync';

  @override
  String get syncSettingsUrl => 'Cloud address';

  @override
  String get syncSettingsUrlHint => 'Example: https://api.surau.my';

  @override
  String get syncSettingsUrlHttps =>
      'The cloud address must start with https://';

  @override
  String get syncSettingsStatus => 'Status';

  @override
  String get syncSettingsLinked => 'Linked to the cloud';

  @override
  String get syncYes => 'Yes';

  @override
  String get syncNo => 'No';

  @override
  String get syncSettingsLastPush => 'Last sent';

  @override
  String get syncSettingsLastPull => 'Last received';

  @override
  String get syncSettingsNone => 'None';

  @override
  String get syncSettingsStatusUnavailable =>
      'The sync status cannot be read now.';

  @override
  String get syncSettingsHelp =>
      'MAXCOM at the musalla sends changes to the cloud when there is internet, and checks the cloud for changes every two minutes. Changes made from home reach the musalla screen within a few minutes.';

  @override
  String get syncSettingsLinkNote =>
      'The link is made by the system admin on MAXCOM.';

  @override
  String get syncSettingsRunDone => 'Sync finished';

  @override
  String get devicesEnrolNew => 'Enrol a new device';

  @override
  String get devicesEnrolPick => 'Who is this device for?';

  @override
  String get devicesEnrolViaCloud =>
      'You are outside the musalla network. A QR code can only be made on the musalla Wi-Fi.';

  @override
  String get navUpload => 'YouTube upload';

  @override
  String get uploadTitle => 'YouTube upload';

  @override
  String get uploadIntro =>
      'Lecture recordings from this device go straight to the musalla\'s YouTube channel, and resume automatically after a break.';

  @override
  String uploadQuotaLine(int n, int limit) {
    return 'Uploads today: $n of $limit';
  }

  @override
  String uploadPart(int i, int n, int pct) {
    return 'Part $i of $n: $pct%';
  }

  @override
  String uploadPartName(int i, int n) {
    return 'Part $i of $n';
  }

  @override
  String uploadWhole(int pct) {
    return 'Full recording: $pct%';
  }

  @override
  String get uploadWholeName => 'Full recording';

  @override
  String get uploadWaitWifi => 'Waiting for Wi-Fi';

  @override
  String get uploadWaitNetwork => 'Waiting for a network';

  @override
  String uploadQuota(String time) {
    return 'Today\'s YouTube upload limit has been reached. Try again after $time';
  }

  @override
  String uploadQuotaShort(String time) {
    return 'Quota limit: try again after $time';
  }

  @override
  String get uploadQueued => 'Queued';

  @override
  String get uploadJoining => 'Joining the recording';

  @override
  String get uploadBeginning => 'Preparing the upload';

  @override
  String get uploadPaused => 'Paused';

  @override
  String get uploadFailed => 'Upload stopped';

  @override
  String get uploadDone => 'Done';

  @override
  String get uploadWatch => 'Watch on YouTube';

  @override
  String get uploadPause => 'Pause';

  @override
  String get uploadResume => 'Resume';

  @override
  String get uploadRetry => 'Try again';

  @override
  String get uploadAllowMobile => 'Use mobile data';

  @override
  String uploadFileSize(int mb) {
    return 'This file is $mb MB';
  }

  @override
  String get uploadRemove => 'Remove from the list';

  @override
  String uploadDeleteOn(String date) {
    return 'Will be deleted from this device on $date';
  }

  @override
  String get uploadDeleted => 'Deleted from this device';

  @override
  String liveCleanupAfterDays(int days) {
    String _temp0 = intl.Intl.pluralLogic(
      days,
      locale: localeName,
      other:
          'The recording will be deleted after $days days because YouTube has received the whole broadcast',
      one: 'The recording will be deleted after 1 day because YouTube has received the whole broadcast',
    );
    return '$_temp0';
  }

  @override
  String get liveCleanupNow =>
      'The recording will be deleted as soon as YouTube confirms the whole broadcast';

  @override
  String get uploadRemoveConfirm =>
      'The recording stays on the device. Remove this task?';

  @override
  String get uploadRemoveAction => 'Remove';

  @override
  String get uploadKeepOpenWeb =>
      'Keep MAXCOM open while uploading (Safari limit).';

  @override
  String get uploadBackgroundAndroid => 'The upload runs in the background.';

  @override
  String get uploadReplaceLive => 'Replace the broken broadcast';

  @override
  String get uploadKeepBoth => 'Keep both';

  @override
  String get uploadReplaceNote =>
      'The original broadcast will be made private once the upload finishes';

  @override
  String get uploadReplaceAsk => 'The YouTube broadcast was not complete';

  @override
  String get uploadReplaceAskBody =>
      'The full recording is uploaded as a new video. The broken broadcast can be made private afterwards, or kept as well.';

  @override
  String get uploadFromSummary => 'Upload the full recording to YouTube';

  @override
  String get uploadFromSummaryHint =>
      'YouTube did not receive all of this broadcast. The recording on this device can be sent now.';

  @override
  String get uploadJoinFailed => 'The recording files were uploaded one by one';

  @override
  String get uploadNoKuliah => 'Broadcast without a lecture';

  @override
  String get uploadEmpty => 'No uploads';

  @override
  String get uploadEmptyHint =>
      'If the YouTube broadcast broke off or there was no internet, the lecture recording can be sent from here after the broadcast ends.';

  @override
  String get liveCloudUnreachable => 'YouTube: the cloud cannot be reached';

  @override
  String get uploadErrorNoCloud =>
      'The cloud cannot be reached. The upload starts automatically once it can.';

  @override
  String get uploadErrorNoBox =>
      'The upload starts automatically when the phone is on the musalla Wi-Fi.';

  @override
  String get uploadErrorUnlock =>
      'Open MAXCOM and unlock it to continue the upload.';

  @override
  String get uploadErrorReauth =>
      'The musalla\'s YouTube sign-in must be renewed by an admin.';

  @override
  String get uploadErrorOther =>
      'The upload stopped. Tap Try again to continue.';

  @override
  String get uploadKeepBothNote =>
      'The original broadcast stays on YouTube next to the new video';

  @override
  String get uploadSending => 'Uploading';

  @override
  String settingsCharMeter(int n, int max) {
    return 'Characters: $n / $max';
  }

  @override
  String get settingsTitleTooLong => 'too long for YouTube, it will be cut';

  @override
  String get settingsTapToAdd => 'Tap to add:';

  @override
  String get settingsTemplatePreview => 'Preview, tonight\'s lecture';

  @override
  String settingsUnknownPlaceholder(String list) {
    return 'Unknown placeholder: $list';
  }

  @override
  String get settingsPresetHelp => 'Choose one or write your own.';

  @override
  String get settingsTestConnection => 'Test connection';

  @override
  String get settingsTestChecking => 'Checking...';

  @override
  String settingsTestOk(int ms) {
    return 'Success: $ms ms';
  }

  @override
  String get settingsTestBlocked => 'This address is not allowed';

  @override
  String get settingsTestTimeout => 'No answer within 5 seconds';

  @override
  String get settingsTestBadUrl => 'The address is not valid';

  @override
  String settingsTestStatus(int status) {
    return 'Failed, status $status';
  }

  @override
  String get settingsTestError => 'Cannot check right now';

  @override
  String get settingsLanjutan => 'Advanced';

  @override
  String get settingsLanjutanDimmed => 'Not used when Phone direct is chosen';

  @override
  String get settingsReencodeUnsupported =>
      'Re-encode is not supported on this MAXCOM. Use Copy as is.';

  @override
  String get settingsComingSoon => 'Available in a future release';

  @override
  String get settingsHexLabel => 'Colour code (hex)';

  @override
  String get settingsHexHelp => 'Example: #F6E7B8';

  @override
  String get settingsColourAutoHelp =>
      'Auto: MAXCOM picks white or dark by the brightness of each background.';

  @override
  String get settingsColourFixedHelp =>
      'This colour is used on every background.';

  @override
  String get settingsColourPreview => 'Preview over a background';

  @override
  String get swatchAuto => 'Auto';

  @override
  String get swatchWhite => 'White';

  @override
  String get swatchCream => 'Cream';

  @override
  String get swatchGold => 'Gold';

  @override
  String get swatchGreen => 'Green';

  @override
  String get swatchBlack => 'Black';

  @override
  String get swatchOther => 'Other';

  @override
  String get settingsAudioNone => 'No file';

  @override
  String get settingsAudioNoneHint => 'The first azan is not played';

  @override
  String settingsAudioItem(int n) {
    return 'Audio file $n';
  }

  @override
  String get settingsAudioUpload => 'Upload audio';

  @override
  String get settingsAudioUploading => 'Uploading...';

  @override
  String get settingsAudioUploaded => 'Audio uploaded';

  @override
  String get settingsAudioWebOnly =>
      'Upload MP3 files through MAXCOM in a browser.';

  @override
  String get settingsAudioUnavailable =>
      'The audio list cannot be read right now.';

  @override
  String get settingsAudioNotMp3 => 'The file must be an MP3, at most 20 MB.';

  @override
  String get settingsSurahSearch => 'Search surah';

  @override
  String settingsAyatCount(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n verses',
      one: '1 verse',
    );
    return '$_temp0';
  }

  @override
  String settingsAyatHelp(String name, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$name has $n verses. At most 3 verses at once.',
      one: '$name has 1 verse. At most 3 verses at once.',
    );
    return '$_temp0';
  }

  @override
  String get settingsAyatCountLabel => 'Number of verses';

  @override
  String settingsAyatSurahEnds(int n) {
    return 'This surah ends at verse $n.';
  }

  @override
  String settingsAyatTv(String name, int n, int a, int b) {
    return 'Shown on the TV: Surah $name ($n): verses $a to $b';
  }

  @override
  String settingsAyatTvOne(String name, int n, int a) {
    return 'Shown on the TV: Surah $name ($n): verse $a';
  }

  @override
  String settingsAyatTypeHint(int n) {
    return 'Type the verse number (1 to $n)';
  }

  @override
  String settingsAyatTypeError(int n) {
    return 'Enter a number between 1 and $n';
  }

  @override
  String get settingsAyatOldRange => 'The old range was shortened to 3 verses.';

  @override
  String settingsHijriMonthN(int n) {
    return 'Month $n';
  }

  @override
  String get settingsReciterFolder => 'EveryAyah folder name';

  @override
  String get settingsReciterFolderHelp =>
      'For example Muhammad_Ayyoub_128kbps. Check it with Test connection before saving.';

  @override
  String get settingsPickerNoMatch => 'No match';

  @override
  String get settingsSearchHint => 'Search settings, for example: azan';

  @override
  String settingsWhyGroup(String name) {
    return 'Group: $name';
  }

  @override
  String settingsWhyField(String name) {
    return 'Field: $name';
  }

  @override
  String settingsWhyChoice(String name) {
    return 'Choice: $name';
  }

  @override
  String settingsWhyKeyword(String name) {
    return 'Keyword: $name';
  }

  @override
  String settingsSearchFound(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n settings match. Matching groups open automatically.',
      one: '1 setting matches. Matching groups open automatically.',
    );
    return '$_temp0';
  }

  @override
  String settingsGroupCount(int n, int on) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n features, $on on',
      one: '1 feature, $on on',
    );
    return '$_temp0';
  }

  @override
  String settingsGroupMatches(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n matches',
      one: '1 match',
    );
    return '$_temp0';
  }

  @override
  String get settingsLanjutanSubtitle =>
      'MAXCOM system settings, hidden from the musalla admin';

  @override
  String get settingsNoResults => 'No results';

  @override
  String settingsNoResultsBody(String q) {
    return 'No setting matches \"$q\". Try another word, for example azan, iqamah, colour or YouTube.';
  }

  @override
  String get settingsClearSearch => 'Clear search';

  @override
  String get settingsSavedShort => 'Saved';

  @override
  String get settingsOrderRow => 'Order of cards on the TV screen';

  @override
  String settingsOrderRowHint(int n) {
    return 'Drag to change the order of the cards ($n).';
  }

  @override
  String get settingsOrderIntro =>
      'Drag a card to change its turn on the TV screen. Cards that are off are skipped.';

  @override
  String settingsOrderSeconds(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n seconds',
      one: '1 second',
    );
    return '$_temp0';
  }

  @override
  String get settingsOrderOff => 'off';

  @override
  String get settingsOrderVideoLength => 'As long as the video';

  @override
  String get settingsOrderUp => 'Move up';

  @override
  String get settingsOrderDown => 'Move down';

  @override
  String get settingsOrderSaved => 'Order saved';

  @override
  String get settingsOrderRestore => 'Restore the original order';

  @override
  String get settingsOrderRestored => 'Original order restored';

  @override
  String get settingsDeviceLockSection => 'This device';

  @override
  String get settingsDeviceLockTitle => 'Lock on this device';

  @override
  String get settingsDeviceLockBody =>
      'It cannot be switched off. A MAXCOM Administrator account can change system settings, so a PIN or fingerprint is always needed when MAXCOM opens on this device. Other users are not affected.';

  @override
  String get syncSettingsUrlFixed => 'Set when MAXCOM is linked to the cloud';

  @override
  String get enrolTtlLabel => 'Code valid for';

  @override
  String get enrolTtlHelp =>
      '10 minutes is the default. Choose longer if the device is not at hand yet, for example when sending it to a committee member who has not arrived.';

  @override
  String enrolTtlMinutes(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n minutes',
      one: '1 minute',
    );
    return '$_temp0';
  }

  @override
  String get startNotJoined => 'This phone has not joined any musalla yet';

  @override
  String get startSetupHint =>
      'If this MAXCOM is new, scan the setup QR on the TV screen.';

  @override
  String get startJoinHint =>
      'If you were invited, scan the QR that the admin shows you.';

  @override
  String get scanButton => 'Scan QR code';

  @override
  String get scanUnknown => 'QR code not recognised';

  @override
  String get setupFoundTitle => 'MAXCOM found';

  @override
  String get setupFoundHint =>
      'This MAXCOM is not set up yet. The first phone to set it up becomes the admin of the musalla.';

  @override
  String get setupNotSetUp => 'Not set up yet';

  @override
  String get setupSurauName => 'Musalla name';

  @override
  String get setupYourName => 'Your name';

  @override
  String get setupYourNameHint => 'Example: Haji Ali';

  @override
  String get setupPhoneName => 'Name of this phone';

  @override
  String get setupBoxName => 'Name of this MAXCOM';

  @override
  String get setupBoxNameHint => 'Example: MAXCOM Main Hall';

  @override
  String get setupFieldRequired => 'This field is required';

  @override
  String get setupConfirmTitle => 'Check before setting up';

  @override
  String get setupConfirmHint =>
      'Make sure the musalla name is right. You can change it in Configuration later.';

  @override
  String get setupFingerprintHint =>
      'Must match the fingerprint under the QR on the TV screen';

  @override
  String get setupFingerprintLabel => 'Fingerprint';

  @override
  String get setupIdLabel => 'MAXCOM ID';

  @override
  String get setupOnlyFirst =>
      'Only the first phone can set this MAXCOM up. Others join with a code from the admin.';

  @override
  String get setupSubmit => 'Set up MAXCOM';

  @override
  String get setupAlreadyDone => 'This musalla is already set up';

  @override
  String get setupMismatch =>
      'The fingerprint does not match. Make sure you scanned the right MAXCOM screen';

  @override
  String get setupCodeInvalid =>
      'The QR has expired or was already used. Scan the new one on the TV screen.';

  @override
  String get setupExpired =>
      'The QR has expired. Scan the new one on the TV screen.';

  @override
  String setupRetryAfter(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: 'Too many attempts. Try again in $minutes minutes.',
      one: 'Too many attempts. Try again in 1 minute.',
    );
    return '$_temp0';
  }

  @override
  String get recoveryCodeTitle => 'Your recovery code';

  @override
  String get recoveryCodeOnce => 'This code is shown only once';

  @override
  String get recoveryCodePaper =>
      'Write this code on paper and keep it somewhere safe.';

  @override
  String get recoveryCodeWhy =>
      'If every admin loses their phone, this code lets a new admin be set.';

  @override
  String get recoveryCodeNoShare =>
      'Do not send it on WhatsApp and do not take a screenshot.';

  @override
  String get recoveryCodeNoShotWeb =>
      'This screen cannot block screenshots. Do not photograph it.';

  @override
  String get recoveryCodeWritten => 'I have written this code on paper';

  @override
  String setupDoneTitle(String surau) {
    return '$surau is ready';
  }

  @override
  String get setupDoneHint => 'Next steps';

  @override
  String get setupNextEnrol => 'Enrol another committee member\'s phone';

  @override
  String get setupNextPair => 'Pair another TV screen';

  @override
  String get setupNextLink => 'Link to the MAXCOM cloud';

  @override
  String get setupToDashboard => 'Go to the dashboard';

  @override
  String get probeOk => 'Connection to MAXCOM works';

  @override
  String get recoveryFoundTitle => 'MAXCOM is in recovery mode';

  @override
  String get recoveryFoundHint =>
      'This MAXCOM has no admin who can sign in. Enter the recovery code written on paper.';

  @override
  String get recoveryLinkedHint =>
      'This MAXCOM is linked to the cloud. The MAXCOM Administrator will also be able to approve a new admin from the cloud (coming).';

  @override
  String get recoveryCodeField => 'Recovery code';

  @override
  String get recoveryCodeFieldHint =>
      '16 characters, for example ABCD-EFGH-JKLM-NPQR';

  @override
  String get recoveryCodeShort => 'The recovery code has 16 characters';

  @override
  String get recoveryBadCode =>
      'The recovery code is wrong. The QR on the TV must be scanned again';

  @override
  String get recoveryNotInRecovery => 'This MAXCOM already has an active admin';

  @override
  String get recoverySubmit => 'Recover as admin';

  @override
  String get recoveryDoneTitle => 'You are the admin of the musalla';

  @override
  String joinTitle(String surau) {
    return 'Join $surau?';
  }

  @override
  String joinGreeting(String name) {
    return 'Assalamualaikum, $name';
  }

  @override
  String joinInvitedBy(String name) {
    return 'Invited by $name';
  }

  @override
  String joinValidUntil(String time) {
    return 'Invitation valid until $time';
  }

  @override
  String get joinBoxFingerprintHint =>
      'Compare with the fingerprint on the screen of the admin who gave you the code';

  @override
  String get joinYes => 'Yes, join this musalla';

  @override
  String get joinNo => 'This is not my musalla';

  @override
  String get errCodeExpired => 'The code has expired';

  @override
  String errCodeExpiredBody(String time) {
    return 'This code expired at $time. Ask the admin for a new one.';
  }

  @override
  String get errScanAnother => 'Scan another code';

  @override
  String get errCodeUsed => 'The code was already used';

  @override
  String get errCodeUsedBody =>
      'This code was already used. If it was not you, tell the admin.';

  @override
  String get errOtherSurau => 'This phone has already joined another musalla';

  @override
  String errOtherSurauBody(String surau) {
    return 'This phone is already enrolled with $surau. Leave it first.';
  }

  @override
  String errLeaveFirst(String surau) {
    return 'Leave $surau';
  }

  @override
  String get errCodeMayExpire =>
      'The new code may expire while you leave. Ask for a new code if needed.';

  @override
  String get errUnreachableTitle => 'Cannot reach MAXCOM';

  @override
  String get errUnreachableBody =>
      'The phone cannot reach this MAXCOM. Try these steps.';

  @override
  String get errTryFirst1 =>
      'Make sure the phone is on the main musalla Wi-Fi, not the guest Wi-Fi.';

  @override
  String get errTryFirst2 =>
      'Make sure the MAXCOM TV screen is on and showing the code.';

  @override
  String get errTryFirst3 =>
      'Turn mobile data off for a moment, then try again.';

  @override
  String get errRelaySoon => 'Joining through the MAXCOM cloud: coming soon';

  @override
  String get errNoCloud =>
      'This musalla is not linked to the MAXCOM cloud yet, so joining works only on the musalla Wi-Fi.';

  @override
  String get errRetry => 'Try again';

  @override
  String get errMismatch =>
      'The fingerprint does not match. Make sure you scanned the right MAXCOM screen';

  @override
  String devicesBoxRow(String id) {
    return 'MAXCOM · $id';
  }

  @override
  String get devicesBoxRowHint =>
      'The main screen at the musalla. It is always there and cannot be deleted.';

  @override
  String get devicesAwayBanner =>
      'You are away from the musalla network. Changes reach MAXCOM at the next sync.';

  @override
  String get devicesNeedLan => 'Needs the musalla network';

  @override
  String get devicesNeedLanBody =>
      'Pairing a TV screen must be done on the musalla Wi-Fi. Connect to it first.';

  @override
  String devicesPairedMirrors(String screen, String box) {
    return 'Screen $screen is paired. It now mirrors $box.';
  }

  @override
  String get leaveTitle => 'Leave the musalla';

  @override
  String leaveBody(String surau) {
    return 'This phone will be removed from $surau. The key and data on this phone are deleted. You need a new QR code to join again.';
  }

  @override
  String leaveUnsynced(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n changes not synced yet',
      one: '1 change not synced yet',
    );
    return '$_temp0';
  }

  @override
  String get leaveSyncFirst => 'Sync now';

  @override
  String get leaveConfirm => 'Leave';

  @override
  String get leaveLastAdminTitle => 'This phone is the only admin device';

  @override
  String get leaveLastAdminBody =>
      'Enrol another admin device first, so the musalla is not left without an admin.';

  @override
  String get leaveEnrolOther => 'Enrol another admin device';

  @override
  String get leaveOfflineBody =>
      'MAXCOM cannot be reached. This device stays active on MAXCOM until an admin revokes it.';

  @override
  String get leaveForgetOnly => 'Only forget this device';

  @override
  String get leftTitle => 'You have left';

  @override
  String leftBody(String surau) {
    return 'This phone no longer belongs to $surau.';
  }

  @override
  String get leftJoinOther => 'Join another musalla';

  @override
  String get scanEntry => 'Scan QR code';

  @override
  String get scanEntryHint => 'For a setup, recovery or enrolment code';

  @override
  String get netCheckEntry => 'Network check';

  @override
  String get netCheckTitle => 'Network check';

  @override
  String get netBoxReachable => 'MAXCOM can be reached';

  @override
  String get netBoxDown => 'MAXCOM cannot be reached';

  @override
  String get netCloudReachable => 'The MAXCOM cloud can be reached';

  @override
  String get netCloudDown => 'The MAXCOM cloud cannot be reached';

  @override
  String get netCloudNone => 'Not linked to the cloud';

  @override
  String get netWayChecking => 'Checking the connection to the MAXCOM cloud';

  @override
  String get netWayDirect => 'This device can reach the MAXCOM cloud directly';

  @override
  String get netWayBox =>
      'This device reaches the MAXCOM cloud through the Box';

  @override
  String get netWayNone => 'This device cannot reach the MAXCOM cloud directly';

  @override
  String get netWayUntested =>
      'This account cannot test the connection through the Box';

  @override
  String netLastSync(String when) {
    return 'Synced $when';
  }

  @override
  String get netNeverSynced => 'Never synced';

  @override
  String get rotateRecoveryTitle => 'New recovery code';

  @override
  String get rotateRecoveryBody =>
      'The old code stops working at once. The new code is shown only once.';

  @override
  String get rotateRecoveryConfirm => 'Make a new code';

  @override
  String codeUsedAt(String time) {
    return 'Used at $time';
  }

  @override
  String codeReuseAttempts(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Tried to use $n times',
      one: 'Tried to use once',
    );
    return '$_temp0';
  }

  @override
  String enrolQrFingerprint(String fp) {
    return 'MAXCOM fingerprint: $fp';
  }

  @override
  String get setupNotConfirmed =>
      'The reply from MAXCOM did not arrive. The setup may already be done. Tap Try again to send the same request.';

  @override
  String get recoveryNotConfirmed =>
      'The reply from MAXCOM did not arrive. The recovery may already be done. Tap Try again to send the same request.';

  @override
  String get usersNoRecoveryWarning =>
      'This MAXCOM has no recovery code yet. If every admin phone is lost there is no way back in. Tap New recovery code and keep the code somewhere safe.';

  @override
  String get fingerprintCompare =>
      'Make sure this code matches the code on the TV screen';

  @override
  String get fingerprintSame => 'Same, continue';

  @override
  String get fingerprintDifferent => 'Not the same, cancel';

  @override
  String get scanOnlyTvQr =>
      'Scan only the QR on the MAXCOM TV screen. Do not scan a QR from paper, a picture or a message.';

  @override
  String get probeAskTitle => 'Send a connection test?';

  @override
  String probeAskBody(String host) {
    return 'This phone will contact $host. Continue only if this address is your MAXCOM.';
  }

  @override
  String get probeAskConfirm => 'Yes, send the test';

  @override
  String get recoveryBoxLocked => 'This MAXCOM has been suspended';

  @override
  String get recoveryBoxLockedBody =>
      'Recovery cannot be done now. Please contact your MAXCOM installer.';

  @override
  String get hadisReorderNeedsConnection =>
      'Reordering needs a connection to MAXCOM';

  @override
  String get hadisTitle => 'Hadith';

  @override
  String get hadisListIntro =>
      'The hadith shown on the TV\'s hadith card. All are saved on MAXCOM, so the TV keeps showing them even with no internet.';

  @override
  String get hadisNetOnlineTitle => 'MAXCOM is online.';

  @override
  String get hadisNetOnlineBody => 'HadeethEnc is searched through MAXCOM.';

  @override
  String get hadisNetOfflineTitle => 'MAXCOM has no internet.';

  @override
  String get hadisNetOfflineBody =>
      'The saved hadith are still shown on the TV.';

  @override
  String get hadisStatSaved => 'saved on MAXCOM';

  @override
  String get hadisStatShown => 'on the TV';

  @override
  String get hadisStatProvider => 'from HadeethEnc';

  @override
  String get hadisFind => 'Find hadith';

  @override
  String get hadisAddOwn => 'Add your own';

  @override
  String get hadisFindNeedsInternet =>
      'Finding hadith needs internet through MAXCOM. Adding your own still works.';

  @override
  String get hadisOrderTitle => 'Order on the TV';

  @override
  String get hadisOrderHintSwitch => 'Switch: show or hide. Bin: remove';

  @override
  String get hadisOrderHintSort => 'Arrows: reorder. Bin: remove';

  @override
  String get hadisFilterAll => 'All';

  @override
  String get hadisFilterOwn => 'Own list';

  @override
  String get hadisFilterProvider => 'HadeethEnc';

  @override
  String get hadisSort => 'Sort';

  @override
  String get hadisSortDone => 'Done';

  @override
  String get hadisNoneFiltered => 'No hadith in this filter.';

  @override
  String get hadisNoneSaved =>
      'No hadith saved yet. Press Find hadith or Add your own.';

  @override
  String get hadisListHelp =>
      'This order is the rotation order on the TV when the source is Both. The source and rotation settings are in Configuration, Hadith. The switch hides a hadith from the TV but keeps it saved; Remove deletes it from the MAXCOM list.';

  @override
  String hadisNearFull(int n, int max) {
    return 'Almost full ($n/$max)';
  }

  @override
  String get hadisTagLong => 'Long for TV';

  @override
  String get hadisTagShort => 'Short';

  @override
  String get hadisTagMedium => 'Medium';

  @override
  String get hadisTagUpdated => 'Text updated';

  @override
  String get hadisTagHidden => 'Off';

  @override
  String get hadisTagGradeBlocked => 'Hidden: the new grade is not allowed';

  @override
  String get hadisTagUnstated => 'Source not stated';

  @override
  String get hadisTagPending => 'Waiting for connection';

  @override
  String get hadisGradeBlocked => 'Grade not allowed';

  @override
  String get hadisGradeUnknown => 'Unknown grade';

  @override
  String get hadisShowOnTv => 'Show on the TV';

  @override
  String get hadisRemoveTip => 'Remove from the list';

  @override
  String get hadisMoveUp => 'Up';

  @override
  String get hadisMoveDown => 'Down';

  @override
  String get hadisRemoveTitle => 'Remove this hadith?';

  @override
  String get hadisRemoveOwnBold => 'Permanent, cannot be undone.';

  @override
  String get hadisRemoveOwnBody =>
      'This own-list hadith is deleted from MAXCOM and there is no other copy. To hide it from the TV only, use the switch.';

  @override
  String get hadisRemoveProviderBody =>
      'This hadith is deleted from the MAXCOM list and no longer shown on the TV. It can be added again from Find hadith when MAXCOM has internet. To hide it only, use the switch.';

  @override
  String get hadisRemoveOwnConfirm => 'Remove for good';

  @override
  String get hadisRemoveConfirm => 'Remove';

  @override
  String get hadisRemoved => 'Hadith removed from the list';

  @override
  String get hadisUpdateTitle => 'Text updated at HadeethEnc';

  @override
  String hadisUpdateBody(String id) {
    return 'HadeethEnc changed hadith $id after it was saved on MAXCOM.';
  }

  @override
  String get hadisUpdateBody2 =>
      'The TV still shows the saved text. Check the new text before replacing it.';

  @override
  String get hadisUpdateNewText => 'New text';

  @override
  String get hadisUpdateKeep => 'Keep the old text';

  @override
  String get hadisUpdateUse => 'Use the new text';

  @override
  String get hadisUpdateDone =>
      'New text in use. The TV updates in a few seconds.';

  @override
  String get hadisUpdateGradeBlocked =>
      'New text in use, but its new grade is not allowed. This hadith is now hidden from the TV.';

  @override
  String get hadisUpdateNote =>
      'HadeethEnc changed the text of this hadith. The TV still shows the saved text.';

  @override
  String get hadisUpdateReview => 'Review';

  @override
  String get hadisSearchHint => 'Find hadith, for example: prayer';

  @override
  String get hadisSearchGo => 'Search';

  @override
  String get hadisTabCategories => 'Categories';

  @override
  String get hadisTabResults => 'Results';

  @override
  String get hadisPickToRead =>
      'Choose a hadith from the list to see its details.';

  @override
  String get hadisOfflineTitle => 'Searching needs internet';

  @override
  String get hadisOfflineBody =>
      'MAXCOM has no internet connection now. Hadith are searched at HadeethEnc through MAXCOM, not from the phone.';

  @override
  String hadisOfflineSaved(int n) {
    return '$n hadith saved on MAXCOM';
  }

  @override
  String get hadisOfflineSavedTail => 'and still shown on the TV.';

  @override
  String hadisOfflineCatalogNote(int n) {
    return 'MAXCOM has no internet. Browsing and search use the copy of the HadeethEnc list held on MAXCOM ($n hadith).';
  }

  @override
  String get hadisSourceGone => 'This hadith has been removed from HadeethEnc.';

  @override
  String get hadisGoneNote =>
      'This hadith has been removed from HadeethEnc. The TV still shows the saved text. The admin decides whether to remove it from the TV.';

  @override
  String get hadisTagGone => 'Removed from HadeethEnc';

  @override
  String get hadisManageSaved => 'Manage saved hadith';

  @override
  String get hadisStillOffline =>
      'Still no internet at MAXCOM. Check the cable or Wi-Fi.';

  @override
  String get hadisCatalogEmptyTitle =>
      'The HadeethEnc list has not been downloaded';

  @override
  String get hadisCatalogEmptyBody =>
      'Download this list to MAXCOM so hadith can be searched and chosen.';

  @override
  String get hadisCatalogEmptyAsk => 'Ask the admin to download this list.';

  @override
  String get hadisDownloadNow => 'Download now';

  @override
  String hadisDownloading(int done, int total) {
    return 'Downloading $done of $total';
  }

  @override
  String get hadisDownloadStarting => 'Starting the download';

  @override
  String get hadisDownloadFailed =>
      'The download stopped. Press again to continue.';

  @override
  String get hadisAllCategories => 'All categories';

  @override
  String hadisCatOriginalName(String name) {
    return 'Original API name: $name';
  }

  @override
  String hadisSubcategories(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n subcategories',
      one: '1 subcategory',
    );
    return '$_temp0';
  }

  @override
  String hadisCount(int n) {
    return '$n hadith';
  }

  @override
  String get hadisInCategory => 'Hadith in this category';

  @override
  String get hadisNoItems => 'No hadith.';

  @override
  String get hadisLoadMore => 'Load more';

  @override
  String get hadisCredit =>
      'Source: HadeethEnc.com, Encyclopedia of Translated Hadith. Malay.';

  @override
  String hadisResultsCount(int n, String q) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n results for \"$q\"',
      one: '1 result for \"$q\"',
    );
    return '$_temp0';
  }

  @override
  String get hadisTypeKeyword => 'Type a keyword';

  @override
  String get hadisResultsScope => 'Title and Malay text';

  @override
  String get hadisNoResults =>
      'No matching hadith. Try another word or open a category.';

  @override
  String get hadisSearchExample =>
      'For example: prayer, supplication, charity.';

  @override
  String get hadisDetailTitle => 'Hadith details';

  @override
  String hadisDetailKicker(String id) {
    return 'HADITH $id  HADEETHENC';
  }

  @override
  String get hadisTranslation => 'Malay translation';

  @override
  String get hadisArabicText => 'Arabic text';

  @override
  String get hadisArabicHidden =>
      'The Arabic text is hidden in this preview. TV options are in Configuration, Hadith.';

  @override
  String get hadisDetails => 'Details';

  @override
  String get hadisGrade => 'Grade';

  @override
  String get hadisAttribution => 'Attribution';

  @override
  String get hadisCategories => 'Categories';

  @override
  String hadisSourceLine(String id) {
    return 'Source: HadeethEnc.com (Encyclopedia of Translated Hadith), ID $id';
  }

  @override
  String get hadisPreviewOnTv => 'Preview on the TV';

  @override
  String hadisLongNote(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other:
          '($n characters). On the TV this hadith is split into parts that change automatically.',
      one: '(1 character). On the TV this hadith is split into parts that change automatically.',
    );
    return '$_temp0';
  }

  @override
  String get hadisAddKiosk => 'Add to the kiosk';

  @override
  String get hadisAlreadyKiosk => 'Already on the kiosk';

  @override
  String get hadisAddNeedsInternet => 'Adding needs internet through MAXCOM.';

  @override
  String get hadisAdded => 'Hadith added to the kiosk';

  @override
  String get hadisAddGradeBlocked =>
      'The grade of this hadith is not allowed on the TV';

  @override
  String get hadisAddTooLong => 'The text is too long for MAXCOM';

  @override
  String hadisAddLimit(int max) {
    return 'The list is full ($max hadith). Remove another hadith first.';
  }

  @override
  String get hadisAddUnavailable =>
      'MAXCOM cannot reach HadeethEnc now. Try again.';

  @override
  String get hadisSettingsIntro =>
      'The hadith card on the TV: where hadith come from, how many a day and what is shown.';

  @override
  String get hadisSourceTitle => 'Hadith source';

  @override
  String hadisSourceOwnDesc(int n, int on) {
    return '$n hadith typed or imported ($on on).';
  }

  @override
  String hadisSourceProviderDesc(int n, int on) {
    return '$n hadith chosen from HadeethEnc.com, saved on MAXCOM ($on on).';
  }

  @override
  String get hadisSourceBoth => 'Both';

  @override
  String get hadisSourceBothDesc =>
      'Own list and HadeethEnc, in the order of the Hadith list.';

  @override
  String get hadisMixTitle => 'Order';

  @override
  String get hadisMixList => 'List order';

  @override
  String get hadisMixAlternate => 'Alternate';

  @override
  String get hadisMixRandom => 'Random';

  @override
  String get hadisMixListHelp => 'The order you set in the Hadith list.';

  @override
  String get hadisMixAlternateHelp =>
      'One from the own list, then one from HadeethEnc, and so on.';

  @override
  String get hadisMixRandomHelp => 'A random order each day.';

  @override
  String get hadisTurnTitle => 'Rotation';

  @override
  String get hadisChangeTitle => 'Change hadith';

  @override
  String get hadisChangeDay => 'One set a day';

  @override
  String get hadisChangeCard => 'Every appearance';

  @override
  String get hadisChangeDayHelp =>
      'The same hadith all day; a new set tomorrow.';

  @override
  String get hadisChangeCardHelp =>
      'The next hadith each time the hadith card appears.';

  @override
  String get hadisPerDay => 'Hadith per day';

  @override
  String get hadisPerDayHelp => 'Shown in turn in the content cycle';

  @override
  String get hadisPerDayNotUsed => 'Not used for Every appearance';

  @override
  String get hadisDuration => 'Card time';

  @override
  String get hadisDurationHelp => 'Each time the hadith card appears';

  @override
  String hadisSeconds(int n) {
    return '$n s';
  }

  @override
  String get hadisTodayTitle => 'On the TV today';

  @override
  String hadisTodayItem(int n) {
    return 'Hadith $n';
  }

  @override
  String get hadisTodayEmpty =>
      'No hadith is on for this source. The hadith card is skipped on the TV.';

  @override
  String hadisTodayMore(int n) {
    return 'and $n more';
  }

  @override
  String get hadisDisplayTitle => 'Shown on the TV';

  @override
  String get hadisFieldArabic => 'Arabic text';

  @override
  String get hadisFieldArabicHelp => 'Original text, right to left';

  @override
  String get hadisFieldMalay => 'Malay translation';

  @override
  String get hadisFieldMalayHelp => 'The main text of the card';

  @override
  String get hadisFieldAttribution => 'Attribution';

  @override
  String get hadisFieldAttributionHelp =>
      'For example: Muttafaq alaih, Riwayat Muslim';

  @override
  String get hadisFieldGrade => 'Grade';

  @override
  String get hadisFieldGradeHelp => 'Sahih or Hasan chip';

  @override
  String get hadisFieldCredit => 'Source credit';

  @override
  String get hadisFieldCreditHelp =>
      'Source: HadeethEnc.com at the foot of the card';

  @override
  String get hadisRequired => 'Required';

  @override
  String get hadisFontTitle => 'Text size';

  @override
  String get hadisFontAuto => 'Auto';

  @override
  String get hadisFontAutoLong => 'Auto by length';

  @override
  String get hadisFontSmall => 'Small';

  @override
  String get hadisFontMedium => 'Medium';

  @override
  String get hadisFontLarge => 'Large';

  @override
  String get hadisFontHelp => 'Long text is made smaller so that it fits';

  @override
  String get hadisPreviewTitle => 'Preview';

  @override
  String get hadisPreviewHelp =>
      'The preview uses today\'s first hadith and the options above.';

  @override
  String get hadisPreviewSample =>
      'Actions are but by intentions, and every person shall have only that which he intended.';

  @override
  String get hadisPreviewSampleSource => 'Narrated by al-Bukhari and Muslim';

  @override
  String get hadisGradesTitle => 'Grades allowed on the TV';

  @override
  String get hadisGradesNote =>
      'HadeethEnc writes grades in Arabic; MAXCOM turns them into Malay labels.';

  @override
  String get hadisLocked => 'Locked off';

  @override
  String get hadisSettingsSaved =>
      'Hadith settings saved to MAXCOM. The TV updates in a few seconds.';

  @override
  String get hadisTvTag => 'HADITH';

  @override
  String hadisTvPart(int i, int n) {
    return 'Part $i of $n';
  }

  @override
  String get hadisTvCredit => 'Source: HadeethEnc.com';

  @override
  String get hadisTvCountdown => 'Asr in';

  @override
  String get hadisTvPrayerImsak => 'Imsak';

  @override
  String get hadisTvPrayerSubuh => 'Fajr';

  @override
  String get hadisTvPrayerSyuruk => 'Sunrise';

  @override
  String get hadisTvPrayerZohor => 'Dhuhr';

  @override
  String get hadisTvPrayerAsar => 'Asr';

  @override
  String get hadisTvPrayerMaghrib => 'Maghrib';

  @override
  String get hadisTvPrayerIsyak => 'Isha';

  @override
  String get locTitle => 'Musalla location';

  @override
  String get locIntroMy =>
      'The location sets the calculated prayer times and the suggested JAKIM zone. No map: search an address or type coordinates.';

  @override
  String get locIntro =>
      'The location sets the calculated prayer times. No map: search an address or type coordinates.';

  @override
  String get locPickerSearch => 'Search';

  @override
  String get locPickerNone => 'Nothing matches.';

  @override
  String get locCountry => 'Country';

  @override
  String get locCountrySearch => 'Search countries';

  @override
  String get locCountryOfficial => 'Official source: JAKIM e-Solat';

  @override
  String get locCountryNoOfficial =>
      'No official source in MAXCOM; calculation or file';

  @override
  String locZonesCount(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n time zones',
      one: '1 time zone',
    );
    return '$_temp0';
  }

  @override
  String get locTimezone => 'Time zone';

  @override
  String get locTimezoneSearch => 'Search time zones';

  @override
  String get locTimezoneOwn => 'This country';

  @override
  String get locTimezoneOther => 'Others';

  @override
  String get locTimezoneFromCountry => 'Set from the country';

  @override
  String locZoneRow(String zone) {
    return 'JAKIM zone: $zone';
  }

  @override
  String get locZoneNone => 'No JAKIM zone chosen';

  @override
  String get locChange => 'Change';

  @override
  String get locHowTitle => 'How to set the location';

  @override
  String get locModeSearch => 'Search address';

  @override
  String get locModeCoordinates => 'Type coordinates';

  @override
  String get locSearchLabel => 'Address or town';

  @override
  String get locSearchHint => 'For example: Taman Sri Gombak';

  @override
  String get locSearchGo => 'Search';

  @override
  String get locSearchHelp =>
      'The search is sent once when Search is pressed. Needs internet.';

  @override
  String locResultsTitle(int n, String q) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n results for \"$q\"',
      one: '1 result for \"$q\"',
    );
    return '$_temp0';
  }

  @override
  String get locNoResults => 'No results. Try a town name or type coordinates.';

  @override
  String get locAttribution => '(c) OpenStreetMap contributors';

  @override
  String get locOfflineHint => 'MAXCOM has no internet; type the coordinates';

  @override
  String get locCoordinatesHelp =>
      'For a MAXCOM without internet. Copy the coordinates from a map app on your phone (long press on the musalla).';

  @override
  String get locConfirmed => 'Confirmed';

  @override
  String get locCoordinates => 'Coordinates';

  @override
  String get locCity => 'Town name to display';

  @override
  String get locCityHelp =>
      'Shown at the foot of the TV screen when times are calculated.';

  @override
  String get locLatitude => 'Latitude';

  @override
  String get locLatitudeHelp => 'North positive, south negative';

  @override
  String get locLatitudeError => 'Latitude must be between -90 and 90';

  @override
  String get locLongitude => 'Longitude';

  @override
  String get locLongitudeHelp => 'East positive, west negative';

  @override
  String get locLongitudeError => 'Longitude must be between -180 and 180';

  @override
  String locSuggestTitle(String code) {
    return 'Suggested JAKIM zone: $code';
  }

  @override
  String locSuggestUse(String code) {
    return 'Use $code';
  }

  @override
  String get locSuggestOther => 'Choose another zone';

  @override
  String locZoneUsed(String code) {
    return 'Zone $code in use';
  }

  @override
  String locNoOfficial(String country) {
    return 'No official source for $country in MAXCOM. Prayer times come from the local calculation and imported files.';
  }

  @override
  String get locChangeWarning =>
      'Changing the location recalculates the calculated times for all days. Official data and imported files do not change.';

  @override
  String get locNeedCoordinates =>
      'The location needs coordinates because prayer times are calculated';

  @override
  String get locSave => 'Save location';

  @override
  String get locSaved => 'Location saved. MAXCOM recalculates the times.';

  @override
  String get locNoChange => 'Nothing to save';

  @override
  String get zonTitle => 'JAKIM zone';

  @override
  String get zonField => 'JAKIM zone';

  @override
  String get zonSearch => 'Search code, state or district';

  @override
  String zonHasData(String years) {
    return 'Data held: $years';
  }

  @override
  String get zonNoData => 'No data: will be downloaded';

  @override
  String get zonUnknown => 'This zone is not in the list';

  @override
  String get zonSuggestedGroup => 'Suggested from the location';

  @override
  String zonSuggested(String code) {
    return 'Suggested from the location: $code';
  }

  @override
  String get zonUse => 'Use';

  @override
  String get zonSave => 'Save zone';

  @override
  String zonSaved(String code) {
    return 'Zone $code saved';
  }

  @override
  String zonWillFetch(String code) {
    return 'The data for $code will be downloaded after saving, if this MAXCOM downloads automatically.';
  }

  @override
  String get zonMalaysiaOnly =>
      'JAKIM zones are for a musalla in Malaysia only.';

  @override
  String get zonPlaceUnnamed => 'Musalla location';

  @override
  String get zonNoCoordinates => 'Coordinates not set';

  @override
  String get zonListTitle => 'JAKIM zone list';

  @override
  String zonListCount(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n zones from e-Solat. The copy in MAXCOM is used when offline.',
      one: '1 zone from e-Solat. The copy in MAXCOM is used when offline.',
    );
    return '$_temp0';
  }

  @override
  String zonListMeta(int n, String when) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other:
          '$n zones from e-Solat, updated $when. The copy in MAXCOM is used when offline.',
      one:
          '1 zone from e-Solat, updated $when. The copy in MAXCOM is used when offline.',
    );
    return '$_temp0';
  }

  @override
  String get zonRefresh => 'Update the zone list';

  @override
  String zonRefreshed(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Zone list updated: $n zones',
      one: 'Zone list updated: 1 zone',
    );
    return '$_temp0';
  }

  @override
  String get srcTitle => 'Prayer time sources';

  @override
  String get srcOrderTitle => 'Order of sources';

  @override
  String get srcMoveUp => 'Up';

  @override
  String get srcMoveDown => 'Down';

  @override
  String get srcOrderHelpMy =>
      'The first source with data for a day is used. In Malaysia JAKIM normally comes first.';

  @override
  String get srcOrderHelp =>
      'The first source with data for a day is used. The official source is not shown because this country has none.';

  @override
  String get srcOfficialNotFirst =>
      'JAKIM official data is no longer preferred';

  @override
  String get srcOfficial => 'Official source';

  @override
  String srcOfficialDetail(String zone) {
    return 'JAKIM e-Solat, zone $zone';
  }

  @override
  String get srcOfficialNone => 'No data downloaded yet.';

  @override
  String srcOfficialStored(String year) {
    return '$year stored.';
  }

  @override
  String srcOfficialFetched(String year, String when) {
    return '$year stored (downloaded $when).';
  }

  @override
  String get srcCalc => 'Local calculation';

  @override
  String get srcCalcShort => 'Calculation';

  @override
  String get srcCalcNote =>
      'Always available, calculated on MAXCOM with no internet.';

  @override
  String get srcFile => 'Imported file';

  @override
  String get srcFileDetail => 'The musalla\'s own timetable';

  @override
  String srcFileDays(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n days ahead from a file.',
      one: '1 day ahead from a file.',
    );
    return '$_temp0';
  }

  @override
  String get srcFileNone => 'No prayer time import.';

  @override
  String get srcMethod => 'Method';

  @override
  String get srcMethodAuto => 'Auto by country';

  @override
  String srcMethodAutoNamed(String method) {
    return 'Auto ($method)';
  }

  @override
  String get srcMadhab => 'Madhab for Asr';

  @override
  String get srcMadhabAuto => 'Auto';

  @override
  String get srcMadhabShafi => 'Shafi\'i';

  @override
  String get srcMadhabHanafi => 'Hanafi';

  @override
  String get srcHigh => 'High latitude rule';

  @override
  String get srcHighAuto => 'Auto';

  @override
  String get srcHighMiddle => 'Middle of the night';

  @override
  String get srcHighSeventh => 'Seventh of the night';

  @override
  String get srcHighTwilight => 'Twilight angle';

  @override
  String get srcHighNoEffect => 'No effect below latitude 48 degrees';

  @override
  String get srcAdjustTitle => 'Minute adjustments';

  @override
  String get srcAdjustClear => 'Clear adjustments';

  @override
  String get srcImsakMinutes => 'Imsak, minutes before Fajr';

  @override
  String srcMinutes(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n minutes',
      one: '1 minute',
    );
    return '$_temp0';
  }

  @override
  String get srcLess => 'Less';

  @override
  String get srcMore => 'More';

  @override
  String srcPreviewTitle(String date) {
    return 'Today\'s preview, $date';
  }

  @override
  String get srcPreviewNone =>
      'No times for today. Set the musalla location first.';

  @override
  String get srcPreviewPrayer => 'Prayer';

  @override
  String get srcPreviewDiff => 'Diff';

  @override
  String get srcPreviewNote =>
      'Diff = the first source minus the calculation, in minutes, with the saved settings.';

  @override
  String get srcCrossTitle => 'Cross-check';

  @override
  String get srcCrossToggle => 'Flag days that differ by more than 2 minutes';

  @override
  String get srcCrossHelp =>
      'Compare the calculation with the first source every day.';

  @override
  String get srcCrossNone => 'No days to compare this month.';

  @override
  String srcCrossFlagged(String month) {
    return 'days flagged in $month';
  }

  @override
  String get srcCrossLargest => 'Largest difference per prayer (minutes)';

  @override
  String get srcCrossOk =>
      'The calculation agrees within 2 minutes on every day.';

  @override
  String get srcUseSuggestion => 'Use the suggested adjustment';

  @override
  String get srcSuggestionNote =>
      'The suggestion is added to the saved adjustment. Not saved until Save is pressed.';

  @override
  String get srcSave => 'Save';

  @override
  String get srcSaved => 'Prayer time sources saved.';

  @override
  String get pdLoadFailed => 'The daily data cannot be read right now.';

  @override
  String get pdSourceOfficial => 'Source: JAKIM e-Solat';

  @override
  String pdSourceOfficialOn(String date) {
    return 'Source: JAKIM e-Solat, downloaded $date';
  }

  @override
  String get pdSourceFile => 'Source: Imported file';

  @override
  String get pdSourceCalc => 'Source: Local calculation';

  @override
  String get pdDaysTitle => 'Times for each day';

  @override
  String get pdViewMonth => 'Month';

  @override
  String get pdViewYear => 'Year';

  @override
  String pdFlagged(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Cross-check: $n days flagged this month.',
      one: 'Cross-check: 1 day flagged this month.',
    );
    return '$_temp0';
  }

  @override
  String get pdAdjustLink => 'Adjust the calculation';

  @override
  String get pdPrevMonth => 'Previous month';

  @override
  String get pdNextMonth => 'Next month';

  @override
  String get pdMonthEmpty => 'No data for this month.';

  @override
  String get pdTapHint => 'Tap a day to see its source and make a correction.';

  @override
  String get pdLinkImport => 'Import a prayer time file';

  @override
  String get pdLinkRecords => 'Import records';

  @override
  String get pdGridDay => 'Day';

  @override
  String get pdLegendOfficial => 'Official (JAKIM)';

  @override
  String get pdLegendCalc => 'Local calculation';

  @override
  String get pdLegendFile => 'Imported file';

  @override
  String get pdLegendCorrection => 'Manual correction';

  @override
  String get pdLegendFlag => 'Over 2 minutes from the calculation';

  @override
  String get pdEmergency => 'Temporary calculation';

  @override
  String get pdUsed => 'In use';

  @override
  String get pdImsakDerived =>
      'Imsak derived from Fajr because the file has none.';

  @override
  String get pdOverrideKhutbah => 'Friday khutbah';

  @override
  String pdOverrideIqamah(String prayer) {
    return 'Iqamah $prayer';
  }

  @override
  String get pdCorrectionTitle => 'Correct one prayer';

  @override
  String get pdCorrectionTime => 'Time (24 hours)';

  @override
  String get pdCorrectionReason => 'Reason for the correction';

  @override
  String get pdCorrectionReasonHint => 'For example: JAKIM amendment notice';

  @override
  String get pdCorrectionSave => 'Save correction';

  @override
  String get pdCorrectionRemove => 'Remove correction';

  @override
  String get pdOfficialChanged =>
      'The official value changed since this correction was made. Your correction is still in use.';

  @override
  String get pdCorrectionIgnored =>
      'The correction for this prayer is not being used because it would put the day\'s times out of order. Check this correction or remove it.';

  @override
  String get impFileUnused =>
      'This timetable will not be used while Local calculation is above File in Prayer time sources.';

  @override
  String get pdTimeInvalid => 'The time must be 24-hour, for example 13:05';

  @override
  String get pdReasonNeeded => 'The reason needs at least 3 characters';

  @override
  String get impTitle => 'Import prayer times';

  @override
  String get impTargetLabel => 'IMPORT TARGET';

  @override
  String impTargetZone(String zone) {
    return 'zone $zone';
  }

  @override
  String get impStepPick => 'Pick file';

  @override
  String get impStepCheck => 'Check';

  @override
  String get impStepConfirm => 'Confirm';

  @override
  String get impTemplateTitle => 'Download a template';

  @override
  String get impTemplateHelp =>
      'Filled with the musalla name and every date of the year. Times in 24-hour format.';

  @override
  String get impTemplateCsv => 'CSV';

  @override
  String get impTemplateExcel => 'Excel';

  @override
  String get impTemplateCopied =>
      'CSV template copied. Paste it into a new file.';

  @override
  String get impTemplateExcelNone =>
      'The Excel template cannot be downloaded on this device yet. Use the CSV template.';

  @override
  String get impColumnsTitle => 'Template columns';

  @override
  String get impColumnsList =>
      'date, imsak, subuh, syuruk, dhuha, zohor, asar, maghrib, isyak, note. Mosque only: jumaat_khutbah, iqamah_subuh, iqamah_zohor, iqamah_asar, iqamah_maghrib, iqamah_isyak.';

  @override
  String get impPick => 'Pick a file';

  @override
  String get impPickOther => 'Pick another file';

  @override
  String get impPickHelp =>
      'CSV up to 1 MB or Excel (.xlsx) up to 2 MB. Also the e-Solat JAKIM yearly file.';

  @override
  String get impTooBig => 'File too large. Limits: CSV 1 MB, Excel 2 MB.';

  @override
  String get impWrongType => 'Only CSV or Excel (.xlsx) files are accepted.';

  @override
  String get impUnreadable => 'The file cannot be read.';

  @override
  String get impSheet => 'Sheet';

  @override
  String impEsolatDetected(String zone) {
    return 'e-Solat file: saved as the Official source for zone $zone';
  }

  @override
  String impErrors(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n errors. Nothing was saved.',
      one: '1 error. Nothing was saved.',
    );
    return '$_temp0';
  }

  @override
  String get impErrorsTitle => 'Errors';

  @override
  String impRow(int n) {
    return 'Row $n';
  }

  @override
  String impClean(int n, String from, String to) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'No errors. $n days, $from to $to. Not saved yet.',
      one: 'No errors. 1 day, $from to $to. Not saved yet.',
    );
    return '$_temp0';
  }

  @override
  String get impDetectedColumns => 'Columns recognised';

  @override
  String get impPerMonth => 'Days per month';

  @override
  String get impFirstWeek => 'First week';

  @override
  String get impLastWeek => 'Last week';

  @override
  String get impOverlapTitle => 'Overlapping days';

  @override
  String impOverlapCounts(int official, int file, int calc) {
    return 'Already held, official days: $official. Days from a file: $file. Calculated days: $calc.';
  }

  @override
  String get impOverlapReplace => 'Replace';

  @override
  String get impOverlapReplaceNote =>
      'The new file replaces days held from an old file.';

  @override
  String get impOverlapKeep => 'Keep existing';

  @override
  String get impOverlapKeepNote =>
      'Days from an old file stay; only new dates are added.';

  @override
  String get impOverlapFill => 'Fill empty days only';

  @override
  String get impOverlapFillNote => 'Only days with no official or file data.';

  @override
  String impWouldWrite(int total, int inserted, int replaced, int skipped) {
    String _temp0 = intl.Intl.pluralLogic(
      total,
      locale: localeName,
      other:
          'To save: $total days. Added $inserted, replaced $replaced, skipped $skipped.',
      one:
          'To save: 1 day. Added $inserted, replaced $replaced, skipped $skipped.',
    );
    return '$_temp0';
  }

  @override
  String get impSave => 'Save';

  @override
  String impConfirmTitle(int n, String target) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Save $n days to $target?',
      one: 'Save 1 day to $target?',
    );
    return '$_temp0';
  }

  @override
  String impConfirmBody(int inserted, int replaced) {
    return 'Days added: $inserted. Days replaced: $replaced. An import record is created and can be undone later.';
  }

  @override
  String impConfirmOfficialTitle(String zone) {
    return 'Save as the Official source for zone $zone?';
  }

  @override
  String get impConfirmOfficialBody =>
      'Days already held for this zone will be replaced.';

  @override
  String get impDone => 'Import saved';

  @override
  String impDoneDetail(int inserted, int replaced, int skipped) {
    return 'Added $inserted, replaced $replaced, skipped $skipped';
  }

  @override
  String impOfficialDone(String zone) {
    return 'Saved as the Official source for zone $zone';
  }

  @override
  String get impGoRecords => 'See import records';

  @override
  String get rekTitle => 'Import records';

  @override
  String get rekIntro =>
      'Every import for this musalla only. JAKIM downloads are not listed here; see the prayer data page.';

  @override
  String get rekNone => 'No prayer time imports yet.';

  @override
  String get rekStateActive => 'Active';

  @override
  String rekStateUndone(String date) {
    return 'Undone $date';
  }

  @override
  String get rekSha => 'sha256';

  @override
  String get rekRows => 'Rows';

  @override
  String get rekRange => 'Range';

  @override
  String rekRangeValue(String from, String to) {
    return '$from to $to';
  }

  @override
  String get rekOverlap => 'Overlap';

  @override
  String get rekWho => 'By';

  @override
  String get rekWhen => 'When';

  @override
  String get rekUndo => 'Undo import';

  @override
  String get rekUndoTitle => 'Undo this import?';

  @override
  String rekUndoBody(int inserted, int replaced) {
    return 'Days removed: $inserted. Days restored to the data before this import: $replaced.';
  }

  @override
  String rekUndone(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Import undone. $n days restored.',
      one: 'Import undone. 1 day restored.',
    );
    return '$_temp0';
  }

  @override
  String get rekBlockedTitle => 'Can no longer be undone';

  @override
  String get rekBlockedOk => 'Got it';

  @override
  String get finrClose => 'Close';

  @override
  String get finrReportTitle => 'Monthly report';

  @override
  String get finrMonthThis => 'This month';

  @override
  String get finrMonthLast => 'Last month';

  @override
  String get finrMonthPick => 'Pick a month...';

  @override
  String get finrNoMonths => 'No month with entries yet';

  @override
  String get finrStatusReady => 'Draft ready for the committee meeting';

  @override
  String get finrStatusReadySub => 'Every entry this month has been synced.';

  @override
  String get finrStatusReadyPending =>
      'Some entries on this device have not synced yet.';

  @override
  String get finrStatusOpenMonth => 'The month is not over';

  @override
  String finrStatusOpenMonthSub(String date) {
    return 'This report is a draft up to $date.';
  }

  @override
  String get finrStatusClosed => 'Final';

  @override
  String finrStatusClosedSub(String date) {
    return 'Closed on $date. The figures are frozen.';
  }

  @override
  String get finrPillDraft => 'Draft';

  @override
  String get finrPillFinal => 'Final';

  @override
  String finrPendingNote(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other:
          '$n entries on this device have not synced yet. This screen shows them, but the PDF only holds entries that have reached MAXCOM.',
      one: '1 entry on this device has not synced yet. This screen shows it, but the PDF only holds entries that have reached MAXCOM.',
    );
    return '$_temp0';
  }

  @override
  String get finrFullPage => 'Full A4 page';

  @override
  String get finrDownloadPdf => 'Download PDF';

  @override
  String get finrDownloaded => 'PDF saved in Downloads.';

  @override
  String get finrShare => 'Share';

  @override
  String get finrPrint => 'Print';

  @override
  String get finrShareNoteFailed =>
      'The share could not be recorded in the audit history.';

  @override
  String get finrLiveOnlyAction => 'download or share the PDF report';

  @override
  String get finrCloseMonth => 'Close the month (Final)';

  @override
  String finrCloseTitle(String month) {
    return 'Close $month?';
  }

  @override
  String get finrCloseBody =>
      'Once final, the report is frozen and entries dated in that month can no longer be added. An admin can reopen it, and that is recorded in the audit history.';

  @override
  String finrCloseOrder(String month) {
    return 'Close $month first.';
  }

  @override
  String get finrClosedDone => 'The month is closed. The report is frozen.';

  @override
  String get finrReopenMonth => 'Reopen the month';

  @override
  String finrReopenTitle(String month) {
    return 'Reopen $month?';
  }

  @override
  String get finrReopenBody =>
      'The frozen report is discarded and new entries can be added again. This is recorded in the audit history.';

  @override
  String get finrReopenDone => 'The month is open again.';

  @override
  String get finrShareTitle => 'Share report';

  @override
  String get finrShareWarning =>
      'This report holds the musalla\'s financial data and donors\' names. Share it only with the committee. Sharing is recorded in the audit history.';

  @override
  String get finrShareGo => 'Choose an app';

  @override
  String get finrAuditTitle => 'Finance audit history';

  @override
  String get finrAuditIntro =>
      'Every finance action: who, which device, when it was entered and when it synced. It cannot be changed.';

  @override
  String get finrAuditEmpty => 'No finance action has been recorded yet.';

  @override
  String get finrAuditStale => 'Shown from the last copy that was read.';

  @override
  String get finrFilterAll => 'All';

  @override
  String get finrFilterIn => 'Collections';

  @override
  String get finrFilterOut => 'Payments';

  @override
  String get finrFilterCor => 'Corrections';

  @override
  String get finrFilterSet => 'Settings';

  @override
  String get finrFilterReport => 'Reports';

  @override
  String get finrFilterRefused => 'Refused';

  @override
  String finrAuditIn(String ref, String fund) {
    return 'Collection $ref, $fund';
  }

  @override
  String finrAuditOut(String ref, String fund) {
    return 'Payment $ref, $fund';
  }

  @override
  String finrAuditCor(String ref, String fund) {
    return 'Correction $ref, $fund';
  }

  @override
  String finrAuditOpening(String fund) {
    return 'Opening balance, $fund';
  }

  @override
  String finrAuditFund(String name) {
    return 'Fund setting: $name';
  }

  @override
  String finrAuditPerihal(String name) {
    return 'Category setting: $name';
  }

  @override
  String finrAuditMonthClosed(String month) {
    return '$month closed as final';
  }

  @override
  String finrAuditMonthOpened(String month) {
    return '$month reopened';
  }

  @override
  String finrAuditReportDownloaded(String month) {
    return '$month report downloaded (PDF)';
  }

  @override
  String finrAuditReportShared(String month) {
    return '$month report shared';
  }

  @override
  String finrAuditRefused(String reason) {
    return 'Refused: $reason';
  }

  @override
  String get finrRefusedRevoked => 'Device revoked';

  @override
  String get finrRefusedMonthClosed => 'That month is already final';

  @override
  String get finrRefusedFundArchived => 'That fund is archived';

  @override
  String get finrRefusedOther => 'Refused by MAXCOM';

  @override
  String get finrColAction => 'Action';

  @override
  String get finrColWho => 'Who';

  @override
  String get finrColDevice => 'Device';

  @override
  String get finrColSignature => 'Device signature';

  @override
  String get finrColEntered => 'Entered';

  @override
  String get finrColReceived => 'Received at MAXCOM';

  @override
  String get finrColCloud => 'Reached the cloud';

  @override
  String get finrSigOk => 'Valid';

  @override
  String get finrNotYet => 'Not known yet';

  @override
  String get finrNoDevice => 'Unknown';

  @override
  String finrDetailReason(String reason) {
    return 'Reason: $reason';
  }

  @override
  String get finrFundsTitle => 'Fund settings';

  @override
  String get finrFundsIntro =>
      'Admins only. A fund cannot be deleted; a fund no longer in use is archived.';

  @override
  String get finrFundsSection => 'Funds';

  @override
  String finrBalance(String amount) {
    return 'Balance $amount';
  }

  @override
  String finrTarget(String amount) {
    return 'target $amount';
  }

  @override
  String get finrOnTv => 'TV screen';

  @override
  String get finrRename => 'Rename';

  @override
  String get finrArchive => 'Archive';

  @override
  String finrArchiveTitle(String name) {
    return 'Archive $name?';
  }

  @override
  String get finrArchiveBody =>
      'This fund is hidden from new choices. Old history and reports stay, and the fund can be restored.';

  @override
  String finrArchiveBalanceStays(String amount) {
    return 'The balance of $amount stays on this fund.';
  }

  @override
  String get finArchivedFundsTitle => 'Archived funds (balance still counted)';

  @override
  String get finFundsArchivedGroup => 'Archived funds';

  @override
  String get finClosedMonthLateNote =>
      'This month is closed. The entry is kept and marked as added after closing. The saved report does not change.';

  @override
  String get finKuliahComingNote =>
      'This lecture has not taken place yet. The payment is dated today.';

  @override
  String get finNoKuliahHelp =>
      'Without a lecture, the name of the person paid can be written here.';

  @override
  String finrArchivedOn(String date, String balance) {
    return 'Archived $date, balance $balance';
  }

  @override
  String get finrRestore => 'Restore';

  @override
  String get finrAddFund => 'Add a fund';

  @override
  String get finrAddFundHelp => 'A new fund starts with a balance of RM 0.00.';

  @override
  String get finrRenameFund => 'Rename the fund';

  @override
  String get finrRenameFundHelp =>
      'The new name applies from today. Old history and reports stay.';

  @override
  String get finrFundName => 'Fund name';

  @override
  String get finrFundNameInvalid => 'The name must be 1 to 60 characters';

  @override
  String get finrFundNameTaken => 'That fund name is already in use';

  @override
  String get finrFundPublic => 'Show on the TV screen';

  @override
  String get finrFundTarget => 'Target (optional)';

  @override
  String get finrAmountInvalid => 'Not a valid amount. Example: 1,356.80';

  @override
  String get finrCardSection => 'Fund card on the TV screen';

  @override
  String get finrCardFigure => 'Figure shown';

  @override
  String get finrFigBalance => 'Current balance';

  @override
  String get finrFigMonth => 'Collected this month';

  @override
  String get finrFigLast => 'Latest entry';

  @override
  String finrCardHighlight(int seconds) {
    String _temp0 = intl.Intl.pluralLogic(
      seconds,
      locale: localeName,
      other: 'Highlight a new entry: $seconds seconds',
      one: 'Highlight a new entry: 1 second',
    );
    return '$_temp0';
  }

  @override
  String get finrCardShowTarget => 'Show the target bar';

  @override
  String get finrCardQr => 'DuitNow QR code';

  @override
  String get finrPerihalSection => 'Categories';

  @override
  String get finrPerihalIn => 'Collection categories';

  @override
  String get finrPerihalOut => 'Payment categories';

  @override
  String get finrPerihalSystemNote =>
      'A category with a lock belongs to the system and cannot be changed.';

  @override
  String get finrAddPerihal => 'Add a category';

  @override
  String get finrRenamePerihal => 'Change the category';

  @override
  String get finrPerihalLabel => 'Category name';

  @override
  String get finrPerihalNameTaken => 'That category name is already in use';

  @override
  String get finrModuleSection => 'Module';

  @override
  String get finrModuleTitle => 'Finance';

  @override
  String get finrModuleHelp =>
      'Turning it off hides the Finance menu. Data is not deleted.';

  @override
  String get finrModuleOffTitle => 'Turn Finance off?';

  @override
  String get finrModuleOffBody =>
      'The Finance menu is hidden for every role. Old finance data is kept, not deleted.';

  @override
  String get finrOpeningTitle => 'Opening balances';

  @override
  String get finrOpeningNone => 'Not entered yet';

  @override
  String finrOpeningDone(String date, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Entered $date, $n funds',
      one: 'Entered $date, 1 fund',
    );
    return '$_temp0';
  }

  @override
  String get finrSetupTitle => 'Opening balances';

  @override
  String finrSetupIntro(String date) {
    return 'Enter each fund\'s balance on $date. RM 0.00 is allowed. These balances are the starting point of the books.';
  }

  @override
  String get finrSetupNoFunds =>
      'There are no funds yet. Add a fund first in Fund settings.';

  @override
  String get finrSetupSave => 'Save opening balances';

  @override
  String get finrSetupHint =>
      'Once saved, an opening balance can only be changed with a correction.';

  @override
  String get finrSetupDoneTitle => 'Opening balances are entered';

  @override
  String get finrSetupDoneHelp =>
      'To change one balance, use a correction on that opening balance entry.';

  @override
  String get finrOpenFinance => 'Open Finance';

  @override
  String get offlineSessionBanner =>
      'Offline: using saved data. Changes will sync automatically.';

  @override
  String get unlockCloudWaking => 'Starting the MAXCOM cloud...';

  @override
  String get unlockAutoRetrying => 'Trying again automatically.';

  @override
  String offlinePinWrong(int left) {
    String _temp0 = intl.Intl.pluralLogic(
      left,
      locale: localeName,
      other: 'Wrong PIN. $left tries left.',
      one: 'Wrong PIN. 1 try left.',
    );
    return '$_temp0';
  }

  @override
  String get themeGalleryTitle => 'Display template';

  @override
  String get themeInUse => 'In use';

  @override
  String get themeActive => 'Active';

  @override
  String get themeBuiltIn => 'Built in';

  @override
  String get themeNewBadge => 'NEW';

  @override
  String get themeGroupArab => 'Arabic';

  @override
  String get themeScreenArabAyat => 'Arabic verse';

  @override
  String get themeScreenArabZikir => 'Arabic zikir';

  @override
  String get themeScreenArabHadis => 'Arabic hadith';

  @override
  String get themeArabLooksOff =>
      'This theme shows verses, hadith and zikir in the normal look. Arabic screens are used by Arabic Art and by themes that include them.';

  @override
  String get themeArabSection => 'Arabic text';

  @override
  String get themeArFont => 'Arabic font';

  @override
  String get themeArFontHafs => 'Uthmani Hafs';

  @override
  String get themeArFontAmiriQuran => 'Amiri Quran';

  @override
  String get themeArFontAmiri => 'Amiri';

  @override
  String get themeArFontSample => 'ٱلْحَمْدُ لِلَّهِ';

  @override
  String get themeArSize => 'Arabic size';

  @override
  String get themeArSizeSmall => 'Small';

  @override
  String get themeArSizeBig => 'Large';

  @override
  String get themeHarakat => 'Mark colour';

  @override
  String get themeHarakatFollow => 'Same as text';

  @override
  String get themeHarakatOwn => 'Own colour';

  @override
  String get themeHarakatNote =>
      'The mark colour needs the Amiri Quran or Amiri font. Uthmani Hafs is shown in one colour.';

  @override
  String get themeArLine => 'Line spacing';

  @override
  String get themeArLineTight => 'Tight';

  @override
  String get themeArLineWide => 'Wide';

  @override
  String get themeTarjamah => 'Translation';

  @override
  String get themeTarjamahBelow => 'Below';

  @override
  String get themeTarjamahBeside => 'Beside';

  @override
  String get themeTarjamahNote =>
      'Configuration decides whether a translation is shown. Here you only choose where it sits.';

  @override
  String themeAll(int n) {
    return 'All themes ($n)';
  }

  @override
  String get themeCustomise => 'Customise';

  @override
  String get themeUse => 'Use this theme';

  @override
  String themeChangedScreens(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n screens customised.',
      one: '1 screen customised.',
    );
    return '$_temp0';
  }

  @override
  String get themeNeedsUpdate =>
      'Update MAXCOM at the musalla to customise themes.';

  @override
  String get themeGalleryHint => 'Tap a theme to view and choose it.';

  @override
  String get themeChosen => 'Theme changed';

  @override
  String get themeScreenBiasa => 'Normal';

  @override
  String get themeScreenAzan => 'Azan';

  @override
  String get themeScreenMasukWaktu => 'Prayer time begins';

  @override
  String get themeScreenIqamah => 'Iqamah';

  @override
  String get themeScreenSolat => 'Prayer';

  @override
  String get themeScreenJumaat => 'Friday';

  @override
  String get themeScreenLive => 'Live';

  @override
  String get themeScreenPoster => 'Poster';

  @override
  String get themeScreenKuliah => 'Lecture';

  @override
  String get themeScreenProgram => 'Programme';

  @override
  String get themeScreenHadis => 'Hadith';

  @override
  String get themeScreenZikir => 'Zikir';

  @override
  String get themeScreenPengumuman => 'Announcement';

  @override
  String get themeScreenTakwim => 'Calendar';

  @override
  String get themeScreenTabung => 'Fund';

  @override
  String get themeScreenAyat => 'Verse';

  @override
  String get themeGroupPrayer => 'Prayer times';

  @override
  String get themeGroupContent => 'Content';

  @override
  String get themeBg => 'Background';

  @override
  String get themeFollowTheme => 'Follow the theme';

  @override
  String get themeOwnPicture => 'Own picture';

  @override
  String get themeChange => 'Change';

  @override
  String get themeFit => 'Picture display';

  @override
  String get themeFitFull => 'Full';

  @override
  String get themeFitStretch => 'Stretch';

  @override
  String get themeFitMedium => 'Medium';

  @override
  String get themeFitSmall => 'Small';

  @override
  String get themePos => 'Picture position';

  @override
  String get themeLeft => 'Left';

  @override
  String get themeCentre => 'Centre';

  @override
  String get themeRight => 'Right';

  @override
  String get themeShade => 'Layer darkness';

  @override
  String get themeShadeNote =>
      'Text stays clear: the text colour is measured from the picture.';

  @override
  String get themeAccent => 'Main colour';

  @override
  String get themeAccentTheme => '(theme)';

  @override
  String get themeAccentOther => 'Other colour';

  @override
  String get themeText => 'Text colour';

  @override
  String get themeTextAuto => 'Auto';

  @override
  String get themeTextPick => 'Pick a colour';

  @override
  String get themeFont => 'Font';

  @override
  String get themeSize => 'Text size';

  @override
  String get themeSizeNote =>
      'A scale on top of the base size; the base size of hadith and verses is chosen in Configuration. S is today\'s size, there is no smaller size, so it stays clear from 3 metres.';

  @override
  String get themeBgNote =>
      'Follow the theme: the background pictures from Configuration are used (or the picture of an uploaded theme).';

  @override
  String get themeAlign => 'Content alignment';

  @override
  String get themeGoldOutline => 'Gold outline on headings';

  @override
  String get themeGoldOn => 'On';

  @override
  String get themeGoldOff => 'Off';

  @override
  String get themeChangedBadge => 'Changed';

  @override
  String get themeReset => 'Reset';

  @override
  String get themeApplyAll => 'Use for all screens';

  @override
  String themeEditTitle(String title) {
    return 'Customise: $title';
  }

  @override
  String themeEditScreen(String name) {
    return '$name screen';
  }

  @override
  String get themeLivePreview => 'Live preview';

  @override
  String themeApplyAllConfirm(String title) {
    return 'Use the look of this screen for every screen of the $title theme?';
  }

  @override
  String themeApplyAllReplaces(String title, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other:
          'Use the look of this screen for every screen of the $title theme? The own choices of $n other screens will be deleted and replaced by the values of this screen.',
      one:
          'Use the look of this screen for every screen of the $title theme? The own choices of 1 other screen will be deleted and replaced by the values of this screen.',
    );
    return '$_temp0';
  }

  @override
  String get themeResetScreen => 'Reset this screen';

  @override
  String themeResetScreenConfirm(String screen) {
    return 'Go back to the theme\'s look for the $screen screen?';
  }

  @override
  String get themeResetAll => 'Reset all screens';

  @override
  String get themeFreshFailed =>
      'Could not load the latest values. Nothing was saved. Try again.';

  @override
  String themeResetConfirm(String title) {
    return 'Go back to the original look of the $title theme?';
  }

  @override
  String get themeDiscardTitle => 'Discard the changes that are not saved?';

  @override
  String get themeDiscard => 'Discard';

  @override
  String get themeKeepEditing => 'Keep editing';

  @override
  String get themeSaved => 'Theme style saved';

  @override
  String get themePickPicture => 'Choose a picture';

  @override
  String get themeCustomColour => 'Own colour (#rrggbb)';

  @override
  String get themeUploadTitle => 'Upload theme';

  @override
  String themeUploadStep(int n) {
    return 'Step $n of 3';
  }

  @override
  String get themeUploadPickTitle => 'Choose the theme file';

  @override
  String get themeUploadPickHint => 'A .maxtheme file, 15 MB at most.';

  @override
  String get themeUploadPickButton => 'Choose file';

  @override
  String get themeUploadChecksNote =>
      'MAXCOM at the musalla will check this file: size, contents, CSS styles and version. Nothing is installed until you press Install.';

  @override
  String get themeUploadCancel => 'Cancel';

  @override
  String get themeUploadCheck => 'Check file';

  @override
  String get themeUploadChecking => 'Checking the file...';

  @override
  String get themeUploadValid => 'The theme is valid and ready to install';

  @override
  String get themeUploadNoProblems => 'No problems found.';

  @override
  String themeUploadPreview(String screen) {
    return 'Preview: $screen';
  }

  @override
  String get themeUploadName => 'Name';

  @override
  String get themeUploadVersion => 'Version';

  @override
  String themeUploadVersionNew(int n) {
    return '$n (new theme)';
  }

  @override
  String themeUploadVersionUpdate(int n, int m) {
    return '$n (update from version $m)';
  }

  @override
  String get themeUploadBase => 'Based on';

  @override
  String get themeUploadContract => 'Contract';

  @override
  String get themeUploadContent => 'Contents';

  @override
  String themeUploadContentValue(int n, String size) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n files, $size',
      one: '1 file, $size',
    );
    return '$_temp0';
  }

  @override
  String get themeUploadOwnScreens => 'Screens with their own styles';

  @override
  String get themeUploadInstall => 'Install';

  @override
  String get themeUploadInstallAnyway => 'Install anyway';

  @override
  String themeUploadWarnTitle(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Can be installed, with $n warnings',
      one: 'Can be installed, with 1 warning',
    );
    return '$_temp0';
  }

  @override
  String get themeUploadClose => 'Close';

  @override
  String themeUploadInstalled(String title) {
    return '$title installed';
  }

  @override
  String themeUploadInstalledNote(String current) {
    return 'The theme is now in the gallery. The TV still uses $current until you choose this theme.';
  }

  @override
  String get themeUploadSavedNote =>
      'Kept on the musalla MAXCOM and synced to the cloud.';

  @override
  String get themeUploadBack => 'Back to the gallery';

  @override
  String get themeUploadUseNow => 'Use now';

  @override
  String get themeUploadTooBig => 'The file is larger than 15 MB.';

  @override
  String get themeUploadWrongType => 'Choose a file that ends with .maxtheme.';

  @override
  String get themeUploadUnreadable => 'The file cannot be read.';

  @override
  String get themeUploadExpired =>
      'The check has expired. Check the file again.';

  @override
  String themeUploadedBadge(int n) {
    return 'Uploaded, version $n';
  }

  @override
  String get themeInvalidBadge => 'Theme not valid';

  @override
  String get themeInvalidNote =>
      'The TV uses the base theme because this theme hides the clock, the prayer times or the logo. Fix the theme file and upload a new version.';

  @override
  String get themeNotReady => 'Not usable yet';

  @override
  String get themeNotReadyNote =>
      'This theme cannot be used yet: a MAXCOM at the musalla needs to be updated first.';

  @override
  String get themeCannotConfirm =>
      'Cannot confirm all the musalla MAXCOMs right now. Try again when the cloud connection is back.';

  @override
  String get themeDownloadTitle => 'Download theme';

  @override
  String get themeDownloadLine =>
      'One file to edit outside MAXCOM or share with another musalla.';

  @override
  String get themeFileName => 'File name';

  @override
  String get themeBake => 'Include my changes';

  @override
  String themeBakeNote(int n, int m) {
    return 'The file will look the same as the musalla TV now. Screens changed: $n. Background pictures: $m.';
  }

  @override
  String get themeDownloadButton => 'Download';

  @override
  String get themeShare => 'Share';

  @override
  String get themeNameBad =>
      'The name is not valid. Use lowercase letters, digits and hyphens (32 characters at most).';

  @override
  String get themeDownloaded => 'Theme file saved';

  @override
  String get themeDownloadFailed => 'The theme file could not be prepared.';

  @override
  String get themeDelete => 'Delete theme';

  @override
  String themeDeleteConfirm(String title) {
    return 'Delete the theme $title? Your changes for this theme are kept.';
  }

  @override
  String get themeDeleteInUse =>
      'This theme is in use. Choose another theme first.';

  @override
  String get themeDeleteBuiltIn => 'A built-in MAXCOM theme cannot be deleted.';

  @override
  String get themeDeleted => 'Theme deleted';

  @override
  String get valRequired => 'Required';

  @override
  String valTooLong(int max) {
    String _temp0 = intl.Intl.pluralLogic(
      max,
      locale: localeName,
      other: 'Too long (at most $max characters)',
      one: 'Too long (at most 1 character)',
    );
    return '$_temp0';
  }

  @override
  String get valNoSpaces => 'Must not contain spaces or control characters';

  @override
  String get valWebAddress => 'Must be a valid web address';

  @override
  String get valStartHttps => 'Must start with https://';

  @override
  String get valNoUserInfo => 'Must not contain a user name or password';

  @override
  String get valNoFragment => 'Must not contain a # part';

  @override
  String get valPublicAddress =>
      'Must be a public internet address (not local or private)';

  @override
  String valRectShape(String shape) {
    return 'Must be an object $shape';
  }

  @override
  String get valUnknownField => 'Unknown field';

  @override
  String get valRectNumbers => 'x, y, w and h must be numbers';

  @override
  String get valCropInside => 'The crop box must lie inside the picture';

  @override
  String get valImageIdBad => 'Invalid picture id';

  @override
  String get valSquareLogoOnly => 'The square box is for the logo only';

  @override
  String get valBgChoice => 'The background must be keep, remove or card';

  @override
  String get valRotateChoice => 'Rotation must be 0, 90, 180 or 270';

  @override
  String get valBool => 'Must be on or off';

  @override
  String valOneOf(String list) {
    return 'Must be one of: $list';
  }

  @override
  String valWholeNumber(int min, int max) {
    return 'Must be a whole number from $min to $max';
  }

  @override
  String get valMustText => 'Must be text';

  @override
  String valMustWhat(String what) {
    return 'Must be $what';
  }

  @override
  String get valWhatPlain => 'plain text';

  @override
  String get valWhatPlainNoHtml => 'plain text without HTML characters';

  @override
  String get valWhatPhone => 'a phone number like 012-345 6789';

  @override
  String get valWhatEmail => 'an email address like name@example.my';

  @override
  String get valWhatHttps => 'an https:// address';

  @override
  String get valWhatWebsite =>
      'a public website address starting with https://, without the characters _ * ~';

  @override
  String get websiteHint =>
      'Example: https://www.contoh.my/siaran-langsung. Leave empty if there is none.';

  @override
  String get websiteHelper =>
      'Sent with the YouTube link in the live stream notice.';

  @override
  String get valWhatValid => 'valid';

  @override
  String valDecimal(int min, int max) {
    return 'Must be a number from $min to $max with at most 4 decimal places, or empty';
  }

  @override
  String get valColourHex =>
      'Write # followed by 6 characters, for example #F6E7B8';

  @override
  String get valAudioFile => 'Must be a valid audio file';

  @override
  String get valTimeValid => 'Must be a valid time';

  @override
  String get valTextOrEmpty => 'Must be text or empty';

  @override
  String get valTextList => 'Must be a list of text';

  @override
  String valItemMax(int max) {
    String _temp0 = intl.Intl.pluralLogic(
      max,
      locale: localeName,
      other: 'An item may have at most $max characters',
      one: 'An item may have at most 1 character',
    );
    return '$_temp0';
  }

  @override
  String get valSourceOrder => 'Must list official, calc and file exactly once';

  @override
  String valMaxImages(int max) {
    String _temp0 = intl.Intl.pluralLogic(
      max,
      locale: localeName,
      other: 'At most $max pictures',
      one: 'At most 1 picture',
    );
    return '$_temp0';
  }

  @override
  String get valImageNames =>
      'Pictures must be an existing name (a-z, 0-9, -) or /uploads/<file name>';

  @override
  String get valUnsupported => 'This setting is not supported';

  @override
  String get valMustObject => 'Must be an object';

  @override
  String get valUnknownSetting => 'Unknown setting';

  @override
  String valSurahAyat(String name, int ayat) {
    String _temp0 = intl.Intl.pluralLogic(
      ayat,
      locale: localeName,
      other: '$name has $ayat verses',
      one: '$name has 1 verse',
    );
    return '$_temp0';
  }

  @override
  String get valAyatOrder =>
      'The start verse must come before the last verse or be the same verse';

  @override
  String get valAyatMax => 'At most 3 verses per display';

  @override
  String get valUnknownFeature => 'Unknown feature';

  @override
  String get valSettingsObject => 'Settings must be an object';

  @override
  String valAlwaysOn(String name) {
    return '$name is always on and cannot be switched off';
  }

  @override
  String get valFromBeforeTo => 'The start date must be before the end date';

  @override
  String get valDate => 'Must be a valid date';

  @override
  String get valTimeHm => 'Must be a valid time (HH:MM)';

  @override
  String get valDateTime => 'Must be a valid date and time';

  @override
  String get valPickDays => 'Choose at least one day';

  @override
  String get valPickTz => 'Choose a time zone from the list';

  @override
  String get valUnknownKind => 'Unknown content kind';

  @override
  String get valItemObject => 'The item must be an object';

  @override
  String get valImageBad => 'Invalid picture';

  @override
  String get valFitBad => 'Invalid picture display';

  @override
  String get valChoiceBad => 'Invalid choice';

  @override
  String get valColourLike => 'The colour must look like #12AB34';

  @override
  String get valFontBad => 'Invalid font';

  @override
  String get valSizeChoice => 'The size must be S, M, L or XL';

  @override
  String get valValueUnknown => 'Unknown value';

  @override
  String get kindHintSeries => 'Series code for a lecture series (optional)';

  @override
  String get kindHintPhone => 'For committee members only, not shown on the TV';

  @override
  String get kindDescPengumuman =>
      'Notices to the congregation for a set period.';

  @override
  String get kindDescHadis => 'Chosen hadith for the hadith card on the TV.';

  @override
  String get errorRequestFailed => 'The request failed';

  @override
  String get errorFeatureNotFound => 'Feature not found';

  @override
  String get tvLangNeedsUpdate => 'Update MAX Kiosk Server to use this choice';

  @override
  String get prayerErrNotFound => 'Not found';

  @override
  String get prayerErrRateLimited => 'Too many searches. Try again in a moment';

  @override
  String get prayerErrOffline =>
      'Searching for a place needs MAXCOM to be online';

  @override
  String get prayerErrUpstream =>
      'The prayer time source is not answering. Try again later';

  @override
  String get prayerErrZonesUpstream =>
      'The zone list cannot be downloaded now. Try again later';

  @override
  String get prayerErrConflict => 'This action can no longer be done';

  @override
  String get prayerErrTooLarge =>
      'The file is too large. Choose a smaller file';

  @override
  String get prayerErrBadType => 'This file type is not supported';

  @override
  String get prayerErrUnavailable => 'The service is not available right now';

  @override
  String get prayerErrInvalidData => 'Invalid data';

  @override
  String get liveSignInFailed => 'YouTube sign-in did not work. Try again.';

  @override
  String get liveStartFailed => 'The broadcast could not be started';

  @override
  String get liveOtherDevice => 'another device';

  @override
  String get liveRateText =>
      'Too many attempts to start a broadcast. Try again in a moment.';

  @override
  String liveRateUntil(String time) {
    return 'Too many broadcasts were started. Try again at $time.';
  }

  @override
  String get liveWarnYoutubeNotSignedIn =>
      'YouTube is not signed in on MAXCOM. The broadcast to the musalla TV is running.';

  @override
  String get liveWarnYoutubeOff => 'YouTube was switched off by the admin';

  @override
  String get liveWarnYoutubeQuota => 'Today\'s YouTube quota is used up.';

  @override
  String get liveWarnYoutubeReauth => 'YouTube sign-in needs to be renewed.';

  @override
  String get liveWarnYoutubeForbidden => 'YouTube refused the request.';

  @override
  String get liveWarnCloudUnreachable => 'YouTube: the cloud cannot be reached';

  @override
  String liveCamUnreachable(String name) {
    return '$name, cannot be reached';
  }

  @override
  String liveCamReady(String name) {
    return '$name, ready';
  }

  @override
  String liveExtBoxPullNote(String camera) {
    return 'On the iPad, MAXCOM pulls the picture and sound from $camera and sends a preview to this iPad. The broadcast combined on MAXCOM reaches the musalla TV and YouTube 1 to 2 seconds late.';
  }

  @override
  String get liveExtControllerOnly =>
      'Camera sound only. This iPad controls the broadcast and shows the preview; it sends no sound.';

  @override
  String get liveExtScreenLock =>
      'Put the iPad near the speaker and keep the screen on. Locking the screen stops the microphone.';

  @override
  String get liveExtRecordingFallback =>
      'No recording is made when the iPad controls the external camera. A copy of the broadcast is on YouTube.';

  @override
  String get liveExtSourceName => 'iPad microphone';

  @override
  String liveExtMicLostCamera(String source) {
    return '$source was cut off. The broadcast continues with the camera sound.';
  }

  @override
  String liveExtMicLostSilent(String source) {
    return '$source was cut off. The broadcast continues without sound.';
  }

  @override
  String get liveExtMicLostHint =>
      'The microphone reconnects automatically and the broadcast goes back to its sound. Keep the iPad screen on.';

  @override
  String get liveExtMicRefused =>
      'The iPad microphone could not be opened. The broadcast continues with the camera sound.';

  @override
  String get liveExtMicRefusedSilent =>
      'The iPad microphone could not be opened and the camera has no sound. The broadcast continues without sound.';

  @override
  String get liveExtChipRealign => 'Aligned again when back';

  @override
  String get liveExtChipOnStart => 'Aligned when the broadcast starts';

  @override
  String get liveExtChipAligned => 'Aligned';

  @override
  String get liveExtChipNotAligned => 'Not aligned yet';

  @override
  String get liveExtChipManual => 'Sound time offset';

  @override
  String get liveExtChipAligning => 'Aligning';

  @override
  String liveExtAlignFailedCamera(String source) {
    return 'Automatic alignment has not worked yet, so the sound of $source may not match the picture. Make sure there is sound in the musalla and the camera can hear it.';
  }

  @override
  String get liveExtAlignFailedSilent =>
      'Automatic alignment has not worked yet. The sound may not match the picture.';

  @override
  String liveExtUseMicOnly(String source) {
    return 'Use $source only';
  }

  @override
  String liveExtCameraNoAudioMic(String source) {
    return 'This camera has no sound. $source is used alone, so there is no sound to line up with the picture.';
  }

  @override
  String get liveExtCameraNoAudioAlone =>
      'This camera has no sound. Choose a microphone from the list. Otherwise the broadcast has no sound.';

  @override
  String get liveExtAllMuted =>
      'All sound sources are muted. The broadcast has no sound.';

  @override
  String get liveExtPreviewRetry => 'The preview was cut off. Reconnecting...';

  @override
  String get liveOnlyEnrol => 'Register a new device';

  @override
  String get liveOnlyRevoke => 'Delete a device';

  @override
  String get liveOnlyRevokeWhy => 'The admin must see the device deleted';

  @override
  String get liveOnlyAddUser => 'Add a user';

  @override
  String get liveOnlyResetPin => 'Reset the PIN';

  @override
  String get liveOnlyAppLock => 'App lock';

  @override
  String get liveOnlyPairDisplay => 'Approve a display pairing';

  @override
  String get liveOnlyYoutubeSign => 'YouTube sign-in and sign-out';

  @override
  String get liveOnlyLive => 'Live broadcast';

  @override
  String get liveOnlyPrayerOps =>
      'Importing, correcting and searching prayer times';

  @override
  String get liveOnlyPrayerData => 'Prayer time data';

  @override
  String get liveOnlyIslamic => 'Islamic content';

  @override
  String get liveOnlyAnalyse => 'Picture analysis';

  @override
  String get liveOnlyUploadRecording => 'Upload a recording to YouTube';

  @override
  String get liveOnlySyncNow => 'Sync now';

  @override
  String get liveOnlyChangePin => 'Change the PIN';

  @override
  String get liveOnlyReportPdf => 'Download the report PDF';

  @override
  String get liveOnlyCountPhoto => 'View the count sheet photo';

  @override
  String get liveOnlyReportShared => 'Record the report sharing';

  @override
  String get liveOnlyFinanceAudit => 'Finance audit history';

  @override
  String get hadisGradeNoteSahih => 'The highest grade';

  @override
  String get hadisGradeNoteHasan => 'Accepted as evidence';

  @override
  String get hadisGradeNoteHasanLi =>
      'Hasan through the support of other narrations';

  @override
  String get hadisGradeNoteDhaif => 'Weak; not shown';

  @override
  String get hadisGradeNoteMaudhu => 'Never shown';

  @override
  String get valWhatThemeName =>
      'a theme name (a-z, 0-9, hyphen, at most 32 characters)';

  @override
  String get valWhatReciter => 'a reciter folder name';

  @override
  String get valWhatCountry => 'a two-letter country code like MY';

  @override
  String get valWhatTimezone => 'a time zone like Asia/Kuala_Lumpur';

  @override
  String get valWhatZone => 'a zone code like SGR01';

  @override
  String get valWhatImageOrEmpty => 'a picture id or empty';

  @override
  String get valWhatFundOrEmpty => 'a fund id or empty';

  @override
  String get valWhatDateOrEmpty => 'a date YYYY-MM-DD or empty';

  @override
  String get kindDescPenceramah => 'Ustaz and ustazah who give the lectures.';

  @override
  String get kindDescKitab => 'Books read in the lectures.';

  @override
  String get kindDescKuliah => 'The lecture schedule shown on the TV.';

  @override
  String get kindDescTicker =>
      'Short lines scrolling at the bottom of the screen.';

  @override
  String get kindDescPoster => 'Full-screen pictures rotating on the TV.';

  @override
  String get kindDescProgramKhas => 'Upcoming events and programmes.';

  @override
  String get kindDescTakwim => 'Important dates in the musalla calendar.';

  @override
  String get kindDescWorldTime => 'Clocks of other cities shown on the TV.';

  @override
  String get kindDescPetugas => 'Imam, bilal and committee members on duty.';

  @override
  String get kindDescTugasan => 'Who is on duty on which day.';

  @override
  String get kindDescZikir => 'Zikir after prayer, in reading order.';

  @override
  String get kindDescTilawahSlot =>
      'Quran recitation played before prayer time.';

  @override
  String get hadisGradeNoteSahihLi =>
      'Sahih through the support of other narrations';

  @override
  String get trustRootMissing => 'The root certificate is missing. Enrol again';

  @override
  String get trustRootInvalid => 'The root certificate is not valid';

  @override
  String get trustRootMismatch => 'The root certificate does not match';

  @override
  String get trustCloudFailed =>
      'The secure connection to the MAXCOM cloud failed.';

  @override
  String get trustBadQr => 'The enrolment QR code is not valid';

  @override
  String get trustRootFetch =>
      'The root certificate could not be fetched from MAXCOM';

  @override
  String get trustNoHttps => 'This MAXCOM has no HTTPS certificate yet';

  @override
  String get imageNotReadable =>
      'This file is not a picture that can be read. Choose a JPEG, PNG or WebP file.';

  @override
  String get errcWrongPin => 'Wrong PIN';

  @override
  String errcLocked(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: 'PIN locked. Try again in $minutes minutes.',
      one: 'PIN locked. Try again in 1 minute.',
    );
    return '$_temp0';
  }

  @override
  String get errcUnlockFailed => 'Unlock did not succeed. Try again.';

  @override
  String get errcPinPolicy => 'The PIN must be 6 digits and not easy to guess';

  @override
  String get errcPinExists => 'A PIN is already set for this user';

  @override
  String get errcPinRequired => 'A PIN is required';

  @override
  String get errcPinMissing => 'No PIN has been set yet';

  @override
  String get errcAppLockOff => 'The app lock is not on';

  @override
  String get errcSuspended => 'This musalla is suspended for now';

  @override
  String get errcBadEnrolCode =>
      'The enrolment code is not valid or has already been used';

  @override
  String get errcOpsAppRequired => 'Use the MAXCOM Ops app for this account';

  @override
  String get errcOpsCliOnly =>
      'This registration is done through the MAXCOM cloud only';

  @override
  String get errcNotOpsUser => 'This user has no MAXCOM Ops role';

  @override
  String get errcOpsDeviceLimit =>
      'This user has reached the MAXCOM Ops registration limit';

  @override
  String get errcNotOpsDevice => 'This device is not for MAXCOM Ops';

  @override
  String get errcBadRequest => 'The request is not valid';

  @override
  String get errcBadName => 'The name is not valid';

  @override
  String get errcBadRoles => 'The roles are not valid';

  @override
  String get errcBadTtl => 'The code validity period is not valid';

  @override
  String get errcBadDevice => 'The device is not valid';

  @override
  String get errcBadChoice => 'The choice is not valid';

  @override
  String get errcUserNotFound => 'User not found';

  @override
  String get errcDeviceNotFound => 'Device not found';

  @override
  String get errcNotFound => 'Not found';

  @override
  String get errcPairGone =>
      'This screen pairing has ended or has already been used';

  @override
  String get errcBadPairCode => 'The pairing code is not correct';

  @override
  String get errcKuliahNotFound => 'Lecture not found';

  @override
  String get errcUploadNotFound => 'Upload not found';

  @override
  String get errcLastAdmin => 'There must be at least one active admin';

  @override
  String get errcLastSuperadmin =>
      'There must be at least one active MAXCOM Administrator';

  @override
  String get errcLastAdminDevice => 'Register another admin\'s device first';

  @override
  String get errcRefMismatch =>
      'The user ID does not match. Open the user page again and retry';

  @override
  String get errcOwnAccount => 'You cannot delete your own account';

  @override
  String get errcPhoneRequired => 'A phone number is required';

  @override
  String get errcBadPhone => 'The phone number is not valid';

  @override
  String get errcPhoneTaken =>
      'This phone number is already used by another user';

  @override
  String get errcSuperadminCliOnly =>
      'This role can only be managed through the MAXCOM CLI';

  @override
  String get errcSuperadminCloudOnly =>
      'Manage MAXCOM Administrators through the MAXCOM cloud';

  @override
  String get errcSuperadminExists => 'A MAXCOM Administrator already exists';

  @override
  String get errcBoxOnly =>
      'A device code must be made at the musalla. Use the musalla admin\'s phone on the musalla Wi-Fi.';

  @override
  String get errcNotEmpty =>
      'This musalla still has data and cannot be deleted';

  @override
  String get errcModuleOff => 'This module is not turned on';

  @override
  String get errcLiveBusy =>
      'A live broadcast is running. Try again when it ends.';

  @override
  String get errcControlUnsupported =>
      'This camera cannot be controlled from MAXCOM, so control cannot be switched on.';

  @override
  String get errcCameraActionNotSupported =>
      'This camera does not support that command.';

  @override
  String get errcNoCamera => 'No camera is saved yet.';

  @override
  String get errcBadAddress => 'The camera address is not valid';

  @override
  String get errcUnknownVideo =>
      'That video is not one of this musalla\'s broadcasts';

  @override
  String get ra4StopNotYet => 'The broadcast has not stopped yet. Try again.';

  @override
  String get ra4StopRetry => 'Try again';

  @override
  String get ra4EndedByBox => 'The broadcast was ended by MAXCOM.';

  @override
  String get ra4StillLive =>
      'The broadcast is still running. Open Live to stop it.';

  @override
  String get ra4CameraName => 'External camera';

  @override
  String get ra4CameraStoppedByIpad =>
      'The camera was stopped by the iPad. Open this screen again.';

  @override
  String get ra4CamNotRtsp => 'The address must start with rtsp://';

  @override
  String get ra4CamNotIpv4 =>
      'Use the camera\'s IPv4 address on the musalla network (like 10.168.1.20), not a name.';

  @override
  String get ra4CamNotPrivate =>
      'The address must be on a private network (10.x.x.x, 172.16 to 172.31 or 10.168.x.x).';

  @override
  String get ra4CamIsBox =>
      'This is MAXCOM\'s own address. Enter the camera\'s address.';

  @override
  String get ra4CamBadPort => 'The port must be a number from 1 to 65535.';

  @override
  String get ra4CamBadLogin =>
      'The login in the address holds a character that must be percent-encoded (write @ as %40).';

  @override
  String get ra4CamBadPath =>
      'The address path holds a character that is not allowed (a space, a quote or #).';

  @override
  String get ra4CamTooLong =>
      'The address is too long (at most 400 characters).';

  @override
  String get errcUnusable => 'This sound input cannot be used';

  @override
  String get errcCameraError => 'The camera could not be processed';

  @override
  String get errcCameraNotConfigured => 'No camera has been set up yet';

  @override
  String get errcUnavailable =>
      'The service is not available right now. Try again later.';

  @override
  String get errcBadClaim => 'The MAXCOM registration is not valid';

  @override
  String get errcWorkerUnreachable =>
      'MAXCOM cannot check the registration right now. Try again.';

  @override
  String get errcClaimPending => 'Pending MAXCOM approval';

  @override
  String get errcBoxRevoked => 'This MAXCOM has been revoked by the cloud';

  @override
  String get errcYoutubeQuota =>
      'The daily YouTube limit has been reached. Try again tomorrow.';

  @override
  String get errcYoutubeReauthorise => 'The YouTube sign-in must be done again';

  @override
  String get errcYoutubeNotConfigured => 'YouTube has not been set up';

  @override
  String get errcYoutubeForbidden => 'YouTube refused this action';

  @override
  String get errcYoutubeNotFound => 'The YouTube video was not found';

  @override
  String get errcYoutubeNetwork => 'Cannot reach YouTube. Try again.';

  @override
  String get errcYoutubeAtBox =>
      'YouTube sign-in is now made on the MAXCOM at the musalla. Update the app and try on the musalla Wi-Fi.';

  @override
  String get errcCatchupOff =>
      'Uploading recordings to YouTube is not turned on';

  @override
  String get errcVideoMismatch => 'The video does not match this upload';

  @override
  String get errcUploadExpired => 'This upload has expired';

  @override
  String get errcTooManyUploads => 'Too many uploads are running';

  @override
  String get errcUnknownLiveVideo => 'That live broadcast is not known';

  @override
  String get errcThemeGone => 'The check has expired. Check the file again.';

  @override
  String get errcThemeInUse =>
      'This theme is in use. Choose another theme first.';

  @override
  String get errcThemeBuiltIn => 'A built-in MAXCOM theme cannot be deleted';

  @override
  String get errcImportLimitDay =>
      'Today\'s file limit for timetable import has been reached. Try again tomorrow.';

  @override
  String get errcImportLimitMonth =>
      'This month\'s file limit for timetable import has been reached. Try again next month.';

  @override
  String get errcImportNotComplete =>
      'The timetable was not read completely. Tap Try again, or choose a clearer picture that shows the whole timetable.';

  @override
  String get errcImportReaderFailed =>
      'Reading the timetable failed. Try again in a moment. If it keeps failing, choose another picture.';

  @override
  String get errcImportReaderStopped =>
      'Reading the timetable was stopped before it finished. Try again.';

  @override
  String get errcImportReaderUnavailable =>
      'The timetable reading service is not available yet. Try again later, or add the lectures one by one.';

  @override
  String get errcImportReaderWaiting =>
      'Reading the timetable stalled because this file could not be read clearly. Choose a clearer picture and try again.';

  @override
  String get errcServerBusy => 'The server is busy. Try again in a moment.';

  @override
  String errcContentInUse(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Still used by $count upcoming lectures',
      one: 'Still used by 1 upcoming lecture',
    );
    return '$_temp0';
  }

  @override
  String get errcAssetMissing => 'That picture is no longer there';

  @override
  String get errcHadisFull => 'The hadith limit has been reached';

  @override
  String get errcEntryExists => 'This record already exists';

  @override
  String get errcUncertain =>
      'Check whether that action has already taken place';

  @override
  String get liveOnlyThemeCheck => 'Check a theme file';

  @override
  String get liveOnlyThemeInstall => 'Install a theme';

  @override
  String get liveOnlyThemeDelete => 'Delete a theme';

  @override
  String get liveOnlyRecoveryCode => 'Make a recovery code';

  @override
  String get liveOnlyLeave => 'Leave the musalla';

  @override
  String get liveOnlyLogout => 'Sign out';

  @override
  String get errcSurauNotFound => 'Musalla not found';

  @override
  String get errcSurauRequired => 'No musalla selected';

  @override
  String get errcNotRegistered =>
      'This MAXCOM has not registered, or its registration has expired';

  @override
  String get errcCodeMismatch =>
      'The claim code does not match this registration';

  @override
  String get errcNoWorker =>
      'The MAXCOM service is not set up on this cloud yet';

  @override
  String get errcWorker =>
      'The MAXCOM service cannot be reached or refused the request';

  @override
  String get errcNotLinked => 'This MAXCOM has already been revoked';

  @override
  String get errcBadBoxName => 'The MAXCOM name must be 1 to 60 characters';

  @override
  String get errcNotSupport => 'This user is not a MAXCOM Support user';

  @override
  String get errcEsolatUnreachable =>
      'e-Solat cannot be reached right now. Try again.';

  @override
  String get errcAlreadyLinked =>
      'This MAXCOM is already linked or approved. Use Revoke, not Reject.';

  @override
  String errcEsolatNoRecord(int year, String zone) {
    return 'e-Solat has not published the $year prayer times for zone $zone yet. Try again later or import a CSV file.';
  }

  @override
  String errcCsvYearMismatch(int year, String from, String to) {
    return 'This file is not for the year $year ($from to $to)';
  }

  @override
  String get errcNoOfficialSource =>
      'This country has no official source. Use a file or calculation.';

  @override
  String errcUndoBlocked(String date, String by) {
    return 'This import cannot be undone because the day $date was replaced or corrected on $by';
  }

  @override
  String get ra2Month1 => 'January';

  @override
  String get ra2Month2 => 'February';

  @override
  String get ra2Month3 => 'March';

  @override
  String get ra2Month4 => 'April';

  @override
  String get ra2Month5 => 'May';

  @override
  String get ra2Month6 => 'June';

  @override
  String get ra2Month7 => 'July';

  @override
  String get ra2Month8 => 'August';

  @override
  String get ra2Month9 => 'September';

  @override
  String get ra2Month10 => 'October';

  @override
  String get ra2Month11 => 'November';

  @override
  String get ra2Month12 => 'December';

  @override
  String get ra2MonthShort1 => 'Jan';

  @override
  String get ra2MonthShort2 => 'Feb';

  @override
  String get ra2MonthShort3 => 'Mar';

  @override
  String get ra2MonthShort4 => 'Apr';

  @override
  String get ra2MonthShort5 => 'May';

  @override
  String get ra2MonthShort6 => 'Jun';

  @override
  String get ra2MonthShort7 => 'Jul';

  @override
  String get ra2MonthShort8 => 'Aug';

  @override
  String get ra2MonthShort9 => 'Sep';

  @override
  String get ra2MonthShort10 => 'Oct';

  @override
  String get ra2MonthShort11 => 'Nov';

  @override
  String get ra2MonthShort12 => 'Dec';

  @override
  String get ra2Weekday1 => 'Monday';

  @override
  String get ra2Weekday2 => 'Tuesday';

  @override
  String get ra2Weekday3 => 'Wednesday';

  @override
  String get ra2Weekday4 => 'Thursday';

  @override
  String get ra2Weekday5 => 'Friday';

  @override
  String get ra2Weekday6 => 'Saturday';

  @override
  String get ra2Weekday7 => 'Sunday';

  @override
  String get ra2WeekdayShort1 => 'Mon';

  @override
  String get ra2WeekdayShort2 => 'Tue';

  @override
  String get ra2WeekdayShort3 => 'Wed';

  @override
  String get ra2WeekdayShort4 => 'Thu';

  @override
  String get ra2WeekdayShort5 => 'Fri';

  @override
  String get ra2WeekdayShort6 => 'Sat';

  @override
  String get ra2WeekdayShort7 => 'Sun';

  @override
  String get ra2PrayerImsak => 'Imsak';

  @override
  String get ra2PrayerSubuh => 'Fajr';

  @override
  String get ra2PrayerSyuruk => 'Sunrise';

  @override
  String get ra2PrayerZohor => 'Dhuhr';

  @override
  String get ra2PrayerAsar => 'Asr';

  @override
  String get ra2PrayerMaghrib => 'Maghrib';

  @override
  String get ra2PrayerIsyak => 'Isha';

  @override
  String get ra2PrayerDhuha => 'Duha';

  @override
  String get ra2MethodMwl => 'Muslim World League';

  @override
  String get ra2MethodEgyptian => 'Egypt';

  @override
  String get ra2MethodKarachi => 'Karachi';

  @override
  String get ra2MethodUmmAlQura => 'Umm al-Qura';

  @override
  String get ra2MethodDubai => 'Dubai';

  @override
  String get ra2MethodQatar => 'Qatar';

  @override
  String get ra2MethodKuwait => 'Kuwait';

  @override
  String get ra2MethodMoonsighting => 'Moonsighting Committee';

  @override
  String get ra2MethodSingapore => 'Singapore';

  @override
  String get ra2MethodTehran => 'Tehran';

  @override
  String get ra2MethodTurkey => 'Turkey (Diyanet)';

  @override
  String get ra2MethodNorthAmerica => 'North America (ISNA)';

  @override
  String get ra2MethodJakim => 'JAKIM 18/18';

  @override
  String get ra2MethodKemenag => 'Kemenag Indonesia 20/18';

  @override
  String get ra2MethodUoif => 'UOIF France 12/12';

  @override
  String get ra2MethodMorocco => 'Morocco 19/17';

  @override
  String get ra2MethodAlgeria => 'Algeria 18/17';

  @override
  String get ra2MethodRussia => 'Russia 16/15';

  @override
  String get ra2WarnNoDataToday => 'There is no prayer time data for today';

  @override
  String get ra2WarnNotLocated =>
      'The musalla location is not set; prayer times cannot be calculated';

  @override
  String get ra2WarnEmergencyToday => 'Today uses a temporary calculation';

  @override
  String get ra2WarnZoneNoDataFetch =>
      'There is no data for this zone; MAXCOM will download it';

  @override
  String get ra2WarnZoneNoDataManual =>
      'There is no data for this zone; upload data or turn on automatic download';

  @override
  String get ra2FieldDate => 'Date';

  @override
  String ra2RowMissingColumn(String field) {
    return 'Column $field is missing';
  }

  @override
  String ra2RowMasjidOnly(String field) {
    return 'Column $field is for mosques only';
  }

  @override
  String ra2RowEmpty(String field) {
    return '$field is empty';
  }

  @override
  String ra2RowInvalid(String field) {
    return '$field is not valid';
  }

  @override
  String ra2RowOutOfRange(String field) {
    return '$field is out of range';
  }

  @override
  String get ra2RowDuplicate => 'Repeated date';

  @override
  String get ra2RowBeforeMidnight => 'The derived Imsak falls before midnight';

  @override
  String get ra2RowOrder => 'The times are not in order';

  @override
  String get ra2RowNoRows => 'The file has no prayer time rows';

  @override
  String get ra2RowTooMany => 'The file has too many rows';

  @override
  String get ra2RowGap => 'A date is missing before this row';

  @override
  String get ra2CsvRecorded =>
      'Recorded in Import records; it can be undone there.';

  @override
  String get ra2NoOfficialCard =>
      'This country has no official source. Upload a file or use calculation.';

  @override
  String valRange(int min, int max) {
    return '$min to $max';
  }

  @override
  String contentRefDeleted(String what) {
    return '$what deleted';
  }

  @override
  String contentInUseDates(String dates) {
    return 'Dates: $dates';
  }

  @override
  String get errcAlreadyVoided => 'This entry has already been cancelled';

  @override
  String get errcOpeningExists => 'This fund already has an opening balance';

  @override
  String get errcOpeningFundFixed =>
      'An opening balance cannot be moved to another fund';

  @override
  String get ra3MonthNames =>
      'January|February|March|April|May|June|July|August|September|October|November|December';

  @override
  String ra3LateEntries(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n entries arrived after this month was closed',
      one: '1 entry arrived after this month was closed',
    );
    return '$_temp0';
  }

  @override
  String get ra3AskAdminClose => 'Ask an admin to close this month';

  @override
  String get ra3LateEntriesShow => 'View entries';

  @override
  String get ra5CodeUnknown => 'The code is not recognised';

  @override
  String get ra5CodeUnknownBody =>
      'Check the code you typed, or ask the admin for a new one.';

  @override
  String get ra5CodeInvalid =>
      'This is not a MAXCOM enrolment code. Scan the QR again or paste the whole text.';

  @override
  String ra5UnlockTooMany(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: 'Too many attempts. Try again in $minutes minutes',
      one: 'Too many attempts. Try again in 1 minute',
    );
    return '$_temp0';
  }

  @override
  String get ra5OfflineClosed =>
      'Offline unlock is closed. Connect to MAXCOM to unlock.';

  @override
  String get ra5RoleSupport => 'MAXCOM Support';

  @override
  String get ra5ListSeparator => ', ';

  @override
  String get ra5SealCheckFailed =>
      'The PIN cannot be checked right now. Connect to MAXCOM and try again.';

  @override
  String get ra5LeaveHint =>
      'Leaving the musalla is the only way to remove this device. The last admin must first enrol another admin device.';

  @override
  String get ra6SyncErrorChip => 'Sync error';

  @override
  String get ra6SyncErrorShort => 'Error';

  @override
  String get ra6RefusedMonthClosed => 'Refused: the month is already closed';

  @override
  String get ra6RefusedFundArchived => 'Refused: the fund is archived';

  @override
  String get ra6RefusedAlreadyVoided => 'Refused: the entry is already voided';

  @override
  String get ra6RefusedOpeningExists =>
      'Refused: an opening balance already exists';

  @override
  String get ra6RefusedBlobMissing => 'The picture is no longer on this device';

  @override
  String get ra6RefusedUserInactive => 'Refused: the user is not active';

  @override
  String get ra6RefusedLastAdmin => 'Refused: there must be at least one admin';

  @override
  String get ra6Rejected => 'Rejected';

  @override
  String get ra6CopyDetails => 'Copy details';

  @override
  String get ra6DetailsCopied => 'Details copied';

  @override
  String ra6ConflictPartial(String names) {
    return 'Some settings were not saved because a newer change exists: $names';
  }

  @override
  String get ra6ConflictEntityFinance => 'Finance entry';

  @override
  String get ra6SettingsSavedQueued => 'Saved on this device, waiting to sync';

  @override
  String get ra6AppLockNeedsBox => 'Needs a connection to MAXCOM';

  @override
  String ra6RangeTo(String min, String max) {
    return '$min to $max';
  }

  @override
  String ra6FeatureNeeds(String name) {
    return 'Turn on $name first';
  }

  @override
  String get ra6TplLabel => 'Lecture label';

  @override
  String get ra6TplSpeaker => 'Speaker';

  @override
  String get ra6TplTopic => 'Topic';

  @override
  String get ra6TplBook => 'Book';

  @override
  String get ra6TplSurau => 'Musalla name';

  @override
  String get ra6TplDate => 'Date';

  @override
  String get ra6TplTime => 'Time';

  @override
  String get ra6LiveBadge => 'LIVE';

  @override
  String get ra6LinkCloudError => 'MAXCOM cloud: sync error';

  @override
  String get ra6LinkBoxError => 'MAXCOM at the musalla: error';

  @override
  String get liveNoticeShare => 'Share the link';

  @override
  String get liveNoticeTitle => 'Live broadcast notice';

  @override
  String get liveNoticeEditHint => 'Check and edit the text before sharing.';

  @override
  String get liveNoticeToOne => 'Send to one person';

  @override
  String get liveNoticeReset => 'Restore original text';

  @override
  String get liveNoticePickTitle => 'Send to whom?';

  @override
  String get liveNoticePickSearch => 'Search by name';

  @override
  String get liveNoticePickEmpty => 'No user found.';

  @override
  String get liveNoticeStarted => 'The live broadcast is running.';

  @override
  String get liveNoticeShareGo => 'Share';

  @override
  String get liveNoticeCardBadge => 'LIVE';

  @override
  String get liveNoticePictureFailed =>
      'The picture could not be made. Only the text was shared.';

  @override
  String get liveNoticeCopiedCaption =>
      'Text copied, paste it as the caption if the text does not appear';

  @override
  String get liveNoticeQrHint =>
      'Scan with a phone camera. WhatsApp will open with this message.';

  @override
  String get liveNoticeEditDone => 'Done';

  @override
  String get liveNoticeEditText => 'Edit text';

  @override
  String get liveNoticeNoPicture => 'No picture';

  @override
  String get liveNoticeMore => 'More';

  @override
  String get liveNoticeToSelf => 'Send to myself';

  @override
  String get liveNoticeCopy => 'Copy text';

  @override
  String get liveNoticeFromPhone => 'Send from a phone';

  @override
  String get liveNoticeWhatsApp => 'Share to WhatsApp';

  @override
  String get liveNoticeCopied => 'Text copied. Paste it in WhatsApp.';

  @override
  String get liveNoticeShareFailed => 'The text could not be shared.';

  @override
  String liveNoticeEditedBy(String name, String time) {
    return 'Edited by $name, $time';
  }

  @override
  String get liveNoticeChangedMeanwhile =>
      'The text was changed by someone else. The latest text is shown; check it before sharing.';

  @override
  String waOpensTo(String number) {
    return 'WhatsApp opens straight to $number';
  }

  @override
  String get liveNoticeOpenGo => 'Open WhatsApp';

  @override
  String get liveNoticeWhatsAppFailed => 'WhatsApp could not be opened.';

  @override
  String get peopleNeedsUpdate =>
      'Update MAX Kiosk Server to use this function';

  @override
  String get peopleFlagsBoxOnly =>
      'Active status shows when you are on the musalla Wi-Fi.';

  @override
  String get peopleNeedsAction => 'Needs action';

  @override
  String get peopleNoAdminPhone =>
      'No admin has an active phone. Enrol an admin phone.';

  @override
  String get peopleActiveToday => 'active today';

  @override
  String get peopleActiveYesterday => 'active yesterday';

  @override
  String peopleActiveDaysAgo(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'active $n days ago',
      one: 'active 1 day ago',
    );
    return '$_temp0';
  }

  @override
  String peopleUnusedDays(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'unused for $n days',
      one: 'unused for 1 day',
    );
    return '$_temp0';
  }

  @override
  String get peopleInactiveBadge => 'Inactive';

  @override
  String usersAllActive(int n) {
    return 'All users active ($n)';
  }

  @override
  String usersDeviceCount(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n devices',
      one: '1 device',
      zero: 'No devices yet',
    );
    return '$_temp0';
  }

  @override
  String usersNoDeviceYet(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Added $n days ago, no phone enrolled yet',
      one: 'Added 1 day ago, no phone enrolled yet',
    );
    return '$_temp0';
  }

  @override
  String get usersQrButton => 'QR code';

  @override
  String get usersUnlock => 'Unlock';

  @override
  String usersUnlocked(String name) {
    return 'The PIN of $name is unlocked. The PIN is unchanged.';
  }

  @override
  String usersLockedUntil(String time) {
    return 'PIN locked until $time. The lock ends by itself, or unlock it now.';
  }

  @override
  String usersSuggestDeactivate(String name) {
    return '$name has not used the app for over 90 days. Deactivate?';
  }

  @override
  String usersDeactivatedFold(int n) {
    return 'Deactivated ($n)';
  }

  @override
  String get usersDeactivatedHint =>
      'Cannot unlock. The name stays in old records.';

  @override
  String usersDeactivatedOn(String date) {
    return 'Deactivated $date';
  }

  @override
  String usersAutoDeleteIn(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Deleted automatically in $n days',
      one: 'Deleted automatically in 1 day',
      zero: 'Deleted automatically today',
    );
    return '$_temp0';
  }

  @override
  String get usersActivate => 'Reactivate';

  @override
  String usersActivated(String name) {
    return '$name is active again. Enrol a phone with a new QR code.';
  }

  @override
  String get usersRecoveryFold => 'Recovery code';

  @override
  String get usersRecoveryHint => 'To get back in if every admin phone is lost';

  @override
  String get usersRolesFold => 'What each role can do';

  @override
  String get usersHintDismiss => 'Close';

  @override
  String get userRename => 'Rename';

  @override
  String get userRenameTitle => 'Rename';

  @override
  String get userRenameBody =>
      'The new name is used from now on in the app and lists.';

  @override
  String get userRenameHistory =>
      'Old records do not change. The change log and finance keep showing the name used at the time.';

  @override
  String get userRenameSave => 'Save name';

  @override
  String userRenamed(String name) {
    return 'Name changed to $name.';
  }

  @override
  String userNameTaken(String name) {
    return 'A user named $name already exists. Save anyway?';
  }

  @override
  String get nameInvalid => 'The name must be 1 to 80 characters';

  @override
  String userDevicesOf(String name, int n) {
    return 'Devices of $name ($n)';
  }

  @override
  String userAddedBy(String date, String name) {
    return 'Added $date by $name';
  }

  @override
  String get deviceEdit => 'Edit';

  @override
  String get deviceNameLabel => 'Device name';

  @override
  String get deviceNameHint =>
      'Example: Phone of Ustaz Ahmad, treasurer desk iPad';

  @override
  String get deviceRenameHistory =>
      'Old change log lines keep the old name of this device.';

  @override
  String get deviceRenamed => 'Device name saved.';

  @override
  String deviceOwnedBy(String name, String platform, String date) {
    return 'Belongs to $name. $platform, enrolled $date';
  }

  @override
  String get deviceRemoveThis => 'Delete this device';

  @override
  String get deviceRemoveHint =>
      'This device can no longer open the app. To use it again, enrol it with a new QR code.';

  @override
  String devicesUnusedCard(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n devices unused for over 60 days',
      one: '1 device unused for over 60 days',
    );
    return '$_temp0';
  }

  @override
  String get devicesUnusedHint =>
      'Old records stay. The owner can enrol again with a new QR code.';

  @override
  String get devicesRemoveAll => 'Delete all';

  @override
  String devicesRemoveAllConfirm(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Delete $n unused devices?',
      one: 'Delete 1 unused device?',
    );
    return '$_temp0';
  }

  @override
  String devicesRemovedSome(int n, int m) {
    return '$n deleted, $m skipped';
  }

  @override
  String get devicesSkipOwn => 'this device itself';

  @override
  String get devicesSkipInUse => 'used recently';

  @override
  String get devicesSkipLastAdmin => 'the last admin phone';

  @override
  String get devicesLastAdmin => 'Enrol another admin device first';

  @override
  String devicesOpenCodes(int n) {
    return 'Unused codes ($n)';
  }

  @override
  String devicesCodeExpiresIn(String device, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$device, expires in $n minutes',
      one: '$device, expires in 1 minute',
    );
    return '$_temp0';
  }

  @override
  String get devicesEndCode => 'End the code';

  @override
  String get devicesCodeEnded => 'Code ended.';

  @override
  String get devicesRemovedNote =>
      'A deleted device leaves the list at once. Its entries stay in the Change log.';

  @override
  String get tvBoxTitle => 'MAXCOM at the musalla';

  @override
  String tvExtraScreens(int n) {
    return 'Extra screens ($n)';
  }

  @override
  String tvPairedSeen(String date, String ago) {
    return 'Paired $date, seen $ago';
  }

  @override
  String tvNotSeenDays(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Not seen for $n days',
      one: 'Not seen for 1 day',
    );
    return '$_temp0';
  }

  @override
  String get tvPairNew => 'Pair a new screen';

  @override
  String get tvNoneWaiting => 'No screen is waiting.';

  @override
  String get tvOn => 'On';

  @override
  String get devicesSkipTv => 'a TV screen';

  @override
  String get devicesSkipGone => 'already gone';

  @override
  String tvPaired(String date) {
    return 'Paired $date';
  }

  @override
  String get tvSeenNow => 'just now';

  @override
  String tvSeenMinutes(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n minutes ago',
      one: '1 minute ago',
    );
    return '$_temp0';
  }

  @override
  String tvSeenHours(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n hours ago',
      one: '1 hour ago',
    );
    return '$_temp0';
  }

  @override
  String tvSeenDays(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n days ago',
      one: '1 day ago',
    );
    return '$_temp0';
  }

  @override
  String addStep(int n) {
    return 'Step $n of 3';
  }

  @override
  String get addWhatRole => 'What will they do?';

  @override
  String get addNameHint =>
      'A name the other committee members know. It can be changed later.';

  @override
  String get addRoleAjk => 'View only: prayer times, content, finance';

  @override
  String get addRoleBendahari => 'Records donations and expenses';

  @override
  String get addRoleMedia => 'Announcements and posters on the TV screen';

  @override
  String get addRoleLive => 'Live broadcasts and recordings';

  @override
  String get addRoleAdmin => 'Everything, including users and devices';

  @override
  String addDeviceSummary(String device, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$device, code valid for $n minutes',
      one: '$device, code valid for 1 minute',
    );
    return '$_temp0';
  }

  @override
  String get addChangeDevice => 'Change the device name or the duration';

  @override
  String addDefaultDevice(String name) {
    return 'Phone of $name';
  }

  @override
  String get addSaveAndQr => 'Save and make a QR code';

  @override
  String addSavedNoQr(String name) {
    return '$name saved. Make the QR code when you are on the musalla Wi-Fi.';
  }

  @override
  String addScanTitle(String name) {
    return '$name scans this code with MAX Admin Client';
  }

  @override
  String get addShare => 'Share';

  @override
  String addShareConfirmTitle(String name) {
    return 'Send to $name only';
  }

  @override
  String addShareConfirmBody(String name) {
    return 'Not to a group. Anyone who holds this code on the musalla Wi-Fi can sign in as $name until the code is used.';
  }

  @override
  String addShareText(String name, String surau, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other:
          'MAXCOM invitation for $name at $surau. Valid for $n minutes and single use. On the musalla Wi-Fi, open MAX Admin Client, choose \"Enter the code manually\" and paste the text below. Do not share it with anyone else.',
      one:
          'MAXCOM invitation for $name at $surau. Valid for 1 minute and single use. On the musalla Wi-Fi, open MAX Admin Client, choose \"Enter the code manually\" and paste the text below. Do not share it with anyone else.',
    );
    return '$_temp0';
  }

  @override
  String get addShareAdminInPerson =>
      'A code for an admin must be scanned in front of you while the app lock is off.';

  @override
  String get addShareUnavailable =>
      'Sharing is not available on this MAXCOM. Show the QR code.';

  @override
  String get addLockOffHint =>
      'The app lock is off. Turn it on in Configuration for more security.';

  @override
  String addWaiting(String name) {
    return 'Waiting for $name to enrol';
  }

  @override
  String get addEndCode => 'End this code';

  @override
  String addDoneTitle(String name) {
    return '$name is in';
  }

  @override
  String addDoneBody(String roles) {
    return 'They can use the app as $roles from now on.';
  }

  @override
  String addDoneDevice(String platform, String time) {
    return '$platform, enrolled $time';
  }

  @override
  String addNotTheirs(String name) {
    return 'Not $name\'s phone? Delete this device';
  }

  @override
  String addReuseWarning(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'This code was tried again $n times after that.',
      one: 'This code was tried again once after that.',
    );
    return '$_temp0';
  }

  @override
  String get addAnother => 'Add another user';

  @override
  String get addBackToList => 'Back to the list';

  @override
  String get thisDeviceRename => 'Rename this device';

  @override
  String get liveOnlyRename => 'Rename a device';

  @override
  String get liveOnlyUnlock => 'Unlock a PIN';

  @override
  String get liveOnlyCodes => 'Manage enrolment codes';

  @override
  String get liveOnlyActivity => 'See active status';

  @override
  String get liveOnlyDeleteUser => 'Delete a user';

  @override
  String get liveOnlyRestoreUser => 'Restore a user';

  @override
  String get liveOnlyPhone => 'Change a phone number';

  @override
  String get idLabel => 'ID';

  @override
  String get idPending => 'No ID yet';

  @override
  String get searchNameOrId => 'Search name or ID';

  @override
  String get userDelete => 'Delete user';

  @override
  String userDeleteTitle(String name) {
    return 'Delete $name?';
  }

  @override
  String userDeleteBody(String name, String ref) {
    return '$name ($ref) can no longer sign in and disappears from every list. All of their devices are deleted and their phone number is erased. The change log and finance records keep this name and ID.';
  }

  @override
  String userDeleted(String name) {
    return '$name deleted.';
  }

  @override
  String get userDeleteSelf => 'You cannot delete your own account';

  @override
  String get userDeleteLastAdmin => 'There must be at least one active admin';

  @override
  String get userRestore => 'Restore';

  @override
  String userRestored(String name) {
    return '$name restored as deactivated. Reactivate and enrol a phone with a new QR code.';
  }

  @override
  String get auditUserDeleted => 'User deleted';

  @override
  String get auditDeviceDeleted => 'Device deleted';

  @override
  String get auditPhoneChanged => 'Phone number changed';

  @override
  String get autoCleanNote =>
      'Devices unused for 180 days and users deactivated for 365 days are deleted automatically. History stays.';

  @override
  String autoCleanSoon(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Deleted automatically in $n days',
      one: 'Deleted automatically in 1 day',
    );
    return '$_temp0';
  }

  @override
  String get phoneLabel => 'Phone number';

  @override
  String get phoneLabelOptional => 'Phone number for WhatsApp (optional)';

  @override
  String get phoneNone => 'No phone number';

  @override
  String get phoneCleared => 'Phone number removed.';

  @override
  String get phoneHint => 'Example: 012-000 0000';

  @override
  String get phoneInvalid =>
      'The phone number is not valid. For a number outside Malaysia, start with + and the country code.';

  @override
  String phoneTaken(String ref) {
    return 'This number is already used by another user ($ref).';
  }

  @override
  String get phoneFill => 'Fill in the number';

  @override
  String get phoneDuplicate => 'Same phone number as another user';

  @override
  String get phoneSaved => 'Phone number saved.';

  @override
  String get phoneEdit => 'Change number';

  @override
  String get phonePrivate =>
      'Only an admin and the person themselves can see this number.';

  @override
  String waTo(String name) {
    return 'WhatsApp to $name';
  }

  @override
  String get waUnavailable => 'WhatsApp could not be opened. Use Share.';

  @override
  String get waUnavailablePage => 'WhatsApp is not available on this phone.';

  @override
  String get shareContinue => 'Continue';

  @override
  String userRestoreTitle(String name) {
    return 'Restore $name?';
  }

  @override
  String userRestoreBody(String name, String ref) {
    return '$name ($ref) comes back to the list as deactivated, with no devices. Reactivate and enrol a phone with a new QR code.';
  }

  @override
  String get phoneSave => 'Save';

  @override
  String get userDeleteHint =>
      'This person leaves the list and can no longer sign in. History stays. They can be restored from the Change log.';

  @override
  String get a6Other => 'Other';

  @override
  String needsBoth(String first, String second) {
    return '$first and $second';
  }

  @override
  String get errVideoTooBig =>
      'The video is too big. At most 300 MB and 720p; shrink or trim it in the phone\'s Gallery first.';

  @override
  String get errVideoTooLong =>
      'The video is too long. At most 10 minutes; trim it in the phone\'s Gallery first.';

  @override
  String get errVideoNotH264 =>
      'The video must be an MP4 with H.264. Pick another video or change its format first.';

  @override
  String get errVideoNoSpace =>
      'MAXCOM does not have enough storage. Delete an old video first.';

  @override
  String get errVideoUploadFailed =>
      'The video upload failed. Make sure the phone is still on the musalla Wi-Fi, then try again.';

  @override
  String get kindDescVideo =>
      'Videos you upload or take from YouTube, played full screen on the TV.';

  @override
  String get videoSourceLabel => 'Video source';

  @override
  String get videoSourceUpload => 'Upload';

  @override
  String get videoSourceYoutube => 'YouTube';

  @override
  String get videoSourceRakaman => 'Recording';

  @override
  String get videoAfterPrayerLabel => 'Play after the post-prayer zikir';

  @override
  String get videoAfterPrayerNone => 'No';

  @override
  String get videoAfterPrayerZohor => 'Dhuhr (Jumu\'ah on Friday)';

  @override
  String get videoAfterPrayerHint =>
      'When chosen, this video leaves the normal rotation. The TV plays it once a day, after that prayer\'s zikir screen, on the days and dates chosen.';

  @override
  String get videoPick => 'Choose a video from the phone';

  @override
  String get videoPickAgain => 'Choose another video';

  @override
  String get videoChecking => 'Checking the video...';

  @override
  String videoCompressing(int percent) {
    return 'Shrinking the video to 720p... $percent%';
  }

  @override
  String videoUploading(int percent) {
    return 'Uploading to MAXCOM... $percent%';
  }

  @override
  String get videoUploadedOk => 'Uploaded to MAXCOM';

  @override
  String videoPickedLine(String name, String size) {
    return '$name ($size)';
  }

  @override
  String get videoCloudNote =>
      'Videos can only be uploaded on the musalla Wi-Fi. Connect the phone to the musalla Wi-Fi, or add a YouTube video (possible from anywhere).';

  @override
  String videoStorageLeft(String size) {
    return 'Box storage: $size left';
  }

  @override
  String get videoLimitsNote =>
      'At most 300 MB, 10 minutes and 720p. Trim it in the phone\'s Gallery first if needed.';

  @override
  String get videoCannotCompress =>
      'This phone cannot shrink videos. Choose an MP4 (H.264) video that is already within the limits.';

  @override
  String get videoYoutubeLink => 'YouTube link';

  @override
  String get videoYoutubeHint => 'Paste the link or the video ID';

  @override
  String get videoYoutubeBad => 'This is not a YouTube video link.';

  @override
  String get videoYoutubeLive =>
      'This is a live broadcast. To show a live broadcast on the TV, use Live. After it ends, its recording can be chosen here.';

  @override
  String get videoYoutubeNote =>
      'Videos from other channels may show ads or be removed by their owner. Needs internet at the musalla; without it the video is skipped.';

  @override
  String get videoRakamanNote =>
      'A clip of the musalla\'s lecture recording on YouTube. Set when it starts and stops.';

  @override
  String get videoClipStart => 'Start (mm:ss)';

  @override
  String get videoClipEnd => 'End (mm:ss)';

  @override
  String get videoClipOrder => 'The end must be after the start.';

  @override
  String get videoClipLong => 'A clip can be 10 minutes at most.';

  @override
  String get videoNeedsFile =>
      'Choose a video and wait for it to finish uploading.';

  @override
  String get videoWaitUpload => 'Wait for the upload to finish before saving.';

  @override
  String get videoEstimate => 'Maximum playing time (minutes)';

  @override
  String get videoEstimateHint =>
      'The video stops at this time at the latest (1 to 120 minutes). If it ends earlier, the TV moves on at once.';

  @override
  String get videoEstimateBad => 'Enter a number from 1 to 120.';

  @override
  String get videoEstimateHintClip =>
      'The video stops at this time at the latest (1 to 10 minutes). If it ends earlier, the TV moves on at once.';

  @override
  String get videoEstimatePrayer =>
      'A video starts only if its whole maximum time fits before the next prayer.';

  @override
  String get videoEstimateBadClip => 'Enter a number from 1 to 10.';

  @override
  String get videoCloudReadOnly =>
      'The details of an uploaded video can only be changed on the musalla Wi-Fi.';

  @override
  String get videoPreview => 'Preview';

  @override
  String get videoPreviewHint =>
      'On the TV: the video fills the screen with the musalla name and the clock over it. No other text.';

  @override
  String videoRowUpload(String length) {
    return 'Upload, $length';
  }

  @override
  String get videoRowYoutube => 'YouTube';

  @override
  String videoRowRakaman(String start, String end) {
    return 'Recording clip $start to $end';
  }

  @override
  String get videoSoundOn => 'With sound';

  @override
  String get videoExpiredSuggest =>
      'The end date has passed. Delete it to save space?';

  @override
  String get videoFileLost =>
      'The file is not on this MAXCOM; it is skipped on the TV.';

  @override
  String get videoFetching => 'Getting the title from YouTube...';

  @override
  String get errcNoMicDevice => 'No microphone input was found on MAXCOM.';

  @override
  String get errcMicAccessDenied =>
      'Windows does not allow MAXCOM to use the microphone input. Run MAXCOM Check.';

  @override
  String get errcMicListFailed =>
      'The list of microphone inputs could not be read. Try again in a moment.';

  @override
  String get errcMicNoTool =>
      'The MAXCOM sound tool is missing, so the microphone input cannot be used.';

  @override
  String get errcPlayLiveRunning =>
      'A live broadcast is running on the TV screen.';

  @override
  String get errcPlayPrayerPhase =>
      'It cannot play while the TV shows the prayer, syuruk, isyraq or dhuha screen.';

  @override
  String get videoPlayNow => 'Play now';

  @override
  String get videoPlayNowDone => 'The video is playing on the TV now.';

  @override
  String get videoStop => 'Stop';

  @override
  String get videoPlayingOnTv => 'Playing on the TV';

  @override
  String get dashBoxName => 'MAXCOM name';

  @override
  String get boxNameRenameTitle => 'Rename MAXCOM';

  @override
  String get boxNameFollowsHint =>
      'This name follows the musalla name unless you change it yourself.';

  @override
  String get phoneWhatsAppHint =>
      'Used to send notices and links through WhatsApp. You can leave it empty.';

  @override
  String get recKeepTitle => 'Keep the recording on this device?';

  @override
  String get recKeepBody =>
      'YouTube has the whole broadcast. You can keep the recording on this device or delete it to save space.';

  @override
  String get recKeepKeep => 'Keep';

  @override
  String get recKeepDelete => 'Delete';

  @override
  String get liveRecJoinedNote => 'The recording was joined into one file.';

  @override
  String get liveRecJoinFailedNote =>
      'The recording could not be joined. Every part is kept as it was.';

  @override
  String get liveRecAskLaterNote =>
      'When YouTube confirms the whole broadcast, you will be asked whether to keep the recording on this device.';

  @override
  String get liveRecKeptUnconfirmedNote =>
      'The YouTube copy is not confirmed yet, so the recording is kept on this device.';

  @override
  String get liveRecSavedAsk => 'Is the recording saved in Files/Downloads?';

  @override
  String get liveRecSavedYes => 'Yes';

  @override
  String get liveRecSavedNo => 'Not yet';

  @override
  String get liveRecSavedNotYetNote =>
      'Nothing was deleted. The recording stays on this device and on MAXCOM; the copy on MAXCOM expires by itself after 7 days. Press Save recording again at any time.';

  @override
  String get liveRecSaveTooBigNote =>
      'This file is too big for this browser. Nothing was deleted; each part can be saved one by one.';

  @override
  String get liveRecJoinNeedsWifiNote =>
      'MAXCOM could not be reached. Join the musalla Wi-Fi and try again. Every part is kept as it was.';

  @override
  String get liveRecJoinedUntrackedNote =>
      'The recording was joined, but its name could not be noted. The file is in Movies/MAXCOM.';

  @override
  String get errcMicDeviceUnavailable =>
      'The microphone input could not be opened. Make sure the microphone is plugged in and not used by another program.';

  @override
  String get errcMicSilent =>
      'The microphone input is sending no sound. Make sure the microphone is plugged in and not muted.';

  @override
  String get liveRecBadPieceNote =>
      'A recording file is not valid and MAXCOM did not accept it. Every part is kept as it was.';

  @override
  String get linkTitle => 'Link MAXCOM Kiosk Boxes';

  @override
  String get linkEntryIntro =>
      'Link two MAXCOM Kiosk Boxes that are already set up. One becomes the main Box and the other follows it.';

  @override
  String get linkCheckLan =>
      'MAXCOM Kiosk Boxes can only be linked on the musalla Wi-Fi.';

  @override
  String get linkCheckLive => 'Stop the live broadcast first, then try again.';

  @override
  String get linkCheckFollower =>
      'This MAXCOM Kiosk Box is a follower Box. Link from the main Box.';

  @override
  String get linkChoiceShow => 'Show a code on this TV';

  @override
  String get linkChoiceShowSub =>
      'The admin of the other MAXCOM Kiosk Box scans it with their app.';

  @override
  String get linkChoiceScan => 'Scan the code of another MAXCOM Kiosk Box';

  @override
  String get linkChoiceScanSub =>
      'Scan the code shown on the TV of another MAXCOM Kiosk Box, or of a new Box.';

  @override
  String get linkPinTitle => 'Confirm with your PIN';

  @override
  String get linkPinLabel => 'Your PIN';

  @override
  String linkPinBodyShow(String name) {
    return '$name will show the link code on its TV for 5 minutes.';
  }

  @override
  String linkPinBodyScan(String name) {
    return 'Your PIN is needed to link your MAXCOM Kiosk Box with $name.';
  }

  @override
  String get linkPinBodyAgree =>
      'Your PIN is needed again because it was entered a while ago.';

  @override
  String get linkShowCode => 'Show code';

  @override
  String linkWaitTitle(String name) {
    return 'Link code on the TV of $name';
  }

  @override
  String get linkWaitBody =>
      'Ask the admin of the other MAXCOM Kiosk Box to scan that code with MAX Admin Client connected to their Box.';

  @override
  String linkWaitExpires(String time) {
    return 'The code expires in $time';
  }

  @override
  String get linkWaitFact1 => 'Single use, valid for 5 minutes';

  @override
  String get linkWaitFact2 =>
      'Signed by this MAXCOM Kiosk Box. A picture of the code is useless once it expires.';

  @override
  String get linkWaitFact3 => 'No data is copied until you agree';

  @override
  String get linkWaitClose => 'Close the code now';

  @override
  String get linkCalling => 'Checking both MAXCOM Kiosk Boxes';

  @override
  String get linkCallingBody => 'No data has been sent yet.';

  @override
  String get linkScanHint =>
      'Point at the link code on the TV of the other MAXCOM Kiosk Box. This phone and both Boxes must be on the same musalla Wi-Fi.';

  @override
  String get linkScanPasteLabel => 'Paste the link code';

  @override
  String linkConfirmTitle(String name) {
    return 'Link with $name?';
  }

  @override
  String get linkFingerprint => 'Key fingerprint of that MAXCOM Kiosk Box';

  @override
  String get linkConfirmBody =>
      'Make sure this fingerprint is what you expect. No data is sent before both admins agree.';

  @override
  String get linkRescan => 'Scan again';

  @override
  String get linkStopTitle => 'Linking stopped';

  @override
  String linkStopVersion(String name, String release) {
    return 'The MAXCOM Kiosk Box $name runs version $release. Update that Box, then try again.';
  }

  @override
  String linkStopOlder(String name) {
    return 'The MAXCOM Kiosk Box $name runs an older version. Update that Box, then try again.';
  }

  @override
  String get linkStopOlderUnnamed =>
      'One of the MAXCOM Kiosk Boxes runs an older version. Update that Box, then try again.';

  @override
  String get linkStopNothingChanged =>
      'Nothing was changed on either MAXCOM Kiosk Box.';

  @override
  String linkCodeApproveTitle(String name) {
    return '$name wants to link';
  }

  @override
  String linkCodeApproveFacts(int users, int content) {
    return 'Users: $users. Content items: $content.';
  }

  @override
  String linkCodeApproveBody(String name) {
    return 'Compare this code with the code on the phone of the admin of $name. They must match.';
  }

  @override
  String get linkCodeNewBoxBody =>
      'Compare this code with the code on the TV of the new MAXCOM Kiosk Box. They must match.';

  @override
  String get linkApprove => 'Agree';

  @override
  String get linkReject => 'Decline';

  @override
  String get linkSameCode => 'Same code';

  @override
  String get linkCodeNoData =>
      'No data has been copied yet. After you agree, you answer two questions.';

  @override
  String get linkCodeShowTitle =>
      'Show this code to the admin of the other MAXCOM Kiosk Box';

  @override
  String linkWaitingApproval(String name) {
    return 'Waiting for the admin of $name to agree';
  }

  @override
  String get linkCodeMismatchTitle => 'Not the same code?';

  @override
  String get linkCodeMismatch =>
      'Press Cancel. Another Box may be trying to link.';

  @override
  String get linkBoxThis => 'This Box';

  @override
  String linkBoxThisNamed(String name) {
    return '$name (this Box)';
  }

  @override
  String get linkQIntroTitle => 'Connected, nothing has been changed yet';

  @override
  String linkQIntro(String a, String b) {
    return '$a and $b now know each other. Answer the questions below. The other admin sees the same answers and presses Agree; that starts the link.';
  }

  @override
  String get linkQ1Title => 'Whose data is kept?';

  @override
  String get linkQ1Hint =>
      'The data of the other MAXCOM Kiosk Box is replaced.';

  @override
  String get linkQ2Title => 'Which MAXCOM Kiosk Box becomes the main Box?';

  @override
  String get linkQ2Hint =>
      'The main MAXCOM Kiosk Box keeps the data, talks to the cloud and YouTube, and sends a copy to the follower Box within seconds. Phones and iPads manage through the main Box only.';

  @override
  String get linkQ3Title => 'Phones of the other Box\'s people';

  @override
  String linkQ3Hint(String name) {
    return 'The people of $name who have a phone, whether their data is replaced or moved to the main Box.';
  }

  @override
  String get linkQ3Direct => 'Connect straight to the main Box';

  @override
  String get linkQ3DirectHint =>
      'Everyone who has a phone, admins included, connects to the main Box on their own, with no join code. Both admins already agreed with their PIN.';

  @override
  String get linkQ3Code => 'Ask for a join code for admins';

  @override
  String get linkQ3CodeHint =>
      'Other people connect on their own. Admins need a join code from an admin of the main Box.';

  @override
  String get linkFactContent => 'Content';

  @override
  String linkFactContentValue(int content, int posters, int videos) {
    return 'Items: $content, posters: $posters, videos: $videos';
  }

  @override
  String get linkFactFinance => 'Finance records';

  @override
  String get linkFactPeople => 'People';

  @override
  String get linkFactLastEdit => 'Last edit';

  @override
  String get linkNoEdit => 'No edits';

  @override
  String get linkFactDevice => 'Device';

  @override
  String get linkFactStorage => 'Free storage';

  @override
  String get linkFactYoutube => 'YouTube';

  @override
  String get linkFactCloud => 'MAXCOM cloud';

  @override
  String get linkYes => 'Yes';

  @override
  String get linkNo => 'No';

  @override
  String get linkDeviceWindows => 'Windows PC';

  @override
  String get linkDeviceAndroid => 'Android Box';

  @override
  String get linkDeviceOther => 'MAXCOM Kiosk Box';

  @override
  String get linkConnCable => 'cable';

  @override
  String get linkConnWifi => 'Wi-Fi';

  @override
  String get linkRecommended => 'Recommended';

  @override
  String linkAdvice(String name, String hardware) {
    return 'Recommended: $name ($hardware)';
  }

  @override
  String get linkFixedNew => 'A new MAXCOM Kiosk Box has no data';

  @override
  String linkFixedFollowers(String name) {
    return '$name already has follower MAXCOM Kiosk Boxes, so it stays the main Box and its data is kept.';
  }

  @override
  String get linkCaseXOff =>
      'In this release the main MAXCOM Kiosk Box must be the Box whose data is kept.';

  @override
  String get linkCrossTitle => 'Data and main MAXCOM Kiosk Box differ';

  @override
  String linkCrossBody(String kept, String master, String other) {
    return 'The data of $kept is copied once to $master, then $master becomes the main MAXCOM Kiosk Box. $other becomes the follower Box.';
  }

  @override
  String get linkReplacedTitle => 'What will be replaced';

  @override
  String linkReplacedLine(
    String name,
    int content,
    int posters,
    int videos,
    int finance,
    String kept,
  ) {
    return 'The data of $name will be replaced. Items: $content, posters: $posters, videos: $videos, finance records: $finance. The data of $kept is kept.';
  }

  @override
  String linkReplacedNone(String kept) {
    return 'Nothing is replaced. All the data of $kept is kept.';
  }

  @override
  String linkBackupLine(String time) {
    return 'Both MAXCOM Kiosk Boxes are backed up first: $time. The link can be cut at any time and each Box can go back to this backup.';
  }

  @override
  String linkFinanceTick(String name) {
    return 'I understand the finance records of $name are not merged. I exported the report if needed.';
  }

  @override
  String linkFinanceCount(int n, String name) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n finance records of $name stay in the backup.',
      one: '1 finance record of $name stays in the backup.',
    );
    return '$_temp0';
  }

  @override
  String get linkFinanceFirst => 'Tick the finance records confirmation first.';

  @override
  String get linkMore => 'More details';

  @override
  String linkMorePeople(int a, String nameA, int b, String nameB) {
    return 'The people of both MAXCOM Kiosk Boxes are merged: $a on $nameA, $b on $nameB.';
  }

  @override
  String linkMoreYoutubeKept(String name) {
    return 'YouTube: the sign-in of $name is kept.';
  }

  @override
  String get linkMoreYoutubeAgain =>
      'YouTube: you need to sign in again after the link.';

  @override
  String get linkMoreCloud =>
      'Cloud: the cloud copy is updated by the main MAXCOM Kiosk Box.';

  @override
  String get linkMoreCamera =>
      'Musalla camera: the camera settings follow the data that is kept.';

  @override
  String get linkMoreBrowser =>
      'Browser screens need to be paired again after the link.';

  @override
  String linkAgreeButton(String kept, String master) {
    return 'Agree: keep the data of $kept, $master becomes the main Box';
  }

  @override
  String linkWaitingFor(String name) {
    return 'Waiting for $name';
  }

  @override
  String linkNameAgreed(String name) {
    return '$name: agreed';
  }

  @override
  String linkNameNotYet(String name) {
    return '$name: not yet agreed';
  }

  @override
  String get linkAnswersChangeable =>
      'You can change the answers until both admins agree.';

  @override
  String get linkStaleNotice =>
      'The other admin changed the choices. Check them and agree again.';

  @override
  String get linkProgressTitle => 'Linking in progress';

  @override
  String get linkProgressStarting => 'The link is starting';

  @override
  String linkProgressStep(int n, int total, String name) {
    return 'Step $n of $total: $name';
  }

  @override
  String linkProgressStepPercent(int n, int total, String name, int percent) {
    return 'Step $n of $total: $name, $percent%';
  }

  @override
  String get linkProgressNote =>
      'Do not switch off either MAXCOM Kiosk Box. Edits are refused until the link is done.';

  @override
  String get linkStepBackup => 'backing up the data';

  @override
  String get linkStepPeople => 'merging the people';

  @override
  String get linkStepCommit => 'completing the link';

  @override
  String get linkStepFinish => 'finishing the link';

  @override
  String get linkStepWorking => 'linking the MAXCOM Kiosk Boxes';

  @override
  String get linkDoneTitle => 'Link complete';

  @override
  String get linkDoneBody =>
      'Both MAXCOM Kiosk Boxes are now linked. Settings and content are managed from the main Box.';

  @override
  String linkDoneMaster(String master, String other) {
    return '$master is now the main MAXCOM Kiosk Box. $other follows it.';
  }

  @override
  String get linkDoneBackup =>
      'The backups of both MAXCOM Kiosk Boxes are kept. The link can be cut at any time.';

  @override
  String get linkDoneNext =>
      'People on the follower MAXCOM Kiosk Box: join the main Box with a join code, then set a new PIN.';

  @override
  String get linkDoneList => 'See the TV screens and MAXCOM Kiosk Boxes';

  @override
  String get linkDoneClose => 'Done';

  @override
  String get linkFailedTitle => 'Linking cancelled';

  @override
  String linkFollowerTitle(String name) {
    return 'Your musalla is now managed from the main MAXCOM Kiosk Box $name.';
  }

  @override
  String get linkFollowerTitleNoName =>
      'Your musalla is now managed from the main MAXCOM Kiosk Box.';

  @override
  String get linkCodePinRequired => 'Enter your PIN to continue.';

  @override
  String get linkCodeWrongPin => 'Wrong PIN. Try again.';

  @override
  String get linkCodeLocked =>
      'The PIN is locked for a while. Try again later.';

  @override
  String get linkCodeWrongStep =>
      'This step has changed. The screen is updated.';

  @override
  String get linkCodeWrongSide =>
      'This button is for the admin of the other MAXCOM Kiosk Box.';

  @override
  String get linkCodeSessionOpen =>
      'A link is already running on this MAXCOM Kiosk Box. Cancel it or wait until it ends.';

  @override
  String get linkCodeNoHttps =>
      'This MAXCOM Kiosk Box has no secure connection (HTTPS) yet, so it cannot be linked.';

  @override
  String get linkCodeLinkLocked =>
      'Too many failed link attempts. Try again after an hour.';

  @override
  String get linkCodeBadQr => 'This is not a valid MAXCOM Kiosk Box link code.';

  @override
  String get linkCodeSameBox =>
      'This is your own Box. Scan the code on the TV of the other Box.';

  @override
  String get linkCodeCodeUsed =>
      'This code has already been used. Ask for a new one.';

  @override
  String get linkCodeCodeExpired => 'This code has expired. Ask for a new one.';

  @override
  String get linkCodePeerUnreachable =>
      'The other MAXCOM Kiosk Box cannot be reached. Make sure both Boxes are on the same musalla Wi-Fi.';

  @override
  String get linkCodePeerRefused =>
      'The other MAXCOM Kiosk Box did not accept the request. Check and try again.';

  @override
  String get linkCodeBadHello =>
      'The MAXCOM Kiosk Box that answered is not the Box in the code. The link was not continued.';

  @override
  String get linkCodeVersion =>
      'Both MAXCOM Kiosk Boxes must run the same version. Update the older Box, then try again.';

  @override
  String get linkCodeBothHaveFollowers =>
      'Both MAXCOM Kiosk Boxes already have follower Boxes. A main Box can only be linked with a Box that has no followers.';

  @override
  String get linkCodeBothNew =>
      'Neither MAXCOM Kiosk Box is set up. Set up one Box first.';

  @override
  String get linkCodeFixedAnswer =>
      'This answer cannot be changed for these two MAXCOM Kiosk Boxes.';

  @override
  String get linkCodeKeepNewBox =>
      'A new MAXCOM Kiosk Box has no data to keep.';

  @override
  String get linkCodeFinanceTick =>
      'Tick that you understand the finance records are not merged.';

  @override
  String get linkCodeRejected => 'The link was declined.';

  @override
  String get linkCodeLinking => 'A link is in progress. Try again shortly.';

  @override
  String get linkCodeNotFound => 'That MAXCOM Kiosk Box was not found.';

  @override
  String get linkCodeBadMessage => 'The answer was not valid. Try again.';

  @override
  String get linkCodeUnknown => 'The link could not continue. Try again.';

  @override
  String get linkOutcomeFailed =>
      'The link could not be completed. Check both MAXCOM Kiosk Boxes, then try again.';

  @override
  String get linkOutcomeCancelled =>
      'You cancelled the link. Nothing was changed.';

  @override
  String get linkOutcomeCancelledByPeer =>
      'The admin of the other MAXCOM Kiosk Box cancelled the link. Nothing was changed.';

  @override
  String get linkOutcomeRejectedByPeer =>
      'The admin of the other MAXCOM Kiosk Box declined the link. Nothing was changed.';

  @override
  String get linkOutcomeExpired =>
      'Time ran out before the link was done. Nothing was changed.';

  @override
  String get linkOutcomeApproveTimeout =>
      'The code was not agreed within 2 minutes. Nothing was changed.';

  @override
  String get linkOutcomeRestart =>
      'The MAXCOM Kiosk Box restarted during the link. Nothing was changed; start the link again.';

  @override
  String get tvsTitle => 'TV screens and MAXCOM Kiosk Boxes';

  @override
  String get tvsIntro =>
      'One main MAXCOM Kiosk Box for the whole musalla. Settings and content are made once; every TV follows within seconds.';

  @override
  String tvsCount(int a, int b) {
    return 'Screens connected: $a of $b';
  }

  @override
  String get tvsSectionBoxes => 'MAXCOM Kiosk Boxes';

  @override
  String get tvsSectionBrowsers => 'Browser screens';

  @override
  String get tvsMainBox => 'Main Box';

  @override
  String get tvsFollowerBox => 'Follower Box';

  @override
  String get tvsBrowserScreen => 'Browser screen';

  @override
  String tvsRoleLine(String role, String version) {
    return '$role, version $version';
  }

  @override
  String get tvsConnected => 'Connected';

  @override
  String tvsAwaySince(String when) {
    return 'No contact since $when';
  }

  @override
  String get tvsNeverSeen => 'Never connected';

  @override
  String tvsNotSeenSince(String date) {
    return 'Not seen since $date';
  }

  @override
  String get tvsRemoveStaleBody =>
      'Remove: this MAXCOM Kiosk Box is emptied, including its backup. If this Box is switched on again and still follows, it empties itself.';

  @override
  String tvsLinkedOn(String date) {
    return 'Linked on $date';
  }

  @override
  String get tvsRemoved => 'Removed';

  @override
  String tvsRemovedOn(String date) {
    return 'Removed on $date';
  }

  @override
  String get tvsOpenSettings => 'Settings for this TV';

  @override
  String get tvsRemove => 'Remove';

  @override
  String tvsRemoveTitle(String name) {
    return 'Remove $name?';
  }

  @override
  String get tvsRemoveBody =>
      'Remove: this MAXCOM Kiosk Box is emptied, including its backup.';

  @override
  String tvsRemovedToast(String name) {
    return '$name was removed.';
  }

  @override
  String get tvsLinkOther => 'Link another MAXCOM Kiosk Box';

  @override
  String get tvsOlderBox =>
      'This MAXCOM Kiosk Box does not support linking yet. Update this Box first.';

  @override
  String get tvsEmpty => 'There are no screens to show.';

  @override
  String get tvEdTitle => 'Settings for this TV';

  @override
  String tvEdFor(String name) {
    return 'For $name only. The others follow the musalla settings.';
  }

  @override
  String get tvEdName => 'TV name';

  @override
  String get tvEdFollows => 'Follows the musalla';

  @override
  String get tvEdChanged => 'Changed';

  @override
  String get tvEdReset => 'Reset';

  @override
  String get tvEdLiveSection => 'Live broadcast';

  @override
  String get tvEdShow => 'Show the broadcast on this TV';

  @override
  String get tvEdShowYes => 'Show';

  @override
  String get tvEdShowNo => 'Do not show';

  @override
  String get tvEdShowOn => 'The lecture camera is shown';

  @override
  String get tvEdShowOff => 'This TV stays on the normal display';

  @override
  String get tvEdSound => 'Broadcast sound';

  @override
  String get tvEdSoundYes => 'With sound';

  @override
  String get tvEdSoundNo => 'Without sound';

  @override
  String get tvEdSoundOn => 'Sound from this TV';

  @override
  String get tvEdSoundOff => 'Picture only (avoids echo)';

  @override
  String get tvEdVolume => 'Broadcast volume';

  @override
  String get tvEdDisplay => 'Display';

  @override
  String get tvEdTemplate => 'Template';

  @override
  String get tvEdTemplatePickTitle => 'Template for this TV';

  @override
  String get tvEdTemplatePickHint =>
      'Choose one for this TV only, or follow the musalla.';

  @override
  String get tvEdLang => 'TV language';

  @override
  String get tvEdLangAuto => 'Automatic';

  @override
  String get tvEdLangMs => 'Bahasa Melayu';

  @override
  String get tvEdLangEn => 'English';

  @override
  String get tvEdLangAr => 'العربية';

  @override
  String get tvEdContent => 'Content';

  @override
  String get tvEdHide => 'Kinds hidden on this TV';

  @override
  String get tvEdHideNone => 'None; every kind is shown';

  @override
  String get tvEdHideHint =>
      'Tap to hide on this TV. The content is still shown on other TVs. Prayer times, azan and iqamah cannot be hidden.';

  @override
  String get tvEdSounds => 'TV sounds';

  @override
  String get tvEdBeeps => 'Prayer time beeps';

  @override
  String get tvEdBeepsSub => 'Before the azan and iqamah';

  @override
  String get tvEdAzan => 'Azan';

  @override
  String get tvEdAzanSub => 'Played on this TV';

  @override
  String get tvEdAzanOffSub => 'Not played (a nearby TV already plays it)';

  @override
  String get tvEdTilawah => 'Recitation';

  @override
  String get tvEdTilawahSub => 'Before Fajr and on Friday';

  @override
  String get tvEdOn => 'On';

  @override
  String get tvEdOff => 'Off';

  @override
  String get tvEdSaved => 'The TV settings were saved.';

  @override
  String get tvKindKuliah => 'Lectures';

  @override
  String get tvKindPengumuman => 'Announcements';

  @override
  String get tvKindTicker => 'Ticker';

  @override
  String get tvKindPoster => 'Posters';

  @override
  String get tvKindVideo => 'Videos';

  @override
  String get tvKindProgramKhas => 'Special programmes';

  @override
  String get tvKindTakwim => 'Calendar';

  @override
  String get tvKindHadis => 'Hadith';

  @override
  String get tvKindWorldTime => 'World times';

  @override
  String get tvKindTugasan => 'Duties';

  @override
  String get tvKindZikir => 'Zikir';

  @override
  String get tvKindTabung => 'Musalla fund';

  @override
  String backupLine(String time, String size) {
    return 'Backup before the link: $time, $size';
  }

  @override
  String get backupDrop => 'Remove the backup';

  @override
  String get backupDropTitle => 'Remove the backup?';

  @override
  String backupDropBody(String date) {
    return 'After this, this Box cannot go back to the data of $date.';
  }

  @override
  String get backupWordDrop => 'REMOVE';

  @override
  String backupConfirmLabel(String word) {
    return 'Type $word to confirm';
  }

  @override
  String backupKeptLine(String date) {
    return 'This choice can be changed until $date';
  }

  @override
  String get backupKeptDrop => 'Remove the old data';

  @override
  String get backupKeptDropTitle => 'Remove the old data?';

  @override
  String backupKeptDropBody(String size) {
    return 'The old data ($size) is removed and cannot be recovered.';
  }

  @override
  String get backupRestore => 'Go back to the data from before the link';

  @override
  String get backupRestoreTitle => 'Go back to the data from before the link?';

  @override
  String backupRestoreBody(String date) {
    return 'The data goes back to $date. This Box restarts. Admin phones keep working; other phones join it again with a QR code from an Admin.';
  }

  @override
  String get backupWordRestore => 'RESTORE';

  @override
  String get backupDroppedToast => 'The backup was removed.';

  @override
  String get backupKeptDroppedToast => 'The old data was removed.';

  @override
  String get backupRestoredToast =>
      'This Box is restarting. Every phone must join it again.';

  @override
  String get linkCodeHasFollowers =>
      'This Box still has follower Boxes. Remove them first.';

  @override
  String get linkCodeKeptExists =>
      'The old data is still kept. Remove the old data first.';

  @override
  String get linkCodeOtherVolume =>
      'The backup is on another drive and cannot be restored here.';

  @override
  String get linkCodeConfirmRequired => 'Type the confirmation word first.';

  @override
  String get linkCodeNoBackup => 'There is no backup any more.';

  @override
  String linkCodeKeptData(String date) {
    return 'The old data is kept until $date. Remove the old data to link now.';
  }

  @override
  String get linkCodeKeptDataNoDate =>
      'The old data is still kept. Remove the old data to link now.';

  @override
  String get liveViewersTitle => 'TVs showing the live broadcast';

  @override
  String get liveViewerPlaying => 'showing';

  @override
  String get liveViewerConnecting => 'connecting';

  @override
  String get liveViewerOff => 'not showing the live broadcast';

  @override
  String get peopleTabScreens => 'TVs and Boxes';

  @override
  String get linkPeopleTitle => 'People after the link';

  @override
  String linkPeopleAdded(int count, String box) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count people added from $box',
      one: '1 person added from $box',
    );
    return '$_temp0';
  }

  @override
  String linkPeopleAddedNone(String box) {
    return 'No new people from $box to add.';
  }

  @override
  String get linkPeopleSameTitle => 'The same (same phone number)';

  @override
  String get linkPeopleSameHint =>
      'They are on both Boxes and listed once. Their roles on the kept Box stand.';

  @override
  String get linkPeopleRolesTitle => 'Different roles';

  @override
  String linkPeopleRoleHead(String name, String phone4) {
    return '$name, phone ending $phone4';
  }

  @override
  String linkPeopleRoleStays(String roles) {
    return 'Stays: $roles';
  }

  @override
  String linkPeopleRoleOther(String box, String roles) {
    return 'On $box: $roles';
  }

  @override
  String linkPeopleRoleAddLabel(String box) {
    return 'Add one role from $box:';
  }

  @override
  String get linkPeopleRoleChangeNote =>
      'This choice makes a new revision. Both admins\' agreements are cleared and must be given again.';

  @override
  String get linkPeopleNoRole => 'no role';

  @override
  String get linkPeopleNamesTitle => 'Same name';

  @override
  String linkPeopleNameAsk(String name, String box, String keptName) {
    return '$name on $box has the same name as $keptName, but the phone number does not match.';
  }

  @override
  String get linkPeopleSameYes => 'Same person';

  @override
  String get linkPeopleSameNo => 'Different person';

  @override
  String get linkPeopleAdminsTitle => 'Admins after the link';

  @override
  String get linkPeopleAdminsNone => 'No admins';

  @override
  String linkPeopleTickets(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n phones will be asked to connect to the main Box',
      one: '1 phone will be asked to connect to the main Box',
      zero: 'No phones will be asked to connect to the main Box',
    );
    return '$_temp0';
  }

  @override
  String get linkCodePeopleAnswer =>
      'The choices about people no longer fit the lists. Look at the People part above again.';

  @override
  String moveAskTitle(String master) {
    return 'Your musalla is now managed from the main MAXCOM Kiosk Box $master. Connect now?';
  }

  @override
  String get moveAskBody =>
      'One tap, then set a new PIN. You do not need a join code.';

  @override
  String get moveConnect => 'Connect now';

  @override
  String get moveLater => 'Later';

  @override
  String get moveChecking => 'Checking your Box';

  @override
  String movePinBody(String master) {
    return 'Set a new PIN for $master. The old PIN does not come along.';
  }

  @override
  String moveWorking(String master) {
    return 'Connecting to $master';
  }

  @override
  String moveDone(String master) {
    return 'You are now connected to $master.';
  }

  @override
  String get moveDoneButton => 'Continue';

  @override
  String get moveNeedCodeTitle => 'A join code is needed';

  @override
  String moveNeedCode(String master) {
    return 'Ask the admin of $master for a join code.';
  }

  @override
  String get moveNeedCodeNoName => 'Ask the admin for a join code.';

  @override
  String get moveAway =>
      'Open the app on the musalla Wi-Fi once to connect to the main Box';

  @override
  String get moveTooMany => 'Too many attempts. Try again shortly.';

  @override
  String get moveWrongBox =>
      'The Box that answered is not the main Box named. Nothing was changed.';

  @override
  String get moveBadPointer =>
      'The answer of the old Box could not be read. Try again or ask the admin for a join code.';

  @override
  String get moveRetry => 'Try again';

  @override
  String get moveJoinScan => 'Scan join code';

  @override
  String get moveJoinPaste => 'Paste code';

  @override
  String get moveJoinHint =>
      'An admin of the main Box makes the join code in Users & devices. Scan that QR code or paste its text.';

  @override
  String get moveJoinCodeLabel => 'Join code';

  @override
  String get moveBannerTitle => 'Connect to the main Box';

  @override
  String get moveBannerBody =>
      'Your musalla is now run from the main Box. Connect to keep using the app.';

  @override
  String get openByNameTitle => 'Open by the MAXCOM name';

  @override
  String openByNameBody(String origin) {
    return 'MAXCOM\'s IP address can change. If this iPad or computer is enrolled through the IP address, it has to be enrolled again when that address changes. Open $origin and scan this code again there.';
  }

  @override
  String openByNameButton(String host) {
    return 'Open $host';
  }

  @override
  String get openByNameKeepIp => 'Continue with the IP address';

  @override
  String openByNameDeviceBody(String origin) {
    return 'This device is enrolled through an IP address. If the MAXCOM address changes, this enrolment can no longer be used. To keep it, open $origin and enrol this device there.';
  }

  @override
  String get liveDestUnconfirmed => 'Not yet confirmed with MAXCOM';

  @override
  String get liveDestSaving => 'Saving the choice';

  @override
  String get liveDestPerBoxNote =>
      'This choice is kept for this MAXCOM Kiosk Box only. Each MAXCOM Kiosk Box uses its own YouTube channel.';

  @override
  String get liveDestRecUnavailable => 'Recording: Not available';

  @override
  String get liveMineTitle => 'Your broadcast is still running';

  @override
  String get liveMineResume => 'Resume';

  @override
  String get liveMineStillSending =>
      'The broadcast is still being sent from this phone';

  @override
  String get liveStoppedCameraLost =>
      'The broadcast was stopped because the external camera was disconnected';

  @override
  String get liveStoppedByBox => 'The broadcast was stopped by MAXCOM';

  @override
  String get liveStoppedByAdmin => 'The broadcast was stopped by an admin';

  @override
  String get liveVideoPathLabel => 'Video is taken by';

  @override
  String get liveVideoPathDevice => 'This phone';

  @override
  String get liveVideoPathBox => 'MAXCOM Kiosk Box';

  @override
  String get liveVideoPathBoxNote =>
      'The phone only controls the broadcast. Recording on the phone is not available.';

  @override
  String get liveCamCtlTitle => 'Camera control';

  @override
  String get liveCamCtlBrightness => 'Brightness';

  @override
  String get liveCamCtlBrightnessDown => 'Reduce brightness';

  @override
  String get liveCamCtlBrightnessUp => 'Increase brightness';

  @override
  String get liveCamCtlPosition => 'Position';

  @override
  String get liveCamCtlHome => 'Home';

  @override
  String get liveCamCtlTracking => 'Auto tracking';

  @override
  String get liveCamCtlSent => 'Command sent to the camera';

  @override
  String get liveCamCtlConfirmed => 'The camera answered';

  @override
  String get liveCamCtlFailed => 'The command did not reach the camera';

  @override
  String get liveCamCtlAllow => 'Allow camera control';

  @override
  String get liveCamCtlAllowNote =>
      'Only for cameras that support control over the network.';

  @override
  String get liveCamCtlApply => 'Apply camera settings';

  @override
  String get liveCamCtlFocus => 'Focus';

  @override
  String get liveCamCtlFocusContinuous => 'Continuous';

  @override
  String get liveCamCtlFocusSingle => 'Single';

  @override
  String get liveCamCtlFocusManual => 'Manual';

  @override
  String get liveCamCtlTrackingOff => 'Off';

  @override
  String get liveCamCtlTrackingHuman => 'Person';

  @override
  String get liveCamCtlApplyOnLive => 'Apply when the live broadcast starts';

  @override
  String get liveCamCtlProfileTitle => 'Camera settings';

  @override
  String get liveCamCtlAllowNa => 'Not available for this camera.';

  @override
  String get liveCamCtlScanning => 'Checking the camera...';

  @override
  String get liveCamCtlScanningNote =>
      'MAXCOM is asking the camera what it can control. This usually takes a few seconds.';

  @override
  String get liveCamCtlSupported => 'This camera can be controlled from MAXCOM';

  @override
  String liveCamCtlModel(String model) {
    return 'Model $model';
  }

  @override
  String get liveCamCtlVia => 'via';

  @override
  String get liveCamCtlCheckAgain => 'Check again';

  @override
  String get liveCamCtlCheckNotDuringLive =>
      'The camera cannot be checked while a live broadcast is running.';

  @override
  String get liveCamCtlStdNote =>
      'This camera is controlled through a common standard, so only positions and back to home are available.';

  @override
  String get liveCamCtlNoneTitle =>
      'This camera cannot be controlled from MAXCOM.';

  @override
  String get liveCamCtlNoneNote =>
      'Picture and sound still work as usual. If the camera settings were just changed, check again.';

  @override
  String get liveCamCtlBackHome => 'Back to home';

  @override
  String get liveCamCtlPowerTitle => 'Camera power';

  @override
  String get liveCamCtlPowerOn => 'On';

  @override
  String get liveCamCtlPowerStandby => 'Standby';

  @override
  String get liveCamCtlToStandby => 'Standby';

  @override
  String get liveCamCtlTurnOn => 'Turn on';

  @override
  String get liveCamCtlPowerNote =>
      'Standby is not a full shutdown. The camera stays on the network so it can be turned on again from here.';

  @override
  String get liveCamCtlStandbyNotDuringLive =>
      'It cannot be put on standby while a live broadcast is running.';

  @override
  String get liveCamCtlWakeOnLive =>
      'Turn the camera on before the live broadcast starts';

  @override
  String get liveCamCtlWakeOnLiveNote =>
      'If the camera is on standby, MAXCOM turns it on first.';

  @override
  String get liveCamCtlStandbyTitle => 'The camera is on standby';

  @override
  String get liveCamCtlStandbyNote =>
      'Turn the camera on first. The other controls work after that.';

  @override
  String get liveCamCtlTurnOnCamera => 'Turn on camera';

  @override
  String get liveCamCtlWaking =>
      'The camera is turning on. Its state is checked again shortly.';

  @override
  String get liveCamCtlResting =>
      'The camera is going to standby. Its state is checked again shortly.';

  @override
  String get liveCameraHeavyWarn =>
      'The camera stream is too large for YouTube. Lower it to 720p, 3 to 4 Mbps on the camera.';

  @override
  String get liveRecNoBoxPullStart =>
      'Recording is not offered because the video is taken by the MAXCOM Kiosk Box. This phone does not receive the camera picture, so there is nothing to record on the phone. To record, choose Video is taken by: This phone.';

  @override
  String get liveRecNoBoxPullSummary =>
      'This broadcast was not recorded on the phone because the video was taken by the MAXCOM Kiosk Box, not by this phone. If YouTube was selected, a copy of the broadcast is on YouTube.';

  @override
  String liveCameraInUseBy(String device, String since) {
    return 'The camera has been in use by $device since $since.';
  }

  @override
  String liveCameraInUseByBox(String since) {
    return 'The camera has been in use by the MAXCOM Kiosk Box since $since.';
  }

  @override
  String get liveCameraJoinNote =>
      'This phone shows the same picture through MAXCOM and does not connect to the camera directly.';

  @override
  String get errcCameraInUse =>
      'The camera is in use by another device. The picture is shared through MAXCOM.';

  @override
  String get errcSourceInUse =>
      'This video source is in use in a live broadcast. Change it after the broadcast ends.';

  @override
  String get errcSourceNotFound => 'This video source is gone. Choose another.';

  @override
  String get errcSourceError =>
      'The video source could not be processed. Try again.';

  @override
  String get errcBoxOld =>
      'Update MAXCOM at the musalla before video sources can be set from outside the musalla.';

  @override
  String get liveWarnWeakPhoneWifi =>
      'The phone\'s Wi-Fi signal is weak. The picture may stutter.';

  @override
  String get errcResumeMismatch =>
      'The running broadcast does not match these choices. Stop that broadcast first, then start again.';

  @override
  String get errcYoutubeLiveNotEnabled =>
      'Live streaming is not yet enabled on this YouTube channel.';

  @override
  String get errcBoxClockWrong =>
      'The MAXCOM clock is wrong. Correct the clock and try again.';

  @override
  String get errcYoutubeBusyOtherBox =>
      'YouTube is in use by another MAXCOM Kiosk Box.';

  @override
  String get errcTooManyViewers =>
      'The limit of screens showing the live broadcast has been reached';

  @override
  String get errcYoutubeBroadcastOpen =>
      'The YouTube broadcast is not closed yet. Try again in a few minutes.';

  @override
  String get errcAlreadyUploading =>
      'The recording of this broadcast is already being uploaded from another device.';

  @override
  String get liveNotifStop => 'Stop the broadcast';

  @override
  String get liveNotifTitle => 'MAXCOM is broadcasting';

  @override
  String get uploadNotifTitle => 'MAXCOM is uploading a recording';

  @override
  String get uploadNotifChannel => 'Recording uploads';

  @override
  String get syncBoxFailed => 'Cannot sync with MAXCOM';

  @override
  String get settingsChangedElsewhereNow =>
      'These settings were just changed on another device';

  @override
  String get settingsReload => 'Reload';

  @override
  String get settingsMaybeStale => 'May not be up to date';

  @override
  String get cameraResetBody =>
      'The advanced options will be returned to their defaults. The camera stays switched on.';

  @override
  String get cameraFoundByPort => 'Devices that answer on the camera port';

  @override
  String get uploadReasonNoBox => 'Cannot reach MAXCOM';

  @override
  String get uploadAwaitingConfirm => 'Awaiting confirmation';

  @override
  String get uploadErrorEmptyFile => 'The recording file is empty';

  @override
  String get uploadEarlierEntry => 'Upload an earlier recording';

  @override
  String liveGapReplaceAsk(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other:
          'The last broadcast was interrupted for $minutes minutes. Replace it with the full recording?',
      one: 'The last broadcast was interrupted for 1 minute. Replace it with the full recording?',
    );
    return '$_temp0';
  }

  @override
  String get liveGapReplaceYes => 'Replace';

  @override
  String get liveGapReplaceNo => 'No';

  @override
  String get liveYoutubeSignOutOtherBoxes =>
      'Other MAXCOM Kiosk Boxes that use this YouTube account must be connected again.';

  @override
  String get errcYoutubeClientRefused =>
      'The YouTube client file was refused by Google. Contact the MAXCOM Administrator.';

  @override
  String get errcUploadAbandoned => 'This upload was cancelled';

  @override
  String get liveStoppedUnattended =>
      'The broadcast was stopped because the phone lost its connection to MAXCOM for more than 10 minutes';

  @override
  String get liveWarnCameraH265 =>
      'The camera sends H.265 video, which cannot be broadcast through MAXCOM. Switch the camera to H.264.';

  @override
  String get unlinkTitle => 'Unlink';

  @override
  String unlinkSheetTitle(String name) {
    return 'Unlink: $name';
  }

  @override
  String get unlinkSheetLineFollower =>
      'This Box will run on its own again. Choose the data it uses afterwards.';

  @override
  String unlinkSheetLineMaster(String name) {
    return '$name will run on its own. Choose the data this Box uses afterwards.';
  }

  @override
  String unlinkEligibleAny(String name) {
    return 'None of the earlier admins of $name is still active. You are made an admin of $name.';
  }

  @override
  String unlinkPhoneNote(String name) {
    return 'After this, this phone leaves the main Box and joins $name. You set a new PIN there.';
  }

  @override
  String unlinkAnsweredBy(String name) {
    return 'Answered by $name';
  }

  @override
  String unlinkChoiceBack(String date) {
    return 'Go back to the data from before the link (backup of $date)';
  }

  @override
  String get unlinkChoiceBackNoDate =>
      'Go back to the data from before the link';

  @override
  String get unlinkChoiceBackNote =>
      'This Box returns to how it was on that date. Changes made after that are not on this Box.';

  @override
  String get unlinkChoiceCarry => 'Carry on with the current data, separately';

  @override
  String get unlinkChoiceCarryNoteFollower =>
      'This Box keeps the current content and settings and becomes a musalla of its own.';

  @override
  String get unlinkChoiceCarryNoteMaster =>
      'This Box keeps the current data. Nothing changes on this Box.';

  @override
  String get unlinkChoiceEmpty => 'Empty this Box (back to the setup screen)';

  @override
  String get unlinkChoiceEmptyNote =>
      'This Box is emptied and starts again at the setup screen.';

  @override
  String unlinkNumChanges(int n, String date) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n changes since $date will not be on this Box afterwards.',
      one: '1 change since $date will not be on this Box afterwards.',
    );
    return '$_temp0';
  }

  @override
  String get unlinkNumNoChanges => 'No changes since the backup was made.';

  @override
  String get unlinkNumKept7 =>
      'The current data is kept for 7 more days, then removed.';

  @override
  String unlinkNumPeopleLead(String date) {
    return 'The list of users goes back to how it was on $date.';
  }

  @override
  String unlinkNumPeopleBack(int n, String names) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n people removed after that come back: $names.',
      one: '1 person removed after that comes back: $names.',
    );
    return '$_temp0';
  }

  @override
  String unlinkNumPeopleAbsent(int n, String names) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n people added after that are not there: $names.',
      one: '1 person added after that is not there: $names.',
    );
    return '$_temp0';
  }

  @override
  String unlinkNumFinance(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other:
          '$n finance records stay on the main Box. This Box starts with an empty ledger.',
      one: '1 finance record stays on the main Box. This Box starts with an empty ledger.',
    );
    return '$_temp0';
  }

  @override
  String get unlinkTickLabel =>
      'I understand the finance records stay on the main Box.';

  @override
  String unlinkNumVideos(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n videos do not fit and are not copied:',
      one: '1 video does not fit and is not copied:',
    );
    return '$_temp0';
  }

  @override
  String unlinkVideoLine(String title, String size) {
    return '$title ($size)';
  }

  @override
  String unlinkRemovePeople(String name, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'Remove the users who came from $name ($n people)',
      one: 'Remove the users who came from $name (1 person)',
    );
    return '$_temp0';
  }

  @override
  String get unlinkYoutubeKept =>
      'YouTube: this Box keeps the sign-in it uses.';

  @override
  String get unlinkYoutubeReturns =>
      'YouTube: the sign-in in the backup returns to this Box.';

  @override
  String get unlinkYoutubeSignIn => 'YouTube: sign in again on this Box.';

  @override
  String get unlinkYoutubeNone =>
      'YouTube: no sign-in. Sign in on this Box yourself (it takes about a minute).';

  @override
  String get unlinkAgree => 'Agree';

  @override
  String get unlinkChangeAnswer => 'Change my answer';

  @override
  String get unlinkConfirmTitle => 'Confirm this choice';

  @override
  String get unlinkConfirmBody =>
      'This choice leaves changes behind. The data left behind is kept for 7 days, then removed.';

  @override
  String get unlinkAgreePinBody => 'Enter your PIN to agree.';

  @override
  String get unlinkWord => 'UNLINK';

  @override
  String get unlinkSideFollower => 'Follower Box';

  @override
  String get unlinkSideMaster => 'Main Box';

  @override
  String get unlinkStartBody =>
      'Each MAXCOM Kiosk Box asks its own admin what happens to its data. Nothing changes until both agree.';

  @override
  String unlinkStartPhoneNote(String name) {
    return 'The admin who answers for $name leaves the main Box with their phone and joins $name.';
  }

  @override
  String get unlinkStartTimeNote =>
      'If nobody answers within 20 minutes, nothing changes and the link stays.';

  @override
  String get unlinkStartButton => 'Start';

  @override
  String get unlinkStartPinBody => 'Enter your PIN to start.';

  @override
  String get unlinkWaitingTitle => 'Waiting for the other admin';

  @override
  String get unlinkWaitingBody =>
      'Your answer is saved. The link is cut after the other admin agrees. Nothing changes before that.';

  @override
  String get unlinkWaitingOther =>
      'Another admin answers on their phone. Nothing changes until everyone agrees.';

  @override
  String get unlinkProgressTitle => 'The link is being cut';

  @override
  String get unlinkProgressStarting => 'The work is starting';

  @override
  String get unlinkProgressNote =>
      'Do not switch off either MAXCOM Kiosk Box until it is finished.';

  @override
  String get unlinkStepCopy => 'copying data for the follower Box';

  @override
  String get unlinkStepBack => 'restoring the data from before the link';

  @override
  String get unlinkStepCarryOn => 'keeping the current data';

  @override
  String get unlinkStepEmpty => 'emptying the Box';

  @override
  String get unlinkStepJoin => 'waiting for the phone to join the follower Box';

  @override
  String unlinkJoinTitle(String name) {
    return 'Connect to $name';
  }

  @override
  String unlinkJoinBody(String name) {
    return 'This phone now belongs to $name. Set a new PIN to join it. The link is fully cut after that.';
  }

  @override
  String unlinkJoinWaitTitle(String name) {
    return 'Waiting for the phone of the admin of $name';
  }

  @override
  String get unlinkJoinWaitBody =>
      'The link is fully cut after the admin joins that Box with their phone and sets a PIN. That Box keeps running on its own meanwhile.';

  @override
  String get unlinkDoneTitle => 'Link cut';

  @override
  String unlinkDoneBody(String name) {
    return '$name now runs on its own.';
  }

  @override
  String get unlinkFailedTitle => 'The link was not cut';

  @override
  String get unlinkKeptSection => 'Old data after the link was cut';

  @override
  String get unlinkKeptNone => 'There is no old data kept.';

  @override
  String unlinkKeptMasterRow(String name) {
    return 'Main Box, after $name left';
  }

  @override
  String unlinkKeptFollowerRow(String name) {
    return '$name';
  }

  @override
  String get unlinkKeptChosenBack =>
      'Choice: go back to the data from before the link';

  @override
  String get unlinkKeptChosenCarry => 'Choice: carry on with the current data';

  @override
  String get unlinkSwitch => 'Change choice';

  @override
  String get unlinkSwitchTitle => 'Change the choice?';

  @override
  String unlinkSwitchBodyToBack(String date) {
    return 'This Box goes back to the data from before the link. The current data is kept until $date.';
  }

  @override
  String unlinkSwitchBodyToCarry(String date) {
    return 'This Box carries on with the current data. The backup is kept until $date.';
  }

  @override
  String get unlinkSwitchedToast => 'Choice changed. This Box is working.';

  @override
  String get unlinkDropBody =>
      'The old data is removed and cannot be restored.';

  @override
  String get unlinkCodeOpen => 'An unlink is already running.';

  @override
  String get unlinkCodeNotLinked => 'This Box is not linked any more.';

  @override
  String get unlinkCodeNotAllowed =>
      'You cannot answer for this Box. Another admin answers.';

  @override
  String get unlinkCodeSamePhone => 'One phone cannot answer for both Boxes.';

  @override
  String get unlinkCodeOptionUnavailable =>
      'This choice is not available for this Box.';

  @override
  String get unlinkCodeStaleSession =>
      'This unlink has changed or ended. The screen is updated.';

  @override
  String get unlinkCodeKeptOver => 'The time to change the choice is over.';

  @override
  String get unlinkCodeNoKept => 'There is no old data kept.';

  @override
  String get unlinkCodeNotLocal =>
      'This can only be done on the maintenance screen of that Box itself.';

  @override
  String get unlinkCodeWrongCode => 'The recovery code is wrong.';

  @override
  String get unlinkCodeHasBackup =>
      'This Box has a backup. Use \"Go back to the data from before the link\".';

  @override
  String unlinkKeptMasterNamed(String master, String follower) {
    return '$master, after $follower left';
  }

  @override
  String unlinkKeptListLine(String date) {
    return 'Old data kept until $date';
  }

  @override
  String get unlinkVideosNotFitTitle =>
      'These videos do not fit on that Box and are not copied:';

  @override
  String get unlinkJoinStay => 'Stay here';

  @override
  String unlinkJoinStayNote(String master, String follower) {
    return 'If you stay here, this phone is signed out of $master once $follower has been joined. Choose Connect now to keep managing $follower with this phone.';
  }

  @override
  String get linkRecoveryTitle => 'Save this code';

  @override
  String get errcSurauAsleep =>
      'This musalla\'s cloud copy is being brought up to date from its MAXCOM Kiosk Box. Try again shortly.';

  @override
  String get liveYoutubeLaterButton => 'Broadcast on YouTube';

  @override
  String get liveYoutubeLaterHint =>
      'This live broadcast is going to the musalla TV only. You can add YouTube now.';

  @override
  String get liveYoutubeLaterStarting => 'Starting YouTube';

  @override
  String get liveYoutubeLaterNotSignedIn =>
      'YouTube is not connected on this MAXCOM. Connect the YouTube account in Settings first.';

  @override
  String get liveYoutubeLaterNotOwner =>
      'Only the device that started this live broadcast, or an admin, can add YouTube to it.';

  @override
  String get liveYoutubeLaterBusy =>
      'YouTube is being started already. Try again shortly.';

  @override
  String get liveRecNoSpaceNote =>
      'MAXCOM does not have enough space to join the recording. Save or remove older recordings first. Every part is kept as it was.';

  @override
  String get uploadErrorClaimLost =>
      'The upload was stopped because another device took over this live broadcast. Nothing more is needed.';

  @override
  String get liveYoutubeLaterSheetTitle => 'Broadcast on YouTube';

  @override
  String get liveYoutubeLaterTitleLabel => 'Title on YouTube';

  @override
  String get liveYoutubeLaterPrivacyLabel => 'Visibility';

  @override
  String get liveYoutubePrivacyPrivate => 'Private';

  @override
  String get liveYoutubePrivacyUnlisted => 'Unlisted';

  @override
  String get liveYoutubePrivacyPublic => 'Public';

  @override
  String get liveYoutubeLaterConfirm => 'Broadcast now';

  @override
  String get liveYoutubeLaterConfirmNote =>
      'The live broadcast will start to show on YouTube with this title and visibility.';

  @override
  String get liveYoutubeLaterUpdateBox => 'Update MAXCOM to use this feature.';

  @override
  String get liveYoutubeLaterNoSession =>
      'This live broadcast has already ended. Start a new live broadcast.';

  @override
  String get liveYoutubeLaterBadRequest =>
      'The title or visibility is not valid. Check it and try again.';

  @override
  String get liveYoutubeLaterYoutubeOff =>
      'YouTube is turned off in the settings of this MAXCOM.';

  @override
  String get liveYoutubeLaterToolsMissing =>
      'The YouTube broadcast tools are not installed on this MAXCOM yet.';

  @override
  String get liveYoutubeLaterNoInternet =>
      'MAXCOM has no internet connection. Try again shortly.';

  @override
  String get liveYoutubeLaterPrivacyNotAllowed =>
      'This visibility is more open than the musalla settings allow. Choose a more restricted one.';

  @override
  String unlinkJoinWebBody(String name) {
    return 'You are using a web browser. Open the web app of $name to join it. There you choose a device name and a new PIN.';
  }

  @override
  String unlinkJoinWebOpen(String name) {
    return 'Open the app of $name';
  }

  @override
  String get unlinkJoinWebTrust =>
      'The browser may ask you to trust that MAXCOM once. Accept, then continue.';

  @override
  String get unlinkJoinWebFailed =>
      'The browser could not open that app. Try again.';

  @override
  String unlinkJoinUnreachable(String name) {
    return 'This phone cannot reach $name. Check the network connection and try again.';
  }

  @override
  String get unlinkNumBackRecovery =>
      'Admin phones keep working. Other phones join again with a QR code from an Admin. The recovery code is only needed if no Admin phone is left.';

  @override
  String get unlockUseRecoveryCode => 'Use the recovery code';

  @override
  String get unlockRecoveryHint =>
      'This MAXCOM has no Admin who can sign in. Scan the recovery QR code on the MAXCOM TV screen, then enter the recovery code written on paper.';

  @override
  String get linkKeptOtherBox =>
      'That old data is kept on the other MAXCOM. Remove the old data there, with its Admin\'s phone, to link now.';

  @override
  String get liveCtlNoVideo =>
      'The picture is not shown on this device. Watch it on the TV or on YouTube.';

  @override
  String get liveCtlCloseApp => 'Close the camera app during the broadcast.';

  @override
  String get liveCtlCloseAppWhy =>
      'When two apps use the camera at once, the picture drops to 4 to 6 frames a second.';

  @override
  String get liveCtlLevels => 'Sound levels';

  @override
  String liveCtlStartedBy(String name, String device, String time) {
    return 'Started by $name from $device, $time';
  }

  @override
  String liveCtlStartedByNoDevice(String name, String time) {
    return 'Started by $name, $time';
  }

  @override
  String get liveCtlTvsSub => 'The musalla TVs, over the musalla Wi-Fi';

  @override
  String get liveCtlTvsWaiting => 'The broadcast will resume shortly';

  @override
  String get liveCtlTvsOff => 'The musalla TVs are off for this broadcast';

  @override
  String get liveCtlYtWaiting => 'Waiting for the picture';

  @override
  String get liveCtlYtNo => 'No';

  @override
  String liveCtlCamOk(String mbps) {
    return 'Connected';
  }

  @override
  String get liveCtlCamConnected => 'Connected';

  @override
  String liveCtlCamSlow(String mbps) {
    return 'Connected, slow picture';
  }

  @override
  String get liveCtlCamGone => 'Lost';

  @override
  String liveCtlSubOnAir(int vol) {
    return 'On air, $vol%';
  }

  @override
  String liveCtlSubOff(int vol) {
    return '$vol%, not on air';
  }

  @override
  String get liveCtlSubBenched => 'Paused for now, will be tried again';

  @override
  String get liveCtlSubWaitingCam => 'Waiting for the camera';

  @override
  String get liveCtlSubMeanwhile => 'Used for now';

  @override
  String get liveCtlRecHere => 'Recording on this iPad';

  @override
  String get liveCtlWatchYoutube => 'Watch on YouTube';

  @override
  String get liveQuietTitle =>
      'The broadcast is still running, no device is in control';

  @override
  String liveQuietBody(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other:
          'The device that started the broadcast has not been seen for $minutes minutes. The broadcast to the musalla TV and YouTube goes on.',
      one: 'The device that started the broadcast has not been seen for 1 minute. The broadcast to the musalla TV and YouTube goes on.',
    );
    return '$_temp0';
  }

  @override
  String get liveQuietStop => 'Stop the broadcast';

  @override
  String get liveKioskRestored =>
      'YouTube could not be broadcast. The musalla TV was switched back on so the broadcast stays on air.';

  @override
  String get liveCamSlowTitle => 'The camera picture is slow';

  @override
  String get liveMicBenchedTitle =>
      'The MAXCOM microphone is paused for now, the camera sound is used';

  @override
  String get liveMicBenchedBody =>
      'The broadcast is not silent. MAXCOM tries the microphone again automatically within 1 minute.';

  @override
  String get liveCamGoneTitle =>
      'The camera is disconnected, the broadcast goes on';

  @override
  String get liveCamGoneBody =>
      'The musalla TV shows \"The broadcast will resume shortly\". The picture and sound return automatically when the camera connects again. The broadcast is not stopped automatically; press Stop when the lecture is over.';

  @override
  String get liveStopOtherTitle => 'Stop the broadcast';

  @override
  String liveStopOtherBody(String name, String device) {
    return 'This broadcast was started by $name from $device. Stop it?';
  }

  @override
  String liveStopOtherBodyNoDevice(String name) {
    return 'This broadcast was started by $name. Stop it?';
  }

  @override
  String liveStopOtherLog(String name) {
    return 'Your name and the name of $name are written to the change log.';
  }

  @override
  String get liveLeaveBoxPulled =>
      'The broadcast is carried on by MAXCOM. Open the app again to control or stop it.';

  @override
  String get liveAudioBoxMicMain => 'MAXCOM microphone (main)';

  @override
  String get liveAudioBoxMicMainHint =>
      'The microphone input on MAXCOM. When on, it is the only sound of the broadcast.';

  @override
  String get liveAudioCamBoxHint =>
      'Choosing the camera sound replaces the microphone';

  @override
  String get liveAudioCamNotOnAir => 'Not on air';

  @override
  String get liveAudioBoxMicOnAir => 'On air';

  @override
  String get liveSyncTitle => 'Sound and picture sync';

  @override
  String get liveSyncAuto => 'Automatic sync';

  @override
  String get liveSyncAutoBody =>
      'The MAXCOM microphone sound is delayed to match the camera picture. The delay is measured automatically from the camera sound.';

  @override
  String get liveSyncBusy => 'Syncing (the sound stays on air)';

  @override
  String liveSyncBusyBody(int ms) {
    return 'The MAXCOM microphone stays on air at the delay of the last broadcast (+$ms ms) while MAXCOM measures.';
  }

  @override
  String get liveSyncManual => 'Manual adjustment';

  @override
  String get liveSyncManualBody =>
      'Delay the sound to match the camera picture. Watch the speaker\'s lips on the TV while you adjust.';

  @override
  String get liveSyncRange => '0 to 2000 ms, steps of 50 ms.';

  @override
  String get liveSyncBack => 'Back to automatic';

  @override
  String get liveSyncLess => 'Less by 50 ms';

  @override
  String get liveSyncMore => 'More by 50 ms';

  @override
  String get liveDestPickOne => 'Choose at least one destination';

  @override
  String get liveDestLastOne =>
      'The last destination cannot be turned off during a broadcast';

  @override
  String get liveDestKioskOldBox =>
      'Update the MAXCOM Kiosk Box for this choice';

  @override
  String get liveDestKioskOffSub => 'Off for this broadcast';

  @override
  String get liveDestKioskLabelOff => 'Musalla TV: No';

  @override
  String get liveDestRecSwitchNotNow =>
      'Cannot be changed during a broadcast on this device';

  @override
  String get liveCtlTvsTitle => 'TVs showing';

  @override
  String get liveCtlDuration => 'Broadcast time';

  @override
  String get liveStartMicNotIncluded =>
      'The MAXCOM microphone is not detected. This broadcast does not have the sound of the MAXCOM microphone.';

  @override
  String get liveStartMicToolsMissing =>
      'This MAXCOM cannot use the MAXCOM microphone for this broadcast yet, so the broadcast did not start. Choose another sound.';

  @override
  String get liveMicLostBoxTitle => 'The MAXCOM microphone is not detected';

  @override
  String get liveMicLostBoxBody =>
      'The broadcast may be silent. Check the microphone connection on MAXCOM.';

  @override
  String get liveMicLostDeviceTitle => 'The device microphone is not detected';

  @override
  String get liveMicLostDeviceBody =>
      'The broadcast may be silent. Check the microphone on the device that sends the broadcast.';

  @override
  String get liveRecordingStopped => 'Stopped, the file so far is kept';

  @override
  String get liveRetrying => 'Reconnecting';

  @override
  String get liveDestYoutubeLive =>
      'Can be turned on during a broadcast, cannot be turned off';

  @override
  String get liveSyncRangeSaved =>
      '0 to 2000 ms, steps of 50 ms. Kept for the next broadcasts on this MAXCOM.';

  @override
  String get liveDestLiveYt => 'To YouTube only';

  @override
  String get liveDestLiveRec =>
      'Recording only, nothing goes to the musalla TV or YouTube';

  @override
  String get liveCtlSubMicLost => 'Not detected';

  @override
  String get liveTvShowTitle => 'Show the live broadcast on this TV';

  @override
  String get liveTvShowHint =>
      'Turn it off for a Box that is slow during a live broadcast. That Box\'s TV keeps its normal display.';

  @override
  String get liveTvShowServer => 'Live server';

  @override
  String get liveTvShowOff => 'Normal display during a live broadcast';

  @override
  String get liveTvShowAllOff => 'No TV will show the live broadcast.';

  @override
  String liveTvShowSwitch(String name) {
    return 'Show the live broadcast, $name';
  }

  @override
  String liveTvShowCpuNow(int n) {
    return 'CPU $n%';
  }

  @override
  String liveTvShowCpuLast(int n) {
    return 'CPU $n% during the last live broadcast';
  }

  @override
  String liveCtlTvsShowing(int n, String names) {
    return 'TVs showing the live broadcast: $n ($names)';
  }

  @override
  String liveCtlTvNormal(String name) {
    return '$name: normal display';
  }

  @override
  String get liveViewerShowing => 'showing the live broadcast';

  @override
  String get liveViewerNormal => 'normal display';

  @override
  String get liveViewersHint =>
      'Change it in Live settings, Show the live broadcast on this TV.';

  @override
  String liveBusyTitle(String name, int n) {
    return '$name is too busy';
  }

  @override
  String get liveBusyBody =>
      'The picture may be jerky on the TVs and YouTube. Another TV shows the live broadcast, so this Box\'s TV can go back to its normal display. It can be turned back on in Live settings.';

  @override
  String get liveBusyAction =>
      'Turn off the live broadcast display on this Box';

  @override
  String get liveBusyLater => 'Not now';

  @override
  String get liveMicSilentTitle => 'No sound from the MAXCOM microphone';

  @override
  String liveMicSilentBody(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other:
          'The live broadcast has been on air for $n minutes with no voice from the speaker.',
      one: 'The live broadcast has been on air for 1 minute with no voice from the speaker.',
    );
    return '$_temp0';
  }

  @override
  String get liveMicSilentTip1 =>
      'Check the microphone cable in the MAXCOM microphone socket.';

  @override
  String get liveMicSilentTip2 =>
      'Use a USB sound card that has a microphone input.';

  @override
  String get liveMicSilentTip3 => 'Or choose the external camera sound.';

  @override
  String get liveMicSilentUseCamera => 'Use the camera sound';

  @override
  String liveMicSilentRow(String time) {
    return 'On air, no sound since $time';
  }

  @override
  String get liveMicSilentCamTitle => 'Camera sound in use';

  @override
  String get liveMicSilentCamBody =>
      'The live broadcast now has sound from the external camera. If the MAXCOM microphone gets sound again, it is heard again.';

  @override
  String get liveMicTestHint =>
      'Speak into the microphone during the 5-second test. Pick an input that has sound.';

  @override
  String get liveMicTestBusy => 'Testing...';

  @override
  String get liveMicTestSound => 'Tested: has sound';

  @override
  String get liveMicTestSilent => 'Tested: silent';

  @override
  String get liveMicTestFailed => 'Could not be tested';

  @override
  String get liveMicTestNone => 'Not tested';

  @override
  String get liveMicTestAgain => 'Test again (5 seconds)';

  @override
  String liveMicTestAt(String time) {
    return 'Tested at $time.';
  }

  @override
  String get liveMicTestSilentTitle => 'The chosen input is silent';

  @override
  String get liveMicTestSilentBody =>
      'The live broadcast would go on air without the speaker\'s voice. Pick another input or check the cable, then test again.';

  @override
  String get liveYoutubeLaterWhySignIn =>
      'YouTube is not connected on the MAXCOM yet.';

  @override
  String get liveYoutubeLaterWhyUnreachable => 'The MAXCOM cannot be reached.';

  @override
  String get liveYoutubeLaterWhyStarter =>
      'Only the device that started the live broadcast can add YouTube.';

  @override
  String get liveTvShowFailed => 'The choice could not be saved. Try again.';

  @override
  String get liveCtlSubNoSound => 'No sound';

  @override
  String get liveAudioSwitchConfirm =>
      'Change the sound? The broadcast pauses for a moment (2 to 3 seconds).';

  @override
  String get liveAudioSwitchDo => 'Change';

  @override
  String get liveAudioSwitchCancel => 'Cancel';

  @override
  String get liveWarnMicDropsTitle =>
      'The MAXCOM microphone sound is breaking up';

  @override
  String get liveWarnMicDropsBody =>
      'Check the microphone cable or choose the camera sound.';

  @override
  String get liveWarnBehindTitle => 'Upload to YouTube is slow';

  @override
  String liveWarnBehindBody(int seconds) {
    String _temp0 = intl.Intl.pluralLogic(
      seconds,
      locale: localeName,
      other: 'The broadcast is $seconds seconds behind. It carries on.',
      one: 'The broadcast is 1 second behind. It carries on.',
    );
    return '$_temp0';
  }

  @override
  String get liveWarnQualityTitle => 'Picture quality lowered (480p)';

  @override
  String get liveWarnQualityBody =>
      'The internet is slow. The quality returns automatically when the internet recovers.';

  @override
  String get liveWarnTvSoundTitle => 'The TV sound could not be brought back';

  @override
  String get liveWarnTvSoundBody =>
      'The picture is fine. MAXCOM is trying the TV sound again automatically.';

  @override
  String liveRelayReconnects(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'The connection to YouTube was resumed $count times',
      one: 'The connection to YouTube was resumed once',
    );
    return '$_temp0';
  }

  @override
  String get kimpEntryButton => 'Import timetable';

  @override
  String get kimpEntryButtonHint =>
      'A picture or PDF of the monthly timetable, read automatically';

  @override
  String get kimpRecordsLink => 'Import records';

  @override
  String get kimpStripReadingTitle => 'Timetable is being read';

  @override
  String kimpStripReadingBody(String file, String time) {
    return '$file, sent $time. You can keep using the app. The review list appears here when it is ready.';
  }

  @override
  String get kimpStripReadyTitle => 'Timetable has been read';

  @override
  String kimpStripReadyBody(String file, int count, String time) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$file: $count rows waiting for review. Kept until $time.',
      one: '$file: 1 row waiting for review. Kept until $time.',
    );
    return '$_temp0';
  }

  @override
  String get kimpStripReadyAction => 'Review now';

  @override
  String get kimpTitle => 'Import lecture timetable';

  @override
  String get kimpTargetLabel => 'IMPORT TARGET';

  @override
  String get kimpTargetWhere => 'Content, Lectures';

  @override
  String get kimpStepPick => 'Choose file';

  @override
  String get kimpStepRead => 'Reading';

  @override
  String get kimpStepReview => 'Review';

  @override
  String get kimpStepConfirm => 'Confirm';

  @override
  String get kimpIntroTitle => 'Read the timetable automatically';

  @override
  String get kimpIntroBody =>
      'Upload a picture or PDF of the monthly lecture timetable. MAXCOM reads the dates, lecturers and topics, then you check the list before anything is saved.';

  @override
  String get kimpPickCamera => 'Take a picture';

  @override
  String get kimpPickCameraHint => 'Use the phone camera';

  @override
  String get kimpPickGallery => 'Choose from gallery';

  @override
  String get kimpPickGalleryHint => 'Pictures already on the device';

  @override
  String get kimpPickPdf => 'Choose a PDF file';

  @override
  String get kimpPickPdfHint => 'For example: a timetable sent on WhatsApp';

  @override
  String get kimpLimitsTitle => 'File limits';

  @override
  String get kimpLimitsImage => 'JPEG, PNG or WebP pictures, up to 8 MB.';

  @override
  String get kimpLimitsPdf => 'PDF up to 10 MB and 6 pages.';

  @override
  String get kimpLimitsNote =>
      'One timetable for this musalla. Handwriting cannot be read yet.';

  @override
  String get kimpQuotaTitle => 'Remaining for this musalla';

  @override
  String kimpQuotaMonth(int left, int max) {
    return 'Files this month: $left of $max';
  }

  @override
  String kimpQuotaDay(int left, int max) {
    return 'Files today: $left of $max';
  }

  @override
  String get kimpPrivacy =>
      'The file is sent to the MAXCOM cloud to be read automatically. It is deleted as soon as you confirm, or after 24 hours.';

  @override
  String get kimpChosenOther => 'Choose another file';

  @override
  String get kimpChosenSend => 'Upload and read';

  @override
  String kimpRefusedPages(int pages) {
    String _temp0 = intl.Intl.pluralLogic(
      pages,
      locale: localeName,
      other:
          'This PDF has $pages pages. The limit is 6 pages. Save only the timetable page as a new PDF, or take a picture of the timetable.',
      one: 'This PDF has 1 page. The limit is 6 pages. Save only the timetable page as a new PDF, or take a picture of the timetable.',
    );
    return '$_temp0';
  }

  @override
  String get kimpRefusedBig => 'This file is over 8 MB.';

  @override
  String get kimpRefusedBigPdf => 'This PDF file is over 10 MB.';

  @override
  String get kimpRefusedType =>
      'This file is not a picture or PDF that can be read.';

  @override
  String get kimpRefusedNotCounted =>
      'This file does not count against the balance for this month.';

  @override
  String get kimpNoCloudTitle =>
      'This musalla is not linked to the MAXCOM cloud yet';

  @override
  String get kimpNoCloudBody =>
      'The timetable is read automatically in the MAXCOM cloud. The musalla must be linked to the cloud first. Lectures can still be added one by one.';

  @override
  String get kimpNoCloudHowTitle => 'How to link';

  @override
  String get kimpNoCloudHow1 => 'Open Configuration, Cloud.';

  @override
  String get kimpNoCloudHow2 => 'Turn on Cloud sync and follow its steps.';

  @override
  String get kimpNoCloudHow3 => 'Come back here and choose Import timetable.';

  @override
  String get kimpNoCloudOpenSettings => 'Open cloud settings';

  @override
  String get kimpNoCloudMedia =>
      'Only the musalla admin can link the musalla to the cloud. Ask the admin to open Configuration, Cloud.';

  @override
  String get kimpOfflineTitle => 'The MAXCOM cloud cannot be reached';

  @override
  String get kimpOfflineBody =>
      'The timetable is read in the MAXCOM cloud, so this device needs internet. Check the internet connection and try again.';

  @override
  String get kimpAddOneByOne => 'Add lectures one by one';

  @override
  String get kimpTryAgain => 'Try again';

  @override
  String get kimpBackToKuliah => 'Back to Lectures';

  @override
  String get kimpWaitUploadTitle => 'Uploading the timetable';

  @override
  String kimpWaitUploadSize(String sent, String total) {
    return '$sent of $total';
  }

  @override
  String get kimpWaitCloudTitle => 'Preparing the MAXCOM cloud';

  @override
  String get kimpWaitCloudBody =>
      'The cloud is starting. The first time today it can take up to a minute.';

  @override
  String get kimpWaitReadTitle => 'Reading the timetable';

  @override
  String get kimpWaitReadBody => 'Usually less than two minutes.';

  @override
  String get kimpWaitStep1 => 'File received';

  @override
  String get kimpWaitStep2 => 'Pages prepared';

  @override
  String get kimpWaitStep3 => 'Reading dates, lecturers and topics';

  @override
  String get kimpWaitStep4 => 'Matching existing lecturers';

  @override
  String get kimpWaitMayClose =>
      'You can close the app or this screen. Reading carries on in the cloud, and the review list waits in Content, Lectures.';

  @override
  String get kimpWaitClose => 'Close, I will review later';

  @override
  String get kimpWaitCancel => 'Cancel reading';

  @override
  String get kimpFailNoneTitle => 'No lecture timetable found';

  @override
  String get kimpFailNoneBody =>
      'This file has no dates and lecturer names that can be read.';

  @override
  String get kimpFailNoneWhy => 'Common reasons';

  @override
  String get kimpFailNoneWhy1 =>
      'The picture is cut off: the whole timetable is not visible.';

  @override
  String get kimpFailNoneWhy2 =>
      'The picture is blurred, dark or taken at a slant.';

  @override
  String get kimpFailNoneWhy3 =>
      'The file is not a lecture timetable, for example a programme poster.';

  @override
  String get kimpFailNoneWhy4 => 'The timetable is handwritten.';

  @override
  String get kimpFailRetryTitle => 'Reading did not finish';

  @override
  String kimpFailRetryBody(String time) {
    return 'The MAXCOM cloud could not finish reading this timetable right now. Your file is kept until $time.';
  }

  @override
  String get kimpFailRetryNote => 'Trying again does not count as a new file.';

  @override
  String get kimpFailMonthTitle => 'This musalla has reached its monthly limit';

  @override
  String kimpFailMonthBody(int max, String when) {
    String _temp0 = intl.Intl.pluralLogic(
      max,
      locale: localeName,
      other:
          'This musalla has already sent $max files this month. Timetable import can be used again on $when.',
      one:
          'This musalla has already sent 1 file this month. Timetable import can be used again on $when.',
    );
    return '$_temp0';
  }

  @override
  String get kimpFailDayTitle => 'Daily limit reached';

  @override
  String kimpFailDayBody(int max, String when) {
    String _temp0 = intl.Intl.pluralLogic(
      max,
      locale: localeName,
      other: 'This musalla has already sent $max files today. Try again $when.',
      one: 'This musalla has already sent 1 file today. Try again $when.',
    );
    return '$_temp0';
  }

  @override
  String get kimpFailBusyTitle => 'Another timetable is being read';

  @override
  String kimpFailBusyBody(String name, String file, String time) {
    return '$name sent $file at $time. One timetable is read at a time for each musalla.';
  }

  @override
  String get kimpFailBusyOpen => 'View that reading';

  @override
  String get kimpFailOffTitle => 'Timetable import is switched off for now';

  @override
  String get kimpFailOffBody =>
      'MAXCOM is carrying out maintenance on timetable reading. Lectures can still be added one by one.';

  @override
  String kimpSummaryFound(int found, int lectures, int other) {
    return 'Rows found: $found. Lectures: $lectures. Not lectures: $other.';
  }

  @override
  String kimpSummaryRest(int newLecturers, int duplicates, int attention) {
    return 'New lecturers: $newLecturers. Already there: $duplicates. Need attention: $attention. Nothing is saved yet.';
  }

  @override
  String get kimpFilterAll => 'All rows';

  @override
  String get kimpFilterAttention => 'Needs attention';

  @override
  String get kimpFilterNotLecture => 'Not a lecture';

  @override
  String get kimpPosterTapRow => 'Tap a row to correct it';

  @override
  String get kimpPosterZoom => 'Enlarge';

  @override
  String get kimpChipDup => 'Already there';

  @override
  String get kimpChipNew => 'New';

  @override
  String get kimpChipComputed => 'computed';

  @override
  String get kimpChipSet => 'set';

  @override
  String get kimpChipLow => 'Low confidence';

  @override
  String get kimpWhyDup => 'Already in the timetable. Not imported.';

  @override
  String get kimpWhyNewFace =>
      'New lecturer. The picture from the poster is waiting to be accepted.';

  @override
  String get kimpWhyNewNoFace =>
      'New lecturer. No picture was found on the poster.';

  @override
  String get kimpNameShort =>
      'The lecturer name must be at least 3 characters.';

  @override
  String get kimpDupOtherTime =>
      'Already there at another time? Change the time to save it as a new lecture.';

  @override
  String get kimpWhyNear => 'Choose the lecturer meant.';

  @override
  String get kimpWhyOutside =>
      'This date may not belong to this timetable\'s month. Check the date before ticking.';

  @override
  String get kimpWhyNoTime => 'No prayer time for this date. Enter a time.';

  @override
  String get kimpWhyBadDate => 'Invalid date. Correct the date.';

  @override
  String get kimpWhyNoLecturer => 'No lecturer name. Choose a lecturer.';

  @override
  String get kimpWhyNotLecture => 'Not a lecture. Not saved.';

  @override
  String get kimpWhyChooseSlot =>
      'The timetable does not say when this lecture is. Choose Fajr, Maghrib or another time.';

  @override
  String get kimpContinue => 'Continue';

  @override
  String kimpContinueBlocked(int count) {
    return 'Red rows to correct or untick first: $count';
  }

  @override
  String get kimpEditTitle => 'Correct row';

  @override
  String get kimpEditDate => 'Date';

  @override
  String get kimpEditLabel => 'Lecture name';

  @override
  String get kimpEditTime => 'Time';

  @override
  String get kimpEditTopic => 'Topic';

  @override
  String get kimpEditLecturer => 'Lecturer';

  @override
  String kimpEditTimeComputed(String prayer, String time, int gap, int round) {
    return 'Computed: $prayer time $time plus $gap min, rounded to $round min. Change it to set your own.';
  }

  @override
  String get kimpEditTimeHow => 'How the time is computed';

  @override
  String get kimpNearTitle => 'Did you mean';

  @override
  String get kimpNearExisting => 'Existing lecturer';

  @override
  String kimpNearNew(String name) {
    return 'New lecturer: $name';
  }

  @override
  String get kimpNearPickOther => 'Choose another lecturer';

  @override
  String get kimpNewNote => 'A new lecturer record is created when you save';

  @override
  String get kimpFaceTitle => 'Lecturer picture from the poster';

  @override
  String get kimpFaceOnTv => 'As it looks on the TV';

  @override
  String kimpFaceFrom(String date) {
    return 'Cropped from the cell of $date. The picture can be changed later in Lecturers.';
  }

  @override
  String get kimpFaceAccept => 'Accept picture';

  @override
  String get kimpFaceReject => 'Reject picture';

  @override
  String get kimpHowTitle => 'How the lecture time is computed';

  @override
  String get kimpHowBody =>
      'This timetable does not print a time. The time is taken from the prayer time of this musalla on that date, including corrections, then the gap is added.';

  @override
  String kimpHowPrayer(String prayer, String date) {
    return '$prayer time, $date';
  }

  @override
  String get kimpHowGap => 'Add gap';

  @override
  String get kimpHowTotal => 'Total';

  @override
  String kimpHowRounded(int round) {
    String _temp0 = intl.Intl.pluralLogic(
      round,
      locale: localeName,
      other: 'Rounded up to $round minutes',
      one: 'Rounded up to 1 minute',
    );
    return '$_temp0';
  }

  @override
  String get kimpHowLegendComputed => 'Computed from the prayer time';

  @override
  String get kimpHowLegendPoster => 'Printed on the poster, always used';

  @override
  String get kimpHowLegendSet => 'Changed by you';

  @override
  String get kimpHowLegendMissing => 'No prayer time for that date';

  @override
  String kimpNoPrayerBody(String date, String last) {
    return 'No prayer times for $date. The prayer time data of this musalla ends on $last, so the time cannot be computed.';
  }

  @override
  String kimpNoPrayerAction(String year) {
    return 'Import the $year prayer times first';
  }

  @override
  String kimpNoPrayerActionHint(String time) {
    return 'After that the time is computed automatically. This review list is kept until $time.';
  }

  @override
  String get kimpConfirmTitle => 'Save these lectures?';

  @override
  String get kimpConfirmNew => 'New lectures';

  @override
  String kimpConfirmRange(String from, String to) {
    return '$from to $to';
  }

  @override
  String get kimpConfirmLecturers => 'New lecturers';

  @override
  String get kimpConfirmSkipDup => 'Skipped: already there';

  @override
  String get kimpConfirmSkipOther => 'Skipped: not a lecture';

  @override
  String get kimpConfirmNote =>
      'One import record is created and can be undone later in Import records.';

  @override
  String get kimpConfirmSave => 'Save';

  @override
  String get kimpSaving => 'Saving';

  @override
  String kimpDoneTitle(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count lectures saved',
      one: '1 lecture saved',
    );
    return '$_temp0';
  }

  @override
  String get kimpDoneTv =>
      'These lectures will appear on the TV in about two minutes.';

  @override
  String get kimpDoneSee => 'View the lecture timetable';

  @override
  String get kimpDoneRecords => 'View Import records';

  @override
  String get kimpRecIntro =>
      'Every lecture timetable import for this musalla only. Lectures added one by one are not listed here.';

  @override
  String get kimpRecActive => 'Active';

  @override
  String kimpRecUndone(String date) {
    return 'Undone $date';
  }

  @override
  String get kimpRecLectures => 'Lectures';

  @override
  String get kimpRecNewLecturers => 'New lecturers';

  @override
  String get kimpRecRange => 'Range';

  @override
  String get kimpRecBy => 'By';

  @override
  String get kimpRecWhen => 'When';

  @override
  String get kimpRecUndo => 'Undo import';

  @override
  String get kimpUndoTitle => 'Undo the import?';

  @override
  String kimpUndoBody(int count, String file) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other:
          '$count lectures from $file are removed from the timetable and the TV.',
      one: '1 lecture from $file is removed from the timetable and the TV.',
    );
    return '$_temp0';
  }

  @override
  String get kimpUndoBody2 =>
      'New lecturers from this import are also removed if no other lecture uses them. Lectures that existed before this import are not touched.';

  @override
  String get kimpUndoBlockedTitle => 'Cannot be undone any more';

  @override
  String kimpUndoBlockedBody(String date, String name, String when) {
    return 'This import cannot be undone because the lecture of $date was corrected by $name on $when, after the import.';
  }

  @override
  String get kimpUndoBlockedBody2 =>
      'The other lectures from this import stay. If needed, delete or correct lectures one by one in Lectures.';

  @override
  String kimpUndoBlockedOpen(String date) {
    return 'Open the lecture of $date';
  }

  @override
  String get kimpUnderstood => 'Understood';

  @override
  String kimpUndoDone(int lectures, int lecturers) {
    return 'Import undone. Lectures removed: $lectures. Lecturers removed: $lecturers.';
  }

  @override
  String get kimpPinTitle => 'Enter PIN';

  @override
  String get kimpPinBody =>
      'To send the timetable to the MAXCOM cloud, enter the app PIN once more.';

  @override
  String get kimpAddHint => 'One lecture at a time';

  @override
  String get kimpChosenInfo =>
      'Make sure the whole timetable is visible and the writing is readable. Nothing is saved until you check and confirm.';

  @override
  String get kimpFailRetryBodyPlain =>
      'The MAXCOM cloud could not finish reading this timetable right now. Please try again.';

  @override
  String get kimpKindImage => 'Picture';

  @override
  String get kimpKindPdf => 'PDF';

  @override
  String kimpPageCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count pages',
      one: '1 page',
    );
    return '$_temp0';
  }

  @override
  String kimpWeekHead(int n, String from, String to) {
    return 'Week $n: $from to $to';
  }

  @override
  String kimpTickedCount(int count) {
    return 'Lectures ticked: $count';
  }

  @override
  String get kimpReviewTitle => 'Review timetable';

  @override
  String get kimpHowChangeGap => 'Change the gap';

  @override
  String kimpUseTimeForMissing(int count, String month) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Use this time for $count rows in $month',
      one: 'Use this time for 1 row in $month',
    );
    return '$_temp0';
  }

  @override
  String get kimpEditTimeRequired => 'Time (required)';

  @override
  String get kimpEditTimeHint => 'Example: 19:20';

  @override
  String get kimpEditTimeSave => 'Save time';

  @override
  String get kimpFromPoster => 'From the poster';

  @override
  String kimpPosterName(String name) {
    return 'Name on the poster: $name';
  }

  @override
  String get kimpConfirmFailed =>
      'Could not save right now. Check the internet connection and try again. Tapping Try again does not save twice.';

  @override
  String get kimpUndoFailedTitle => 'Import not undone';

  @override
  String get kimpUndoFailed =>
      'Could not undo the import right now. Check the internet connection and try again.';

  @override
  String kimpConfirmLecturerFace(String name) {
    return '$name with a picture';
  }

  @override
  String kimpConfirmLecturerNoFace(String name) {
    return '$name without a picture';
  }

  @override
  String get capTitle => 'Box capability';

  @override
  String get capLevelLabel => 'Level';

  @override
  String get capLevelBasic => 'Basic';

  @override
  String get capLevelReencode => 'Re-encode';

  @override
  String get capLevelPip => 'Two pictures';

  @override
  String get capMeasuredLabel => 'Last measured';

  @override
  String get capNotMeasured => 'Not measured yet';

  @override
  String get capMeasuring => 'Measuring now';

  @override
  String get capMeasureQueued => 'Will be measured when the Box is idle';

  @override
  String get capReportedNote => 'As the Box last reported';

  @override
  String get capUnavailableHeading => 'Not available';

  @override
  String get capLimitTitle => 'Limit for this Box';

  @override
  String get capLimitFollow => 'As measured';

  @override
  String get capLimitHelp =>
      'The limit can only be lowered, never set above what was measured.';

  @override
  String get capLimitAtSurau =>
      'This limit can be changed on the musalla Wi-Fi only.';

  @override
  String get capMeasureAgain => 'Measure again';

  @override
  String capNumRow(String trial, String what) {
    return '$trial: $what';
  }

  @override
  String get capNumTrialReencode => 'Re-encode trial';

  @override
  String get capNumTrialPip => 'Two-picture trial';

  @override
  String get capNumProcessors => 'Processors';

  @override
  String get capNumMemory => 'Memory';

  @override
  String get capNumEncoder => 'Hardware encoder';

  @override
  String get capNumNone => 'None';

  @override
  String get capNumOutcome => 'Result';

  @override
  String get capOutcomeDone => 'Done';

  @override
  String get capOutcomeTimeout => 'Timed out';

  @override
  String get capOutcomeError => 'Error';

  @override
  String get capNumFrames => 'Frames';

  @override
  String get capNumGap => 'Longest gap between frames';

  @override
  String get capNumLoop => 'Box delay';

  @override
  String get capNumHealth => 'Slowest health reply';

  @override
  String get capNumFree => 'Lowest free memory';

  @override
  String get capReasonAndroidNoEncoder => 'An Android Box cannot encode video.';

  @override
  String get capReasonNoFfmpeg =>
      'The video software is missing from this Box.';

  @override
  String get capReasonNoEncoder =>
      'The video encoder is missing from this Box.';

  @override
  String get capReasonNoHardwareEncoder =>
      'This Box has no hardware video encoder.';

  @override
  String get capReasonFewProcessors => 'This Box has too few processors.';

  @override
  String get capReasonLittleMemory => 'This Box does not have enough memory.';

  @override
  String get capReasonEncoderBehind =>
      'During the test, this Box could not encode video fast enough.';

  @override
  String get capReasonBoxSlow =>
      'During the test, this Box became too slow to answer commands.';

  @override
  String get capReasonMemoryLow =>
      'During the test, this Box ran too low on free memory.';

  @override
  String get capReasonNotMeasured => 'This Box has not been measured yet.';

  @override
  String get capReasonUnreliable =>
      'This level had to be lowered several times in recent live broadcasts. The level comes back when the Box is measured again.';

  @override
  String get capReasonLimitedByAdmin =>
      'An admin has set a lower limit for this Box.';

  @override
  String get errcCapabilityUnavailable =>
      'This Box does not measure its capability.';

  @override
  String get errcCapabilityNotReady =>
      'This Box has not finished reading its details. Try again in a moment.';

  @override
  String settingsReencodeUnavailable(String reason) {
    return 'Re-encode is not available. $reason Use Copy as is.';
  }

  @override
  String get liveWarnStepDownTitle => 'Re-encoding stopped';

  @override
  String get liveWarnStepDownBody =>
      'The Box could not keep up with re-encoding. The picture to YouTube is now copied as is until this live broadcast ends.';

  @override
  String get errcScanRunning =>
      'A camera check is already running. Try again in a moment.';

  @override
  String get errcCameraChanged =>
      'The camera address changed during the check. Check again.';

  @override
  String get liveCamCtlUnreachable =>
      'The camera did not answer during the check';

  @override
  String get liveCamCtlLoginHint =>
      'Fix the camera address or sign-in, then check again.';

  @override
  String get liveAutoFrameTitle => 'Enlarge the preacher automatically';

  @override
  String get liveAutoFrameHint =>
      'The broadcast picture is cropped so that the preacher fills the screen. For the TV, YouTube and the recording.';

  @override
  String get liveAutoFrameNoAndroid =>
      'Not available on this MAXCOM. An Android Box cannot provide the cropped picture.';

  @override
  String get liveAutoFrameNoLevel =>
      'Not available on this MAXCOM. It needs the level \"Two pictures\", which this Box has not reached.';

  @override
  String get liveAutoFrameNoWeak =>
      'Not available on this MAXCOM. This Box is not powerful enough to enlarge the preacher during a live.';

  @override
  String get liveAutoFrameChecking =>
      'Checking. This changes by itself when the check is done.';

  @override
  String get liveAutoFrameNoDetector =>
      'The preacher detector is not ready on this Box.';

  @override
  String get liveAutoFrameNo => 'Not available on this MAXCOM.';

  @override
  String get liveYoutubePipTitle => 'Small picture on YouTube';

  @override
  String get liveYoutubePipOff => 'YouTube shows the main picture only.';

  @override
  String get liveYoutubePipOn => 'Both pictures are sent to YouTube.';

  @override
  String get liveYoutubePipNote =>
      'MAXCOM works harder. If it gets too busy, YouTube goes back to the main picture and the TV is not affected.';

  @override
  String get liveYoutubePipNo =>
      'This MAXCOM is not powerful enough to combine two pictures.';

  @override
  String get liveYoutubePipPhone =>
      'The phone sends the picture straight to YouTube in this broadcast.';

  @override
  String get liveYoutubePipDownTitle => 'YouTube is back to the main picture';

  @override
  String get liveYoutubePipDownBody =>
      'MAXCOM could not keep combining the two pictures. The broadcast goes on and the TV is not affected.';

  @override
  String get liveYoutubePipLoad =>
      'Turn off the live display on the main Box to reduce its load.';

  @override
  String get liveYoutubePipLoadOpen => 'Open display setting';

  @override
  String get liveMeasureButton => 'Let MAXCOM measure';

  @override
  String get liveMeasureRunning =>
      'MAXCOM is checking. Speak near the microphone for about 10 seconds.';

  @override
  String get liveMeasureDone => 'The sound is now matched to the picture.';

  @override
  String get errcMeasureUnsupported =>
      'Measuring is not available for this microphone. Use the two buttons.';

  @override
  String get errcMeasureNoMic => 'MAXCOM has no usable microphone.';

  @override
  String get errcMeasureBusy =>
      'The camera is in use for another check. Try again shortly.';

  @override
  String get errcMeasureNoCameraSound =>
      'This camera has no sound of its own. Use the two buttons.';

  @override
  String get errcMeasureCameraUnreachable =>
      'The camera cannot be reached. Check the camera address and login.';

  @override
  String get errcMeasureNoSound =>
      'There was no clear sound in the room. Speak near the microphone, then try again.';

  @override
  String get errcMeasureOutOfRange =>
      'The microphone sound is later than the camera, and a delay cannot fix that. Use the two buttons.';

  @override
  String get errcMeasureRate => 'Wait 15 seconds, then try again.';

  @override
  String get errcMeasureFailed => 'The measurement failed. Try again.';

  @override
  String get cameraUseTitle => 'Offer the external camera';

  @override
  String get cameraUseOn => 'Shown as a choice before the broadcast';

  @override
  String get cameraUseOff => 'Not shown as a broadcast choice';

  @override
  String get cameraUrlLabel => 'RTSP address';

  @override
  String get cameraUrlHelp =>
      'From the camera manual or app. If the address already contains the user name and password, it is saved as entered and the fields below can be left empty.';

  @override
  String get cameraDiscover => 'Find cameras on the network';

  @override
  String get cameraDiscoverTitle => 'Cameras on the musalla network';

  @override
  String get cameraDiscoverSearching =>
      'Searching for cameras on the musalla network';

  @override
  String get cameraDiscoverHelp => 'Tap a camera to fill in its address.';

  @override
  String get cameraDiscoverNone => 'No camera found';

  @override
  String get cameraDiscoverNoneHelp =>
      'No camera was found on the musalla network. Make sure the camera is on and ONVIF is enabled, or paste the RTSP address.';

  @override
  String get cameraDiscoverAgain => 'Search again';

  @override
  String get cameraDiscoverClose => 'Close';

  @override
  String get cameraDiscoverNoName => 'Camera';

  @override
  String get cameraLoginTitle => 'Camera sign-in';

  @override
  String get cameraLoginHelp =>
      'Enter the user name and password of this camera, if it has any. MAXCOM uses them to get the RTSP address.';

  @override
  String get cameraLoginFill => 'Fill in the address';

  @override
  String get cameraLoginBack => 'Back';

  @override
  String get cameraLoginFilling => 'MAXCOM is asking the camera';

  @override
  String get cameraUserLabel => 'User name';

  @override
  String get cameraOptional => 'optional';

  @override
  String get cameraPassLabel => 'Password';

  @override
  String get cameraPassAgain => 'Enter the password again for the new address';

  @override
  String get cameraUserMissing =>
      'Enter the user name together with the password.';

  @override
  String get externalMixFailedMessage =>
      'The MAXCOM sound mixer failed. The broadcast may have no picture or sound; try stopping and starting again.';

  @override
  String get cameraPassShow => 'Show password';

  @override
  String get cameraPassHide => 'Hide password';

  @override
  String get cameraPassHelpKept =>
      'Saved encrypted on MAXCOM only, never in the cloud. It is not shown again.';

  @override
  String get cameraPassHelpNew =>
      'Saved encrypted on MAXCOM only, never in the cloud.';

  @override
  String get cameraTest => 'Test connection';

  @override
  String get cameraTestRunning => 'MAXCOM is connecting to the camera';

  @override
  String cameraTestRunningDetail(String host) {
    return 'Contacting $host. This takes up to 15 seconds.';
  }

  @override
  String get cameraTestOk =>
      'It worked. MAXCOM receives the picture from the camera.';

  @override
  String get cameraTestUnreachable => 'Failed: the camera cannot be reached';

  @override
  String cameraTestUnreachableDetail(String host) {
    return 'MAXCOM got no answer from $host. Check the address and make sure the camera is on and on the same Wi-Fi or musalla network.';
  }

  @override
  String get cameraTestLogin => 'Failed: wrong user name or password';

  @override
  String get cameraTestLoginDetail =>
      'The camera refused the sign-in. Check the user name and password here or inside the RTSP address. Some cameras lock the account after a few wrong attempts.';

  @override
  String get cameraTestPath => 'Failed: the stream address was not found';

  @override
  String get cameraTestPathDetail =>
      'The camera answered but there is no stream at this address. Check the path in the camera manual, for example /stream1 or /live/ch0.';

  @override
  String get cameraTestCodec =>
      'Failed: the video format is not supported, use H.264';

  @override
  String get cameraTestCodecDetail =>
      'The camera sends a video format that cannot be read. Change the main stream encoding to H.264 in the camera settings, then test again.';

  @override
  String get cameraTestNeedUrl => 'Enter the camera address first.';

  @override
  String get cameraTestOther => 'The test could not be run';

  @override
  String get cameraTestBoxAway =>
      'MAXCOM cannot be reached. Try again at the musalla.';

  @override
  String get cameraTransportHelp =>
      'Automatic tries TCP first, then UDP if the picture does not arrive. Choose TCP or UDP only if Automatic does not work.';

  @override
  String get cameraBrightnessHelp =>
      'Automatic brightens the picture only when it is dark, such as at dusk. Choose Bright or Brighter if the picture is always too dark.';

  @override
  String get cameraTestSurauOnly =>
      'The camera test works only on the musalla Wi-Fi.';

  @override
  String get cameraCloudNoBox =>
      'MAXCOM is not linked to the cloud, so the camera can only be set on the musalla Wi-Fi.';

  @override
  String get cameraCloudUnsigned =>
      'This phone may not make this change from away. Sign in again or update MAX Admin Client, or ask the admin.';

  @override
  String get cameraLoadFailed => 'The camera settings could not be loaded.';

  @override
  String get liveSourceVideoTitle => 'Video source';

  @override
  String get liveSourcePhoneCamera => 'Phone camera';

  @override
  String get liveSourceIpadCamera => 'iPad camera';

  @override
  String get liveSourceExternalCamera => 'External camera';

  @override
  String get liveAudioTitle => 'Sound';

  @override
  String get liveAudioCameraRow => 'External camera sound';

  @override
  String get liveAudioPhoneMicRow => 'This phone\'s microphone';

  @override
  String get liveAudioIpadMicRow => 'This iPad\'s microphone';

  @override
  String get liveAudioPhoneMicShort => 'Phone microphone';

  @override
  String get liveAudioIpadMicShort => 'iPad microphone';

  @override
  String get liveAudioBoxInputRow => 'MAXCOM microphone';

  @override
  String get liveAudioVolume => 'Volume';

  @override
  String get liveAudioBoxInputMissing => 'This Box has no sound input';

  @override
  String get liveAudioCameraNone => 'This camera has no sound';

  @override
  String get liveAudioPhoneNearSpeaker =>
      'Put the phone near the speaker and keep the screen on.';

  @override
  String get liveAudioCameraVolumeHint =>
      'The camera microphone is usually far away and noisy. Lower its volume if voices are not clear.';

  @override
  String get liveAudioAllMuted =>
      'All sound sources are muted. The broadcast has no sound.';

  @override
  String get liveAudioBoxInputInPhoneLive =>
      'The recording on the phone does not contain the MAXCOM microphone sound.';

  @override
  String get liveAudioNoCameraNoneAdded =>
      'This camera has no sound. Choose a microphone from the list. Otherwise the broadcast has no sound.';

  @override
  String liveAudioSourceLostAudible(String source) {
    return '$source was cut off. The broadcast continues with the camera sound.';
  }

  @override
  String liveAudioSourceLostMuted(String source) {
    return '$source was cut off. The broadcast continues without sound.';
  }

  @override
  String get liveSourceSwitchFailed =>
      'The video source could not be changed. The previous source is still in use.';

  @override
  String get liveSoundChangeFailed =>
      'The sound could not be changed. The previous sound is still in use.';

  @override
  String get liveCameraSourceFailed =>
      'The external camera address could not be fetched from MAXCOM. The phone camera is used.';

  @override
  String get liveAudioStatusReceived => 'Received';

  @override
  String liveMicNewToast(String name) {
    return 'New microphone: $name. Used for the live.';
  }

  @override
  String liveMicUnplugged(String name) {
    return 'Microphone $name was unplugged. Back to the device microphone.';
  }

  @override
  String get liveMicBuiltinName => 'Device microphone';

  @override
  String get liveMicExternalName => 'External microphone';

  @override
  String liveMicUnavailable(String name) {
    return 'The microphone $name cannot be used; the live uses the device microphone.';
  }

  @override
  String get liveMicTrrsHint =>
      'Headphones are detected without a microphone. Use a 4-pole (TRRS) microphone or a TRRS adapter.';

  @override
  String get liveMicUndo => 'Undo';

  @override
  String get liveAudioLift => 'Lift quiet sound';

  @override
  String get liveAudioInputUse => 'Use this source';

  @override
  String get liveAudioStatusOff => 'Not used';

  @override
  String get liveAudioInputGone => 'Not connected';

  @override
  String get liveAudioOnePhoneInput =>
      'One microphone at a time on this device. Turning this one on turns the other microphone on the device off.';

  @override
  String get liveAudioBluetoothQuality =>
      'Bluetooth sound is telephone quality.';

  @override
  String get liveAudioBluetoothDenied =>
      'Bluetooth permission is needed for this microphone. Allow it in the phone settings. The live goes on with the current microphone.';

  @override
  String get liveMicBluetoothName => 'Bluetooth microphone';

  @override
  String get liveAudioMuteSource => 'Mute this source';

  @override
  String get liveAudioUnmuteSource => 'Unmute this source';

  @override
  String get liveAudioStatusReady => 'Ready';

  @override
  String get liveCameraUnreachableShort => 'The camera cannot be reached';

  @override
  String get liveAudioStatusCameraLost => 'Cut off together with the picture';

  @override
  String get liveAudioStatusCameraBack => 'Back';

  @override
  String get liveAudioStatusMuted => 'Muted';

  @override
  String get liveAudioStatusBoxSignal => 'Signal detected on MAXCOM';

  @override
  String liveAudioOffsetChip(int ms) {
    return 'Offset +$ms ms';
  }

  @override
  String get liveAudioStatusAlone => 'Used alone';

  @override
  String get liveAudioStatusMicLost => 'Cut off. Reconnecting';

  @override
  String get liveAudioAllMutedBody =>
      'Raise the volume of at least one source if the broadcast needs sound.';

  @override
  String get liveBoxLateNote =>
      'This microphone is processed by MAXCOM first, so the broadcast reaches the musalla TV and YouTube 1 to 2 seconds late.';

  @override
  String liveBoxPullNote(String cameraName) {
    return 'On the iPad, MAXCOM pulls the picture and sound from $cameraName and sends a preview to this iPad. The broadcast through MAXCOM reaches the musalla TV and YouTube 1 to 2 seconds late.';
  }

  @override
  String get liveAudioSummaryMuted => 'All sources are muted';

  @override
  String get liveAudioSummaryCamera => 'Camera sound';

  @override
  String get liveAudioSummaryNoCameraAudio => ', the camera has no sound';

  @override
  String get liveAudioSummaryNone => 'No sound';

  @override
  String get liveAudioMute => 'Mute microphone';

  @override
  String get liveAudioUnmute => 'Unmute microphone';

  @override
  String get liveSectionOutputsNoRecording =>
      'Recording: Not available, the video is taken by the MAXCOM Kiosk Box';

  @override
  String get liveSectionSettings => 'Live settings';

  @override
  String get liveSettingsMovedRow =>
      'Live settings are now in the Live broadcast menu';

  @override
  String get liveSettingsMovedHint =>
      'Video and audio sources, live on the musalla TV, YouTube and recording';

  @override
  String get liveSettingsCameraRow => 'External camera';

  @override
  String get liveSettingsKioskRow => 'Live on the musalla TV';

  @override
  String get liveSettingsAudioRow => 'Audio sources';

  @override
  String get liveSettingsAudioHint => 'MAXCOM microphone and quiet speech';

  @override
  String get liveAudioSetupMicTitle => 'MAXCOM microphone';

  @override
  String get liveAudioSetupNoMic => 'This MAXCOM has no microphone to test.';

  @override
  String get liveAudioSetupLiftHelp =>
      'Raises quiet speech to a comfortable level. This choice is kept on this phone.';

  @override
  String get liveSetupAllAdmins =>
      'Changes here apply to every admin from the next live.';

  @override
  String get liveSettingsKioskHint => 'Sound, volume, screen fill';

  @override
  String get liveSettingsYoutubeRow => 'YouTube live';

  @override
  String get liveSettingsYoutubeHint => 'Visibility, title and description';

  @override
  String get liveSettingsRecordingRow => 'Recording';

  @override
  String get liveSettingsRecordingHint => 'File length and storage';

  @override
  String get liveSettingsCameraOn => 'Offered as a choice';

  @override
  String get liveSettingsCameraOff => 'Not offered';

  @override
  String get liveSourcesRemembered =>
      'The last video source and broadcast sound are remembered for the next live.';

  @override
  String get liveSourcePhoneCameraHint =>
      'The back camera of this phone, with its microphone';

  @override
  String get liveSourceIpadCameraHint =>
      'The back camera of this iPad, with its microphone';

  @override
  String get liveSourceExternalHint => 'The camera picture and sound together';

  @override
  String get liveSourceExternalOffTitle => 'The external camera is off';

  @override
  String liveSourceExternalOffBody(String name) {
    return '$name is not shown because its switch is off in Live settings. Its settings are still kept.';
  }

  @override
  String get liveSourceOpenCamera => 'Open External camera';

  @override
  String liveSourceCameraUnreachableNote(String name) {
    return '$name cannot be reached now. The broadcast will start without the camera picture until it is connected; the musalla TV and YouTube show \"The broadcast will resume shortly\".';
  }

  @override
  String get liveSourceCameraReady => 'Ready';

  @override
  String get liveSourceCameraUnreachable => 'Cannot be reached';

  @override
  String get liveSourceCameraUntested => 'Not tested yet';

  @override
  String get liveNoSound => 'No sound';

  @override
  String get liveCameraLostTitle =>
      'The camera picture was cut off for a moment';

  @override
  String get liveSwitchToPhone => 'Switch to the phone camera';

  @override
  String get liveSwitchToPhoneHint =>
      'The sound switches to this phone\'s microphone only. The YouTube broadcast does not stop.';

  @override
  String get liveSwitchToIpad => 'Switch to the iPad camera';

  @override
  String get liveSwitchToExternal => 'Switch to the external camera';

  @override
  String get liveEmergencyStop => 'Emergency stop';

  @override
  String liveEmergencyTitle(String starter) {
    return 'Stop the broadcast of $starter?';
  }

  @override
  String liveEmergencyBody(String starter) {
    return 'This broadcast was started by $starter. The musalla TV and YouTube will stop receiving the broadcast. This stop is recorded in the change log.';
  }

  @override
  String liveOtherDeviceTitle(String starter) {
    return 'A broadcast is running from $starter';
  }

  @override
  String get liveOtherDeviceBody =>
      'Only that device can change the volume or stop the broadcast.';

  @override
  String liveOnlyStarterStops(String starter) {
    return 'Only $starter can stop this broadcast.';
  }

  @override
  String get liveAudioUseOnlyNote =>
      'The camera sound volume is set to 0%. Alignment continues in the background.';

  @override
  String liveCameraBackTitle(String name) {
    return 'The picture from $name is back';
  }

  @override
  String liveCameraBackBody(String source) {
    return 'The broadcast sound stays $source.';
  }

  @override
  String get liveCamLinkLost => 'Lost';

  @override
  String get liveCamLinkReconnecting => 'Reconnecting';

  @override
  String get liveCamLinkBack => 'Back';

  @override
  String get liveCamLinkReceived => 'Received';

  @override
  String get liveCamPulledByBox => 'Pulled by MAXCOM';

  @override
  String get liveCamLastPicture => 'Last picture';

  @override
  String get liveLipSyncTitle => 'Match the sound to the picture';

  @override
  String get liveLipSyncHelp =>
      'If the speaker\'s voice does not match the lips, press one button until it does. MAXCOM remembers it for this microphone and camera.';

  @override
  String get liveLipSyncEarly => 'Sound too early';

  @override
  String get liveLipSyncLate => 'Sound too late';

  @override
  String get srcPageTitle => 'Video sources';

  @override
  String get srcAdd => 'Add a source';

  @override
  String srcCount(int n, int max) {
    return '$n of $max sources used.';
  }

  @override
  String get srcFull => 'Eight sources are saved. Delete one to add another.';

  @override
  String get srcEmptyTitle => 'No video source yet';

  @override
  String get srcEmptyBody =>
      'Add the musalla camera or the slides laptop so it can be chosen before a broadcast. The phone camera always works without being added here.';

  @override
  String get srcNetworkNote =>
      'The camera and laptop must be on the same musalla Wi-Fi or network as MAXCOM. No internet is needed to show on the musalla TV.';

  @override
  String get srcStateReady => 'Ready';

  @override
  String get srcStateUnreachable => 'Cannot be reached';

  @override
  String get srcStateWaitingLaptop => 'Waiting for the laptop to send';

  @override
  String get srcStateWaitingCamera => 'Waiting for the camera to send';

  @override
  String get srcPickTitle => 'What do you have?';

  @override
  String get srcPickBody => 'Pick the closest one. You can change it later.';

  @override
  String get srcPickHint =>
      'Not sure? Look for RTSP, RTMP or SRT in the camera manual or menu.';

  @override
  String get srcKindIpCamera => 'IP camera or CCTV';

  @override
  String get srcKindIpCameraSub =>
      'MAXCOM takes the picture from a camera on the musalla network.';

  @override
  String get srcKindLaptop => 'Laptop or computer';

  @override
  String get srcKindLaptopSub =>
      'For slides. A streaming app on the laptop sends the picture to MAXCOM.';

  @override
  String get srcKindPushCamera => 'A camera that can send a stream';

  @override
  String get srcKindPushCameraSub =>
      'Copy the MAXCOM address into the camera menu.';

  @override
  String get srcKindSrtCamera => 'A camera that gives an SRT address';

  @override
  String get srcKindSrtCameraSub =>
      'Copy the address from the camera into MAXCOM.';

  @override
  String get srcKindNdi => 'NDI network camera';

  @override
  String get srcSoon => 'Coming soon';

  @override
  String get srcChange => 'Change';

  @override
  String get srcName => 'Source name';

  @override
  String get srcNameHint =>
      'This name is shown as a choice before the broadcast.';

  @override
  String get srcNameTaken => 'This name is already used.';

  @override
  String get srcOffer => 'Offer this source';

  @override
  String get srcSrtAddress => 'SRT address';

  @override
  String get srcStepCopyAddress => 'Copy this address into the streaming app';

  @override
  String get srcStepCopyKey => 'Copy this stream key';

  @override
  String srcKeyNote(String name) {
    return 'This key is for $name only. Anyone on the musalla network who has it can send a picture.';
  }

  @override
  String get srcStepStartLaptop => 'Start sending from the laptop';

  @override
  String get srcStepStartCamera => 'Start sending from the camera';

  @override
  String get srcWaitingLaptopPicture =>
      'Waiting for the picture from the laptop';

  @override
  String get srcWaitingCameraPicture =>
      'Waiting for the picture from the camera';

  @override
  String get srcCopy => 'Copy';

  @override
  String get srcCopied => 'Copied';

  @override
  String get srcNewKey => 'Make a new key';

  @override
  String get srcNewKeyAsk => 'The old key stops working at once. Go on?';

  @override
  String get srcKeyRemade =>
      'A new key was made. Copy it again to the laptop or camera.';

  @override
  String get srcCameraMenuSays => 'The camera menu says';

  @override
  String get srcPreferSrt => 'If both are there, pick SRT.';

  @override
  String get srcStepCopyIntoCamera => 'Copy into the camera menu';

  @override
  String get srcAddress => 'Address';

  @override
  String get srcStreamId => 'Stream ID';

  @override
  String get srcPassphrase => 'Password';

  @override
  String srcTestOk(String name) {
    return 'It works. MAXCOM receives the picture from $name.';
  }

  @override
  String get srcHasPicture => 'Picture';

  @override
  String get srcHasSound => 'Sound';

  @override
  String get srcNoSound => 'No sound';

  @override
  String get srcNoSoundNote =>
      'No sound from the laptop is fine. The broadcast sound is chosen before the broadcast, for example the MAXCOM microphone.';

  @override
  String srcTestFailPush(String name) {
    return 'Failed: no picture from $name yet';
  }

  @override
  String get srcCheckLaptop => 'Check on the laptop:';

  @override
  String get srcCheck1 => 'The streaming app has started sending.';

  @override
  String get srcCheck2 => 'The address and key were copied exactly.';

  @override
  String get srcCheck3 => 'The laptop is on the same musalla Wi-Fi.';

  @override
  String get srcShowAddressKey => 'Show the address and key';

  @override
  String get srcSaveFirstNote =>
      'The source can be saved now and tested later.';

  @override
  String get srcDelete => 'Delete this source';

  @override
  String get srcInUse =>
      'This source is in use in a broadcast. Stop the broadcast first.';

  @override
  String get srcWrongKey => 'Something tried to send with a wrong key.';

  @override
  String get srcRtmpAfterLive =>
      'This laptop source can send once the live has ended.';

  @override
  String get srcRtmpPortBlocked =>
      'A laptop cannot connect to MAXCOM yet. Run Semak MAXCOM on the MAXCOM computer.';

  @override
  String get srcIdentityTitle => 'Name, address and password';

  @override
  String get srcIdentitySrtTitle => 'Name and address';

  @override
  String get srcIdentityMore => 'Also the network protocol';

  @override
  String get srcFirewallNote =>
      'If the laptop cannot connect, run Semak MAXCOM on the MAXCOM computer.';

  @override
  String get srcSrtBad =>
      'The SRT address is not valid. Start with srt://, use a private address and give the port, for example srt://10.168.1.60:9000.';

  @override
  String get srcDeleteAskTitle => 'Delete this source?';

  @override
  String srcDeleteAskBody(String name) {
    return '$name is deleted from MAXCOM. You must add it again to use it.';
  }

  @override
  String get srcSecretAgain => 'The camera password must be typed again.';

  @override
  String get srcLoadFailed => 'The list of sources could not be loaded.';

  @override
  String get srcViaCloudSent =>
      'The change was sent. MAXCOM at the musalla will apply it at its next check.';

  @override
  String get srcKeyOnlyAtSurau =>
      'The address and key can only be seen when you are on the musalla network.';

  @override
  String get srcSavedFirst =>
      'Save the source first to get the address and key.';

  @override
  String get picMain => 'Main picture';

  @override
  String get picPhone => 'Phone camera';

  @override
  String get picPhoneSub => 'This phone\'s back camera';

  @override
  String get picChoose => 'Choose';

  @override
  String get picReceived => 'Received';

  @override
  String get picLost => 'Lost';

  @override
  String get picChooseMainTitle => 'Choose the main picture';

  @override
  String get picChooseMainBody =>
      'The TV and YouTube change together. The sound does not change.';

  @override
  String get picChooseMainBodyTogether => 'The TV and YouTube change together.';

  @override
  String picMainSoundNote(String name) {
    return 'The camera sound will also change to $name.';
  }

  @override
  String get picInUse => 'In use';

  @override
  String get picChangeBtn => 'Change picture';

  @override
  String get picUnavailable => 'Not available on this MAXCOM';

  @override
  String get picRefuseGone => 'This source is gone. Choose another.';

  @override
  String get picRefuseOff =>
      'This source is no longer offered. Choose another.';

  @override
  String get picRefuseNotSet =>
      'This source is not set up yet. Choose another.';

  @override
  String get picRefuseTestBusy =>
      'A camera connection test is running. Try again in a moment.';

  @override
  String get picRefuseH265 =>
      'This camera sends H.265 and MAXCOM cannot pull it. Change the camera to H.264.';

  @override
  String get picRefuseNotPulled =>
      'The picture of this broadcast cannot be changed while it runs.';

  @override
  String get picRefuseServerDown =>
      'The MAXCOM broadcast server is not running. Try again in a moment.';

  @override
  String get picRefuseFailed =>
      'The picture could not be changed. The old one goes on.';

  @override
  String get picRefuseAway =>
      'MAXCOM cannot be reached. The old picture goes on.';

  @override
  String get picSmall => 'Small picture';

  @override
  String get picNone => 'None';

  @override
  String get picNoneSub => 'Main picture only';

  @override
  String get picAlreadyMain => 'Already chosen as the main picture';

  @override
  String get picCorner => 'Small picture position';

  @override
  String get picCornerTl => 'Top left';

  @override
  String get picCornerTr => 'Top right';

  @override
  String get picCornerBl => 'Bottom left';

  @override
  String get picCornerBr => 'Bottom right';

  @override
  String get picSideRight => 'Side by side, small on the right';

  @override
  String get picSideLeft => 'Side by side, small on the left';

  @override
  String get picSwap => 'Swap places';

  @override
  String get picShowSmall => 'Show the small picture';

  @override
  String get picHidden => 'Hidden';

  @override
  String get picSmallLostTitle => 'Small picture lost, the broadcast goes on';

  @override
  String picSmallLostBody(String name) {
    return 'The TV and YouTube show the main picture only. The sound is not affected. $name comes back by itself when it reconnects.';
  }

  @override
  String get picInUseAsSmall => 'In use as the small picture';

  @override
  String get picOneOnlyTitle => 'This MAXCOM shows one picture only';

  @override
  String get picOneOnlyBody =>
      'This surau\'s main MAXCOM is an Android box. For slides and the speaker together, the main MAXCOM needs a suitable Windows computer.';

  @override
  String get picOneOnlyBodyPc =>
      'This MAXCOM computer cannot combine two pictures.';

  @override
  String get picChooseSmallTitle => 'Choose the small picture';

  @override
  String get picSmallAddWarning =>
      'Picture and sound pause for a moment when a small picture is added.';

  @override
  String liveMsgMore(int n) {
    return 'and $n more';
  }

  @override
  String get liveMsgAllTitle => 'Needs attention';

  @override
  String get liveMsgGenericTitle => 'Something needs a look';

  @override
  String get liveMsgGenericBody =>
      'MAXCOM is still broadcasting. Open the broadcast destinations for the details.';

  @override
  String get liveMsgPicLostTitle => 'Picture lost';

  @override
  String get liveMsgPicLostBody =>
      'MAXCOM is reconnecting. The broadcast goes on and the last picture stays on.';

  @override
  String get liveMsgPipTitle => 'Two pictures stopped, the broadcast goes on';

  @override
  String get liveMsgPipBody =>
      'MAXCOM could not combine two pictures. The TV and YouTube show the main picture only.';

  @override
  String get srcFindManual => 'Can\'t find your camera?';

  @override
  String get srcFindManualSub =>
      'Choose the kind of source and enter its address yourself.';

  @override
  String get srcLegacyUpdate => 'Update MAXCOM';

  @override
  String get srcLegacyOldBody =>
      'This MAXCOM cannot keep several video sources yet. The saved camera is still used in a broadcast. Update MAXCOM to add or change a camera.';

  @override
  String get srcLegacyCloudBody =>
      'This camera is changed when the phone is on the musalla Wi-Fi. A remote connection only shows it.';

  @override
  String get srcLegacyNone => 'No camera saved yet';

  @override
  String get phoneTileName => 'This phone\'s camera';

  @override
  String get phoneTileOffAir => 'Not on air';

  @override
  String get phoneTileSmallOn => 'Small picture, on air';

  @override
  String get phoneTileMainOn => 'Main picture, on air';

  @override
  String get phoneTileMake => 'Make it the small picture';

  @override
  String get phoneTileTakeOff => 'Take off air';

  @override
  String get phoneTileSwitch => 'Turn off the phone camera';

  @override
  String get phoneTileSwitchSave => 'Saves battery while not on air.';

  @override
  String get phoneTileSwitchLocked => 'Take it off air first.';

  @override
  String get phoneTileCameraOff => 'Camera off';

  @override
  String get phoneTileKeepScreen =>
      'Keep the screen on. The picture stops if the phone is locked.';

  @override
  String get webTitle => 'WEB API';

  @override
  String get webIntro =>
      'Turn on what you want to show on a website. Each one has its own API and embed code.';

  @override
  String get webItemSolatToday => 'Today\'s prayer times';

  @override
  String get webItemSolatMonth => 'This month\'s prayer times';

  @override
  String get webItemKuliahToday => 'Today\'s lectures';

  @override
  String get webItemKuliahMonth => 'This month\'s lecture timetable';

  @override
  String get webItemLive => 'Live broadcast now';

  @override
  String get webPublic => 'Public';

  @override
  String get webNotShared => 'Not shared';

  @override
  String get webCopyApi => 'Copy API';

  @override
  String get webCopyEmbed => 'Copy embed code';

  @override
  String webCopiedApi(String item) {
    return 'API for $item copied.';
  }

  @override
  String webCopiedEmbed(String item) {
    return 'Embed code for $item copied.';
  }

  @override
  String webOnTitle(String item) {
    return 'Turn on $item?';
  }

  @override
  String get webOnBody => 'Anyone who has the address can read it.';

  @override
  String get webOnNames => 'Speakers\' names and pictures become public.';

  @override
  String get webLiveNote =>
      'Only Public lives show the video, and Private lives are not shown.';

  @override
  String get webWaiting => 'Waiting to be sent';

  @override
  String get webNotArrived =>
      'It has not reached the website yet. MAXCOM will try again.';

  @override
  String get webTurnOn => 'Turn on';

  @override
  String webOffTitle(String item) {
    return 'Turn off $item?';
  }

  @override
  String get webOffBody =>
      'Websites using it stop receiving it. The other items are not affected.';

  @override
  String get webOffBodyToday =>
      'Websites using it stop receiving it. Today at the surau uses it too and will stop. The other items are not affected.';

  @override
  String get webTurnOff => 'Turn off';

  @override
  String get webPinBody =>
      'Your PIN is needed to change what is shared on the website.';

  @override
  String get webPinOpen => 'Your PIN is needed to open the MAXCOM cloud.';

  @override
  String get webApi => 'API';

  @override
  String get webEmbed => 'Embed code';

  @override
  String get webView => 'View';

  @override
  String get webViewTable => 'Table';

  @override
  String get webViewCalendar => 'Calendar';

  @override
  String get webLanguage => 'Language';

  @override
  String get webLook => 'Look';

  @override
  String get webLight => 'Light';

  @override
  String get webDark => 'Dark';

  @override
  String get webItemHariIni => 'Today at the surau';

  @override
  String get webHariIniHint =>
      'Embed code. Uses today\'s prayer times and today\'s lectures. Both must be turned on.';

  @override
  String webHariIniTurnOn(String item) {
    return 'Turn on $item first.';
  }

  @override
  String webHariIniNoAddress(String item) {
    return 'The address of $item cannot be shown. Change its address.';
  }

  @override
  String get webHariIniMismatch =>
      'The two addresses do not match. Change both to get new ones.';

  @override
  String get webViewList => 'List';

  @override
  String get webViewBox => 'Green box';

  @override
  String get webViewNext => 'Next';

  @override
  String get webPreview => 'Preview';

  @override
  String get webPreviewFailed => 'The browser could not be opened.';

  @override
  String get webSites => 'Allowed websites';

  @override
  String get webSitesAll => 'All websites';

  @override
  String get webSitesHint =>
      'One website name on each line, for example www.contoh.my. Leave it empty to allow all websites.';

  @override
  String get webSitesNote =>
      'This limits where the card can be shown. It does not stop people copying public information and does not protect the API.';

  @override
  String get webSitesBad =>
      'The website address was not accepted. Type a website name such as www.contoh.my.';

  @override
  String webSitesNotSecure(String line) {
    return 'A website must start with https: $line';
  }

  @override
  String webSitesUnclear(String line) {
    return 'This address is not understood: $line. Type a website name such as www.contoh.my.';
  }

  @override
  String get webSitesTooMany => '10 websites at most.';

  @override
  String get webRotate => 'Change address';

  @override
  String get webRotateHint => 'For this item only';

  @override
  String webRotateTitle(String item) {
    return 'Change the address of $item?';
  }

  @override
  String get webRotateBody =>
      'The old address stops working. Copy the new code to your website. The other items are not affected.';

  @override
  String get webRotateBodyToday =>
      'The old address stops working. Copy the new code to your website. Today at the surau uses this address too, so copy its code again. The other items are not affected.';

  @override
  String get webOffItem => 'This item is not turned on yet.';

  @override
  String get webNoAddress =>
      'The address cannot be shown. Change the address to get a new one.';

  @override
  String get webNoCloudBody =>
      'The surau website needs the MAXCOM cloud. Link the surau in the cloud settings first.';

  @override
  String get webOfflineBody =>
      'This page needs the internet. Check the connection and try again. Nothing was changed.';

  @override
  String get webOldTitle => 'The MAXCOM cloud needs an update';

  @override
  String get webOldBody =>
      'This surau\'s cloud does not support the surau website yet. Try again after the cloud is updated.';

  @override
  String get webOldRelayBody =>
      'This page reaches the MAXCOM cloud through the Box, and this surau\'s cloud does not support that yet. Use the MAXCOM Android app for now.';

  @override
  String get webBlockedTitle => 'The MAXCOM cloud cannot be reached from here';

  @override
  String get webBlockedBody =>
      'This device cannot reach the MAXCOM cloud directly. Use the MAXCOM Android app for now.';

  @override
  String get webRefusedTitle => 'The MAXCOM cloud did not accept this request';

  @override
  String get webRefusedBody =>
      'Check your role and the date and time of the Box, then try again. Nothing was changed.';

  @override
  String get webUnreachable => 'The MAXCOM cloud cannot be reached. Try again.';

  @override
  String get webAlreadyOff => 'This item has already been turned off.';

  @override
  String get webUnavailable =>
      'Website sharing is not available on the MAXCOM cloud yet. Try again later.';

  @override
  String get webAsleep =>
      'This surau\'s Box now follows another main Box, so its website items cannot be changed here.';

  @override
  String get webTooManyChanges =>
      'Too many website changes. Try again later. You can still take things off the website.';

  @override
  String get webFailed => 'The change was not saved. Try again.';

  @override
  String get liveAudioBoxMicNone => 'No microphone found on MAXCOM';

  @override
  String get liveAudioBoxMicUnchecked => 'MAXCOM could not be checked just now';

  @override
  String get liveAudioCheckAgain => 'Check again';

  @override
  String get liveChoiceNotSaved => 'This choice could not be saved on MAXCOM.';

  @override
  String get liveVideoByOnlyIp => 'For an IP camera only.';

  @override
  String get liveVideoByWaiting =>
      'MAXCOM has not answered yet. Your last choice is kept.';

  @override
  String get liveVideoByLive => 'Cannot be changed during a live.';

  @override
  String get liveVideoByOther => 'Taken by another device.';

  @override
  String get liveAudioBoxMicBeforeStart => 'Choose it before the live starts.';

  @override
  String get liveAudioPhoneMicNotSent =>
      'Not sent while MAXCOM takes the video';

  @override
  String get liveYoutubePipDirectNote =>
      'No effect when the main picture is a phone camera that sends straight to YouTube.';

  @override
  String get webItemHebahan => 'Surau announcements';

  @override
  String webPublicShown(int count) {
    return 'Public, $count current and upcoming';
  }

  @override
  String get webOfflineRow => 'Needs the internet to reach the MAXCOM cloud.';

  @override
  String get postWebShow => 'Show on the website';

  @override
  String get postWebYes => 'Yes';

  @override
  String get postWebNo => 'No';

  @override
  String get postWebHelp =>
      'Yes: anyone can see its title, text, dates and picture on the surau website. Check them first for phone and bank account numbers.';

  @override
  String get postWebEdits =>
      'Changes to this post also appear on the website, a few minutes after they reach the MAXCOM cloud.';

  @override
  String get postWebItemOff =>
      'It appears after Surau announcements is turned on in WEB API.';

  @override
  String get postWebPictureFailed =>
      'This picture cannot be put on the website. Try a smaller JPG or PNG.';

  @override
  String get postWebPosterHidden =>
      'A poster without its picture does not appear on the website.';

  @override
  String get postWebFull =>
      'There are already 30 current and upcoming posts for the website. Choose No on one of them first.';

  @override
  String get postWebWaiting =>
      'Saved. The website choice is still being sent. Keep this app open for a few minutes until it is confirmed.';

  @override
  String get postWebNotYet =>
      'Saved, but it is not on the website yet. Open this post again, choose Yes and save.';

  @override
  String postWebNotChanged(String reason) {
    return 'Saved, but it is not on the website yet. $reason';
  }

  @override
  String postWebStillShown(String reason) {
    return 'Saved, but it is still on the website. $reason';
  }

  @override
  String get postWebItemOffAsk =>
      'It appears after an Admin turns on Surau announcements in WEB API.';

  @override
  String get postWebLate =>
      'The website has not taken the latest change yet. MAXCOM keeps trying.';

  @override
  String get postWebWaitingRow =>
      'Waiting for the MAXCOM cloud to confirm. Keep this app open for a few minutes.';

  @override
  String get postWebSession =>
      'The MAXCOM cloud session ended before it was done. Open this post again and try once more.';

  @override
  String get postWebOpenAgain => 'Open this post again and try once more.';

  @override
  String get postWebUnknown =>
      'Saved, but we cannot tell whether the website has changed. Open this post again in a while to check.';

  @override
  String get postWebDeletedShown =>
      'Deleted, but it stays on the website until the MAXCOM cloud hears of the deletion.';

  @override
  String get postWebDeletedUnknown =>
      'Deleted, but we cannot tell whether it is off the website yet. It is removed once the MAXCOM cloud hears of the deletion.';

  @override
  String get postWebWaitingNo =>
      'Saved. This post is still being taken off the website. Keep this app open for a few minutes until it is confirmed.';

  @override
  String get postWebWaitingDeleted =>
      'Deleted. This post is still being taken off the website. Keep this app open for a few minutes until it is confirmed.';

  @override
  String get postWebSending =>
      'Sending the website choice to the MAXCOM cloud.';

  @override
  String get postWebRemoving => 'Taking this post off the website.';

  @override
  String get postWebOnNow => 'This post is now marked for the website.';

  @override
  String get postWebOffNow => 'This post is no longer shown on the website.';

  @override
  String get postWebStillOn => 'This post is still on the website.';

  @override
  String get postWebMaybeOn =>
      'We cannot tell whether this post is still on the website.';

  @override
  String get postWebKeptTitle => 'Still on the website';

  @override
  String get postWebKeptBody =>
      'This post has not been taken off the website yet. If you save now, your changes may appear there.';

  @override
  String get postWebSaveAnyway => 'Save anyway';

  @override
  String get contentSessionChanged =>
      'Your session changed before it was done. Sign in again and try once more.';

  @override
  String contentNotSaved(String kind, String reason) {
    return '$kind was not saved. $reason';
  }

  @override
  String contentNotDeleted(String kind, String reason) {
    return '$kind was not deleted. $reason';
  }
}
