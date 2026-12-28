// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 's.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class SAr extends S {
  SAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'MAX Admin Client';

  @override
  String get actionSave => 'حفظ التغييرات';

  @override
  String get actionCancel => 'إلغاء';

  @override
  String get actionBack => 'رجوع';

  @override
  String get actionRetry => 'إعادة المحاولة';

  @override
  String get actionDelete => 'حذف';

  @override
  String get actionClose => 'إغلاق';

  @override
  String get actionContinue => 'متابعة';

  @override
  String get actionAdd => 'إضافة';

  @override
  String get actionEdit => 'تعديل';

  @override
  String get actionUpload => 'رفع';

  @override
  String get actionDownload => 'تنزيل';

  @override
  String get actionLogout => 'تسجيل الخروج';

  @override
  String get actionEnrolAgain => 'التسجيل من جديد';

  @override
  String get savedToast => 'تم حفظ التغييرات';

  @override
  String get navDashboard => 'لوحة التحكم';

  @override
  String get navSettings => 'الإعدادات';

  @override
  String get navContent => 'المحتوى';

  @override
  String get navPreview => 'معاينة';

  @override
  String get navIslamic => 'المحتوى الإسلامي';

  @override
  String get navPrayerData => 'مواقيت الصلاة';

  @override
  String get navUsers => 'المستخدمون';

  @override
  String get navDevices => 'الأجهزة';

  @override
  String get navPairing => 'اقتران شاشات التلفاز';

  @override
  String get navAudit => 'سجل التغييرات';

  @override
  String get navFinance => 'المالية';

  @override
  String get navLive => 'البث المباشر';

  @override
  String get navJemaah => 'المصلّون';

  @override
  String get navThisDevice => 'هذا الجهاز';

  @override
  String get navMore => 'المزيد';

  @override
  String get dashboardTitle => 'لوحة التحكم';

  @override
  String get settingsTitle => 'الإعدادات';

  @override
  String get enrolTitle => 'تسجيل هذا الجهاز';

  @override
  String get unlockTitle => 'فتح القفل';

  @override
  String get previewRibbon => 'معاينة';

  @override
  String get enrolScanHint => 'امسح رمز QR الذي يعرضه المسؤول';

  @override
  String get enrolManualHint => 'أو الصق رمز التسجيل هنا';

  @override
  String get enrolPinHaveOne => 'لدي رمز PIN بالفعل';

  @override
  String get enrolPinCreate => 'إنشاء رمز PIN جديد';

  @override
  String get pinLabel => 'رمز PIN';

  @override
  String get pinHint => 'أدخل رمز PIN';

  @override
  String get pinConfirmHint => 'أدخل رمز PIN مرة أخرى';

  @override
  String get pinMismatch => 'رمزا PIN غير متطابقين';

  @override
  String get biometricUse => 'استخدام بصمة الإصبع';

  @override
  String get unlockButton => 'فتح القفل';

  @override
  String get errorForbidden => 'لا تملك صلاحية هذا الإجراء';

  @override
  String get errorBoxUnreachable => 'تعذّر الاتصال بـ MAXCOM';

  @override
  String get errorDeviceRevoked => 'تم إلغاء هذا الجهاز';

  @override
  String get errorCaMismatch => 'الشهادة الجذرية غير متطابقة';

  @override
  String get errorDeviceKeyMissing => 'مفتاح الجهاز مفقود';

  @override
  String get errorSessionExpired => 'انتهت الجلسة. افتح القفل من جديد.';

  @override
  String get errorUnknown => 'حدث خطأ ما. أعد المحاولة.';

  @override
  String get offlineBanner => 'تعذّر الاتصال بـ MAXCOM. تُعرض آخر البيانات.';

  @override
  String get offlineWriteRefused =>
      'تعذّر الاتصال بـ MAXCOM. أعد المحاولة في المصلى.';

  @override
  String get loading => 'جارٍ التحميل';

  @override
  String get emptyList => 'لا توجد سجلات بعد';

  @override
  String get readOnlyHint => 'للعرض فقط';

  @override
  String get featureOn => 'مفعّل';

  @override
  String get featureOff => 'معطّل';

  @override
  String get featureLocked => 'مفعّل دائمًا';

  @override
  String get deviceLockAlwaysOn => 'قفل هذا الجهاز';

  @override
  String get roleSuperadmin => 'مسؤول MAXCOM';

  @override
  String get roleSuperadminHint =>
      'كل ما يستطيعه المسؤول، إضافة إلى إعدادات نظام MAXCOM (متقدم). تتم الإدارة عبر سحابة MAXCOM فقط';

  @override
  String get superadminBadgeTooltip => 'أنت مسؤول MAXCOM';

  @override
  String get roleAdmin => 'المسؤول';

  @override
  String get roleTreasurer => 'أمين الصندوق';

  @override
  String get roleMedia => 'الإعلام';

  @override
  String get roleAjk => 'عضو اللجنة';

  @override
  String get enrolScanButton => 'مسح رمز QR';

  @override
  String get enrolManualButton => 'إدخال الرمز يدويًا';

  @override
  String get enrolPasteLabel => 'رمز التسجيل';

  @override
  String get enrolPasteHint => 'surau1:...';

  @override
  String get enrolCodeShow => 'إظهار الرمز';

  @override
  String get enrolCodeHide => 'إخفاء الرمز';

  @override
  String get enrolCameraUnavailable =>
      'الكاميرا غير متاحة هنا. الصق رمز التسجيل الذي أعطاك إياه المسؤول.';

  @override
  String get enrolCameraStarting => 'جارٍ تشغيل الكاميرا';

  @override
  String get enrolBoxLabel => 'عنوان MAXCOM';

  @override
  String get enrolUserLabel => 'المستخدم';

  @override
  String get enrolCaLabel => 'بصمة الشهادة';

  @override
  String get enrolCaCompare =>
      'قارنها بالنسخة المطبوعة لدى المسؤول قبل المتابعة.';

  @override
  String get enrolCaNone => 'لا توجد شهادة (اتصال تجريبي محلي)';

  @override
  String get enrolDeviceNameLabel => 'اسم الجهاز';

  @override
  String get enrolDeviceNameHint => 'مثال: هاتف علي';

  @override
  String get enrolDeviceNameRequired => 'أدخل اسم الجهاز';

  @override
  String get enrolPinChoiceTitle => 'رمز PIN الخاص بك';

  @override
  String get enrolPinHaveOneHint => 'رمز PIN نفسه المستخدم في أجهزتك الأخرى';

  @override
  String get enrolPinCreateHint => '6 أرقام. ليست أرقامًا متطابقة ولا متتابعة.';

  @override
  String get enrolPinNewHint => 'رمز PIN جديد';

  @override
  String get enrolPinAgainLabel => 'مرة أخرى';

  @override
  String get enrolSubmit => 'تسجيل الجهاز';

  @override
  String get enrolWorking => 'جارٍ التسجيل';

  @override
  String get enrolDone => 'تم تسجيل الجهاز';

  @override
  String get enrolExpired =>
      'انتهت صلاحية رمز التسجيل. اطلب رمزًا جديدًا من المسؤول.';

  @override
  String get enrolPinExists =>
      'لديك رمز PIN بالفعل. اختر \"لدي رمز PIN بالفعل\".';

  @override
  String get enrolPinKnownSet =>
      'استخدم رمز PIN نفسه المستخدم في أجهزتك الأخرى';

  @override
  String get enrolPinKnownNew => 'أنشئ رمز PIN من 6 أرقام لحسابك';

  @override
  String get enrolAlreadyEnrolled =>
      'هذا الجهاز مسجّل بالفعل. للتسجيل من جديد، اختر \"التسجيل من جديد\" في شاشة فتح القفل.';

  @override
  String get enrolPinPending =>
      'لم يُحدَّد رمز PIN بعد. سيُطلب منك تحديد رمز جديد عند فتح القفل.';

  @override
  String get enrolAnother => 'مسح رمز آخر';

  @override
  String get pinTooWeak =>
      'رمز PIN سهل جدًا. اختر 6 أرقام غير متطابقة وغير متتابعة.';

  @override
  String get pinNewTitle => 'حدّد رمز PIN جديدًا';

  @override
  String get pinNewHint =>
      'أعاد المسؤول تعيين رمز PIN الخاص بك. اختر 6 أرقام جديدة.';

  @override
  String get pinConfirmTitle => 'أدخل رمز PIN مرة أخرى';

  @override
  String get pinDeleteDigit => 'حذف رقم';

  @override
  String get unlockHint => 'أدخل رمز PIN للمتابعة';

  @override
  String get unlockChecking => 'جارٍ التحقق';

  @override
  String get unlockRevokedHint =>
      'لم يعد هذا الجهاز مصرّحًا له. سجّله من جديد برمز جديد من المسؤول.';

  @override
  String get unlockNoKeyHint =>
      'مفتاح هذا الجهاز مفقود. سجّله من جديد برمز جديد من المسؤول.';

  @override
  String get biometricFailed => 'تعذّر التعرف على البصمة. أدخل رمز PIN.';

  @override
  String get biometricLocked => 'بصمة الإصبع مقفلة مؤقتًا. استخدم رمز PIN.';

  @override
  String get unlockNotVerified =>
      'تعذّر على MAXCOM التحقق من هذا الجهاز. أعد المحاولة.';

  @override
  String get biometricChecking => 'بانتظار البصمة';

  @override
  String get productName => 'MAXCOM';

  @override
  String greeting(String name) {
    return 'السلام عليكم، $name';
  }

  @override
  String rolesJoin(String head, String last) {
    return '$head و$last';
  }

  @override
  String invitedByUntil(String admin, String when) {
    return 'دعاك $admin. الدعوة صالحة حتى $when.';
  }

  @override
  String validUntil(String when) {
    return 'الدعوة صالحة حتى $when.';
  }

  @override
  String get enrolStepScan => 'مسح الرمز';

  @override
  String get enrolStepReview => 'مراجعة';

  @override
  String get enrolStepPin => 'تحديد رمز PIN';

  @override
  String get enrolReviewHint => 'راجع اسمك وهذا المصلى قبل المتابعة.';

  @override
  String get enrolDoneHint =>
      'في المرة القادمة، افتح هذا التطبيق وأدخل رمز PIN.';

  @override
  String get helpTitle => 'هل تحتاج إلى مساعدة؟';

  @override
  String helpContact(String name) {
    return 'تواصل مع $name';
  }

  @override
  String get helpContactAnyone => 'تواصل مع مسؤول المصلى';

  @override
  String get helpNoContact => 'اطلب المساعدة من مسؤول المصلى.';

  @override
  String get helpCall => 'اتصال';

  @override
  String get helpWhatsApp => 'WhatsApp';

  @override
  String get helpEmail => 'البريد الإلكتروني';

  @override
  String get techDetailsTitle => 'تفاصيل تقنية';

  @override
  String get unlockForgotPin => 'نسيت رمز PIN؟';

  @override
  String get unlockForgotPinBody =>
      'يستطيع المسؤول إعادة تعيين رمز PIN الخاص بك. بعد ذلك افتح هذا التطبيق وحدّد رمز PIN جديدًا.';

  @override
  String get unlockNotYou => 'لست أنت؟ سجّل هذا الجهاز من جديد';

  @override
  String get unlockNotYouTitle => 'تسجيل هذا الجهاز من جديد؟';

  @override
  String get unlockNotYouBody =>
      'تحتاج إلى رمز QR جديد من المسؤول. سيُستبدل التسجيل الحالي في هذا الجهاز.';

  @override
  String get unlockLockedTitle => 'رمز PIN مقفل مؤقتًا';

  @override
  String unlockLockedUntil(String when) {
    return 'أعد المحاولة في $when';
  }

  @override
  String errorUnreachableNamed(String name) {
    return 'تعذّر الاتصال بـ $name';
  }

  @override
  String get errorUnreachableHint =>
      'تأكد من أنك على شبكة Wi-Fi الخاصة بالمصلى.';

  @override
  String get navPeople => 'المستخدمون والأجهزة';

  @override
  String offlineBannerAt(String when) {
    return 'تعذّر الاتصال بـ MAXCOM. تُعرض آخر البيانات ($when).';
  }

  @override
  String get offlineNoData =>
      'تعذّر الاتصال بـ MAXCOM. لا توجد بيانات لعرضها بعد.';

  @override
  String get statusTitle => 'حالة MAXCOM';

  @override
  String statusReachedAt(String when) {
    return 'تم الاتصال $when';
  }

  @override
  String get statusChecking => 'جارٍ الاتصال بـ MAXCOM';

  @override
  String get statusUnreachable => 'تعذّر الاتصال';

  @override
  String get statusPrayerData => 'بيانات مواقيت الصلاة';

  @override
  String get statusLockedUsers => 'المستخدمون المقفلون';

  @override
  String get statusDataVersion => 'إصدار البيانات';

  @override
  String daysLeft(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'بقي $n يوم',
      many: 'بقي $n يومًا',
      few: 'بقيت $n أيام',
      two: 'بقي يومان',
      one: 'بقي يوم واحد',
    );
    return '$_temp0';
  }

  @override
  String get statusPrayerDataWarning =>
      'ارفع بيانات مواقيت الصلاة للسنة الجديدة قبل انتهائها.';

  @override
  String get statusUnknown => 'غير معروف بعد';

  @override
  String techCheckLine(String contact) {
    return 'يحتاج MAXCOM إلى فحص تقني. تواصل مع $contact.';
  }

  @override
  String get techCheckContactAnyone => 'مسؤول المصلى';

  @override
  String get techCheckDaysLeft => 'تنتهي شهادة MAXCOM خلال';

  @override
  String get techCheckLastRenew => 'آخر تجديد تلقائي';

  @override
  String techCheckRenewFailed(String when) {
    return 'فشل $when';
  }

  @override
  String get techCheckRenewNever => 'لم ينجح قط';

  @override
  String get techCheckExplain =>
      'يتم التجديد تلقائيًا كل يوم. إذا استمر فشله، فيجب فحص MAXCOM قبل التاريخ أعلاه.';

  @override
  String get previewShortcut => 'معاينة الشاشة';

  @override
  String get previewShortcutHint =>
      'شاهد ما يُعرض الآن على شاشة التلفاز في المصلى.';

  @override
  String get dashAttention => 'يحتاج إلى انتباه';

  @override
  String dashPrayerDaysLeft(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'تنتهي بيانات مواقيت الصلاة بعد $n يوم',
      many: 'تنتهي بيانات مواقيت الصلاة بعد $n يومًا',
      few: 'تنتهي بيانات مواقيت الصلاة بعد $n أيام',
      two: 'تنتهي بيانات مواقيت الصلاة بعد يومين',
      one: 'تنتهي بيانات مواقيت الصلاة بعد يوم واحد',
    );
    return '$_temp0';
  }

  @override
  String get dashPrayerNone => 'لا توجد بيانات لمواقيت الصلاة';

  @override
  String dashLockedUsers(int n) {
    return 'المستخدمون المقفلون: $n';
  }

  @override
  String get dashLockedHint => 'افتح قفل حساباتهم من «المستخدمون والأجهزة».';

  @override
  String get dashOnTv => 'على شاشة التلفاز الآن';

  @override
  String get dashSeeTv => 'عرض شاشة التلفاز';

  @override
  String get dashSystem => 'تفاصيل النظام';

  @override
  String get dashAppVersion => 'إصدار التطبيق';

  @override
  String get comingBody => 'هذا القسم قيد الإنشاء وسيتوفر في تحديث قادم.';

  @override
  String comingPlanned(String plan) {
    return 'مخطط له: $plan';
  }

  @override
  String get backHome => 'العودة إلى لوحة التحكم';

  @override
  String get comingSettings =>
      'فعّل أو أوقف كل ميزة في MAXCOM واضبط إعداداتها: وقت الإقامة والخلفية والمحتوى والصوت وغيرها.';

  @override
  String get comingContent =>
      'أدر الدروس والمحاضرين والإعلانات والملصقات والتقويم وسائر المحتوى المعروض على التلفاز.';

  @override
  String get comingPreview => 'شاهد عرض تلفاز المصلى مباشرة من هذا الجهاز.';

  @override
  String get comingIslamic =>
      'راجع وحدّث المحتوى الإسلامي المحفوظ في MAXCOM: الآيات والأحاديث والأذكار والتلاوة.';

  @override
  String get comingPrayerData =>
      'استورد بيانات مواقيت الصلاة من JAKIM لمنطقة هذا المصلى.';

  @override
  String get comingUsers =>
      'أضف أعضاء اللجنة وحدّد أدوارهم وأعد تعيين رمز PIN وأدر الأجهزة واقتران شاشات التلفاز.';

  @override
  String get comingDevices => 'اعرض الأجهزة المسجّلة وألغِ الجهاز المفقود.';

  @override
  String get comingPairing => 'وافق على تلفاز جديد يطلب الاقتران مع MAXCOM.';

  @override
  String get comingAudit => 'اعرف من غيّر ماذا ومتى.';

  @override
  String get comingFinance =>
      'سجّل صناديق التبرعات في المصلى وتبرعاته ونفقاته، مع بطاقة صندوق التبرعات على التلفاز.';

  @override
  String get finTotalAll => 'إجمالي صناديق التبرعات';

  @override
  String finAsOf(String date, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'حتى $date، $n صندوق تبرعات',
      many: 'حتى $date، $n صندوق تبرعات',
      few: 'حتى $date، $n صناديق تبرعات',
      two: 'حتى $date، صندوقا تبرعات',
      one: 'حتى $date، صندوق تبرعات واحد',
    );
    return '$_temp0';
  }

  @override
  String get finMonthIn => 'الوارد هذا الشهر';

  @override
  String get finMonthOut => 'الصادر هذا الشهر';

  @override
  String get finActionKutipan => 'التحصيل';

  @override
  String get finActionBayaran => 'المدفوعات';

  @override
  String get finActionPembetulan => 'التصحيح';

  @override
  String get finActionLaporan => 'التقرير';

  @override
  String get finActionLaporanBulanan => 'التقرير الشهري';

  @override
  String get finActionTetapan => 'إعدادات صندوق التبرعات';

  @override
  String get finFundsTitle => 'صناديق التبرعات';

  @override
  String get finOnTv => 'على شاشة التلفاز';

  @override
  String get finSyncTitle => 'المزامنة';

  @override
  String finPendingTv(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n قيد لم يصل إلى شاشة التلفاز بعد',
      many: '$n قيدًا لم يصل إلى شاشة التلفاز بعد',
      few: '$n قيود لم تصل إلى شاشة التلفاز بعد',
      two: 'قيدان لم يصلا إلى شاشة التلفاز بعد',
      one: 'قيد واحد لم يصل إلى شاشة التلفاز بعد',
    );
    return '$_temp0';
  }

  @override
  String get finPendingHelp =>
      'محفوظة في هذا الجهاز. تُعرض على شاشة التلفاز بعد وصولها إلى MAXCOM في المصلى.';

  @override
  String get finAllOnTv => 'وصلت كل القيود. تم تحديث شاشة التلفاز.';

  @override
  String get finRecent => 'أحدث القيود';

  @override
  String get finNoEntries => 'لا توجد قيود بعد.';

  @override
  String get finViewOnly =>
      'للعرض فقط. يُدخل أمين الصندوق التحصيل والمدفوعات والتصحيحات.';

  @override
  String get finSuperBanner =>
      'أنت تشاهد المالية بصفتك مسؤول MAXCOM بصلاحية كاملة. يُسجَّل كل عرض وإجراء في سجل تدقيق هذا المصلى.';

  @override
  String get finCorrectionsTitle => 'كل التصحيحات';

  @override
  String finCorrectionLine(String ref, String orig, String fund) {
    return '$ref لـ $orig، $fund';
  }

  @override
  String get finTagCorrected => 'مصحَّح';

  @override
  String get finTagPending => 'قيد الانتظار';

  @override
  String finCorrectionOf(String ref) {
    return 'تصحيح للقيد $ref';
  }

  @override
  String get finUnavailable => 'تعذّر فتح المالية الآن. أعد المحاولة بعد قليل.';

  @override
  String get finKutipanTitle => 'تحصيل جديد';

  @override
  String get finKutipanIntro =>
      'أدخل التحصيل بعد فتح صندوق التبرعات وعدّ ما فيه. يعمل دون إنترنت؛ يُحفظ في الجهاز ويُزامَن لاحقًا.';

  @override
  String get finDate => 'التاريخ';

  @override
  String get finToday => 'اليوم';

  @override
  String get finLastFriday => 'الجمعة الماضية';

  @override
  String get finPrevMonthWarn =>
      'هذا التاريخ في الشهر الماضي. تأكد من أن تقرير ذلك الشهر لم يُعتمد بعد.';

  @override
  String get finDateFuture => 'لا يمكن أن يكون التاريخ بعد اليوم.';

  @override
  String get finFund => 'صندوق التبرعات';

  @override
  String get finNoFunds =>
      'لا توجد صناديق تبرعات بعد. على المسؤول تحديد صندوق التبرعات أولًا.';

  @override
  String get finPerihal => 'البند';

  @override
  String get finNoPerihal => 'لا توجد بنود بعد. على المسؤول تحديدها أولًا.';

  @override
  String get finMethod => 'طريقة الاستلام';

  @override
  String get finMethodTunai => 'نقدًا';

  @override
  String get finMethodBank => 'تحويل مصرفي';

  @override
  String get finMethodDuitnow => 'DuitNow';

  @override
  String get finMethodCek => 'شيك';

  @override
  String get finAmount => 'المبلغ';

  @override
  String get finAmountInvalid => 'المبلغ غير صالح. مثال: 1,356.80';

  @override
  String get finAmountZero => 'يجب أن يكون المبلغ أكثر من RM 0.00';

  @override
  String get finDenomOpen => 'العدّ حسب الفئات النقدية (اختياري)';

  @override
  String get finDenomClose => 'إخفاء الفئات النقدية';

  @override
  String get finDenomCoins => 'العملات المعدنية (RM)';

  @override
  String get finDenomSum => 'مجموع الفئات';

  @override
  String finDenomMismatch(String sum, String amount) {
    return 'مجموع الفئات النقدية $sum، ولا يساوي المبلغ $amount.';
  }

  @override
  String get finCounters => 'تم العدّ بواسطة (شخصان)';

  @override
  String finCountersCount(int n) {
    return 'تم اختيار $n من 2';
  }

  @override
  String get finCounterYou => 'أنت';

  @override
  String get finCounterOther => 'اسم آخر...';

  @override
  String get finCounterOtherLabel => 'اسم الشخص الذي عدّ';

  @override
  String get finCounterAdd => 'إضافة';

  @override
  String get finReference => 'رقم المرجع';

  @override
  String get finReferenceHelp =>
      'لا حاجة إلى شاهد للمبالغ التي تدخل مباشرة إلى الحساب المصرفي للمصلى.';

  @override
  String get finReferenceShort =>
      'يجب أن يتكوّن رقم المرجع من 3 أحرف على الأقل.';

  @override
  String get finPhotoCount => 'صورة ورقة العدّ';

  @override
  String get finPhotoReceipt => 'إيصال أو فاتورة';

  @override
  String get finPhotoVoucher => 'إقرار استلام أو سند صرف';

  @override
  String get finOptional => 'اختياري';

  @override
  String get finPhotoPick => 'التقاط صورة أو اختيار صورة';

  @override
  String get finPhotoRemove => 'إزالة الصورة';

  @override
  String finPhotoReady(int kb) {
    return 'الصورة جاهزة، $kb KB';
  }

  @override
  String get finPhotoNotImage => 'هذا الملف ليس صورة يمكن قراءتها.';

  @override
  String get finPhotoTooBig => 'الصورة ما زالت كبيرة جدًا بعد التصغير.';

  @override
  String get finNote => 'ملاحظة';

  @override
  String get finLockedInfo =>
      'بعد الحفظ لا يمكن حذف هذا القيد أو تعديله. تُصحَّح الأخطاء بتصحيح مع بيان السبب.';

  @override
  String get finReview => 'مراجعة وحفظ';

  @override
  String get finConfirmTitle => 'حفظ هذا التحصيل؟';

  @override
  String get finConfirmPayTitle => 'حفظ هذه الدفعة؟';

  @override
  String get finConfirmHelp => 'راجع مرة أخرى. بعد الحفظ لا يمكن تعديل القيد.';

  @override
  String get finBigTitle => 'مبلغ كبير';

  @override
  String finBigWarn(String limit) {
    return 'هذا المبلغ أكثر من $limit. راجعه مرة أخرى للتأكد من عدم وجود خطأ في الكتابة.';
  }

  @override
  String get finConfirmSave => 'حفظ';

  @override
  String get finCountedBy => 'تم العدّ بواسطة';

  @override
  String get finPhoto => 'صورة';

  @override
  String get finPhotoOne => 'صورة واحدة';

  @override
  String get finNone => 'لا شيء';

  @override
  String get finSavedTitle => 'تم الحفظ في هذا الجهاز';

  @override
  String finSavedRef(String ref) {
    return 'رقم المرجع $ref';
  }

  @override
  String get finSavedWaiting =>
      'بانتظار المزامنة. سيُرسَل تلقائيًا عندما يمكن الاتصال بـ MAXCOM في المصلى أو في السحابة.';

  @override
  String get finNotOnTv => 'لم يصل إلى شاشة التلفاز بعد';

  @override
  String get finAnotherKutipan => 'تحصيل آخر';

  @override
  String get finAnotherBayaran => 'دفعة أخرى';

  @override
  String get finToHome => 'إلى المالية';

  @override
  String get finSaveFailed => 'تعذّر حفظ القيد. راجع المعلومات من جديد.';

  @override
  String get finBayaranTitle => 'دفعة جديدة';

  @override
  String get finPayPenceramah => 'المحاضر';

  @override
  String get finPayOther => 'نفقات أخرى';

  @override
  String get finKuliahLabel => 'الدرس من التقويم';

  @override
  String get finKuliahPick => 'اختر الدرس';

  @override
  String get finKuliahNone => 'لا يوجد درس مستحق الدفع.';

  @override
  String get finKuliahPaid => 'مدفوع';

  @override
  String get finKuliahDue => 'غير مدفوع';

  @override
  String get finKuliahTonight => 'هذه الليلة';

  @override
  String get finKuliahFuture => 'قادم';

  @override
  String get finKuliahCancelled => 'ملغى';

  @override
  String get finKuliahCancelledWarn =>
      'هذا الدرس ملغى. تأكد من أن هذه الدفعة مطلوبة فعلًا.';

  @override
  String get finKuliahTonightInfo => 'لم يُعقد هذا الدرس بعد (هذه الليلة).';

  @override
  String get finKuliahAlreadyPaid =>
      'هذا الدرس مدفوع بالفعل. تحتاج الدفعة الثانية إلى سبب واضح في الملاحظة.';

  @override
  String get finPenceramahName => 'المحاضر';

  @override
  String get finNoPenceramahPerihal =>
      'بند المحاضر غير موجود بعد. تواصل مع المسؤول.';

  @override
  String finSuggestFee(String amount) {
    return 'مقترح من آخر دفعة لهذا المحاضر: $amount';
  }

  @override
  String get finPaidFrom => 'مدفوع من';

  @override
  String finBalanceAfter(String fund, String balance, String after) {
    return 'رصيد $fund: $balance. بعد هذه الدفعة: $after';
  }

  @override
  String get finOverdraw =>
      'هذه الدفعة تتجاوز رصيد صندوق التبرعات. يمكنك حفظها مع ذلك.';

  @override
  String get finPayee => 'مدفوع إلى';

  @override
  String get finPayeeRequired => 'أدخل اسم المستلم.';

  @override
  String get finPayMethod => 'طريقة الدفع';

  @override
  String get finCorTitle => 'التصحيح';

  @override
  String get finCorIntro =>
      'اختر القيد المراد تصحيحه. لا يُعدَّل القيد الأصلي ولا يُحذف؛ يُضاف التصحيح كقيد جديد.';

  @override
  String get finCorSearch => 'ابحث بالرقم أو صندوق التبرعات أو البند';

  @override
  String get finCorLocked => 'القيد الأصلي، مقفل';

  @override
  String get finCorKind => 'نوع التصحيح';

  @override
  String get finCorKindAmount => 'تعديل المبلغ';

  @override
  String get finCorKindVoid => 'إلغاء القيد';

  @override
  String get finCorKindFund => 'تغيير صندوق التبرعات';

  @override
  String get finCorRightAmount => 'المبلغ الصحيح';

  @override
  String get finCorDelta => 'التعديل';

  @override
  String finCorVoidInfo(String ref, String delta) {
    return 'سيُحتسب القيد $ref صفرًا بالتصحيح $delta. يبقى القيد الأصلي ظاهرًا في السجل والتقارير.';
  }

  @override
  String get finCorRightFund => 'صندوق التبرعات الصحيح';

  @override
  String get finCorReason => 'سبب التصحيح';

  @override
  String get finCorRequired => 'مطلوب';

  @override
  String get finCorReasonHint =>
      'مثال: أظهرت إعادة العدّ التي أجراها عضوان في اللجنة أن ...';

  @override
  String finCorReasonCount(int n) {
    return '$n / 15 حرفًا على الأقل';
  }

  @override
  String finCorReasonOk(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n حرف',
      many: '$n حرفًا',
      few: '$n أحرف',
      two: 'حرفان',
      one: 'حرف واحد',
    );
    return '$_temp0';
  }

  @override
  String get finPresetRecount => 'إعادة العدّ';

  @override
  String get finPresetRecountText => 'إعادة العدّ: ';

  @override
  String get finPresetTypo => 'خطأ في الكتابة';

  @override
  String get finPresetTypoText => 'خطأ في كتابة المبلغ: ';

  @override
  String get finPresetWrongFund => 'صندوق تبرعات خاطئ';

  @override
  String get finPresetWrongFundText => 'صندوق تبرعات خاطئ: ';

  @override
  String get finCorNote =>
      'التصحيح قيد جديد. لا يمكن حذفه، ويستطيع جميع المسؤولين رؤيته مع سببه.';

  @override
  String get finCorSave => 'حفظ التصحيح';

  @override
  String get finCorFillReason => 'اكتب السبب لتتمكن من الحفظ.';

  @override
  String finCorSaved(String ref) {
    return 'تم حفظ التصحيح في هذا الجهاز ($ref).';
  }

  @override
  String get finCorNoEntries => 'لا توجد قيود للتصحيح.';

  @override
  String finCorCurrent(String amount) {
    return 'القيمة الحالية $amount';
  }

  @override
  String get finCorSameFund => 'اختر صندوق تبرعات مختلفًا.';

  @override
  String get finHistTitle => 'سجل القيد';

  @override
  String finHistOriginal(String what) {
    return 'الأصل: $what';
  }

  @override
  String finHistCorrection(String ref) {
    return 'التصحيح $ref';
  }

  @override
  String finHistCurrent(String amount) {
    return 'القيمة الحالية $amount';
  }

  @override
  String finHistAfter(int n, String amount) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'القيمة الحالية بعد $n تصحيح. الأصل $amount.',
      many: 'القيمة الحالية بعد $n تصحيحًا. الأصل $amount.',
      few: 'القيمة الحالية بعد $n تصحيحات. الأصل $amount.',
      two: 'القيمة الحالية بعد تصحيحين. الأصل $amount.',
      one: 'القيمة الحالية بعد تصحيح واحد. الأصل $amount.',
    );
    return '$_temp0';
  }

  @override
  String get finHistBy => 'بواسطة';

  @override
  String get finHistDevice => 'الجهاز';

  @override
  String get finHistEntered => 'تاريخ الإدخال';

  @override
  String get finHistPhoto => 'صورة ورقة العدّ';

  @override
  String get finHistPhotoNote => 'تُعرض عبر MAXCOM في المصلى';

  @override
  String get finHistFixAgain => 'تصحيح مرة أخرى';

  @override
  String get finHistLocked =>
      'لا حذف ولا تعديل في مكانه. هذا السجل نفسه في الهاتف وفي MAXCOM بالمصلى وفي السحابة.';

  @override
  String get finUnknownUser => 'مستخدم غير معروف';

  @override
  String get finKindIn => 'التحصيل';

  @override
  String get finKindOut => 'المدفوعات';

  @override
  String get finKindAdjust => 'التصحيح';

  @override
  String get finKindOpening => 'الرصيد الافتتاحي';

  @override
  String finFundChanged(String fund) {
    return 'تم تغيير صندوق التبرعات إلى $fund';
  }

  @override
  String get finVoided => 'ملغى';

  @override
  String finKuliahOn(String title, String date) {
    return '$title، $date';
  }

  @override
  String get comingLive => 'بثّ الدرس مباشرة على تلفاز المصلى وYouTube.';

  @override
  String get comingJemaah =>
      'صفحة المصلّين وخلاصة التقويم لمشاركتها مع أهل الحي.';

  @override
  String get comingThisDevice =>
      'اسم هذا الجهاز وبصمة الإصبع لفتح القفل وشهادة MAXCOM.';

  @override
  String get accountSheetHint => 'هذا الجهاز مسجّل باسمك.';

  @override
  String get loadFailed => 'تعذّر التحميل. أعد المحاولة.';

  @override
  String get errorTooMany =>
      'محاولات كثيرة جدًا. انتظر قليلًا ثم أعد المحاولة.';

  @override
  String get peopleTabUsers => 'المستخدمون';

  @override
  String get peopleTabDevices => 'الأجهزة';

  @override
  String get peopleTabPairing => 'شاشات التلفاز';

  @override
  String get usersAdd => 'إضافة مستخدم';

  @override
  String get usersEmpty => 'لا يوجد مستخدمون بعد.';

  @override
  String get usersInactive => 'غير نشط';

  @override
  String get usersLocked => 'رمز PIN مقفل';

  @override
  String get usersPinPending => 'لم يُحدَّد رمز PIN';

  @override
  String get userNameLabel => 'الاسم';

  @override
  String get userNameHint => 'مثال: أمينة بنت يوسف';

  @override
  String get userNameRequired => 'أدخل اسم المستخدم';

  @override
  String get userRolesTitle => 'الأدوار';

  @override
  String get userRolesHint => 'يمكن أن يحمل الشخص الواحد أكثر من دور.';

  @override
  String get userRoleRequired => 'اختر دورًا واحدًا على الأقل.';

  @override
  String get roleAdminHint =>
      'جميع الإعدادات والمستخدمين والأجهزة وسجل التغييرات';

  @override
  String get roleTreasurerHint => 'المالية وصناديق تبرعات المصلى';

  @override
  String get roleMediaHint => 'المحتوى والملصقات';

  @override
  String get roleLive => 'البث المباشر';

  @override
  String get roleLiveHint =>
      'يفتح قائمة البث المباشر وإعداداتها: الكاميرا الخارجية ومصادر الصوت وتلفاز المصلى وYouTube والتسجيل';

  @override
  String get usersMediaNoLiveHint =>
      'لم يعد دور الإعلام قادرًا على البث المباشر. امنح دور البث المباشر للمستخدمين الذين يحتاجونه.';

  @override
  String get roleAjkHint => 'عرض الإعدادات والمحتوى فقط، والمالية (للعرض فقط)';

  @override
  String userCreated(String name) {
    return 'تمت إضافة $name. الخطوة التالية: تسجيل جهازه.';
  }

  @override
  String get userRolesSave => 'حفظ الأدوار';

  @override
  String get userRolesSaved => 'تم حفظ الأدوار';

  @override
  String get userEnrolDevice => 'تسجيل جهاز';

  @override
  String userEnrolDeviceHint(String name) {
    return 'أنشئ رمز QR لهاتف $name أو iPad الخاص به.';
  }

  @override
  String get userResetPin => 'إعادة تعيين رمز PIN';

  @override
  String userResetPinHint(String name) {
    return 'سيحدّد $name رمز PIN جديدًا عند فتح القفل في المرة القادمة.';
  }

  @override
  String userResetPinTitle(String name) {
    return 'إعادة تعيين رمز PIN لـ $name؟';
  }

  @override
  String get userResetPinLost => 'هل فُقد هذا الهاتف؟';

  @override
  String get userResetPinLostHint =>
      'حدّد الجهاز المفقود. يُلغى هذا الجهاز في الوقت نفسه ولا يستطيع تحديد رمز PIN الجديد.';

  @override
  String userResetPinNoDevices(String name) {
    return 'ليس لدى $name أجهزة بعد.';
  }

  @override
  String userResetPinDone(String name) {
    return 'أُعيد تعيين رمز PIN لـ $name.';
  }

  @override
  String userResetPinDoneRevoked(String name, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'أُعيد تعيين رمز PIN لـ $name. أُلغي $n جهاز.',
      many: 'أُعيد تعيين رمز PIN لـ $name. أُلغي $n جهازًا.',
      few: 'أُعيد تعيين رمز PIN لـ $name. أُلغيت $n أجهزة.',
      two: 'أُعيد تعيين رمز PIN لـ $name. أُلغي جهازان.',
      one: 'أُعيد تعيين رمز PIN لـ $name. أُلغي جهاز واحد.',
    );
    return '$_temp0';
  }

  @override
  String get userDeactivate => 'إيقاف التفعيل';

  @override
  String userDeactivateHint(String name) {
    return 'تُلغى جميع أجهزة $name ورموزه. يبقى الاسم في السجل والسجلات المالية.';
  }

  @override
  String userDeactivateTitle(String name) {
    return 'إيقاف تفعيل $name؟';
  }

  @override
  String userDeactivated(String name) {
    return 'تم إيقاف تفعيل $name.';
  }

  @override
  String get userNotFound => 'المستخدم غير موجود.';

  @override
  String get enrolBoxOnly =>
      'يجب أن ينشئ MAXCOM في المصلى رمز الجهاز. استخدم هاتف مسؤول المصلى على شبكة Wi-Fi الخاصة بالمصلى.';

  @override
  String get enrolQrTitle => 'تسجيل جهاز';

  @override
  String enrolQrFor(String name) {
    return 'جهاز $name';
  }

  @override
  String enrolQrNameHint(String name) {
    return 'مثال: هاتف $name';
  }

  @override
  String get enrolQrGenerate => 'إنشاء رمز QR';

  @override
  String enrolQrScanHint(String name) {
    return 'اطلب من $name فتح تطبيق MAX Admin Client على جهازه ومسح هذا الرمز.';
  }

  @override
  String get enrolQrCodeLabel => 'رمز التحقق';

  @override
  String enrolQrExpiresIn(String time) {
    return 'ينتهي خلال $time';
  }

  @override
  String get enrolQrExpired => 'انتهت صلاحية الرمز. أنشئ رمزًا جديدًا.';

  @override
  String get enrolQrNew => 'إنشاء رمز جديد';

  @override
  String get enrolQrCopy => 'نسخ الرمز';

  @override
  String get enrolQrCopied => 'تم نسخ الرمز';

  @override
  String get enrolQrCaHint =>
      'اطلب منهم مقارنة بصمة هذه الشهادة بالبصمة الظاهرة على شاشتهم.';

  @override
  String get devicesEmpty => 'لا توجد أجهزة مسجّلة بعد.';

  @override
  String get devicesPair => 'إقران شاشة التلفاز';

  @override
  String get devicesRevoke => 'حذف';

  @override
  String devicesRevokeTitle(String name) {
    return 'هل تريد حذف $name؟';
  }

  @override
  String get devicesRevokeBody =>
      'لن يستطيع هذا الجهاز فتح القفل بعد الآن. لاستخدامه من جديد، سجّله برمز QR جديد.';

  @override
  String get devicesRevoked => 'محذوف';

  @override
  String devicesRevokedToast(String name) {
    return 'تم حذف $name.';
  }

  @override
  String get devicesKioskGroup => 'شاشات التلفاز';

  @override
  String get platformAndroid => 'Android';

  @override
  String get platformIosWeb => 'iPad (Safari)';

  @override
  String get platformWeb => 'متصفح الويب';

  @override
  String get platformKiosk => 'شاشة التلفاز';

  @override
  String get pairingTitle => 'إقران شاشة التلفاز';

  @override
  String get pairingIntro =>
      'عند التشغيل لأول مرة، يعرض التلفاز رمزًا من 6 أرقام. أدخل ذلك الرمز هنا للموافقة على الشاشة.';

  @override
  String get pairingPendingTitle => 'شاشات بانتظار الموافقة';

  @override
  String get pairingPendingNone => 'لا توجد شاشة بانتظار الموافقة.';

  @override
  String pairingPendingRow(String ip, String age) {
    return 'من $ip، قبل $age';
  }

  @override
  String get pairingUnknownIp => 'عنوان غير معروف';

  @override
  String get pairingCodeLabel => 'الرمز على التلفاز';

  @override
  String get pairingCodeRequired => 'أدخل الأرقام الستة الظاهرة على التلفاز.';

  @override
  String get pairingNameLabel => 'اسم الشاشة (اختياري)';

  @override
  String get pairingNameHint => 'مثال: الشاشة الرئيسية';

  @override
  String get pairingApprove => 'موافقة';

  @override
  String pairingDone(String name) {
    return 'تم إقران الشاشة: $name';
  }

  @override
  String pairingDoneDetail(String ip, String age) {
    return 'طلب من $ip، أُنشئ الرمز قبل $age.';
  }

  @override
  String get pairingStrangerHint =>
      'تأكد من أن العنوان هو تلفاز مصلاك وليس جهازًا غريبًا.';

  @override
  String ageSeconds(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n ثانية',
      few: '$n ثوانٍ',
      two: 'ثانيتين',
      one: 'ثانية واحدة',
    );
    return '$_temp0';
  }

  @override
  String ageMinutes(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n دقيقة',
      few: '$n دقائق',
      two: 'دقيقتين',
      one: 'دقيقة واحدة',
    );
    return '$_temp0';
  }

  @override
  String get auditEmpty => 'لا توجد تغييرات مسجّلة بعد.';

  @override
  String get auditFilterAll => 'الكل';

  @override
  String get auditLoadMore => 'عرض المزيد';

  @override
  String get auditBefore => 'قبل';

  @override
  String get auditAfter => 'بعد';

  @override
  String get auditNoDetail => 'لا توجد تفاصيل';

  @override
  String get auditEmptyValue => 'فارغ';

  @override
  String get auditKeyEnabled => 'مفعّل';

  @override
  String get auditKeyName => 'الاسم';

  @override
  String get auditKeyRoles => 'الأدوار';

  @override
  String get auditKeyActive => 'نشط';

  @override
  String get auditKeyPinRequired => 'يجب تحديد رمز PIN';

  @override
  String get auditKeyPlatform => 'نوع الجهاز';

  @override
  String get auditKeyRevoked => 'ملغى';

  @override
  String get auditKeyUser => 'المستخدم';

  @override
  String get auditKeyId => 'المعرّف';

  @override
  String get auditEntityUsers => 'المستخدمون';

  @override
  String get auditEntityDevices => 'الأجهزة';

  @override
  String get auditEntitySettings => 'الإعدادات';

  @override
  String get auditEntityContent => 'المحتوى';

  @override
  String get auditEntityPrayer => 'مواقيت الصلاة';

  @override
  String get auditEntityIslamic => 'المحتوى الإسلامي';

  @override
  String get auditEntityAssets => 'الملفات';

  @override
  String get auditEntityPrayerDays => 'بيانات مواقيت الصلاة';

  @override
  String get auditKeyCount => 'عدد الأيام';

  @override
  String get auditKeyFrom => 'من';

  @override
  String get auditKeyTo => 'إلى';

  @override
  String get auditKeySummary => 'ملخص';

  @override
  String get auditKeyDetail => 'التفاصيل';

  @override
  String get auditActionIslamicFetch => 'تنزيل';

  @override
  String get auditSystem => 'النظام';

  @override
  String get thisDevicePlatform => 'النوع';

  @override
  String get thisDeviceUser => 'مسجّل باسم';

  @override
  String get thisDeviceChangePin => 'تغيير رمز PIN';

  @override
  String get thisDeviceChangePinHint => 'يُستخدم رمز PIN نفسه في جميع أجهزتك.';

  @override
  String get pinCurrentLabel => 'رمز PIN الحالي';

  @override
  String get pinChanged => 'تم تغيير رمز PIN';

  @override
  String get thisDeviceBiometricHint =>
      'افتح القفل ببصمة الإصبع دون كتابة رمز PIN.';

  @override
  String get thisDeviceBiometricOnTitle => 'أدخل رمز PIN الخاص بك';

  @override
  String get thisDeviceBiometricOnBody =>
      'يُحفظ رمز PIN بأمان في هذا الجهاز ولا يُفتح إلا ببصمة إصبعك.';

  @override
  String get thisDeviceBiometricOn => 'تم تفعيل بصمة الإصبع';

  @override
  String get thisDeviceBiometricOff => 'تم إيقاف بصمة الإصبع';

  @override
  String get thisDeviceLogoutHint => 'قفل هذا التطبيق. يبقى تسجيل الجهاز.';

  @override
  String get thisDeviceForget => 'نسيان هذا الجهاز';

  @override
  String get thisDeviceForgetHint =>
      'احذف المفتاح والتسجيل من هذا الجهاز. تحتاج إلى رمز QR جديد لاستخدامه من جديد.';

  @override
  String get thisDeviceForgetTitle => 'نسيان هذا الجهاز؟';

  @override
  String get thisDeviceForgetConfirm => 'نسيان';

  @override
  String get settingsListHint => 'فعّل أو أوقف كل ميزة واضبط إعداداتها.';

  @override
  String get settingsReadOnlyHint =>
      'يمكنك رؤية الإعدادات لكن لا يمكنك تغييرها.';

  @override
  String get settingsLockedHint =>
      'هذه ميزة أساسية مفعّلة دائمًا ولا يمكن إيقافها.';

  @override
  String get settingsFeatureOffHint =>
      'هذه الميزة معطّلة. تُحفظ إعداداتها وتُستخدم من جديد عند تفعيلها.';

  @override
  String get settingsNoSettings =>
      'لا توجد إعدادات أخرى لهذه الميزة. فعّلها أو أوقفها فقط.';

  @override
  String get settingsSave => 'حفظ';

  @override
  String get settingsSaved => 'تم حفظ الإعدادات';

  @override
  String get settingsChangedElsewhere =>
      'تم تغيير هذه الإعدادات في جهاز آخر. سيؤدي الحفظ إلى استبدالها.';

  @override
  String get settingsReset => 'إعادة التعيين إلى الافتراضي';

  @override
  String settingsResetTitle(String feature) {
    return 'إعادة تعيين $feature؟';
  }

  @override
  String get settingsResetBody =>
      'تعود جميع إعدادات هذه الميزة إلى القيم الأصلية في MAXCOM.';

  @override
  String get settingsResetDone => 'تمت استعادة الإعدادات الأصلية';

  @override
  String get settingsCopyToAllDays => 'نسخ إلى كل الأيام';

  @override
  String settingsCopiedToAllDays(String day) {
    return 'تم نسخ قيمة $day إلى كل الأيام';
  }

  @override
  String get settingsOptionalHint => 'اتركه فارغًا للإعداد الأصلي.';

  @override
  String get settingsShortNameHint => 'مثال: SDM';

  @override
  String get settingsShortNameHelper => 'اتركه فارغًا لاستخدام اسم المصلى.';

  @override
  String get settingsDecrease => 'أقل';

  @override
  String get settingsIncrease => 'أكثر';

  @override
  String get settingsNotFound => 'الميزة غير موجودة.';

  @override
  String settingsSwitchedOn(String feature) {
    return 'تم تفعيل $feature';
  }

  @override
  String settingsSwitchedOff(String feature) {
    return 'تم إيقاف $feature';
  }

  @override
  String get settingsBackgroundsBuiltIn => 'الصور الجاهزة';

  @override
  String get settingsBackgroundsUploaded => 'الصور المرفوعة';

  @override
  String get settingsBackgroundsHint =>
      'تتناوب الصور المحددة على التلفاز حسب إعداد تبديل الصورة.';

  @override
  String get settingsBackgroundsEmpty =>
      'لم تُحدَّد صور. يستخدم التلفاز أول صورة جاهزة.';

  @override
  String get settingsBackgroundsNone => 'لم تُرفع صور بعد.';

  @override
  String get settingsBackgroundsOffline =>
      'تعذّرت قراءة قائمة الصور المرفوعة الآن. ما زال يمكن اختيار الصور الجاهزة.';

  @override
  String get settingsBackgroundsOrder =>
      'الرقم على الصورة هو ترتيب دورانها على التلفاز. اضغط الصور بالترتيب الذي تريده.';

  @override
  String get settingsBackgroundsUpload => 'رفع صورة خلفية';

  @override
  String settingsBackgroundsShowOthers(int n) {
    return 'عرض الصور الأخرى ($n)';
  }

  @override
  String get settingsBackgroundsHideOthers => 'إخفاء الصور الأخرى';

  @override
  String get settingsBackgroundsOthersHint =>
      'صور المحاضرين والملصقات والمحتويات الأخرى، والصور التي لا تناسب شكل شاشة التلفاز. ما زال يمكن اختيارها خلفية.';

  @override
  String get settingsBackgroundUploaded => 'تم حفظ صورة الخلفية، وسيتم رفعها';

  @override
  String settingsBackgroundTile(int n) {
    return 'الصورة المرفوعة $n';
  }

  @override
  String settingsBackgroundRemove(String name) {
    return 'إزالة $name';
  }

  @override
  String settingsBuiltInImage(int n) {
    return 'الصورة $n';
  }

  @override
  String get contentKindsHint => 'اختر نوع المحتوى لعرضه أو تعديله.';

  @override
  String contentAdd(String kind) {
    return 'إضافة $kind';
  }

  @override
  String contentEmpty(String kind) {
    return 'لم يُضف شيء إلى $kind بعد.';
  }

  @override
  String get contentSearchHint => 'بحث';

  @override
  String get contentZikirSettings => 'إعدادات عرض الأذكار';

  @override
  String get contentZikirSettingsHint =>
      'متى تبدأ الأذكار، ومدة كل ذكر، والساعة وشكل الشاشة';

  @override
  String get contentNoMatch => 'لا توجد نتائج مطابقة.';

  @override
  String contentCount(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n سجل',
      many: '$n سجلًا',
      few: '$n سجلات',
      two: 'سجلان',
      one: 'سجل واحد',
    );
    return '$_temp0';
  }

  @override
  String contentNew(String kind) {
    return 'إضافة $kind';
  }

  @override
  String contentEdit(String kind) {
    return 'تعديل $kind';
  }

  @override
  String contentSaved(String kind) {
    return 'تم حفظ $kind.';
  }

  @override
  String contentDeleteTitle(String kind) {
    return 'حذف هذا العنصر ($kind)؟';
  }

  @override
  String get contentDeleteBody => 'يُزال فورًا من التلفاز ولا يمكن استرجاعه.';

  @override
  String contentDeleted(String kind) {
    return 'تم حذف $kind.';
  }

  @override
  String get contentNotFound => 'السجل غير موجود.';

  @override
  String get contentCancelledBadge => 'ملغى';

  @override
  String get contentCancelledHint =>
      'الدرس الملغى يُعلَّم بكلمة ملغى على التلفاز ولا يُحذف.';

  @override
  String contentRefMissing(String what) {
    return 'تعذّر العثور على $what';
  }

  @override
  String contentRefUnknown(String what) {
    return '$what غير معروف';
  }

  @override
  String contentPickRef(String what) {
    return 'اختر $what';
  }

  @override
  String contentNoRefItems(String what) {
    return 'لا يوجد $what بعد. أضفه أولًا في قسم $what.';
  }

  @override
  String get contentDateHint => 'مثال: 2026-11-05';

  @override
  String get contentTimeHint => 'مثال: 19:15';

  @override
  String get contentDateTimeHint => 'مثال: 2026-11-20T20:30';

  @override
  String get contentPickDate => 'اختر التاريخ';

  @override
  String get contentPickTime => 'اختر الوقت';

  @override
  String get contentDaysHint => 'اختر الأيام التي يُعرض فيها.';

  @override
  String get contentEveryDay => 'كل يوم';

  @override
  String get contentOptional => 'اختياري';

  @override
  String get contentNone => 'لا شيء';

  @override
  String get contentUntil => 'حتى';

  @override
  String contentShownFromTo(String from, String to) {
    return '$from حتى $to';
  }

  @override
  String contentSurah(int n, String name) {
    return 'سورة $n · $name';
  }

  @override
  String contentMinutesBefore(int n, String slot) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'قبل $slot بـ $n دقيقة',
      few: 'قبل $slot بـ $n دقائق',
      two: 'قبل $slot بدقيقتين',
      one: 'قبل $slot بدقيقة واحدة',
    );
    return '$_temp0';
  }

  @override
  String get contentOff => 'معطّل';

  @override
  String contentOrder(int n) {
    return 'الترتيب $n';
  }

  @override
  String contentRepeat(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n مرة',
      few: '$n مرات',
      two: 'مرتان',
      one: 'مرة واحدة',
    );
    return '$_temp0';
  }

  @override
  String contentCharsLeft(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'بقي $n حرف',
      many: 'بقي $n حرفًا',
      few: 'بقيت $n أحرف',
      two: 'بقي حرفان',
      one: 'بقي حرف واحد',
      zero: 'لم يبقَ أي حرف',
    );
    return '$_temp0';
  }

  @override
  String get contentPhoneHint =>
      'هذا الرقم لأعضاء اللجنة فقط ولا يُعرض على التلفاز.';

  @override
  String get contentAssetHint => 'تُصغَّر الصورة تلقائيًا قبل رفعها.';

  @override
  String get imagePick => 'اختيار صورة';

  @override
  String get imageChange => 'تغيير الصورة';

  @override
  String get imageRemove => 'إزالة الصورة';

  @override
  String get imagePreparing => 'جارٍ تجهيز الصورة';

  @override
  String get imageUploading => 'جارٍ حفظ الصورة';

  @override
  String get imageQueued => 'جارٍ الرفع…';

  @override
  String get imageLost => 'فشل الرفع';

  @override
  String get imageChooseAgain => 'اختيار الصورة من جديد';

  @override
  String get imageUploaded => 'تم رفع الصورة';

  @override
  String get imageSaved => 'تم حفظ الصورة، وسيتم رفعها';

  @override
  String get imagePickFailed => 'تعذّرت قراءة الصورة. جرّب صورة أخرى.';

  @override
  String get imageFailed => 'تعذّر رفع الصورة.';

  @override
  String get imageNone => 'لا توجد صورة';

  @override
  String imageSize(int w, int h) {
    return '$w × $h بكسل';
  }

  @override
  String get imageAdjust => 'ضبط الصورة';

  @override
  String get imageAdjustLogo => 'ضبط الشعار';

  @override
  String get imageAdjusted => 'تم ضبط الصورة';

  @override
  String get imageAdjustHint =>
      'اسحب للتحريك، واقرص أو مرّر عجلة الماوس للتكبير. لوحة المفاتيح: الأسهم للتحريك، + و- للتكبير، R للتدوير.';

  @override
  String get imageFrameHint => 'اسحب حافة الإطار لتغيير المنطقة المعروضة.';

  @override
  String get imageZoomIn => 'تكبير';

  @override
  String get imageZoomOut => 'تصغير';

  @override
  String get imageRotate => 'تدوير 90 درجة';

  @override
  String get imageReset => 'إعادة التعيين';

  @override
  String imageStep(int n, int total) {
    return 'الخطوة $n من $total';
  }

  @override
  String get imageStepCrop => 'القص والخلفية';

  @override
  String get imageStepSquare => 'أيقونة مربعة';

  @override
  String get imageStepNext => 'التالي';

  @override
  String get imageStepBack => 'رجوع';

  @override
  String get imageBgTitle => 'الخلفية';

  @override
  String get imageBgRemove => 'إزالة الخلفية البيضاء';

  @override
  String get imageBgRemoveColour => 'إزالة لون الخلفية';

  @override
  String get imageBgCard => 'وضعها على بطاقة فاتحة';

  @override
  String get imageBgKeep => 'إبقاء';

  @override
  String get imageBgNotPlain =>
      'خلفية هذه الصورة غير متجانسة. قد لا تكون إزالتها نظيفة.';

  @override
  String get imageBgTransparent => 'خلفية هذه الصورة شفافة بالفعل.';

  @override
  String get imageBefore => 'قبل';

  @override
  String get imageAfter => 'بعد';

  @override
  String get imageSquareHint =>
      'يصبح هذا الجزء أيقونة التطبيق وأيقونة المتصفح.';

  @override
  String get imageAppIcon => 'أيقونة التطبيق';

  @override
  String get imageFavicon => 'أيقونة المتصفح';

  @override
  String get logoHeaderPreview => 'الشكل على شاشة التلفاز وفي التطبيق';

  @override
  String get previewPhaseBiasa => 'عادي';

  @override
  String get previewPhaseAzan => 'الأذان';

  @override
  String get previewPhaseIqamah => 'الإقامة';

  @override
  String get previewPhaseSolat => 'الصلاة';

  @override
  String get previewPhaseJumaat => 'الجمعة';

  @override
  String get previewPhaseNoData => 'لا توجد بيانات';

  @override
  String get previewIntro =>
      'العرض الفعلي لشاشة تلفاز المصلى. اختر حالة لرؤية شكلها؛ هذا العرض للقراءة فقط ولا يغيّر شيئًا في MAXCOM.';

  @override
  String get previewPhaseNeedsData =>
      'أزرار الحالة تحتاج إلى بيانات مواقيت الصلاة من MAXCOM.';

  @override
  String get previewLive => 'الوقت الفعلي';

  @override
  String previewClockFrom(String when) {
    return 'تبدأ ساعة الشاشة من $when';
  }

  @override
  String get previewReload => 'إعادة التحميل';

  @override
  String get previewNoSession => 'افتح القفل من جديد لرؤية المعاينة.';

  @override
  String get previewTlsFailed => 'تعذّر الاتصال الآمن بالمعاينة. أعد المحاولة.';

  @override
  String get previewLoadFailed =>
      'تعذّر عرض المعاينة. تحقق من اتصال الشبكة ثم أعد المحاولة.';

  @override
  String get previewTlsExpected => 'الشهادة المتوقعة (SHA-256)';

  @override
  String get previewTlsPresented => 'الشهادة المعروضة (SHA-256)';

  @override
  String get posterPreviewButton => 'معاينة على التلفاز';

  @override
  String get posterPreviewTitle => 'معاينة الملصق';

  @override
  String get posterPreviewHint =>
      'هكذا يبدو هذا الملصق على تلفاز المصلى. لا يتغير شيء على التلفاز الفعلي.';

  @override
  String get posterPreviewNeedsImage => 'اختر صورة الملصق أولًا.';

  @override
  String get logoHint =>
      'PNG أو JPEG. شعار عريض أو مربع؛ يمكن إزالة الخلفية البيضاء بعد الاختيار.';

  @override
  String get logoNotImage => 'يجب أن يكون الشعار صورة PNG أو JPEG.';

  @override
  String get logoMissing => 'صورة الشعار غير موجودة في MAXCOM. اخترها من جديد.';

  @override
  String get settingsPrayerDataHint => 'نزّل من e-Solat أو ارفع ملف CSV';

  @override
  String get settingsIslamicRow => 'القرآن الكريم وصوت التلاوة';

  @override
  String get settingsIslamicHint =>
      'نص القرآن الكريم وصوت التلاوة لشاشة التلفاز';

  @override
  String get islamicIntro =>
      'محتوى محفوظ في MAXCOM ليتمكن التلفاز من عرضه دون إنترنت.';

  @override
  String get islamicQuranTitle => 'نص القرآن الكريم';

  @override
  String get islamicQuranPresent => 'نص القرآن الكريم متوفر';

  @override
  String get islamicQuranAbsent => 'لم يُنزَّل نص القرآن الكريم بعد';

  @override
  String islamicQuranDetail(int ayat, String version) {
    String _temp0 = intl.Intl.pluralLogic(
      ayat,
      locale: localeName,
      other: '$ayat آية، الإصدار $version',
      few: '$ayat آيات، الإصدار $version',
      two: 'آيتان، الإصدار $version',
      one: 'آية واحدة، الإصدار $version',
    );
    return '$_temp0';
  }

  @override
  String islamicQuranCount(int ayat) {
    String _temp0 = intl.Intl.pluralLogic(
      ayat,
      locale: localeName,
      other: '$ayat آية',
      many: '$ayat آيةً',
      few: '$ayat آيات',
      two: 'آيتان',
      one: 'آية واحدة',
    );
    return '$_temp0';
  }

  @override
  String get islamicQuranHint =>
      'يُعرض في بطاقة الآية وقارئ القرآن على شاشة التلفاز.';

  @override
  String get islamicAudioTitle => 'التلاوة (صوت)';

  @override
  String islamicReciter(String reciter) {
    return 'القارئ: $reciter';
  }

  @override
  String islamicSurahsStored(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n سورة محفوظة',
      few: '$n سور محفوظة',
      two: 'سورتان محفوظتان',
      one: 'سورة واحدة محفوظة',
    );
    return '$_temp0';
  }

  @override
  String get islamicNoSurahs => 'لا توجد سور محفوظة بعد';

  @override
  String islamicCacheUsage(int used, int max) {
    return 'المستخدم $used MB من $max MB';
  }

  @override
  String get islamicSurahPick => 'اختر سورة';

  @override
  String get islamicSurahSearch => 'ابحث باسم السورة أو رقمها';

  @override
  String get islamicSurahStored => 'محفوظة';

  @override
  String get islamicBusy => 'جارٍ التنزيل';

  @override
  String get islamicJobQuran => 'جارٍ تنزيل نص القرآن الكريم';

  @override
  String islamicJobSurah(String surah) {
    return 'جارٍ تنزيل سورة $surah';
  }

  @override
  String get islamicJobDone => 'اكتمل';

  @override
  String get islamicJobDoneQuran => 'تم حفظ نص القرآن الكريم في MAXCOM.';

  @override
  String islamicJobDoneSurah(String surah) {
    return 'تم حفظ سورة $surah في MAXCOM.';
  }

  @override
  String get islamicJobFailed => 'فشل التنزيل';

  @override
  String get islamicReadOnly => 'يستطيع المسؤول وحده تنزيل المحتوى.';

  @override
  String get prayerDataDaysAhead =>
      'عدد الأيام القادمة في بيانات مواقيت الصلاة';

  @override
  String get prayerDataDaysUnknown => 'غير معروف بعد';

  @override
  String prayerDataZone(String zone) {
    return 'المنطقة $zone';
  }

  @override
  String get prayerDataZoneUnknown => 'منطقة مواقيت الصلاة غير معروفة بعد.';

  @override
  String get prayerDataLow =>
      'البيانات على وشك النفاد. نزّل بيانات السنة التالية الآن.';

  @override
  String prayerDataNoYear(int year) {
    return 'لا توجد بيانات مواقيت الصلاة لسنة $year بعد.';
  }

  @override
  String get prayerDataYearChoose => 'اختر السنة';

  @override
  String prayerDataReplaceNote(int year) {
    return 'ستُستبدل البيانات الموجودة لسنة $year.';
  }

  @override
  String get prayerDataReplaceTitle => 'استبدال البيانات الموجودة؟';

  @override
  String get prayerDataReplaceAction => 'استبدال';

  @override
  String get prayerDataPickFile => 'اختر ملف CSV';

  @override
  String get prayerDataFileTooBig => 'الملف كبير جدًا. الحد الأقصى 1 MB.';

  @override
  String get prayerDataFileUnreadable => 'تعذّرت قراءة الملف.';

  @override
  String get statusPrayerDataNone =>
      'لا توجد بيانات مواقيت الصلاة بعد. نزّلها أو ارفعها الآن.';

  @override
  String get prayerDataUpdateTitle => 'تحديث البيانات';

  @override
  String prayerDataYearLine(int year) {
    return 'بيانات سنة $year';
  }

  @override
  String fetchFromSource(String source) {
    return 'التنزيل من $source إلى MAXCOM';
  }

  @override
  String refetchFromSource(String source) {
    return 'التنزيل من $source مرة أخرى';
  }

  @override
  String get prayerDataFetchHint =>
      'ينزّل MAXCOM مباشرة من e-Solat التابع لـ JAKIM. يحتاج إلى إنترنت في المصلى.';

  @override
  String get prayerDataUploadCsv => 'رفع ملف CSV';

  @override
  String get prayerDataUploadHint =>
      'ملف CSV السنوي من موقع e-Solat لهذه المنطقة.';

  @override
  String get prayerDataPasteTitle => 'لصق محتوى CSV';

  @override
  String get prayerDataPasteHint =>
      'افتح ملف CSV من e-Solat وانسخ كل محتواه والصقه هنا.';

  @override
  String get prayerDataPasteLabel => 'محتوى CSV';

  @override
  String get prayerDataPasteEmpty => 'الصق محتوى CSV أولًا.';

  @override
  String get prayerDataWorkingFetch => 'جارٍ التنزيل من e-Solat';

  @override
  String get prayerDataWorkingUpload => 'جارٍ الرفع';

  @override
  String get prayerDataResultTitle => 'تم تحديث بيانات مواقيت الصلاة';

  @override
  String prayerDataResult(int n, int m) {
    return 'أُضيف $n، واستُبدل $m';
  }

  @override
  String get liveTitle => 'البث المباشر';

  @override
  String get liveStart => 'بدء البث';

  @override
  String get liveStop => 'إيقاف';

  @override
  String get liveStopConfirm => 'إيقاف البث؟';

  @override
  String get liveStopConfirmBody =>
      'سيتوقف تلفاز المصلى وYouTube عن استقبال هذا البث.';

  @override
  String get liveStopConfirmAction => 'إيقاف';

  @override
  String get liveStarting => 'جارٍ البدء';

  @override
  String get liveStopping => 'جارٍ الإيقاف';

  @override
  String get livePreparing => 'جارٍ تجهيز الكاميرا';

  @override
  String get liveKiosk => 'تلفاز المصلى';

  @override
  String get liveKioskHint => 'عبر شبكة Wi-Fi الخاصة بالمصلى';

  @override
  String get liveYoutube => 'YouTube';

  @override
  String get liveYoutubeHint => 'قناة YouTube الخاصة بالمصلى';

  @override
  String get liveRecording => 'التسجيل';

  @override
  String get liveRecordingOn => 'جارٍ التسجيل';

  @override
  String get liveRecordingOff => 'معطّل';

  @override
  String get liveRecordingWithLive => 'يبدأ مع البث';

  @override
  String liveRecordingParts(int n, String size) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n جزء، $size',
      many: '$n جزءًا، $size',
      few: '$n أجزاء، $size',
      two: 'جزءان، $size',
      one: 'جزء واحد، $size',
    );
    return '$_temp0';
  }

  @override
  String get liveReady => 'جاهز';

  @override
  String get liveNotUsed => 'غير مستخدم';

  @override
  String get liveConnecting => 'جارٍ البدء';

  @override
  String get liveOn => 'على الهواء';

  @override
  String liveRetry(int n) {
    return 'إعادة الاتصال بعد $n ث';
  }

  @override
  String get liveDown => 'انقطع';

  @override
  String get liveDuration => 'المدة';

  @override
  String get liveBitrate => 'معدل البت';

  @override
  String get liveFps => 'إطارات في الثانية';

  @override
  String get liveKuliahToday => 'اليوم';

  @override
  String get liveKuliahUpcoming => 'قادم';

  @override
  String get liveKuliahPick => 'اختر الدرس';

  @override
  String get liveKuliahChange => 'تغيير';

  @override
  String get liveNoKuliah => 'لا توجد دروس اليوم';

  @override
  String get liveNoKuliahOption => 'بدون درس';

  @override
  String get liveNoKuliahHint => 'بث بلا عنوان درس';

  @override
  String get liveFlip => 'تبديل الكاميرا';

  @override
  String get liveMinimise => 'تصغير الإعدادات';

  @override
  String get liveExpand => 'إظهار الإعدادات';

  @override
  String get liveMute => 'كتم الميكروفون';

  @override
  String get liveUnmute => 'تشغيل الميكروفون';

  @override
  String get liveMuted => 'الميكروفون مكتوم';

  @override
  String get liveWarnBattery => 'البطارية منخفضة';

  @override
  String get liveWarnHot => 'الهاتف ساخن';

  @override
  String get liveWarnScreen => 'أبقِ الشاشة مفتوحة. قفل الشاشة يوقف الكاميرا.';

  @override
  String get liveWarnStorage => 'التخزين شبه ممتلئ';

  @override
  String get liveWarnNoInternet => 'لا يوجد إنترنت: تم إيقاف YouTube';

  @override
  String get liveYoutubeNeedsSignIn => 'سجّل الدخول إلى YouTube أولًا';

  @override
  String get liveYoutubeAskAdmin => 'اطلب من المسؤول تسجيل الدخول إلى YouTube';

  @override
  String get liveEnded => 'انتهى البث';

  @override
  String liveYoutubeShort(int got, int total) {
    return 'الدقائق التي استقبلها YouTube: $got من أصل $total';
  }

  @override
  String get liveSaveRecording => 'حفظ التسجيل';

  @override
  String get liveRecordingSaved => 'تم حفظ التسجيل في Movies/MAXCOM';

  @override
  String get liveWatch => 'المشاهدة على YouTube';

  @override
  String get liveYoutubeAccount => 'حساب YouTube الخاص بالمصلى';

  @override
  String get liveSignInHint =>
      'اربط قناة YouTube الخاصة بالمصلى مع MAXCOM مرة واحدة فقط. بعد ذلك يمكن بث كل درس إلى YouTube.';

  @override
  String get liveSignIn => 'تسجيل الدخول إلى YouTube';

  @override
  String get liveSignInCode =>
      'افتح google.com/device في هاتفك وأدخل هذا الرمز';

  @override
  String get liveSignInOpen => 'فتح google.com/device';

  @override
  String get liveSignInWaiting => 'بانتظار تسجيل دخولك';

  @override
  String get errcVideoBusy =>
      'يجري رفع فيديو آخر إلى MAXCOM. أعد المحاولة بعد قليل.';

  @override
  String get errcCameraStale => 'تغيّرت إعدادات الكاميرا. أعد المحاولة.';

  @override
  String get errcCameraPasswordAgain => 'اكتب كلمة مرور الكاميرا مرة أخرى.';

  @override
  String get liveSignInByAdmin =>
      'يسجّل أحد المسؤولين الدخول إلى YouTube الآن.';

  @override
  String liveSignedInAs(String channel) {
    return 'متصل بالقناة $channel';
  }

  @override
  String get liveSignOut => 'تسجيل الخروج من YouTube';

  @override
  String get liveYoutubeConnected => 'تم ربط YouTube';

  @override
  String liveYoutubeConnectedSnack(String channel) {
    return 'تم ربط YouTube: $channel';
  }

  @override
  String get liveYoutubeAtSurauOnly =>
      'تسجيل الدخول إلى YouTube أو تغيير القناة متاح فقط عبر شبكة Wi-Fi الخاصة بالمصلى.';

  @override
  String get liveYoutubeNotConnected => 'لم يتم ربط YouTube';

  @override
  String liveDestOn(String channel) {
    return '⁨YouTube⁩: نعم، $channel';
  }

  @override
  String get liveDestOff => '⁨YouTube⁩: لا';

  @override
  String get liveDestSkip =>
      'لم يتم اختيار YouTube: يُبث إلى تلفاز المصلى فقط.';

  @override
  String get liveDestNone => 'لم يتم ربط YouTube بعد';

  @override
  String liveYoutubeUnknown(String channel) {
    return '⁨YouTube⁩: تعذّر التحقق الآن (آخر قناة: $channel)';
  }

  @override
  String get liveYoutubeUnknownNoLast => '⁨YouTube⁩: تعذّر التحقق الآن';

  @override
  String get liveYoutubeAskTitle => 'لا يمكن استخدام ⁨YouTube⁩';

  @override
  String liveYoutubeAskBody(String reason) {
    return 'لا يمكن استخدام ⁨YouTube⁩ الآن: $reason. هل تبدأ البث إلى تلفاز المصلى فقط؟';
  }

  @override
  String get liveYoutubeWhyNoInternet => 'لا يوجد اتصال بالإنترنت';

  @override
  String get liveYoutubeWhyRevoked => 'يجب ربطه من جديد';

  @override
  String get liveYoutubeWhyNeedsSignIn => 'لم يُسجَّل الدخول إليه';

  @override
  String get liveYoutubeWhyAskAdmin =>
      'لم يُسجَّل الدخول إليه، اطلب من المسؤول تسجيل الدخول';

  @override
  String get liveYoutubeWhyUnknownNoLast => 'تعذّر التحقق من الحساب الآن';

  @override
  String liveYoutubeWhyUnknown(String channel) {
    return 'تعذّر التحقق من الحساب الآن (آخر قناة: $channel)';
  }

  @override
  String get tvLangArNeedsUpdate => 'حدّث MAXCOM لاستخدام العربية';

  @override
  String get tvLangArAskTitle => 'هل تريد تغيير لغة شاشة التلفاز إلى العربية؟';

  @override
  String get tvLangArAskBody =>
      'قالب Arabic Art هو الأنسب لشاشة تلفاز باللغة العربية. يمكنك تغييره من جديد من «لغة شاشة التلفاز».';

  @override
  String get tvLangArAskYes => 'نعم';

  @override
  String get tvLangArAskNo => 'لا';

  @override
  String get liveYoutubeAskYes => 'نعم';

  @override
  String get liveYoutubeChoiceFailed =>
      'تعذّر حفظ اختيار YouTube. أعد المحاولة.';

  @override
  String get liveYoutubeRevoked => 'يجب ربط YouTube من جديد';

  @override
  String get liveDestOnPlain => '⁨YouTube⁩: نعم';

  @override
  String get liveDestLink => 'ربط';

  @override
  String get liveDestLive2 => 'إلى تلفاز المصلى وYouTube';

  @override
  String get liveDestLive1 => 'إلى تلفاز المصلى فقط';

  @override
  String get liveDestRec => 'التسجيل: نعم';

  @override
  String get liveDestRecOff => 'التسجيل: لا';

  @override
  String get liveDestShortKiosk => 'الشاشة';

  @override
  String get liveDestShortYoutube => 'YouTube';

  @override
  String get liveDestShortRecording => 'تسجيل';

  @override
  String get liveDestSheetTitle => 'وجهات البث';

  @override
  String get liveDestTapHint => 'اضغط للتفاصيل.';

  @override
  String get liveSignInOpenGoogle => 'افتح صفحة Google';

  @override
  String liveSignInWaitingMin(int minutes) {
    return 'في انتظار التأكيد… (تنتهي خلال $minutes د)';
  }

  @override
  String get liveSignInDenied => 'تم إلغاء تسجيل الدخول';

  @override
  String get liveSignInExpired => 'انتهت صلاحية الرمز. أعد المحاولة.';

  @override
  String get liveSignInRevoked =>
      'سُحبت صلاحية الوصول إلى YouTube أو انتهت. سجّل الدخول مرة أخرى.';

  @override
  String get liveSignOutChange => 'تغيير القناة / تسجيل الخروج';

  @override
  String get liveSignOutConfirmTitle => 'تغيير القناة أو تسجيل الخروج؟';

  @override
  String get liveSignOutConfirmBody =>
      'لن يصل البث المباشر القادم إلى YouTube حتى يسجّل أحدهم الدخول مرة أخرى.';

  @override
  String get liveSignOutConfirmAction => 'تسجيل الخروج';

  @override
  String liveSettingsSummaryConnected(String channel, String camera) {
    return 'تم ربط YouTube: $channel. الكاميرا الخارجية $camera';
  }

  @override
  String get liveRecordingsPending => 'تسجيلات لم تُحفظ بعد';

  @override
  String liveRecordingsPendingBody(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'ما زال $n جزء من البث السابق في هذا الجهاز.',
      many: 'ما زال $n جزءًا من البث السابق في هذا الجهاز.',
      few: 'ما زالت $n أجزاء من البث السابق في هذا الجهاز.',
      two: 'ما زال جزءان من البث السابق في هذا الجهاز.',
      one: 'ما زال جزء واحد من البث السابق في هذا الجهاز.',
    );
    return '$_temp0';
  }

  @override
  String get liveBoxUnreachable =>
      'تعذّر الاتصال بـ MAXCOM. لا يمكن بدء البث إلى تلفاز المصلى.';

  @override
  String get liveMediaPortsBlocked =>
      'جدار الحماية في حاسوب MAXCOM يحظر منافذ الوسائط. لا يصل الفيديو إلى تلفاز المصلى ولا إلى YouTube. شغّل التثبيت بصفة مسؤول.';

  @override
  String get liveNoVideo =>
      'لم يصل الفيديو إلى MAXCOM بعد. تأكد من أن Wi-Fi الهاتف وحاسوب MAXCOM على الشبكة نفسها.';

  @override
  String liveBusy(String device) {
    return 'البث جارٍ من $device';
  }

  @override
  String get appLockTitle => 'قفل التطبيق';

  @override
  String get appLockOffLine => 'قفل التطبيق معطّل';

  @override
  String get appLockOffHint =>
      'يستطيع أي شخص يحمل هذا الجهاز فتح MAXCOM. يمكن للمسؤول تفعيل القفل من الإعدادات.';

  @override
  String get appLockEnrolHint =>
      'أوقف المسؤول قفل التطبيق. يفتح هذا الجهاز MAXCOM بلا رمز PIN.';

  @override
  String get appLockOnTitle => 'تفعيل قفل التطبيق؟';

  @override
  String get appLockOnBody => 'سيُطلب من كل مستخدم تحديد رمز PIN.';

  @override
  String get appLockOnConfirm => 'تفعيل';

  @override
  String get appLockStatusOn => 'مفعّل';

  @override
  String get appLockStatusOff => 'معطّل';

  @override
  String get enrolDoneHintNoLock =>
      'في المرة القادمة، افتح هذا التطبيق وسيفتح مباشرة بلا رمز PIN.';

  @override
  String get unlockAuto => 'جارٍ فتح القفل';

  @override
  String get unlockAutoUnreachable => 'تعذّر الاتصال بـ MAXCOM';

  @override
  String get unlockPinMissing => 'رمز PIN مطلوب';

  @override
  String get unlockPinRequiredByAdmin =>
      'فعّل المسؤول قفل التطبيق. اختر 6 أرقام جديدة.';

  @override
  String get auditKeyAppLock => 'قفل التطبيق';

  @override
  String get syncSynced => 'تمت المزامنة';

  @override
  String syncSyncedAt(String time) {
    return 'تمت المزامنة $time';
  }

  @override
  String syncPending(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n تغيير قيد الانتظار',
      many: '$n تغييرًا قيد الانتظار',
      few: '$n تغييرات قيد الانتظار',
      two: 'تغييران قيد الانتظار',
      one: 'تغيير واحد قيد الانتظار',
    );
    return '$_temp0';
  }

  @override
  String syncPendingShort(int n) {
    return 'قيد الانتظار: $n';
  }

  @override
  String get syncWakingShort => 'جارٍ الاتصال...';

  @override
  String get syncOffline => 'دون اتصال، ستتم المزامنة لاحقًا';

  @override
  String get syncOfflineShort => 'دون اتصال';

  @override
  String get syncWaking => 'جارٍ الاتصال بالسحابة...';

  @override
  String get syncRunning => 'جارٍ المزامنة';

  @override
  String get syncViaCloud => 'عبر السحابة';

  @override
  String get syncViaBox => 'عبر MAXCOM في المصلى';

  @override
  String syncConflicts(int n) {
    return 'التعارضات: $n';
  }

  @override
  String get linkCloudConnected => 'سحابة MAXCOM: متصلة';

  @override
  String get linkCloudConnecting => 'سحابة MAXCOM: جارٍ الاتصال';

  @override
  String get linkCloudSyncing => 'سحابة MAXCOM: ترسل التغييرات';

  @override
  String get linkCloudDisconnected => 'سحابة MAXCOM: غير متصلة';

  @override
  String get linkBoxConnected => 'MAXCOM في المصلى: متصل';

  @override
  String get linkBoxConnecting => 'MAXCOM في المصلى: جارٍ الاتصال';

  @override
  String get linkBoxSyncing => 'MAXCOM في المصلى: يرسل التغييرات';

  @override
  String get linkBoxDisconnected => 'MAXCOM في المصلى: تعذّر الاتصال';

  @override
  String get syncNow => 'زامن الآن';

  @override
  String get syncSheetTitle => 'المزامنة';

  @override
  String get syncConnection => 'الاتصال';

  @override
  String get syncNoConnection => 'لا يوجد اتصال';

  @override
  String get syncLastSync => 'آخر مزامنة';

  @override
  String get syncNever => 'لم تتم قط';

  @override
  String get syncWaitingLabel => 'تغييرات قيد الانتظار';

  @override
  String get syncErrorLabel => 'خطأ';

  @override
  String get syncErrUnreachable => 'تعذّر الاتصال بـ MAXCOM وبالسحابة';

  @override
  String get syncCloudUnreachable => 'تعذّر الاتصال بالسحابة';

  @override
  String get syncErrNeedsUnlock => 'افتح القفل من جديد للمزامنة';

  @override
  String get syncErrFailed => 'لم تنجح المزامنة. ستُعاد المحاولة.';

  @override
  String get syncDeviceRevoked => 'تم إلغاء هذا الجهاز';

  @override
  String get syncDeviceRevokedHint =>
      'ألغى المسؤول هذا الجهاز. حُذفت النسخة المحلية. سجّله من جديد برمز QR جديد من المسؤول.';

  @override
  String get syncSeeConflicts => 'عرض التعارضات';

  @override
  String get syncOfflineHelp =>
      'تُحفظ تغييراتك في هذا الجهاز وتُرسَل عند توفر الاتصال.';

  @override
  String get conflictsTitle => 'التعارضات';

  @override
  String get conflictsIntro =>
      'التغييرات أدناه لم تُطبَّق. استخدم نسختك من جديد، أو احذفها.';

  @override
  String conflictMine(String time) {
    return 'تغييرك في $time';
  }

  @override
  String conflictWinner(String name, String time) {
    return 'الفائز: $name في $time';
  }

  @override
  String get conflictSomeoneElse => 'مستخدم آخر';

  @override
  String get conflictRefusedForbidden => 'مرفوض: لا توجد صلاحية';

  @override
  String get conflictRefusedLiveOnly => 'مرفوض: يتطلب اتصالًا';

  @override
  String get conflictRefusedTooLarge => 'مرفوض: الملف كبير جدًا';

  @override
  String get conflictRefusedInvalid => 'مرفوض: بيانات غير صالحة';

  @override
  String get conflictRefusedOther => 'رفضه الخادم';

  @override
  String get conflictReapply => 'استخدم نسختي من جديد';

  @override
  String get conflictDiscard => 'حذف';

  @override
  String get conflictReapplied => 'أُعيد إرسال نسختك';

  @override
  String get conflictDeleted => 'لقد حذفت هذا العنصر';

  @override
  String get conflictEntitySettings => 'الإعدادات';

  @override
  String get conflictEntityUser => 'المستخدم';

  @override
  String get conflictEntityAsset => 'الصورة';

  @override
  String get conflictEntityDevice => 'الجهاز';

  @override
  String get conflictsEmpty => 'لا توجد تعارضات';

  @override
  String get conflictsEmptyHint => 'تم قبول جميع تغييراتك.';

  @override
  String get liveOnlyTitle => 'يتطلب اتصالًا';

  @override
  String liveOnlyBody(String action) {
    return 'يحتاج هذا الإجراء إلى اتصال بـ MAXCOM في المصلى أو بالسحابة: $action. أعد المحاولة عند توفر الشبكة.';
  }

  @override
  String get liveOnlyNeedsConnection => 'يتطلب اتصالًا بـ MAXCOM أو بالسحابة';

  @override
  String get liveOnlyOk => 'فهمت';

  @override
  String get assetTooLarge => 'الصورة كبيرة جدًا. اختر صورة أصغر.';

  @override
  String get syncSettingsTitle => 'مزامنة السحابة';

  @override
  String get syncSettingsEnabled => 'تفعيل مزامنة السحابة';

  @override
  String get syncSettingsUrl => 'عنوان السحابة';

  @override
  String get syncSettingsUrlHint => 'مثال: https://api.surau.my';

  @override
  String get syncSettingsUrlHttps => 'يجب أن يبدأ عنوان السحابة بـ https://';

  @override
  String get syncSettingsStatus => 'الحالة';

  @override
  String get syncSettingsLinked => 'مرتبط بالسحابة';

  @override
  String get syncYes => 'نعم';

  @override
  String get syncNo => 'لا';

  @override
  String get syncSettingsLastPush => 'آخر إرسال';

  @override
  String get syncSettingsLastPull => 'آخر استقبال';

  @override
  String get syncSettingsNone => 'لا شيء';

  @override
  String get syncSettingsStatusUnavailable =>
      'تعذّرت قراءة حالة المزامنة الآن.';

  @override
  String get syncSettingsHelp =>
      'يرسل MAXCOM في المصلى التغييرات إلى السحابة عند توفر الإنترنت، ويفحص التغييرات القادمة من السحابة كل دقيقتين. تصل التغييرات من المنزل إلى شاشة المصلى خلال دقائق.';

  @override
  String get syncSettingsLinkNote => 'ينشئ مسؤول النظام الربط في MAXCOM.';

  @override
  String get syncSettingsRunDone => 'اكتملت المزامنة';

  @override
  String get devicesEnrolNew => 'تسجيل جهاز جديد';

  @override
  String get devicesEnrolPick => 'لمن هذا الجهاز؟';

  @override
  String get devicesEnrolViaCloud =>
      'أنت خارج شبكة المصلى. لا يمكن إنشاء رمز QR إلا على شبكة Wi-Fi الخاصة بالمصلى.';

  @override
  String get navUpload => 'الرفع إلى YouTube';

  @override
  String get uploadTitle => 'الرفع إلى YouTube';

  @override
  String get uploadIntro =>
      'تُرسَل تسجيلات الدروس من هذا الجهاز مباشرة إلى قناة YouTube الخاصة بالمصلى، وتُستأنف تلقائيًا عند الانقطاع.';

  @override
  String uploadQuotaLine(int n, int limit) {
    return 'عمليات الرفع اليوم: $n من $limit';
  }

  @override
  String uploadPart(int i, int n, int pct) {
    return 'الجزء $i من $n: $pct%';
  }

  @override
  String uploadPartName(int i, int n) {
    return 'الجزء $i من $n';
  }

  @override
  String uploadWhole(int pct) {
    return 'التسجيل الكامل: $pct%';
  }

  @override
  String get uploadWholeName => 'التسجيل الكامل';

  @override
  String get uploadWaitWifi => 'بانتظار Wi-Fi';

  @override
  String get uploadWaitNetwork => 'بانتظار الشبكة';

  @override
  String uploadQuota(String time) {
    return 'تم بلوغ حد الرفع إلى YouTube لهذا اليوم. أعد المحاولة بعد $time';
  }

  @override
  String uploadQuotaShort(String time) {
    return 'حد الحصة: أعد المحاولة بعد $time';
  }

  @override
  String get uploadQueued => 'في قائمة الانتظار';

  @override
  String get uploadJoining => 'جارٍ دمج التسجيل';

  @override
  String get uploadBeginning => 'جارٍ تجهيز الرفع';

  @override
  String get uploadPaused => 'متوقف مؤقتًا';

  @override
  String get uploadFailed => 'توقف الرفع';

  @override
  String get uploadDone => 'اكتمل';

  @override
  String get uploadWatch => 'المشاهدة على YouTube';

  @override
  String get uploadPause => 'إيقاف مؤقت';

  @override
  String get uploadResume => 'استئناف';

  @override
  String get uploadRetry => 'إعادة المحاولة';

  @override
  String get uploadAllowMobile => 'استخدام بيانات الجوال';

  @override
  String uploadFileSize(int mb) {
    return 'حجم هذا الملف $mb MB';
  }

  @override
  String get uploadRemove => 'إزالة من القائمة';

  @override
  String uploadDeleteOn(String date) {
    return 'سيُحذف من الجهاز في $date';
  }

  @override
  String get uploadDeleted => 'تم حذفه من الجهاز';

  @override
  String liveCleanupAfterDays(int days) {
    String _temp0 = intl.Intl.pluralLogic(
      days,
      locale: localeName,
      other: 'سيُحذف التسجيل بعد $days يوم لأن YouTube استقبل البث كاملًا',
      many: 'سيُحذف التسجيل بعد $days يومًا لأن YouTube استقبل البث كاملًا',
      few: 'سيُحذف التسجيل بعد $days أيام لأن YouTube استقبل البث كاملًا',
      two: 'سيُحذف التسجيل بعد يومين لأن YouTube استقبل البث كاملًا',
      one: 'سيُحذف التسجيل بعد يوم واحد لأن YouTube استقبل البث كاملًا',
    );
    return '$_temp0';
  }

  @override
  String get liveCleanupNow =>
      'سيُحذف التسجيل فور أن يؤكد YouTube استلام البث كاملًا';

  @override
  String get uploadRemoveConfirm => 'يبقى التسجيل في الجهاز. إزالة هذه المهمة؟';

  @override
  String get uploadRemoveAction => 'إزالة';

  @override
  String get uploadKeepOpenWeb =>
      'أبقِ MAXCOM مفتوحًا أثناء الرفع (قيد في Safari).';

  @override
  String get uploadBackgroundAndroid => 'يستمر الرفع في الخلفية.';

  @override
  String get uploadReplaceLive => 'استبدال البث المنقطع';

  @override
  String get uploadKeepBoth => 'الاحتفاظ بالاثنين';

  @override
  String get uploadReplaceNote => 'سيصبح البث الأصلي خاصًا بعد اكتمال الرفع';

  @override
  String get uploadReplaceAsk => 'كان بث YouTube السابق ناقصًا';

  @override
  String get uploadReplaceAskBody =>
      'سيُرفع التسجيل الكامل كفيديو جديد. يمكن بعد ذلك جعل البث المنقطع خاصًا، أو الاحتفاظ بالاثنين معًا.';

  @override
  String get uploadFromSummary => 'رفع التسجيل الكامل إلى YouTube';

  @override
  String get uploadFromSummaryHint =>
      'لم يستقبل YouTube هذا البث كاملًا. يمكن الآن إرسال التسجيل الموجود في هذا الجهاز.';

  @override
  String get uploadJoinFailed => 'تُرفع ملفات التسجيل واحدًا تلو الآخر';

  @override
  String get uploadNoKuliah => 'بث بلا درس';

  @override
  String get uploadEmpty => 'لا توجد عمليات رفع';

  @override
  String get uploadEmptyHint =>
      'إذا انقطع البث إلى YouTube أو لم يتوفر إنترنت، يمكن إرسال تسجيل الدرس من هنا بعد انتهاء البث.';

  @override
  String get liveCloudUnreachable => '⁨YouTube⁩: تعذّر الاتصال بالسحابة';

  @override
  String get uploadErrorNoCloud =>
      'تعذّر الاتصال بالسحابة. يبدأ الرفع تلقائيًا عند توفر الاتصال بالسحابة.';

  @override
  String get uploadErrorNoBox =>
      'يبدأ الرفع تلقائيًا عندما يكون الهاتف على شبكة Wi-Fi الخاصة بالمصلى.';

  @override
  String get uploadErrorUnlock => 'افتح MAXCOM وافتح قفله لمتابعة الرفع.';

  @override
  String get uploadErrorReauth =>
      'يجب على المسؤول تجديد تسجيل دخول YouTube الخاص بالمصلى.';

  @override
  String get uploadErrorOther => 'توقف الرفع. اضغط «إعادة المحاولة» للمتابعة.';

  @override
  String get uploadKeepBothNote =>
      'يبقى البث الأصلي على YouTube مع الفيديو الجديد';

  @override
  String get uploadSending => 'جارٍ الرفع';

  @override
  String settingsCharMeter(int n, int max) {
    return 'الأحرف: $n / $max';
  }

  @override
  String get settingsTitleTooLong => 'طويل جدًا لـ YouTube، وسيُقتطع';

  @override
  String get settingsTapToAdd => 'اضغط للإضافة:';

  @override
  String get settingsTemplatePreview => 'معاينة، درس هذه الليلة';

  @override
  String settingsUnknownPlaceholder(String list) {
    return 'علامة غير معروفة: $list';
  }

  @override
  String get settingsPresetHelp => 'اختر واحدًا أو اكتب بنفسك.';

  @override
  String get settingsTestConnection => 'تجربة الاتصال';

  @override
  String get settingsTestChecking => 'جارٍ الفحص...';

  @override
  String settingsTestOk(int ms) {
    return 'نجح: $ms ms';
  }

  @override
  String get settingsTestBlocked => 'هذا العنوان غير مسموح به';

  @override
  String get settingsTestTimeout => 'لا توجد استجابة خلال 5 ثوانٍ';

  @override
  String get settingsTestBadUrl => 'العنوان غير صالح';

  @override
  String settingsTestStatus(int status) {
    return 'فشل، الحالة $status';
  }

  @override
  String get settingsTestError => 'تعذّر الفحص الآن';

  @override
  String get settingsLanjutan => 'متقدم';

  @override
  String get settingsLanjutanDimmed => 'غير مستخدم عند اختيار الهاتف مباشرة';

  @override
  String get settingsReencodeUnsupported =>
      'إعادة الترميز غير مدعومة في جهاز MAXCOM هذا. استخدم النسخ المباشر.';

  @override
  String get settingsComingSoon => 'متوفر في إصدار قادم';

  @override
  String get settingsHexLabel => 'رمز اللون (hex)';

  @override
  String get settingsHexHelp => 'مثال: #F6E7B8';

  @override
  String get settingsColourAutoHelp =>
      'تلقائي: يختار MAXCOM الأبيض أو الداكن حسب سطوع كل صورة خلفية.';

  @override
  String get settingsColourFixedHelp =>
      'يُطبَّق هذا اللون على جميع صور الخلفية.';

  @override
  String get settingsColourPreview => 'معاينة فوق صورة الخلفية';

  @override
  String get swatchAuto => 'تلقائي';

  @override
  String get swatchWhite => 'أبيض';

  @override
  String get swatchCream => 'كريمي';

  @override
  String get swatchGold => 'ذهبي';

  @override
  String get swatchGreen => 'أخضر';

  @override
  String get swatchBlack => 'أسود';

  @override
  String get swatchOther => 'آخر';

  @override
  String get settingsAudioNone => 'لا يوجد ملف';

  @override
  String get settingsAudioNoneHint => 'لا يُشغَّل الأذان الأول';

  @override
  String settingsAudioItem(int n) {
    return 'الملف الصوتي $n';
  }

  @override
  String get settingsAudioUpload => 'رفع ملف صوتي';

  @override
  String get settingsAudioUploading => 'جارٍ الرفع...';

  @override
  String get settingsAudioUploaded => 'تم رفع الملف الصوتي';

  @override
  String get settingsAudioWebOnly => 'ارفع ملف MP3 عبر MAXCOM في المتصفح.';

  @override
  String get settingsAudioUnavailable =>
      'تعذّرت قراءة قائمة الملفات الصوتية الآن.';

  @override
  String get settingsAudioNotMp3 =>
      'يجب أن يكون الملف MP3 وبحجم لا يتجاوز 20 MB.';

  @override
  String get settingsSurahSearch => 'ابحث عن سورة';

  @override
  String settingsAyatCount(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n آية',
      few: '$n آيات',
      two: 'آيتان',
      one: 'آية واحدة',
    );
    return '$_temp0';
  }

  @override
  String settingsAyatHelp(String name, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'في سورة $name $n آية. 3 آيات على الأكثر في العرض الواحد.',
      few: 'في سورة $name $n آيات. 3 آيات على الأكثر في العرض الواحد.',
    );
    return '$_temp0';
  }

  @override
  String get settingsAyatCountLabel => 'عدد الآيات';

  @override
  String settingsAyatSurahEnds(int n) {
    return 'تنتهي هذه السورة عند الآية $n.';
  }

  @override
  String settingsAyatTv(String name, int n, int a, int b) {
    return 'يُعرض على التلفاز: سورة $name ($n): الآيات $a إلى $b';
  }

  @override
  String settingsAyatTvOne(String name, int n, int a) {
    return 'يُعرض على التلفاز: سورة $name ($n): الآية $a';
  }

  @override
  String settingsAyatTypeHint(int n) {
    return 'اكتب رقم الآية (من 1 إلى $n)';
  }

  @override
  String settingsAyatTypeError(int n) {
    return 'أدخل رقمًا بين 1 و$n';
  }

  @override
  String get settingsAyatOldRange => 'تم تقصير النطاق القديم إلى 3 آيات.';

  @override
  String settingsHijriMonthN(int n) {
    return 'الشهر $n';
  }

  @override
  String get settingsReciterFolder => 'اسم مجلد EveryAyah';

  @override
  String get settingsReciterFolderHelp =>
      'مثال: Muhammad_Ayyoub_128kbps. تحقق منه بزر تجربة الاتصال قبل الحفظ.';

  @override
  String get settingsPickerNoMatch => 'لا توجد نتائج مطابقة';

  @override
  String get settingsSearchHint => 'ابحث عن إعداد، مثال: الأذان';

  @override
  String settingsWhyGroup(String name) {
    return 'المجموعة: $name';
  }

  @override
  String settingsWhyField(String name) {
    return 'الحقل: $name';
  }

  @override
  String settingsWhyChoice(String name) {
    return 'الخيار: $name';
  }

  @override
  String settingsWhyKeyword(String name) {
    return 'كلمة مفتاحية: $name';
  }

  @override
  String settingsSearchFound(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n إعداد مطابق. تُفتح المجموعات المطابقة تلقائيًا.',
      many: '$n إعدادًا مطابقًا. تُفتح المجموعات المطابقة تلقائيًا.',
      few: '$n إعدادات مطابقة. تُفتح المجموعات المطابقة تلقائيًا.',
      two: 'إعدادان مطابقان. تُفتح المجموعات المطابقة تلقائيًا.',
      one: 'إعداد واحد مطابق. تُفتح المجموعات المطابقة تلقائيًا.',
    );
    return '$_temp0';
  }

  @override
  String settingsGroupCount(int n, int on) {
    return 'الميزات: $n، المفعّلة: $on';
  }

  @override
  String settingsGroupMatches(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n نتيجة مطابقة',
      many: '$n نتيجةً مطابقةً',
      few: '$n نتائج مطابقة',
      two: 'نتيجتان مطابقتان',
      one: 'نتيجة واحدة مطابقة',
    );
    return '$_temp0';
  }

  @override
  String get settingsLanjutanSubtitle =>
      'إعدادات نظام MAXCOM، مخفية عن مسؤول المصلى';

  @override
  String get settingsNoResults => 'لا توجد نتائج';

  @override
  String settingsNoResultsBody(String q) {
    return 'لا توجد إعدادات تطابق \"$q\". جرّب كلمة أخرى، مثال: الأذان أو الإقامة أو اللون أو YouTube.';
  }

  @override
  String get settingsClearSearch => 'مسح البحث';

  @override
  String get settingsSavedShort => 'تم الحفظ';

  @override
  String get settingsOrderRow => 'ترتيب البطاقات على شاشة التلفاز';

  @override
  String settingsOrderRowHint(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'اسحب لتغيير ترتيب $n بطاقة.',
      many: 'اسحب لتغيير ترتيب $n بطاقةً.',
      few: 'اسحب لتغيير ترتيب $n بطاقات.',
      two: 'اسحب لتغيير ترتيب بطاقتين.',
      one: 'اسحب لتغيير ترتيب بطاقة واحدة.',
    );
    return '$_temp0';
  }

  @override
  String get settingsOrderIntro =>
      'اسحب البطاقات لتغيير ترتيبها على شاشة التلفاز. تُتخطّى البطاقات المعطّلة.';

  @override
  String settingsOrderSeconds(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n ثانية',
      few: '$n ثوانٍ',
      two: 'ثانيتان',
      one: 'ثانية واحدة',
    );
    return '$_temp0';
  }

  @override
  String get settingsOrderOff => 'معطّلة';

  @override
  String get settingsOrderVideoLength => 'بطول الفيديو';

  @override
  String get settingsOrderUp => 'تحريك لأعلى';

  @override
  String get settingsOrderDown => 'تحريك لأسفل';

  @override
  String get settingsOrderSaved => 'تم حفظ الترتيب';

  @override
  String get settingsOrderRestore => 'استعادة الترتيب الأصلي';

  @override
  String get settingsOrderRestored => 'تمت استعادة الترتيب الأصلي';

  @override
  String get settingsDeviceLockSection => 'هذا الجهاز';

  @override
  String get settingsDeviceLockTitle => 'قفل هذا الجهاز';

  @override
  String get settingsDeviceLockBody =>
      'لا يمكن إيقافه. يستطيع حساب مسؤول MAXCOM تغيير إعدادات النظام، لذلك يلزم دائمًا رمز PIN أو بصمة الإصبع عند فتح MAXCOM في هذا الجهاز. لا يتأثر المستخدمون الآخرون.';

  @override
  String get syncSettingsUrlFixed => 'يُحدَّد عند ربط MAXCOM بالسحابة';

  @override
  String get enrolTtlLabel => 'مدة صلاحية الرمز';

  @override
  String get enrolTtlHelp =>
      'الافتراضي 10 دقائق. اختر مدة أطول إذا لم يكن الجهاز بيدك بعد، مثل إرساله إلى عضو لجنة لم يصل بعد.';

  @override
  String enrolTtlMinutes(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n دقيقة',
      few: '$n دقائق',
      two: 'دقيقتان',
      one: 'دقيقة واحدة',
    );
    return '$_temp0';
  }

  @override
  String get startNotJoined => 'لم ينضم هذا الهاتف إلى أي مصلى بعد';

  @override
  String get startSetupHint =>
      'إذا كان MAXCOM هذا جديدًا، فامسح رمز QR الخاص بالإعداد على شاشة التلفاز.';

  @override
  String get startJoinHint => 'إذا تمت دعوتك، فامسح رمز QR الذي يعرضه المسؤول.';

  @override
  String get scanButton => 'مسح رمز QR';

  @override
  String get scanUnknown => 'رمز QR غير معروف';

  @override
  String get setupFoundTitle => 'تم العثور على MAXCOM';

  @override
  String get setupFoundHint =>
      'لم يُعدّ MAXCOM هذا بعد. يصبح أول هاتف يعدّه مسؤول المصلى.';

  @override
  String get setupNotSetUp => 'لم يُعدّ بعد';

  @override
  String get setupSurauName => 'اسم المصلى';

  @override
  String get setupYourName => 'اسمك';

  @override
  String get setupYourNameHint => 'مثال: الحاج علي';

  @override
  String get setupPhoneName => 'اسم هذا الهاتف';

  @override
  String get setupBoxName => 'اسم MAXCOM هذا';

  @override
  String get setupBoxNameHint => 'مثال: MAXCOM القاعة الرئيسية';

  @override
  String get setupFieldRequired => 'هذا الحقل مطلوب';

  @override
  String get setupConfirmTitle => 'راجع قبل الإعداد';

  @override
  String get setupConfirmHint =>
      'تأكد من صحة اسم المصلى. يمكنك تغييره لاحقًا في الإعدادات.';

  @override
  String get setupFingerprintHint =>
      'يجب أن تطابق البصمة الموجودة تحت رمز QR على شاشة التلفاز';

  @override
  String get setupFingerprintLabel => 'البصمة';

  @override
  String get setupIdLabel => 'معرّف MAXCOM';

  @override
  String get setupOnlyFirst =>
      'لا يستطيع إعداد MAXCOM هذا إلا أول هاتف. ينضم الآخرون برمز من المسؤول.';

  @override
  String get setupSubmit => 'إعداد MAXCOM';

  @override
  String get setupAlreadyDone => 'تم إعداد المصلى بالفعل';

  @override
  String get setupMismatch =>
      'البصمة غير متطابقة. تأكد من أنك تمسح شاشة MAXCOM الصحيحة';

  @override
  String get setupCodeInvalid =>
      'انتهت صلاحية رمز QR أو استُخدم بالفعل. امسح الرمز الجديد على شاشة التلفاز.';

  @override
  String get setupExpired =>
      'انتهت صلاحية رمز QR. امسح الرمز الجديد على شاشة التلفاز.';

  @override
  String setupRetryAfter(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: 'محاولات كثيرة جدًا. أعد المحاولة بعد $minutes دقيقة.',
      few: 'محاولات كثيرة جدًا. أعد المحاولة بعد $minutes دقائق.',
      two: 'محاولات كثيرة جدًا. أعد المحاولة بعد دقيقتين.',
      one: 'محاولات كثيرة جدًا. أعد المحاولة بعد دقيقة واحدة.',
    );
    return '$_temp0';
  }

  @override
  String get recoveryCodeTitle => 'رمز الاسترداد الخاص بك';

  @override
  String get recoveryCodeOnce => 'يُعرض هذا الرمز مرة واحدة فقط';

  @override
  String get recoveryCodePaper => 'اكتب هذا الرمز على ورقة واحفظه في مكان آمن.';

  @override
  String get recoveryCodeWhy =>
      'إذا فقد جميع المسؤولين هواتفهم، فيتيح هذا الرمز تعيين مسؤول جديد.';

  @override
  String get recoveryCodeNoShare =>
      'لا ترسله عبر WhatsApp ولا تلتقط صورة للشاشة.';

  @override
  String get recoveryCodeNoShotWeb =>
      'لا تستطيع هذه الشاشة منع لقطات الشاشة. لا تصوّرها.';

  @override
  String get recoveryCodeWritten => 'كتبت هذا الرمز على ورقة';

  @override
  String setupDoneTitle(String surau) {
    return '$surau جاهز';
  }

  @override
  String get setupDoneHint => 'الخطوات التالية';

  @override
  String get setupNextEnrol => 'تسجيل هاتف عضو لجنة آخر';

  @override
  String get setupNextPair => 'إقران شاشة تلفاز إضافية';

  @override
  String get setupNextLink => 'الربط بسحابة MAXCOM';

  @override
  String get setupToDashboard => 'إلى لوحة التحكم';

  @override
  String get probeOk => 'نجح الاتصال بـ MAXCOM';

  @override
  String get recoveryFoundTitle => 'MAXCOM في وضع الاسترداد';

  @override
  String get recoveryFoundHint =>
      'ليس لدى MAXCOM هذا مسؤول يستطيع الدخول. أدخل رمز الاسترداد المكتوب على الورقة.';

  @override
  String get recoveryLinkedHint =>
      'MAXCOM هذا مرتبط بالسحابة. يستطيع مسؤول MAXCOM أيضًا الموافقة على مسؤول جديد من السحابة (قريبًا).';

  @override
  String get recoveryCodeField => 'رمز الاسترداد';

  @override
  String get recoveryCodeFieldHint => '16 حرفًا، مثال ABCD-EFGH-JKLM-NPQR';

  @override
  String get recoveryCodeShort => 'رمز الاسترداد مكوّن من 16 حرفًا';

  @override
  String get recoveryBadCode =>
      'رمز الاسترداد خاطئ. يجب مسح رمز QR على التلفاز من جديد';

  @override
  String get recoveryNotInRecovery => 'لدى MAXCOM هذا مسؤول نشط بالفعل';

  @override
  String get recoverySubmit => 'الاسترداد بصفة مسؤول';

  @override
  String get recoveryDoneTitle => 'أنت مسؤول المصلى';

  @override
  String joinTitle(String surau) {
    return 'الانضمام إلى $surau؟';
  }

  @override
  String joinGreeting(String name) {
    return 'السلام عليكم، $name';
  }

  @override
  String joinInvitedBy(String name) {
    return 'دعاك $name';
  }

  @override
  String joinValidUntil(String time) {
    return 'الدعوة صالحة حتى $time';
  }

  @override
  String get joinBoxFingerprintHint =>
      'قارنها بالبصمة على شاشة المسؤول الذي أعطاك الرمز';

  @override
  String get joinYes => 'نعم، الانضمام إلى هذا المصلى';

  @override
  String get joinNo => 'ليس مصلاي';

  @override
  String get errCodeExpired => 'انتهت صلاحية الرمز';

  @override
  String errCodeExpiredBody(String time) {
    return 'انتهت صلاحية هذا الرمز في $time. اطلب رمزًا جديدًا من المسؤول.';
  }

  @override
  String get errScanAnother => 'مسح رمز آخر';

  @override
  String get errCodeUsed => 'استُخدم الرمز بالفعل';

  @override
  String get errCodeUsedBody =>
      'استُخدم هذا الرمز بالفعل. إذا لم تكن أنت من استخدمه، فأبلغ المسؤول.';

  @override
  String get errOtherSurau => 'انضم هذا الهاتف بالفعل إلى مصلى آخر';

  @override
  String errOtherSurauBody(String surau) {
    return 'هذا الهاتف مسجّل بالفعل لدى $surau. اخرج منه أولًا.';
  }

  @override
  String errLeaveFirst(String surau) {
    return 'الخروج من $surau';
  }

  @override
  String get errCodeMayExpire =>
      'قد تنتهي صلاحية الرمز الجديد أثناء خروجك. اطلب رمزًا جديدًا عند الحاجة.';

  @override
  String get errUnreachableTitle => 'تعذّر الاتصال بـ MAXCOM';

  @override
  String get errUnreachableBody =>
      'لا يصل الهاتف إلى MAXCOM هذا. جرّب الخطوات التالية.';

  @override
  String get errTryFirst1 =>
      'تأكد من أن الهاتف على شبكة Wi-Fi الرئيسية للمصلى، لا شبكة الضيوف.';

  @override
  String get errTryFirst2 => 'تأكد من أن شاشة تلفاز MAXCOM مضاءة وتعرض الرمز.';

  @override
  String get errTryFirst3 => 'أوقف بيانات الجوال قليلًا ثم أعد المحاولة.';

  @override
  String get errRelaySoon => 'التسجيل عبر سحابة MAXCOM: قريبًا';

  @override
  String get errNoCloud =>
      'هذا المصلى غير مرتبط بسحابة MAXCOM بعد، لذلك لا يمكن التسجيل إلا عبر Wi-Fi المصلى.';

  @override
  String get errRetry => 'إعادة المحاولة';

  @override
  String get errMismatch =>
      'البصمة غير متطابقة. تأكد من أنك تمسح شاشة MAXCOM الصحيحة';

  @override
  String devicesBoxRow(String id) {
    return 'MAXCOM · $id';
  }

  @override
  String get devicesBoxRowHint =>
      'الشاشة الرئيسية في المصلى. موجودة دائمًا ولا يمكن حذفها.';

  @override
  String get devicesAwayBanner =>
      'أنت خارج شبكة المصلى. تصل التغييرات إلى MAXCOM عند المزامنة التالية.';

  @override
  String get devicesNeedLan => 'يتطلب شبكة المصلى';

  @override
  String get devicesNeedLanBody =>
      'يجب إقران شاشة التلفاز على شبكة Wi-Fi الخاصة بالمصلى. اتصل بـ Wi-Fi المصلى أولًا.';

  @override
  String devicesPairedMirrors(String screen, String box) {
    return 'تم إقران الشاشة $screen. وهي تعكس الآن $box.';
  }

  @override
  String get leaveTitle => 'الخروج من المصلى';

  @override
  String leaveBody(String surau) {
    return 'سيُزال هذا الهاتف من $surau. يُحذف المفتاح والبيانات من هذا الهاتف. تحتاج إلى رمز QR جديد للانضمام من جديد.';
  }

  @override
  String leaveUnsynced(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n تغيير لم تتم مزامنته بعد',
      many: '$n تغييرًا لم تتم مزامنته بعد',
      few: '$n تغييرات لم تتم مزامنتها بعد',
      two: 'تغييران لم تتم مزامنتهما بعد',
      one: 'تغيير واحد لم تتم مزامنته بعد',
    );
    return '$_temp0';
  }

  @override
  String get leaveSyncFirst => 'زامن الآن';

  @override
  String get leaveConfirm => 'خروج';

  @override
  String get leaveLastAdminTitle => 'هذا الهاتف هو جهاز المسؤول الوحيد';

  @override
  String get leaveLastAdminBody =>
      'سجّل جهاز مسؤول آخر أولًا، حتى لا يبقى المصلى بلا مسؤول.';

  @override
  String get leaveEnrolOther => 'تسجيل جهاز مسؤول آخر';

  @override
  String get leaveOfflineBody =>
      'تعذّر الاتصال بـ MAXCOM. يبقى هذا الجهاز نشطًا في MAXCOM حتى يلغيه المسؤول.';

  @override
  String get leaveForgetOnly => 'نسيان هذا الجهاز فقط';

  @override
  String get leftTitle => 'لقد خرجت';

  @override
  String leftBody(String surau) {
    return 'لم يعد هذا الهاتف منضمًا إلى $surau.';
  }

  @override
  String get leftJoinOther => 'الانضمام إلى مصلى آخر';

  @override
  String get scanEntry => 'مسح رمز QR';

  @override
  String get scanEntryHint => 'لرمز الإعداد أو الاسترداد أو التسجيل';

  @override
  String get netCheckEntry => 'فحص الشبكة';

  @override
  String get netCheckTitle => 'فحص الشبكة';

  @override
  String get netBoxReachable => 'يمكن الاتصال بـ MAXCOM';

  @override
  String get netBoxDown => 'تعذّر الاتصال بـ MAXCOM';

  @override
  String get netCloudReachable => 'يمكن الاتصال بسحابة MAXCOM';

  @override
  String get netCloudDown => 'تعذّر الاتصال بسحابة MAXCOM';

  @override
  String get netCloudNone => 'غير مرتبط بالسحابة';

  @override
  String get netWayChecking => 'جارٍ فحص الاتصال بسحابة MAXCOM';

  @override
  String get netWayDirect => 'يستطيع هذا الجهاز الاتصال بسحابة MAXCOM مباشرة';

  @override
  String get netWayBox => 'يتصل هذا الجهاز بسحابة MAXCOM عبر Box المصلى';

  @override
  String get netWayNone => 'لا يستطيع هذا الجهاز الاتصال بسحابة MAXCOM مباشرة';

  @override
  String get netWayUntested =>
      'لا يمكن لهذا الحساب اختبار الاتصال عبر Box المصلى';

  @override
  String netLastSync(String when) {
    return 'تمت المزامنة $when';
  }

  @override
  String get netNeverSynced => 'لم تتم المزامنة قط';

  @override
  String get rotateRecoveryTitle => 'رمز استرداد جديد';

  @override
  String get rotateRecoveryBody =>
      'ينتهي الرمز القديم فورًا. يُعرض الرمز الجديد مرة واحدة فقط.';

  @override
  String get rotateRecoveryConfirm => 'إنشاء رمز جديد';

  @override
  String codeUsedAt(String time) {
    return 'استُخدم $time';
  }

  @override
  String codeReuseAttempts(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'جرت $n محاولة لاستخدامه',
      many: 'جرت $n محاولةً لاستخدامه',
      few: 'جرت $n محاولات لاستخدامه',
      two: 'جرت محاولتان لاستخدامه',
      one: 'جرت محاولة واحدة لاستخدامه',
    );
    return '$_temp0';
  }

  @override
  String enrolQrFingerprint(String fp) {
    return 'بصمة MAXCOM: $fp';
  }

  @override
  String get setupNotConfirmed =>
      'لم يصل رد MAXCOM. ربما اكتمل الإعداد. اضغط «إعادة المحاولة» لإرسال الطلب نفسه.';

  @override
  String get recoveryNotConfirmed =>
      'لم يصل رد MAXCOM. ربما اكتمل الاسترداد. اضغط «إعادة المحاولة» لإرسال الطلب نفسه.';

  @override
  String get usersNoRecoveryWarning =>
      'ليس لدى MAXCOM هذا رمز استرداد بعد. إذا فُقدت جميع هواتف المسؤولين، فلا توجد طريقة للدخول من جديد. اضغط «رمز استرداد جديد» واحفظ الرمز في مكان آمن.';

  @override
  String get fingerprintCompare =>
      'تأكد من أن هذا الرمز يطابق الرمز على شاشة التلفاز';

  @override
  String get fingerprintSame => 'متطابق، متابعة';

  @override
  String get fingerprintDifferent => 'غير متطابق، إلغاء';

  @override
  String get scanOnlyTvQr =>
      'امسح رمز QR الموجود على شاشة تلفاز MAXCOM فقط. لا تمسح رمز QR من ورقة أو صورة أو رسالة.';

  @override
  String get probeAskTitle => 'إرسال اختبار اتصال؟';

  @override
  String probeAskBody(String host) {
    return 'سيتصل هذا الهاتف بـ $host. تابع فقط إذا كان هذا العنوان هو MAXCOM الخاص بك.';
  }

  @override
  String get probeAskConfirm => 'نعم، أرسل الاختبار';

  @override
  String get recoveryBoxLocked => 'تم تعليق MAXCOM هذا';

  @override
  String get recoveryBoxLockedBody =>
      'لا يمكن إجراء الاسترداد الآن. يرجى التواصل مع مُركِّب MAXCOM.';

  @override
  String get hadisReorderNeedsConnection =>
      'إعادة الترتيب تتطلب اتصالًا بـ MAXCOM';

  @override
  String get hadisTitle => 'الأحاديث';

  @override
  String get hadisListIntro =>
      'الأحاديث المعروضة في بطاقة الحديث على التلفاز. جميعها محفوظة في MAXCOM، فيواصل التلفاز عرضها حتى دون إنترنت.';

  @override
  String get hadisNetOnlineTitle => 'MAXCOM متصل بالإنترنت.';

  @override
  String get hadisNetOnlineBody => 'يجري البحث في HadeethEnc عبر MAXCOM.';

  @override
  String get hadisNetOfflineTitle => 'لا يوجد إنترنت في MAXCOM.';

  @override
  String get hadisNetOfflineBody =>
      'تبقى الأحاديث المحفوظة معروضة على التلفاز.';

  @override
  String get hadisStatSaved => 'محفوظة في MAXCOM';

  @override
  String get hadisStatShown => 'مفعّلة على التلفاز';

  @override
  String get hadisStatProvider => 'من HadeethEnc';

  @override
  String get hadisFind => 'البحث عن حديث';

  @override
  String get hadisAddOwn => 'إضافة بنفسك';

  @override
  String get hadisFindNeedsInternet =>
      'البحث عن حديث يتطلب إنترنت عبر MAXCOM. لا تزال الإضافة بنفسك ممكنة.';

  @override
  String get hadisOrderTitle => 'الترتيب على التلفاز';

  @override
  String get hadisOrderHintSwitch =>
      'المفتاح: إظهار أو إخفاء. سلة المهملات: إزالة';

  @override
  String get hadisOrderHintSort => 'الأسهم: ترتيب. سلة المهملات: إزالة';

  @override
  String get hadisFilterAll => 'الكل';

  @override
  String get hadisFilterOwn => 'القائمة الخاصة';

  @override
  String get hadisFilterProvider => 'HadeethEnc';

  @override
  String get hadisSort => 'ترتيب';

  @override
  String get hadisSortDone => 'تم';

  @override
  String get hadisNoneFiltered => 'لا توجد أحاديث في هذه التصفية.';

  @override
  String get hadisNoneSaved =>
      'لا توجد أحاديث محفوظة بعد. اضغط «البحث عن حديث» أو «إضافة بنفسك».';

  @override
  String get hadisListHelp =>
      'هذا هو ترتيب الدوران على التلفاز عند اختيار المصدر «كلاهما». إعدادات المصدر والدوران في «الإعدادات» ثم «الأحاديث». المفتاح يُخفي الحديث عن التلفاز ويبقيه محفوظًا، والإزالة تحذفه من قائمة MAXCOM.';

  @override
  String hadisNearFull(int n, int max) {
    return 'قارب الامتلاء ($n/$max)';
  }

  @override
  String get hadisTagLong => 'طويل للتلفاز';

  @override
  String get hadisTagShort => 'قصير';

  @override
  String get hadisTagMedium => 'متوسط';

  @override
  String get hadisTagUpdated => 'تم تحديث النص';

  @override
  String get hadisTagHidden => 'معطّل';

  @override
  String get hadisTagGradeBlocked => 'مخفي: الدرجة الجديدة غير مسموح بها';

  @override
  String get hadisTagUnstated => 'المصدر غير مذكور';

  @override
  String get hadisTagPending => 'بانتظار الاتصال';

  @override
  String get hadisGradeBlocked => 'الدرجة غير مسموح بها';

  @override
  String get hadisGradeUnknown => 'الدرجة غير معروفة';

  @override
  String get hadisShowOnTv => 'العرض على التلفاز';

  @override
  String get hadisRemoveTip => 'إزالة من القائمة';

  @override
  String get hadisMoveUp => 'أعلى';

  @override
  String get hadisMoveDown => 'أسفل';

  @override
  String get hadisRemoveTitle => 'إزالة هذا الحديث؟';

  @override
  String get hadisRemoveOwnBold => 'دائمة، ولا يمكن التراجع عنها.';

  @override
  String get hadisRemoveOwnBody =>
      'هذا الحديث من القائمة الخاصة سيُحذف من MAXCOM ولا توجد نسخة أخرى منه. لإخفائه عن التلفاز فقط، استخدم المفتاح.';

  @override
  String get hadisRemoveProviderBody =>
      'سيُحذف هذا الحديث من قائمة MAXCOM ولن يُعرض على التلفاز بعد الآن. يمكن إضافته من جديد من البحث عن حديث عندما يتوفر إنترنت في MAXCOM. لإخفائه فقط، استخدم المفتاح.';

  @override
  String get hadisRemoveOwnConfirm => 'إزالة دائمة';

  @override
  String get hadisRemoveConfirm => 'إزالة';

  @override
  String get hadisRemoved => 'تمت إزالة الحديث من القائمة';

  @override
  String get hadisUpdateTitle => 'تم تحديث النص في HadeethEnc';

  @override
  String hadisUpdateBody(String id) {
    return 'حدّث HadeethEnc الحديث $id بعد حفظه في MAXCOM.';
  }

  @override
  String get hadisUpdateBody2 =>
      'ما زال التلفاز يعرض النص المحفوظ. راجع النص الجديد قبل استبداله.';

  @override
  String get hadisUpdateNewText => 'النص الجديد';

  @override
  String get hadisUpdateKeep => 'إبقاء النص القديم';

  @override
  String get hadisUpdateUse => 'استخدام النص الجديد';

  @override
  String get hadisUpdateDone =>
      'يُستخدم النص الجديد الآن. يُحدَّث التلفاز خلال ثوانٍ.';

  @override
  String get hadisUpdateGradeBlocked =>
      'استُخدم النص الجديد، لكن درجته الجديدة غير مسموح بها، فأُخفي هذا الحديث عن التلفاز.';

  @override
  String get hadisUpdateNote =>
      'حدّث HadeethEnc نص هذا الحديث. ما زال التلفاز يعرض النص المحفوظ.';

  @override
  String get hadisUpdateReview => 'مراجعة';

  @override
  String get hadisSearchHint => 'ابحث عن حديث، مثال: الصلاة';

  @override
  String get hadisSearchGo => 'بحث';

  @override
  String get hadisTabCategories => 'التصنيفات';

  @override
  String get hadisTabResults => 'نتائج البحث';

  @override
  String get hadisPickToRead => 'اختر حديثًا من القائمة لعرض تفاصيله.';

  @override
  String get hadisOfflineTitle => 'البحث يتطلب إنترنت';

  @override
  String get hadisOfflineBody =>
      'لا يوجد اتصال بالإنترنت في MAXCOM الآن. يُبحث عن الأحاديث في HadeethEnc عبر MAXCOM، لا مباشرة من الهاتف.';

  @override
  String hadisOfflineSaved(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n حديث محفوظ في MAXCOM',
      many: '$n حديثًا محفوظًا في MAXCOM',
      few: '$n أحاديث محفوظة في MAXCOM',
      two: 'حديثان محفوظان في MAXCOM',
      one: 'حديث واحد محفوظ في MAXCOM',
    );
    return '$_temp0';
  }

  @override
  String get hadisOfflineSavedTail => 'والعرض على التلفاز مستمر.';

  @override
  String hadisOfflineCatalogNote(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n حديث',
      many: '$n حديثًا',
      few: '$n أحاديث',
      two: 'حديثان',
      one: 'حديث واحد',
    );
    return 'لا يوجد إنترنت في MAXCOM. يعمل التصفح والبحث من قائمة HadeethEnc المحفوظة فيه ($_temp0).';
  }

  @override
  String get hadisSourceGone => 'حُذف هذا الحديث من HadeethEnc.';

  @override
  String get hadisGoneNote =>
      'حُذف هذا الحديث من HadeethEnc. ما زال التلفاز يعرض النص المحفوظ. يقرر المسؤول هل يُحذف من التلفاز.';

  @override
  String get hadisTagGone => 'محذوف من HadeethEnc';

  @override
  String get hadisManageSaved => 'إدارة الأحاديث المحفوظة';

  @override
  String get hadisStillOffline =>
      'ما زال MAXCOM بلا إنترنت. تحقق من الكابل أو Wi-Fi.';

  @override
  String get hadisCatalogEmptyTitle => 'لم تُنزَّل قائمة أحاديث HadeethEnc بعد';

  @override
  String get hadisCatalogEmptyBody =>
      'نزّل هذه القائمة إلى MAXCOM ليمكن البحث عن الأحاديث واختيارها.';

  @override
  String get hadisCatalogEmptyAsk => 'اطلب من المسؤول تنزيل هذه القائمة.';

  @override
  String get hadisDownloadNow => 'نزّل الآن';

  @override
  String hadisDownloading(int done, int total) {
    return 'جارٍ تنزيل $done من $total';
  }

  @override
  String get hadisDownloadStarting => 'جارٍ بدء التنزيل';

  @override
  String get hadisDownloadFailed => 'توقف التنزيل. اضغط مرة أخرى للمتابعة.';

  @override
  String get hadisAllCategories => 'كل التصنيفات';

  @override
  String hadisCatOriginalName(String name) {
    return 'الاسم الأصلي من API: $name';
  }

  @override
  String hadisSubcategories(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n تصنيف فرعي',
      many: '$n تصنيفًا فرعيًا',
      few: '$n تصنيفات فرعية',
      two: 'تصنيفان فرعيان',
      one: 'تصنيف فرعي واحد',
    );
    return '$_temp0';
  }

  @override
  String hadisCount(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n حديث',
      many: '$n حديثًا',
      few: '$n أحاديث',
      two: 'حديثان',
      one: 'حديث واحد',
    );
    return '$_temp0';
  }

  @override
  String get hadisInCategory => 'الأحاديث في هذا التصنيف';

  @override
  String get hadisNoItems => 'لا توجد أحاديث.';

  @override
  String get hadisLoadMore => 'عرض المزيد';

  @override
  String get hadisCredit =>
      'المصدر: HadeethEnc.com، موسوعة الأحاديث المترجمة. اللغة الملايوية.';

  @override
  String hadisResultsCount(int n, String q) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n نتيجة لـ \"$q\"',
      many: '$n نتيجةً لـ \"$q\"',
      few: '$n نتائج لـ \"$q\"',
      two: 'نتيجتان لـ \"$q\"',
      one: 'نتيجة واحدة لـ \"$q\"',
    );
    return '$_temp0';
  }

  @override
  String get hadisTypeKeyword => 'اكتب كلمة مفتاحية';

  @override
  String get hadisResultsScope => 'العناوين والنص الملايوي';

  @override
  String get hadisNoResults =>
      'لا توجد أحاديث مطابقة. جرّب كلمة أخرى أو افتح تصنيفًا.';

  @override
  String get hadisSearchExample => 'مثال: الصلاة، الدعاء، الصدقة.';

  @override
  String get hadisDetailTitle => 'تفاصيل الحديث';

  @override
  String hadisDetailKicker(String id) {
    return 'حديث $id  HADEETHENC';
  }

  @override
  String get hadisTranslation => 'الترجمة الملايوية';

  @override
  String get hadisArabicText => 'النص العربي';

  @override
  String get hadisArabicHidden =>
      'النص العربي مخفي في هذه المعاينة. إعدادات التلفاز في «الإعدادات» ثم «الأحاديث».';

  @override
  String get hadisDetails => 'التفاصيل';

  @override
  String get hadisGrade => 'الدرجة';

  @override
  String get hadisAttribution => 'العزو';

  @override
  String get hadisCategories => 'التصنيفات';

  @override
  String hadisSourceLine(String id) {
    return 'المصدر: HadeethEnc.com (موسوعة الأحاديث المترجمة)، المعرّف $id';
  }

  @override
  String get hadisPreviewOnTv => 'معاينة على التلفاز';

  @override
  String hadisLongNote(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other:
          '($n حرف). يُقسَّم هذا الحديث على التلفاز إلى عدة أجزاء تتبدل تلقائيًا.',
      many:
          '($n حرفًا). يُقسَّم هذا الحديث على التلفاز إلى عدة أجزاء تتبدل تلقائيًا.',
      few:
          '($n أحرف). يُقسَّم هذا الحديث على التلفاز إلى عدة أجزاء تتبدل تلقائيًا.',
    );
    return '$_temp0';
  }

  @override
  String get hadisAddKiosk => 'إضافة إلى التلفاز';

  @override
  String get hadisAlreadyKiosk => 'موجود على التلفاز';

  @override
  String get hadisAddNeedsInternet => 'الإضافة تتطلب إنترنت عبر MAXCOM.';

  @override
  String get hadisAdded => 'أُضيف الحديث إلى التلفاز';

  @override
  String get hadisAddGradeBlocked =>
      'درجة هذا الحديث غير مسموح بها على التلفاز';

  @override
  String get hadisAddTooLong => 'النص طويل جدًا لـ MAXCOM';

  @override
  String hadisAddLimit(int max) {
    String _temp0 = intl.Intl.pluralLogic(
      max,
      locale: localeName,
      other: 'القائمة ممتلئة ($max حديث). أزل حديثًا آخر أولًا.',
      many: 'القائمة ممتلئة ($max حديثًا). أزل حديثًا آخر أولًا.',
      few: 'القائمة ممتلئة ($max أحاديث). أزل حديثًا آخر أولًا.',
    );
    return '$_temp0';
  }

  @override
  String get hadisAddUnavailable =>
      'تعذّر على MAXCOM الوصول إلى HadeethEnc الآن. أعد المحاولة.';

  @override
  String get hadisSettingsIntro =>
      'بطاقة الحديث على التلفاز: من أين تؤخذ الأحاديث، وكم حديثًا في اليوم، وماذا يُعرض.';

  @override
  String get hadisSourceTitle => 'مصدر الأحاديث';

  @override
  String hadisSourceOwnDesc(int n, int on) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n حديث كُتب أو استُورد (المفعّل منها: $on).',
      many: '$n حديثًا كُتب أو استُورد (المفعّل منها: $on).',
      few: '$n أحاديث كُتبت أو استُوردت (المفعّل منها: $on).',
      two: 'حديثان كُتبا أو استُوردا (المفعّل منها: $on).',
      one: 'حديث واحد كُتب أو استُورد (المفعّل منها: $on).',
    );
    return '$_temp0';
  }

  @override
  String hadisSourceProviderDesc(int n, int on) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other:
          '$n حديث اختير من HadeethEnc.com وحُفظ في MAXCOM (المفعّل منها: $on).',
      many:
          '$n حديثًا اختير من HadeethEnc.com وحُفظ في MAXCOM (المفعّل منها: $on).',
      few:
          '$n أحاديث اختيرت من HadeethEnc.com وحُفظت في MAXCOM (المفعّل منها: $on).',
      two:
          'حديثان اختيرا من HadeethEnc.com وحُفظا في MAXCOM (المفعّل منها: $on).',
      one:
          'حديث واحد اختير من HadeethEnc.com وحُفظ في MAXCOM (المفعّل منها: $on).',
    );
    return '$_temp0';
  }

  @override
  String get hadisSourceBoth => 'كلاهما';

  @override
  String get hadisSourceBothDesc =>
      'القائمة الخاصة وHadeethEnc، حسب الترتيب في قائمة الأحاديث.';

  @override
  String get hadisMixTitle => 'الترتيب';

  @override
  String get hadisMixList => 'حسب القائمة';

  @override
  String get hadisMixAlternate => 'بالتناوب';

  @override
  String get hadisMixRandom => 'عشوائي';

  @override
  String get hadisMixListHelp => 'حسب الترتيب الذي حددته في قائمة الأحاديث.';

  @override
  String get hadisMixAlternateHelp =>
      'حديث من القائمة الخاصة، ثم حديث من HadeethEnc، وهكذا.';

  @override
  String get hadisMixRandomHelp => 'ترتيب عشوائي كل يوم.';

  @override
  String get hadisTurnTitle => 'التناوب';

  @override
  String get hadisChangeTitle => 'تغيير الحديث';

  @override
  String get hadisChangeDay => 'مجموعة واحدة في اليوم';

  @override
  String get hadisChangeCard => 'في كل عرض';

  @override
  String get hadisChangeDayHelp =>
      'الأحاديث نفسها طوال اليوم؛ ومجموعة جديدة غدًا.';

  @override
  String get hadisChangeCardHelp =>
      'الحديث التالي في كل مرة تظهر فيها بطاقة الحديث.';

  @override
  String get hadisPerDay => 'عدد الأحاديث في اليوم';

  @override
  String get hadisPerDayHelp => 'تتناوب ضمن دورة المحتوى';

  @override
  String get hadisPerDayNotUsed => 'لا ينطبق على خيار «في كل عرض»';

  @override
  String get hadisDuration => 'مدة عرض البطاقة';

  @override
  String get hadisDurationHelp => 'في كل مرة تظهر فيها بطاقة الحديث';

  @override
  String hadisSeconds(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n ثانية',
      few: '$n ثوانٍ',
      two: 'ثانيتان',
      one: 'ثانية واحدة',
    );
    return '$_temp0';
  }

  @override
  String get hadisTodayTitle => 'اليوم على التلفاز';

  @override
  String hadisTodayItem(int n) {
    return 'الحديث $n';
  }

  @override
  String get hadisTodayEmpty =>
      'لا توجد أحاديث مفعّلة لهذا المصدر. تُتجاوز بطاقة الحديث على التلفاز.';

  @override
  String hadisTodayMore(int n) {
    return 'و$n أخرى';
  }

  @override
  String get hadisDisplayTitle => 'العرض على التلفاز';

  @override
  String get hadisFieldArabic => 'النص العربي';

  @override
  String get hadisFieldArabicHelp => 'النص الأصلي للحديث، من اليمين إلى اليسار';

  @override
  String get hadisFieldMalay => 'الترجمة الملايوية';

  @override
  String get hadisFieldMalayHelp => 'النص الرئيسي للبطاقة';

  @override
  String get hadisFieldAttribution => 'العزو';

  @override
  String get hadisFieldAttributionHelp => 'مثال: متفق عليه، رواه مسلم';

  @override
  String get hadisFieldGrade => 'الدرجة';

  @override
  String get hadisFieldGradeHelp => 'مثل صحيح أو حسن';

  @override
  String get hadisFieldCredit => 'ذكر المصدر';

  @override
  String get hadisFieldCreditHelp => 'المصدر: HadeethEnc.com في أسفل البطاقة';

  @override
  String get hadisRequired => 'مطلوب';

  @override
  String get hadisFontTitle => 'حجم الخط';

  @override
  String get hadisFontAuto => 'تلقائي';

  @override
  String get hadisFontAutoLong => 'تلقائي حسب الطول';

  @override
  String get hadisFontSmall => 'صغير';

  @override
  String get hadisFontMedium => 'متوسط';

  @override
  String get hadisFontLarge => 'كبير';

  @override
  String get hadisFontHelp => 'يُصغَّر النص الطويل ليناسب البطاقة';

  @override
  String get hadisPreviewTitle => 'معاينة';

  @override
  String get hadisPreviewHelp =>
      'تستخدم المعاينة أول حديث اليوم والإعدادات أعلاه.';

  @override
  String get hadisPreviewSample =>
      'إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى.';

  @override
  String get hadisPreviewSampleSource => 'رواه البخاري ومسلم';

  @override
  String get hadisGradesTitle => 'الدرجات المسموح بها على التلفاز';

  @override
  String get hadisGradesNote =>
      'تُكتب درجات HadeethEnc بالعربية؛ ويحوّلها MAXCOM إلى تسمية ملايوية.';

  @override
  String get hadisLocked => 'مقفل نهائيًا';

  @override
  String get hadisSettingsSaved =>
      'حُفظت إعدادات الأحاديث في MAXCOM. يُحدَّث التلفاز خلال ثوانٍ.';

  @override
  String get hadisTvTag => 'حديث';

  @override
  String hadisTvPart(int i, int n) {
    return 'الجزء $i من $n';
  }

  @override
  String get hadisTvCredit => 'المصدر: HadeethEnc.com';

  @override
  String get hadisTvCountdown => 'العصر بعد';

  @override
  String get hadisTvPrayerImsak => 'الإمساك';

  @override
  String get hadisTvPrayerSubuh => 'الفجر';

  @override
  String get hadisTvPrayerSyuruk => 'الشروق';

  @override
  String get hadisTvPrayerZohor => 'الظهر';

  @override
  String get hadisTvPrayerAsar => 'العصر';

  @override
  String get hadisTvPrayerMaghrib => 'المغرب';

  @override
  String get hadisTvPrayerIsyak => 'العشاء';

  @override
  String get locTitle => 'موقع المصلى';

  @override
  String get locIntroMy =>
      'يحدد الموقع مواقيت الصلاة المحسوبة ومنطقة JAKIM المقترحة. لا توجد خريطة: ابحث عن عنوان أو اكتب الإحداثيات.';

  @override
  String get locIntro =>
      'يحدد الموقع مواقيت الصلاة المحسوبة. لا توجد خريطة: ابحث عن عنوان أو اكتب الإحداثيات.';

  @override
  String get locPickerSearch => 'بحث';

  @override
  String get locPickerNone => 'لا يوجد ما يطابق.';

  @override
  String get locCountry => 'الدولة';

  @override
  String get locCountrySearch => 'ابحث عن دولة';

  @override
  String get locCountryOfficial => 'المصدر الرسمي: JAKIM e-Solat';

  @override
  String get locCountryNoOfficial => 'لا يوجد مصدر رسمي في MAXCOM؛ حساب أو ملف';

  @override
  String locZonesCount(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n منطقة زمنية',
      many: '$n منطقةً زمنيةً',
      few: '$n مناطق زمنية',
      two: 'منطقتان زمنيتان',
      one: 'منطقة زمنية واحدة',
    );
    return '$_temp0';
  }

  @override
  String get locTimezone => 'المنطقة الزمنية';

  @override
  String get locTimezoneSearch => 'ابحث عن منطقة زمنية';

  @override
  String get locTimezoneOwn => 'هذه الدولة';

  @override
  String get locTimezoneOther => 'أخرى';

  @override
  String get locTimezoneFromCountry => 'محددة من الدولة';

  @override
  String locZoneRow(String zone) {
    return 'منطقة JAKIM: $zone';
  }

  @override
  String get locZoneNone => 'لم تُختر منطقة JAKIM بعد';

  @override
  String get locChange => 'تغيير';

  @override
  String get locHowTitle => 'طريقة تحديد الموقع';

  @override
  String get locModeSearch => 'البحث عن عنوان';

  @override
  String get locModeCoordinates => 'كتابة الإحداثيات';

  @override
  String get locSearchLabel => 'العنوان أو المدينة';

  @override
  String get locSearchHint => 'مثال: Taman Sri Gombak';

  @override
  String get locSearchGo => 'بحث';

  @override
  String get locSearchHelp =>
      'يُرسَل البحث مرة واحدة عند الضغط على بحث. يتطلب إنترنت.';

  @override
  String locResultsTitle(int n, String q) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n نتيجة لـ \"$q\"',
      many: '$n نتيجةً لـ \"$q\"',
      few: '$n نتائج لـ \"$q\"',
      two: 'نتيجتان لـ \"$q\"',
      one: 'نتيجة واحدة لـ \"$q\"',
    );
    return '$_temp0';
  }

  @override
  String get locNoResults =>
      'لا توجد نتائج. جرّب اسم المدينة أو اكتب الإحداثيات.';

  @override
  String get locAttribution => '(c) OpenStreetMap contributors';

  @override
  String get locOfflineHint => 'لا يوجد إنترنت في MAXCOM؛ اكتب الإحداثيات';

  @override
  String get locCoordinatesHelp =>
      'لـ MAXCOM بدون إنترنت. انسخ الإحداثيات من تطبيق الخرائط في الهاتف (اضغط مطولًا على موقع المصلى).';

  @override
  String get locConfirmed => 'تم التأكيد';

  @override
  String get locCoordinates => 'الإحداثيات';

  @override
  String get locCity => 'اسم المدينة للعرض';

  @override
  String get locCityHelp => 'يظهر في أسفل شاشة التلفاز عند حساب المواقيت.';

  @override
  String get locLatitude => 'خط العرض';

  @override
  String get locLatitudeHelp => 'الشمال موجب والجنوب سالب';

  @override
  String get locLatitudeError => 'يجب أن يكون خط العرض بين -90 و90';

  @override
  String get locLongitude => 'خط الطول';

  @override
  String get locLongitudeHelp => 'الشرق موجب والغرب سالب';

  @override
  String get locLongitudeError => 'يجب أن يكون خط الطول بين -180 و180';

  @override
  String locSuggestTitle(String code) {
    return 'منطقة JAKIM المقترحة: $code';
  }

  @override
  String locSuggestUse(String code) {
    return 'استخدام $code';
  }

  @override
  String get locSuggestOther => 'اختيار منطقة أخرى';

  @override
  String locZoneUsed(String code) {
    return 'تم استخدام المنطقة $code';
  }

  @override
  String locNoOfficial(String country) {
    return 'لا يوجد مصدر رسمي لـ $country في MAXCOM. تأتي مواقيت الصلاة من الحساب المحلي وملف الاستيراد.';
  }

  @override
  String get locChangeWarning =>
      'تغيير الموقع يعيد حساب المواقيت المحسوبة لجميع الأيام. لا تتغير البيانات الرسمية وملف الاستيراد.';

  @override
  String get locNeedCoordinates =>
      'يحتاج الموقع إلى إحداثيات لأن مواقيت الصلاة تُحسب';

  @override
  String get locSave => 'حفظ الموقع';

  @override
  String get locSaved => 'حُفظ الموقع. يُعاد حساب المواقيت في MAXCOM.';

  @override
  String get locNoChange => 'لا توجد تغييرات للحفظ';

  @override
  String get zonTitle => 'منطقة JAKIM';

  @override
  String get zonField => 'منطقة JAKIM';

  @override
  String get zonSearch => 'ابحث بالرمز أو الولاية أو المقاطعة';

  @override
  String zonHasData(String years) {
    return 'البيانات متوفرة: $years';
  }

  @override
  String get zonNoData => 'لا توجد بيانات: ستُنزَّل';

  @override
  String get zonUnknown => 'هذه المنطقة غير موجودة في القائمة';

  @override
  String get zonSuggestedGroup => 'مقترحة من الموقع';

  @override
  String zonSuggested(String code) {
    return 'مقترحة من الموقع: $code';
  }

  @override
  String get zonUse => 'استخدام';

  @override
  String get zonSave => 'حفظ المنطقة';

  @override
  String zonSaved(String code) {
    return 'تم حفظ المنطقة $code';
  }

  @override
  String zonWillFetch(String code) {
    return 'ستُنزَّل بيانات $code بعد الحفظ، إذا كان MAXCOM هذا ينزّل بنفسه.';
  }

  @override
  String get zonMalaysiaOnly => 'مناطق JAKIM للمصليات في ماليزيا فقط.';

  @override
  String get zonPlaceUnnamed => 'موقع المصلى';

  @override
  String get zonNoCoordinates => 'لم تُحدَّد الإحداثيات بعد';

  @override
  String get zonListTitle => 'قائمة مناطق JAKIM';

  @override
  String zonListCount(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other:
          '$n منطقة من e-Solat. تُستخدم النسخة الموجودة في MAXCOM عند عدم الاتصال.',
      many:
          '$n منطقةً من e-Solat. تُستخدم النسخة الموجودة في MAXCOM عند عدم الاتصال.',
      few:
          '$n مناطق من e-Solat. تُستخدم النسخة الموجودة في MAXCOM عند عدم الاتصال.',
      two: 'منطقتان من e-Solat. تُستخدم النسخة الموجودة في MAXCOM عند عدم الاتصال.',
      one: 'منطقة واحدة من e-Solat. تُستخدم النسخة الموجودة في MAXCOM عند عدم الاتصال.',
    );
    return '$_temp0';
  }

  @override
  String zonListMeta(int n, String when) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other:
          '$n منطقة من e-Solat، حُدّثت $when. تُستخدم النسخة الموجودة في MAXCOM عند عدم الاتصال.',
      many:
          '$n منطقةً من e-Solat، حُدّثت $when. تُستخدم النسخة الموجودة في MAXCOM عند عدم الاتصال.',
      few:
          '$n مناطق من e-Solat، حُدّثت $when. تُستخدم النسخة الموجودة في MAXCOM عند عدم الاتصال.',
      two:
          'منطقتان من e-Solat، حُدّثت $when. تُستخدم النسخة الموجودة في MAXCOM عند عدم الاتصال.',
      one:
          'منطقة واحدة من e-Solat، حُدّثت $when. تُستخدم النسخة الموجودة في MAXCOM عند عدم الاتصال.',
    );
    return '$_temp0';
  }

  @override
  String get zonRefresh => 'تحديث قائمة المناطق';

  @override
  String zonRefreshed(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'حُدّثت قائمة المناطق: $n منطقة',
      many: 'حُدّثت قائمة المناطق: $n منطقةً',
      few: 'حُدّثت قائمة المناطق: $n مناطق',
      two: 'حُدّثت قائمة المناطق: منطقتان',
      one: 'حُدّثت قائمة المناطق: منطقة واحدة',
    );
    return '$_temp0';
  }

  @override
  String get srcTitle => 'مصادر مواقيت الصلاة';

  @override
  String get srcOrderTitle => 'ترتيب المصادر';

  @override
  String get srcMoveUp => 'أعلى';

  @override
  String get srcMoveDown => 'أسفل';

  @override
  String get srcOrderHelpMy =>
      'يُستخدم أول مصدر لديه بيانات ليوم معين. في ماليزيا، تُقدَّم JAKIM عادةً.';

  @override
  String get srcOrderHelp =>
      'يُستخدم أول مصدر لديه بيانات ليوم معين. لا يُعرض المصدر الرسمي لعدم وجوده لهذه الدولة.';

  @override
  String get srcOfficialNotFirst => 'لم تعد بيانات JAKIM الرسمية مقدَّمة';

  @override
  String get srcOfficial => 'المصدر الرسمي';

  @override
  String srcOfficialDetail(String zone) {
    return 'JAKIM e-Solat، المنطقة $zone';
  }

  @override
  String get srcOfficialNone => 'لم تُنزَّل بيانات بعد.';

  @override
  String srcOfficialStored(String year) {
    return '$year محفوظة.';
  }

  @override
  String srcOfficialFetched(String year, String when) {
    return '$year محفوظة (نُزّلت $when).';
  }

  @override
  String get srcCalc => 'الحساب المحلي';

  @override
  String get srcCalcShort => 'الحساب';

  @override
  String get srcCalcNote => 'متوفر دائمًا، يُحسب في MAXCOM دون إنترنت.';

  @override
  String get srcFile => 'ملف الاستيراد';

  @override
  String get srcFileDetail => 'جدول مواقيت المصلى الخاص';

  @override
  String srcFileDays(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n يوم قادم من الملف.',
      many: '$n يومًا قادمًا من الملف.',
      few: '$n أيام قادمة من الملف.',
      two: 'يومان قادمان من الملف.',
      one: 'يوم واحد قادم من الملف.',
    );
    return '$_temp0';
  }

  @override
  String get srcFileNone => 'لا يوجد استيراد لمواقيت الصلاة.';

  @override
  String get srcMethod => 'الطريقة';

  @override
  String get srcMethodAuto => 'تلقائي حسب الدولة';

  @override
  String srcMethodAutoNamed(String method) {
    return 'تلقائي ($method)';
  }

  @override
  String get srcMadhab => 'المذهب لصلاة العصر';

  @override
  String get srcMadhabAuto => 'تلقائي';

  @override
  String get srcMadhabShafi => 'الشافعي';

  @override
  String get srcMadhabHanafi => 'الحنفي';

  @override
  String get srcHigh => 'قاعدة خطوط العرض العالية';

  @override
  String get srcHighAuto => 'تلقائي';

  @override
  String get srcHighMiddle => 'منتصف الليل';

  @override
  String get srcHighSeventh => 'سُبع الليل';

  @override
  String get srcHighTwilight => 'زاوية الشفق';

  @override
  String get srcHighNoEffect => 'لا أثر دون خط عرض 48 درجة';

  @override
  String get srcAdjustTitle => 'ضبط الدقائق';

  @override
  String get srcAdjustClear => 'مسح الضبط';

  @override
  String get srcImsakMinutes => 'الإمساك، دقائق قبل الفجر';

  @override
  String srcMinutes(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n دقيقة',
      few: '$n دقائق',
      two: 'دقيقتان',
      one: 'دقيقة واحدة',
    );
    return '$_temp0';
  }

  @override
  String get srcLess => 'أقل';

  @override
  String get srcMore => 'أكثر';

  @override
  String srcPreviewTitle(String date) {
    return 'معاينة اليوم، $date';
  }

  @override
  String get srcPreviewNone =>
      'لا توجد مواقيت لهذا اليوم. حدّد موقع المصلى أولًا.';

  @override
  String get srcPreviewPrayer => 'الصلاة';

  @override
  String get srcPreviewDiff => 'الفرق';

  @override
  String get srcPreviewNote =>
      'الفرق = أول مصدر ناقص الحساب، بالدقائق، حسب الإعدادات المحفوظة.';

  @override
  String get srcCrossTitle => 'التحقق المتقاطع';

  @override
  String get srcCrossToggle => 'تعليم الأيام التي يزيد فرقها على دقيقتين';

  @override
  String get srcCrossHelp => 'قارن الحساب بأول مصدر كل يوم.';

  @override
  String get srcCrossNone => 'لا توجد أيام للمقارنة هذا الشهر.';

  @override
  String srcCrossFlagged(String month) {
    return 'أيام معلَّمة في $month';
  }

  @override
  String get srcCrossLargest => 'أكبر فرق لكل صلاة (دقائق)';

  @override
  String get srcCrossOk => 'الحساب مطابق خلال دقيقتين لجميع الأيام.';

  @override
  String get srcUseSuggestion => 'استخدام الضبط المقترح';

  @override
  String get srcSuggestionNote =>
      'يُضاف المقترح إلى الضبط المحفوظ. لا يُحفظ حتى تضغط حفظ.';

  @override
  String get srcSave => 'حفظ';

  @override
  String get srcSaved => 'تم حفظ مصادر مواقيت الصلاة.';

  @override
  String get pdLoadFailed => 'تعذّرت قراءة بيانات كل يوم الآن.';

  @override
  String get pdSourceOfficial => 'المصدر: JAKIM e-Solat';

  @override
  String pdSourceOfficialOn(String date) {
    return 'المصدر: JAKIM e-Solat، نُزّل في $date';
  }

  @override
  String get pdSourceFile => 'المصدر: ملف الاستيراد';

  @override
  String get pdSourceCalc => 'المصدر: الحساب المحلي';

  @override
  String get pdDaysTitle => 'المواقيت لكل يوم';

  @override
  String get pdViewMonth => 'الشهر';

  @override
  String get pdViewYear => 'السنة';

  @override
  String pdFlagged(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'التحقق المتقاطع: $n يوم معلَّم هذا الشهر.',
      many: 'التحقق المتقاطع: $n يومًا معلَّمًا هذا الشهر.',
      few: 'التحقق المتقاطع: $n أيام معلَّمة هذا الشهر.',
      two: 'التحقق المتقاطع: يومان معلَّمان هذا الشهر.',
      one: 'التحقق المتقاطع: يوم واحد معلَّم هذا الشهر.',
    );
    return '$_temp0';
  }

  @override
  String get pdAdjustLink => 'ضبط الحساب';

  @override
  String get pdPrevMonth => 'الشهر السابق';

  @override
  String get pdNextMonth => 'الشهر التالي';

  @override
  String get pdMonthEmpty => 'لا توجد بيانات لهذا الشهر.';

  @override
  String get pdTapHint => 'اضغط على يوم لرؤية مصدره وإجراء تصحيح.';

  @override
  String get pdLinkImport => 'استيراد ملف مواقيت الصلاة';

  @override
  String get pdLinkRecords => 'سجلات الاستيراد';

  @override
  String get pdGridDay => 'اليوم';

  @override
  String get pdLegendOfficial => 'رسمي (JAKIM)';

  @override
  String get pdLegendCalc => 'الحساب المحلي';

  @override
  String get pdLegendFile => 'استيراد ملف';

  @override
  String get pdLegendCorrection => 'تصحيح يدوي';

  @override
  String get pdLegendFlag => 'فرق أكثر من دقيقتين عن الحساب';

  @override
  String get pdEmergency => 'حساب مؤقت';

  @override
  String get pdUsed => 'قيد الاستخدام';

  @override
  String get pdImsakDerived => 'حُسب الإمساك من الفجر لعدم وجوده في الملف.';

  @override
  String get pdOverrideKhutbah => 'خطبة الجمعة';

  @override
  String pdOverrideIqamah(String prayer) {
    return 'إقامة $prayer';
  }

  @override
  String get pdCorrectionTitle => 'تصحيح لصلاة واحدة';

  @override
  String get pdCorrectionTime => 'الوقت (24 ساعة)';

  @override
  String get pdCorrectionReason => 'سبب التصحيح';

  @override
  String get pdCorrectionReasonHint => 'مثال: إشعار تعديل من JAKIM';

  @override
  String get pdCorrectionSave => 'حفظ التصحيح';

  @override
  String get pdCorrectionRemove => 'إزالة التصحيح';

  @override
  String get pdOfficialChanged =>
      'تغيّرت القيمة الرسمية منذ إجراء هذا التصحيح. ما زال تصحيحك مستخدمًا.';

  @override
  String get pdCorrectionIgnored =>
      'لا يُستخدم التصحيح لهذه الصلاة لأنه يجعل ترتيب مواقيت اليوم غير صحيح. راجع هذا التصحيح أو أزله.';

  @override
  String get impFileUnused =>
      'لن يُستخدم هذا الجدول ما دام الحساب المحلي فوق الملف في مصادر مواقيت الصلاة.';

  @override
  String get pdTimeInvalid => 'يجب أن يكون الوقت بنظام 24 ساعة، مثال 13:05';

  @override
  String get pdReasonNeeded => 'يجب أن يكون السبب 3 أحرف على الأقل';

  @override
  String get impTitle => 'استيراد مواقيت الصلاة';

  @override
  String get impTargetLabel => 'هدف الاستيراد';

  @override
  String impTargetZone(String zone) {
    return 'المنطقة $zone';
  }

  @override
  String get impStepPick => 'اختيار ملف';

  @override
  String get impStepCheck => 'الفحص';

  @override
  String get impStepConfirm => 'التأكيد';

  @override
  String get impTemplateTitle => 'تنزيل القالب';

  @override
  String get impTemplateHelp =>
      'مملوء باسم المصلى وكل تاريخ في تلك السنة. الأوقات بنظام 24 ساعة.';

  @override
  String get impTemplateCsv => 'CSV';

  @override
  String get impTemplateExcel => 'Excel';

  @override
  String get impTemplateCopied => 'تم نسخ قالب CSV. الصقه في ملف جديد.';

  @override
  String get impTemplateExcelNone =>
      'لا يمكن تنزيل قالب Excel في هذا الجهاز بعد. استخدم قالب CSV.';

  @override
  String get impColumnsTitle => 'أعمدة القالب';

  @override
  String get impColumnsList =>
      'date, imsak, subuh, syuruk, dhuha, zohor, asar, maghrib, isyak, note. للمساجد فقط: jumaat_khutbah, iqamah_subuh, iqamah_zohor, iqamah_asar, iqamah_maghrib, iqamah_isyak.';

  @override
  String get impPick => 'اختيار ملف';

  @override
  String get impPickOther => 'اختيار ملف آخر';

  @override
  String get impPickHelp =>
      'CSV بحد أقصى 1 MB أو Excel (.xlsx) بحد أقصى 2 MB. وكذلك ملف e-Solat السنوي من JAKIM.';

  @override
  String get impTooBig => 'الملف كبير جدًا. الحد 1 MB لـ CSV و2 MB لـ Excel.';

  @override
  String get impWrongType => 'يُقبل ملف CSV أو Excel (.xlsx) فقط.';

  @override
  String get impUnreadable => 'تعذّرت قراءة الملف.';

  @override
  String get impSheet => 'الورقة';

  @override
  String impEsolatDetected(String zone) {
    return 'ملف e-Solat: يُحفظ كمصدر رسمي للمنطقة $zone';
  }

  @override
  String impErrors(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n خطأ. لم يُحفظ أي شيء.',
      many: '$n خطأً. لم يُحفظ أي شيء.',
      few: '$n أخطاء. لم يُحفظ أي شيء.',
      two: 'خطآن. لم يُحفظ أي شيء.',
      one: 'خطأ واحد. لم يُحفظ أي شيء.',
    );
    return '$_temp0';
  }

  @override
  String get impErrorsTitle => 'الأخطاء';

  @override
  String impRow(int n) {
    return 'الصف $n';
  }

  @override
  String impClean(int n, String from, String to) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'لا توجد أخطاء. $n يوم، من $from إلى $to. لم يُحفظ بعد.',
      many: 'لا توجد أخطاء. $n يومًا، من $from إلى $to. لم يُحفظ بعد.',
      few: 'لا توجد أخطاء. $n أيام، من $from إلى $to. لم يُحفظ بعد.',
      two: 'لا توجد أخطاء. يومان، من $from إلى $to. لم يُحفظ بعد.',
      one: 'لا توجد أخطاء. يوم واحد، من $from إلى $to. لم يُحفظ بعد.',
    );
    return '$_temp0';
  }

  @override
  String get impDetectedColumns => 'الأعمدة المتعرَّف عليها';

  @override
  String get impPerMonth => 'عدد الأيام في كل شهر';

  @override
  String get impFirstWeek => 'الأسبوع الأول';

  @override
  String get impLastWeek => 'الأسبوع الأخير';

  @override
  String get impOverlapTitle => 'أيام متداخلة';

  @override
  String impOverlapCounts(int official, int file, int calc) {
    return 'الأيام الموجودة بالفعل: الرسمية $official، ومن ملف $file، والمحسوبة $calc.';
  }

  @override
  String get impOverlapReplace => 'استبدال';

  @override
  String get impOverlapReplaceNote =>
      'يستبدل الملف الجديد الأيام الموجودة من الملف القديم.';

  @override
  String get impOverlapKeep => 'إبقاء الموجود';

  @override
  String get impOverlapKeepNote =>
      'تبقى أيام الملف القديم؛ وتُضاف التواريخ الجديدة فقط.';

  @override
  String get impOverlapFill => 'ملء الأيام الفارغة فقط';

  @override
  String get impOverlapFillNote =>
      'الأيام التي لا توجد لها بيانات رسمية أو ملف فقط.';

  @override
  String impWouldWrite(int total, int inserted, int replaced, int skipped) {
    return 'الأيام التي ستُحفظ: $total. يُضاف $inserted، ويُستبدل $replaced، ويُتخطّى $skipped.';
  }

  @override
  String get impSave => 'حفظ';

  @override
  String impConfirmTitle(int n, String target) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'حفظ $n يوم في $target؟',
      many: 'حفظ $n يومًا في $target؟',
      few: 'حفظ $n أيام في $target؟',
      two: 'حفظ يومين في $target؟',
      one: 'حفظ يوم واحد في $target؟',
    );
    return '$_temp0';
  }

  @override
  String impConfirmBody(int inserted, int replaced) {
    return 'الأيام التي ستُضاف: $inserted، والتي ستُستبدل: $replaced. يُنشأ سجل استيراد واحد ويمكن التراجع عنه لاحقًا.';
  }

  @override
  String impConfirmOfficialTitle(String zone) {
    return 'الحفظ كمصدر رسمي للمنطقة $zone؟';
  }

  @override
  String get impConfirmOfficialBody => 'ستُستبدل الأيام الموجودة لهذه المنطقة.';

  @override
  String get impDone => 'تم حفظ الاستيراد';

  @override
  String impDoneDetail(int inserted, int replaced, int skipped) {
    return 'أُضيف $inserted، واستُبدل $replaced، وتُخُطّي $skipped';
  }

  @override
  String impOfficialDone(String zone) {
    return 'تم الحفظ كمصدر رسمي للمنطقة $zone';
  }

  @override
  String get impGoRecords => 'عرض سجلات الاستيراد';

  @override
  String get rekTitle => 'سجلات الاستيراد';

  @override
  String get rekIntro =>
      'كل استيراد لهذا المصلى فقط. لا تُدرج هنا تنزيلات JAKIM؛ انظر بيانات مواقيت الصلاة.';

  @override
  String get rekNone => 'لا توجد عمليات استيراد لمواقيت الصلاة بعد.';

  @override
  String get rekStateActive => 'نشط';

  @override
  String rekStateUndone(String date) {
    return 'أُلغي $date';
  }

  @override
  String get rekSha => 'sha256';

  @override
  String get rekRows => 'الصفوف';

  @override
  String get rekRange => 'النطاق';

  @override
  String rekRangeValue(String from, String to) {
    return 'من $from إلى $to';
  }

  @override
  String get rekOverlap => 'التداخل';

  @override
  String get rekWho => 'بواسطة';

  @override
  String get rekWhen => 'متى';

  @override
  String get rekUndo => 'التراجع عن الاستيراد';

  @override
  String get rekUndoTitle => 'التراجع عن الاستيراد؟';

  @override
  String rekUndoBody(int inserted, int replaced) {
    return 'الأيام المحذوفة: $inserted، والأيام المستعادة إلى البيانات السابقة لهذا الاستيراد: $replaced.';
  }

  @override
  String rekUndone(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'تم التراجع عن الاستيراد. استُعيد $n يوم.',
      many: 'تم التراجع عن الاستيراد. استُعيد $n يومًا.',
      few: 'تم التراجع عن الاستيراد. استُعيدت $n أيام.',
      two: 'تم التراجع عن الاستيراد. استُعيد يومان.',
      one: 'تم التراجع عن الاستيراد. استُعيد يوم واحد.',
    );
    return '$_temp0';
  }

  @override
  String get rekBlockedTitle => 'لا يمكن التراجع بعد الآن';

  @override
  String get rekBlockedOk => 'فهمت';

  @override
  String get finrClose => 'إغلاق';

  @override
  String get finrReportTitle => 'التقرير الشهري';

  @override
  String get finrMonthThis => 'هذا الشهر';

  @override
  String get finrMonthLast => 'الشهر الماضي';

  @override
  String get finrMonthPick => 'اختر الشهر...';

  @override
  String get finrNoMonths => 'لا توجد أشهر فيها قيود بعد';

  @override
  String get finrStatusReady => 'مسودة جاهزة لاجتماع اللجنة';

  @override
  String get finrStatusReadySub => 'تمت مزامنة جميع قيود هذا الشهر.';

  @override
  String get finrStatusReadyPending =>
      'توجد قيود في هذا الجهاز لم تتم مزامنتها.';

  @override
  String get finrStatusOpenMonth => 'لم ينته الشهر بعد';

  @override
  String finrStatusOpenMonthSub(String date) {
    return 'هذا التقرير مسودة حتى $date.';
  }

  @override
  String get finrStatusClosed => 'نهائي';

  @override
  String finrStatusClosedSub(String date) {
    return 'أُغلق في $date. الأرقام مجمَّدة.';
  }

  @override
  String get finrPillDraft => 'مسودة';

  @override
  String get finrPillFinal => 'نهائي';

  @override
  String finrPendingNote(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other:
          '$n قيد في هذا الجهاز لم تتم مزامنتها بعد. تعرضها هذه الشاشة، لكن ملف PDF يحتوي فقط على القيود التي وصلت إلى MAXCOM.',
      many:
          '$n قيدًا في هذا الجهاز لم تتم مزامنتها بعد. تعرضها هذه الشاشة، لكن ملف PDF يحتوي فقط على القيود التي وصلت إلى MAXCOM.',
      few:
          '$n قيود في هذا الجهاز لم تتم مزامنتها بعد. تعرضها هذه الشاشة، لكن ملف PDF يحتوي فقط على القيود التي وصلت إلى MAXCOM.',
      two: 'قيدان في هذا الجهاز لم تتم مزامنتهما بعد. تعرضهما هذه الشاشة، لكن ملف PDF يحتوي فقط على القيود التي وصلت إلى MAXCOM.',
      one: 'قيد واحد في هذا الجهاز لم تتم مزامنته بعد. تعرضه هذه الشاشة، لكن ملف PDF يحتوي فقط على القيود التي وصلت إلى MAXCOM.',
    );
    return '$_temp0';
  }

  @override
  String get finrFullPage => 'صفحة A4 كاملة';

  @override
  String get finrDownloadPdf => 'تنزيل PDF';

  @override
  String get finrDownloaded => 'تم حفظ PDF في التنزيلات.';

  @override
  String get finrShare => 'مشاركة';

  @override
  String get finrPrint => 'طباعة';

  @override
  String get finrShareNoteFailed => 'تعذّر تسجيل المشاركة في سجل التدقيق.';

  @override
  String get finrLiveOnlyAction => 'تنزيل تقرير PDF أو مشاركته';

  @override
  String get finrCloseMonth => 'إغلاق الشهر (نهائي)';

  @override
  String finrCloseTitle(String month) {
    return 'إغلاق $month؟';
  }

  @override
  String get finrCloseBody =>
      'بعد اعتماده نهائيًا يُجمَّد التقرير ولا يمكن إدخال قيود بتواريخ في ذلك الشهر. يستطيع المسؤول إعادة فتحه، ويُسجَّل ذلك في سجل التدقيق.';

  @override
  String finrCloseOrder(String month) {
    return 'أغلق $month أولًا.';
  }

  @override
  String get finrClosedDone => 'تم إغلاق الشهر. جُمِّد التقرير.';

  @override
  String get finrReopenMonth => 'إعادة فتح الشهر';

  @override
  String finrReopenTitle(String month) {
    return 'إعادة فتح $month؟';
  }

  @override
  String get finrReopenBody =>
      'يُحذف التقرير المجمَّد ويمكن إدخال القيود مرة أخرى. يُسجَّل هذا الإجراء في سجل التدقيق.';

  @override
  String get finrReopenDone => 'تمت إعادة فتح الشهر.';

  @override
  String get finrShareTitle => 'مشاركة التقرير';

  @override
  String get finrShareWarning =>
      'يحتوي هذا التقرير على بيانات مالية للمصلى وأسماء المتبرعين. شاركه مع أعضاء اللجنة فقط. تُسجَّل المشاركة في سجل التدقيق.';

  @override
  String get finrShareGo => 'اختيار تطبيق';

  @override
  String get finrAuditTitle => 'سجل التدقيق المالي';

  @override
  String get finrAuditIntro =>
      'كل إجراء مالي: من فعله، وفي أي جهاز، ومتى أُدخل ومتى تمت مزامنته. لا يمكن تغييره.';

  @override
  String get finrAuditEmpty => 'لا توجد إجراءات مالية مسجّلة بعد.';

  @override
  String get finrAuditStale => 'معروض من آخر نسخة تمت قراءتها.';

  @override
  String get finrFilterAll => 'الكل';

  @override
  String get finrFilterIn => 'التحصيل';

  @override
  String get finrFilterOut => 'المدفوعات';

  @override
  String get finrFilterCor => 'التصحيحات';

  @override
  String get finrFilterSet => 'الإعدادات';

  @override
  String get finrFilterReport => 'التقارير';

  @override
  String get finrFilterRefused => 'المرفوضة';

  @override
  String finrAuditIn(String ref, String fund) {
    return 'تحصيل $ref، $fund';
  }

  @override
  String finrAuditOut(String ref, String fund) {
    return 'دفعة $ref، $fund';
  }

  @override
  String finrAuditCor(String ref, String fund) {
    return 'تصحيح $ref، $fund';
  }

  @override
  String finrAuditOpening(String fund) {
    return 'الرصيد الافتتاحي، $fund';
  }

  @override
  String finrAuditFund(String name) {
    return 'إعداد صندوق التبرعات: $name';
  }

  @override
  String finrAuditPerihal(String name) {
    return 'إعداد البند: $name';
  }

  @override
  String finrAuditMonthClosed(String month) {
    return 'تم اعتماد $month نهائيًا';
  }

  @override
  String finrAuditMonthOpened(String month) {
    return 'أُعيد فتح $month';
  }

  @override
  String finrAuditReportDownloaded(String month) {
    return 'نُزِّل تقرير $month (PDF)';
  }

  @override
  String finrAuditReportShared(String month) {
    return 'تمت مشاركة تقرير $month';
  }

  @override
  String finrAuditRefused(String reason) {
    return 'مرفوض: $reason';
  }

  @override
  String get finrRefusedRevoked => 'الجهاز ملغى';

  @override
  String get finrRefusedMonthClosed => 'ذلك الشهر معتمد نهائيًا';

  @override
  String get finrRefusedFundArchived => 'صندوق التبرعات هذا مؤرشف';

  @override
  String get finrRefusedOther => 'رفضه MAXCOM';

  @override
  String get finrColAction => 'الإجراء';

  @override
  String get finrColWho => 'من';

  @override
  String get finrColDevice => 'الجهاز';

  @override
  String get finrColSignature => 'توقيع الجهاز';

  @override
  String get finrColEntered => 'أُدخل';

  @override
  String get finrColReceived => 'استُلم في MAXCOM';

  @override
  String get finrColCloud => 'وصل إلى السحابة';

  @override
  String get finrSigOk => 'صالح';

  @override
  String get finrNotYet => 'غير معروف بعد';

  @override
  String get finrNoDevice => 'غير معروف';

  @override
  String finrDetailReason(String reason) {
    return 'السبب: $reason';
  }

  @override
  String get finrFundsTitle => 'إعدادات صناديق التبرعات';

  @override
  String get finrFundsIntro =>
      'للمسؤول فقط. لا تُحذف صناديق التبرعات؛ تُؤرشف التي لم تعد مستخدمة.';

  @override
  String get finrFundsSection => 'صناديق التبرعات';

  @override
  String finrBalance(String amount) {
    return 'الرصيد $amount';
  }

  @override
  String finrTarget(String amount) {
    return 'الهدف $amount';
  }

  @override
  String get finrOnTv => 'شاشة التلفاز';

  @override
  String get finrRename => 'إعادة التسمية';

  @override
  String get finrArchive => 'أرشفة';

  @override
  String finrArchiveTitle(String name) {
    return 'أرشفة $name؟';
  }

  @override
  String get finrArchiveBody =>
      'يُخفى صندوق التبرعات هذا عن الاختيارات الجديدة. يبقى السجل والتقارير القديمة، ويمكن استعادة الصندوق.';

  @override
  String finrArchiveBalanceStays(String amount) {
    return 'يبقى الرصيد $amount في هذا الصندوق.';
  }

  @override
  String get finArchivedFundsTitle =>
      'الصناديق المؤرشفة (رصيدها ما زال محسوبًا)';

  @override
  String get finFundsArchivedGroup => 'الصناديق المؤرشفة';

  @override
  String get finClosedMonthLateNote =>
      'هذا الشهر مغلق. يُحفظ القيد ويُعلَّم بأنه أُضيف بعد الإغلاق. التقرير المحفوظ لا يتغير.';

  @override
  String get finKuliahComingNote =>
      'لم يُقدَّم هذا الدرس بعد. يُسجَّل الدفع بتاريخ اليوم.';

  @override
  String get finNoKuliahHelp => 'عند عدم وجود درس، يمكن كتابة اسم المستلم هنا.';

  @override
  String finrArchivedOn(String date, String balance) {
    return 'أُرشف $date، الرصيد $balance';
  }

  @override
  String get finrRestore => 'استعادة';

  @override
  String get finrAddFund => 'إضافة صندوق تبرعات';

  @override
  String get finrAddFundHelp => 'يبدأ صندوق التبرعات الجديد برصيد RM 0.00.';

  @override
  String get finrRenameFund => 'إعادة تسمية صندوق التبرعات';

  @override
  String get finrRenameFundHelp =>
      'يُطبَّق الاسم الجديد من اليوم. يبقى السجل والتقارير القديمة.';

  @override
  String get finrFundName => 'اسم صندوق التبرعات';

  @override
  String get finrFundNameInvalid => 'يجب أن يكون الاسم من 1 إلى 60 حرفًا';

  @override
  String get finrFundNameTaken => 'اسم صندوق التبرعات هذا مستخدم بالفعل';

  @override
  String get finrFundPublic => 'العرض على شاشة التلفاز';

  @override
  String get finrFundTarget => 'الهدف (اختياري)';

  @override
  String get finrAmountInvalid => 'المبلغ غير صالح. مثال: 1,356.80';

  @override
  String get finrCardSection => 'بطاقة صندوق التبرعات على شاشة التلفاز';

  @override
  String get finrCardFigure => 'الرقم المعروض';

  @override
  String get finrFigBalance => 'الرصيد الحالي';

  @override
  String get finrFigMonth => 'تحصيل هذا الشهر';

  @override
  String get finrFigLast => 'آخر قيد';

  @override
  String finrCardHighlight(int seconds) {
    String _temp0 = intl.Intl.pluralLogic(
      seconds,
      locale: localeName,
      other: 'إبراز القيد الجديد: $seconds ثانية',
      few: 'إبراز القيد الجديد: $seconds ثوانٍ',
      two: 'إبراز القيد الجديد: ثانيتان',
      one: 'إبراز القيد الجديد: ثانية واحدة',
    );
    return '$_temp0';
  }

  @override
  String get finrCardShowTarget => 'إظهار شريط الهدف';

  @override
  String get finrCardQr => 'رمز QR لـ DuitNow';

  @override
  String get finrPerihalSection => 'البنود';

  @override
  String get finrPerihalIn => 'بنود التحصيل';

  @override
  String get finrPerihalOut => 'بنود المدفوعات';

  @override
  String get finrPerihalSystemNote =>
      'البنود المعلَّمة بالقفل تخص النظام ولا يمكن تغييرها.';

  @override
  String get finrAddPerihal => 'إضافة بند';

  @override
  String get finrRenamePerihal => 'تعديل البند';

  @override
  String get finrPerihalLabel => 'اسم البند';

  @override
  String get finrPerihalNameTaken => 'اسم البند هذا مستخدم بالفعل';

  @override
  String get finrModuleSection => 'الوحدة';

  @override
  String get finrModuleTitle => 'المالية';

  @override
  String get finrModuleHelp => 'إيقافها يخفي قائمة المالية. لا تُحذف البيانات.';

  @override
  String get finrModuleOffTitle => 'إيقاف المالية؟';

  @override
  String get finrModuleOffBody =>
      'تُخفى قائمة المالية عن جميع الأدوار. تُحفظ البيانات المالية القديمة ولا تُحذف.';

  @override
  String get finrOpeningTitle => 'الرصيد الافتتاحي';

  @override
  String get finrOpeningNone => 'لم يُدخل بعد';

  @override
  String finrOpeningDone(String date, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'أُدخل $date، $n صندوق تبرعات',
      many: 'أُدخل $date، $n صندوق تبرعات',
      few: 'أُدخل $date، $n صناديق تبرعات',
      two: 'أُدخل $date، صندوقا تبرعات',
      one: 'أُدخل $date، صندوق تبرعات واحد',
    );
    return '$_temp0';
  }

  @override
  String get finrSetupTitle => 'الرصيد الافتتاحي';

  @override
  String finrSetupIntro(String date) {
    return 'أدخل رصيد كل صندوق تبرعات في $date. يُسمح بـ RM 0.00. يصبح هذا الرصيد نقطة بداية السجل المالي.';
  }

  @override
  String get finrSetupNoFunds =>
      'لا توجد صناديق تبرعات بعد. أضف صندوق تبرعات أولًا في إعدادات صناديق التبرعات.';

  @override
  String get finrSetupSave => 'حفظ الرصيد الافتتاحي';

  @override
  String get finrSetupHint =>
      'بعد الحفظ لا يمكن تغيير الرصيد الافتتاحي إلا بتصحيح.';

  @override
  String get finrSetupDoneTitle => 'تم إدخال الرصيد الافتتاحي';

  @override
  String get finrSetupDoneHelp =>
      'لتغيير رصيد واحد، استخدم التصحيح على قيد الرصيد الافتتاحي.';

  @override
  String get finrOpenFinance => 'فتح المالية';

  @override
  String get offlineSessionBanner =>
      'دون اتصال: تُستخدم البيانات المحفوظة. ستتم مزامنة التغييرات تلقائيًا.';

  @override
  String get unlockCloudWaking => 'جارٍ تشغيل سحابة MAXCOM...';

  @override
  String get unlockAutoRetrying => 'تُعاد المحاولة تلقائيًا.';

  @override
  String offlinePinWrong(int left) {
    String _temp0 = intl.Intl.pluralLogic(
      left,
      locale: localeName,
      other: 'رمز PIN خاطئ. بقيت $left محاولة.',
      many: 'رمز PIN خاطئ. بقيت $left محاولةً.',
      few: 'رمز PIN خاطئ. بقيت $left محاولات.',
      two: 'رمز PIN خاطئ. بقيت محاولتان.',
      one: 'رمز PIN خاطئ. بقيت محاولة واحدة.',
    );
    return '$_temp0';
  }

  @override
  String get themeGalleryTitle => 'قوالب العرض';

  @override
  String get themeInUse => 'قيد الاستخدام';

  @override
  String get themeActive => 'نشط';

  @override
  String get themeBuiltIn => 'مدمج في MAXCOM';

  @override
  String get themeNewBadge => 'جديد';

  @override
  String get themeGroupArab => 'العربية';

  @override
  String get themeScreenArabAyat => 'آية عربية';

  @override
  String get themeScreenArabZikir => 'ذكر عربي';

  @override
  String get themeScreenArabHadis => 'حديث عربي';

  @override
  String get themeArabLooksOff =>
      'يعرض هذا القالب الآيات والأحاديث والأذكار بالشكل العادي. تُستخدم الشاشات العربية في قالب Arabic Art والقوالب التي تتضمنها.';

  @override
  String get themeArabSection => 'الكتابة العربية';

  @override
  String get themeArFont => 'الخط العربي';

  @override
  String get themeArFontHafs => 'Uthmani Hafs';

  @override
  String get themeArFontAmiriQuran => 'Amiri Quran';

  @override
  String get themeArFontAmiri => 'Amiri';

  @override
  String get themeArFontSample => 'ٱلْحَمْدُ لِلَّهِ';

  @override
  String get themeArSize => 'حجم الخط العربي';

  @override
  String get themeArSizeSmall => 'صغير';

  @override
  String get themeArSizeBig => 'كبير';

  @override
  String get themeHarakat => 'لون التشكيل';

  @override
  String get themeHarakatFollow => 'حسب لون النص';

  @override
  String get themeHarakatOwn => 'لون خاص';

  @override
  String get themeHarakatNote =>
      'لون التشكيل يتطلب خط Amiri Quran أو Amiri. يُعرض Uthmani Hafs بلون واحد.';

  @override
  String get themeArLine => 'تباعد الأسطر';

  @override
  String get themeArLineTight => 'متقارب';

  @override
  String get themeArLineWide => 'واسع';

  @override
  String get themeTarjamah => 'الترجمة';

  @override
  String get themeTarjamahBelow => 'أسفل';

  @override
  String get themeTarjamahBeside => 'بجانب';

  @override
  String get themeTarjamahNote =>
      'تحدد الإعدادات ما إذا كانت الترجمة تُعرض. هنا موضعها فقط.';

  @override
  String themeAll(int n) {
    return 'كل القوالب ($n)';
  }

  @override
  String get themeCustomise => 'تخصيص';

  @override
  String get themeUse => 'استخدام هذا القالب';

  @override
  String themeChangedScreens(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'خُصّصت $n شاشة.',
      many: 'خُصّصت $n شاشةً.',
      few: 'خُصّصت $n شاشات.',
      two: 'خُصّصت شاشتان.',
      one: 'خُصّصت شاشة واحدة.',
    );
    return '$_temp0';
  }

  @override
  String get themeNeedsUpdate => 'حدّث MAXCOM في المصلى لتخصيص القوالب.';

  @override
  String get themeGalleryHint => 'اضغط على قالب لمعاينته واختياره.';

  @override
  String get themeChosen => 'تم تغيير القالب';

  @override
  String get themeScreenBiasa => 'عادي';

  @override
  String get themeScreenAzan => 'الأذان';

  @override
  String get themeScreenMasukWaktu => 'دخول الوقت';

  @override
  String get themeScreenIqamah => 'الإقامة';

  @override
  String get themeScreenSolat => 'الصلاة';

  @override
  String get themeScreenJumaat => 'الجمعة';

  @override
  String get themeScreenLive => 'البث المباشر';

  @override
  String get themeScreenPoster => 'الملصق';

  @override
  String get themeScreenKuliah => 'الدرس';

  @override
  String get themeScreenProgram => 'البرنامج';

  @override
  String get themeScreenHadis => 'الحديث';

  @override
  String get themeScreenZikir => 'الذكر';

  @override
  String get themeScreenPengumuman => 'الإعلانات';

  @override
  String get themeScreenTakwim => 'التقويم';

  @override
  String get themeScreenTabung => 'صندوق التبرعات';

  @override
  String get themeScreenAyat => 'الآية';

  @override
  String get themeGroupPrayer => 'مواقيت الصلاة';

  @override
  String get themeGroupContent => 'المحتوى';

  @override
  String get themeBg => 'الخلفية';

  @override
  String get themeFollowTheme => 'حسب القالب';

  @override
  String get themeOwnPicture => 'صورة خاصة';

  @override
  String get themeChange => 'تغيير';

  @override
  String get themeFit => 'عرض الصورة';

  @override
  String get themeFitFull => 'كامل';

  @override
  String get themeFitStretch => 'تمديد';

  @override
  String get themeFitMedium => 'متوسط';

  @override
  String get themeFitSmall => 'صغير';

  @override
  String get themePos => 'موضع الصورة';

  @override
  String get themeLeft => 'يسار';

  @override
  String get themeCentre => 'وسط';

  @override
  String get themeRight => 'يمين';

  @override
  String get themeShade => 'عتمة الطبقة';

  @override
  String get themeShadeNote =>
      'يبقى النص واضحًا: يُقاس لون النص تلقائيًا من الصورة.';

  @override
  String get themeAccent => 'اللون الرئيسي';

  @override
  String get themeAccentTheme => '(القالب)';

  @override
  String get themeAccentOther => 'لون آخر';

  @override
  String get themeText => 'لون النص';

  @override
  String get themeTextAuto => 'تلقائي';

  @override
  String get themeTextPick => 'اختر لونًا';

  @override
  String get themeFont => 'الخط';

  @override
  String get themeSize => 'حجم النص';

  @override
  String get themeSizeNote =>
      'مقياس فوق الحجم الأساسي؛ يُختار الحجم الأساسي للحديث والآية في الإعدادات. S هو الحجم الحالي، ولا يوجد حجم أصغر ليكون واضحًا من مسافة 3 أمتار.';

  @override
  String get themeBgNote =>
      'حسب القالب: تُستخدم صورة الخلفية في الإعدادات (أو صورة القالب المرفوعة).';

  @override
  String get themeAlign => 'محاذاة المحتوى';

  @override
  String get themeGoldOutline => 'حدّ ذهبي على العنوان';

  @override
  String get themeGoldOn => 'مفعّل';

  @override
  String get themeGoldOff => 'معطّل';

  @override
  String get themeChangedBadge => 'معدَّل';

  @override
  String get themeReset => 'إعادة التعيين';

  @override
  String get themeApplyAll => 'تطبيق على جميع الشاشات';

  @override
  String themeEditTitle(String title) {
    return 'تخصيص: $title';
  }

  @override
  String themeEditScreen(String name) {
    return 'شاشة $name';
  }

  @override
  String get themeLivePreview => 'معاينة مباشرة';

  @override
  String themeApplyAllConfirm(String title) {
    return 'تطبيق شكل هذه الشاشة على جميع شاشات القالب $title؟';
  }

  @override
  String themeApplyAllReplaces(String title, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other:
          'تطبيق شكل هذه الشاشة على جميع شاشات القالب $title؟ ستُحذف اختيارات $n شاشة أخرى وتُستبدل بقيم هذه الشاشة.',
      many:
          'تطبيق شكل هذه الشاشة على جميع شاشات القالب $title؟ ستُحذف اختيارات $n شاشةً أخرى وتُستبدل بقيم هذه الشاشة.',
      few:
          'تطبيق شكل هذه الشاشة على جميع شاشات القالب $title؟ ستُحذف اختيارات $n شاشات أخرى وتُستبدل بقيم هذه الشاشة.',
      two:
          'تطبيق شكل هذه الشاشة على جميع شاشات القالب $title؟ ستُحذف اختيارات شاشتين أخريين وتُستبدل بقيم هذه الشاشة.',
      one:
          'تطبيق شكل هذه الشاشة على جميع شاشات القالب $title؟ ستُحذف اختيارات شاشة أخرى واحدة وتُستبدل بقيم هذه الشاشة.',
    );
    return '$_temp0';
  }

  @override
  String get themeResetScreen => 'إعادة تعيين هذه الشاشة';

  @override
  String themeResetScreenConfirm(String screen) {
    return 'العودة إلى شكل القالب لشاشة $screen؟';
  }

  @override
  String get themeResetAll => 'إعادة تعيين جميع الشاشات';

  @override
  String get themeFreshFailed =>
      'تعذّر تحميل أحدث القيم. لم يُحفظ شيء. أعد المحاولة.';

  @override
  String themeResetConfirm(String title) {
    return 'العودة إلى الشكل الأصلي للقالب $title؟';
  }

  @override
  String get themeDiscardTitle => 'تجاهل التغييرات غير المحفوظة؟';

  @override
  String get themeDiscard => 'تجاهل';

  @override
  String get themeKeepEditing => 'متابعة التعديل';

  @override
  String get themeSaved => 'تم حفظ نمط القالب';

  @override
  String get themePickPicture => 'اختيار صورة';

  @override
  String get themeCustomColour => 'لون خاص (#rrggbb)';

  @override
  String get themeUploadTitle => 'رفع قالب';

  @override
  String themeUploadStep(int n) {
    return 'الخطوة $n من 3';
  }

  @override
  String get themeUploadPickTitle => 'اختر ملف القالب';

  @override
  String get themeUploadPickHint => 'ملف .maxtheme، بحد أقصى 15 MB.';

  @override
  String get themeUploadPickButton => 'اختيار ملف';

  @override
  String get themeUploadChecksNote =>
      'سيفحص MAXCOM في المصلى هذا الملف: الحجم والمحتوى ونمط CSS والإصدار. لا يُثبَّت شيء قبل أن تضغط تثبيت.';

  @override
  String get themeUploadCancel => 'إلغاء';

  @override
  String get themeUploadCheck => 'فحص الملف';

  @override
  String get themeUploadChecking => 'جارٍ فحص الملف...';

  @override
  String get themeUploadValid => 'القالب صالح وجاهز للتثبيت';

  @override
  String get themeUploadNoProblems => 'لم تُكتشف مشكلات.';

  @override
  String themeUploadPreview(String screen) {
    return 'معاينة: $screen';
  }

  @override
  String get themeUploadName => 'الاسم';

  @override
  String get themeUploadVersion => 'الإصدار';

  @override
  String themeUploadVersionNew(int n) {
    return '$n (قالب جديد)';
  }

  @override
  String themeUploadVersionUpdate(int n, int m) {
    return '$n (تحديث من الإصدار $m)';
  }

  @override
  String get themeUploadBase => 'مبني على';

  @override
  String get themeUploadContract => 'العقد';

  @override
  String get themeUploadContent => 'المحتوى';

  @override
  String themeUploadContentValue(int n, String size) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n ملف، $size',
      many: '$n ملفًا، $size',
      few: '$n ملفات، $size',
      two: 'ملفان، $size',
      one: 'ملف واحد، $size',
    );
    return '$_temp0';
  }

  @override
  String get themeUploadOwnScreens => 'شاشات بنمط خاص';

  @override
  String get themeUploadInstall => 'تثبيت';

  @override
  String get themeUploadInstallAnyway => 'التثبيت رغم ذلك';

  @override
  String themeUploadWarnTitle(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'يمكن تثبيته، مع $n تحذير',
      many: 'يمكن تثبيته، مع $n تحذيرًا',
      few: 'يمكن تثبيته، مع $n تحذيرات',
      two: 'يمكن تثبيته، مع تحذيرين',
      one: 'يمكن تثبيته، مع تحذير واحد',
    );
    return '$_temp0';
  }

  @override
  String get themeUploadClose => 'إغلاق';

  @override
  String themeUploadInstalled(String title) {
    return 'تم تثبيت $title';
  }

  @override
  String themeUploadInstalledNote(String current) {
    return 'أصبح القالب الآن في المعرض. ما زال التلفاز يستخدم $current حتى تختار هذا القالب.';
  }

  @override
  String get themeUploadSavedNote =>
      'محفوظ في MAXCOM بالمصلى ومزامَن مع السحابة.';

  @override
  String get themeUploadBack => 'العودة إلى المعرض';

  @override
  String get themeUploadUseNow => 'استخدام الآن';

  @override
  String get themeUploadTooBig => 'الملف أكبر من 15 MB.';

  @override
  String get themeUploadWrongType => 'اختر ملفًا ينتهي بـ .maxtheme.';

  @override
  String get themeUploadUnreadable => 'تعذّرت قراءة الملف.';

  @override
  String get themeUploadExpired => 'انتهت صلاحية الفحص. افحص الملف مرة أخرى.';

  @override
  String themeUploadedBadge(int n) {
    return 'مرفوع، الإصدار $n';
  }

  @override
  String get themeInvalidBadge => 'قالب غير صالح';

  @override
  String get themeInvalidNote =>
      'يستخدم التلفاز القالب الأساسي لأن هذا القالب يخفي الساعة أو مواقيت الصلاة أو الشعار. صحّح ملف القالب وارفع إصدارًا جديدًا.';

  @override
  String get themeNotReady => 'لا يمكن استخدامه بعد';

  @override
  String get themeNotReadyNote =>
      'لا يمكن استخدام هذا القالب بعد: يوجد MAXCOM في المصلى يجب تحديثه أولًا.';

  @override
  String get themeCannotConfirm =>
      'تعذّر التحقق من جميع أجهزة MAXCOM في المصلى الآن. أعد المحاولة عند عودة اتصال السحابة.';

  @override
  String get themeDownloadTitle => 'تنزيل القالب';

  @override
  String get themeDownloadLine =>
      'ملف واحد للتعديل خارج MAXCOM أو للمشاركة مع مصليات أخرى.';

  @override
  String get themeFileName => 'اسم الملف';

  @override
  String get themeBake => 'تضمين تخصيصاتي';

  @override
  String themeBakeNote(int n, int m) {
    return 'سينتج الملف الشكل نفسه الظاهر الآن على تلفاز المصلى (الشاشات المعدّلة: $n، وصور الخلفية: $m).';
  }

  @override
  String get themeDownloadButton => 'تنزيل';

  @override
  String get themeShare => 'مشاركة';

  @override
  String get themeNameBad =>
      'الاسم غير صالح. استخدم أحرفًا صغيرة وأرقامًا وشرطة (بحد أقصى 32 حرفًا).';

  @override
  String get themeDownloaded => 'تم حفظ ملف القالب';

  @override
  String get themeDownloadFailed => 'تعذّر تجهيز ملف القالب.';

  @override
  String get themeDelete => 'حذف القالب';

  @override
  String themeDeleteConfirm(String title) {
    return 'حذف القالب $title؟ تُحفظ تخصيصاتك لهذا القالب.';
  }

  @override
  String get themeDeleteInUse =>
      'هذا القالب قيد الاستخدام. اختر قالبًا آخر أولًا.';

  @override
  String get themeDeleteBuiltIn => 'لا يمكن حذف قوالب MAXCOM المدمجة.';

  @override
  String get themeDeleted => 'تم حذف القالب';

  @override
  String get valRequired => 'مطلوب';

  @override
  String valTooLong(int max) {
    return 'طويل جدًا (الحد الأقصى للأحرف: $max)';
  }

  @override
  String get valNoSpaces => 'يجب ألا يحتوي على مسافات أو رموز تحكم';

  @override
  String get valWebAddress => 'يجب أن يكون عنوان ويب صالحًا';

  @override
  String get valStartHttps => 'يجب أن يبدأ بـ https://';

  @override
  String get valNoUserInfo => 'يجب ألا يحتوي على اسم مستخدم أو كلمة مرور';

  @override
  String get valNoFragment => 'يجب ألا يحتوي على جزء #';

  @override
  String get valPublicAddress =>
      'يجب أن يكون عنوان إنترنت عامًا (وليس محليًا أو خاصًا)';

  @override
  String valRectShape(String shape) {
    return 'يجب أن يكون كائنًا $shape';
  }

  @override
  String get valUnknownField => 'حقل غير معروف';

  @override
  String get valRectNumbers => 'يجب أن تكون x و y و w و h أرقامًا';

  @override
  String get valCropInside => 'يجب أن يقع إطار القص داخل الصورة';

  @override
  String get valImageIdBad => 'معرّف الصورة غير صالح';

  @override
  String get valSquareLogoOnly => 'الإطار المربع للشعار فقط';

  @override
  String get valBgChoice => 'يجب أن تكون الخلفية keep أو remove أو card';

  @override
  String get valRotateChoice => 'يجب أن يكون الدوران 0 أو 90 أو 180 أو 270';

  @override
  String get valBool => 'يجب أن يكون مفعّلًا أو معطّلًا';

  @override
  String valOneOf(String list) {
    return 'يجب أن يكون واحدًا من: $list';
  }

  @override
  String valWholeNumber(int min, int max) {
    return 'يجب أن يكون عددًا صحيحًا من $min إلى $max';
  }

  @override
  String get valMustText => 'يجب أن يكون نصًا';

  @override
  String valMustWhat(String what) {
    return 'يجب أن يكون $what';
  }

  @override
  String get valWhatPlain => 'نصًا عاديًا';

  @override
  String get valWhatPlainNoHtml => 'نصًا عاديًا بدون رموز HTML';

  @override
  String get valWhatPhone => 'رقم هاتف مثل 012-345 6789';

  @override
  String get valWhatEmail => 'عنوان بريد إلكتروني مثل name@example.my';

  @override
  String get valWhatHttps => 'عنوان https://';

  @override
  String get valWhatWebsite =>
      'عنوان موقع عام يبدأ بـ https:// وخالٍ من الرموز _ * ~';

  @override
  String get websiteHint =>
      'مثال: https://www.contoh.my/siaran-langsung. اتركه فارغًا إن لم يوجد.';

  @override
  String get websiteHelper => 'يُرسل مع رابط يوتيوب في إشعار البث المباشر.';

  @override
  String get valWhatValid => 'صالحًا';

  @override
  String valDecimal(int min, int max) {
    return 'يجب أن يكون رقمًا من $min إلى $max بحد أقصى 4 منازل عشرية، أو فارغًا';
  }

  @override
  String get valColourHex => 'اكتب # متبوعًا بـ 6 رموز، مثال #F6E7B8';

  @override
  String get valAudioFile => 'يجب أن يكون ملفًا صوتيًا صالحًا';

  @override
  String get valTimeValid => 'يجب أن يكون وقتًا صالحًا';

  @override
  String get valTextOrEmpty => 'يجب أن يكون نصًا أو فارغًا';

  @override
  String get valTextList => 'يجب أن يكون قائمة نصوص';

  @override
  String valItemMax(int max) {
    return 'يجب ألا يزيد عدد أحرف العنصر على $max';
  }

  @override
  String get valSourceOrder => 'يجب ذكر official وcalc وfile مرة واحدة فقط';

  @override
  String valMaxImages(int max) {
    return 'الحد الأقصى للصور: $max';
  }

  @override
  String get valImageNames =>
      'يجب أن تكون الصور اسمًا موجودًا (a-z و 0-9 و -) أو /uploads/<اسم الملف>';

  @override
  String get valUnsupported => 'هذا الإعداد غير مدعوم';

  @override
  String get valMustObject => 'يجب أن يكون كائنًا';

  @override
  String get valUnknownSetting => 'إعداد غير معروف';

  @override
  String valSurahAyat(String name, int ayat) {
    return 'عدد آيات $name: $ayat';
  }

  @override
  String get valAyatOrder =>
      'يجب أن تكون آية البداية قبل آية النهاية أو مساوية لها';

  @override
  String get valAyatMax => 'الحد الأقصى 3 آيات في كل عرض';

  @override
  String get valUnknownFeature => 'ميزة غير معروفة';

  @override
  String get valSettingsObject => 'يجب أن تكون الإعدادات كائنًا';

  @override
  String valAlwaysOn(String name) {
    return '$name مفعّلة دائمًا ولا يمكن إيقافها';
  }

  @override
  String get valFromBeforeTo => 'يجب أن يكون تاريخ البدء قبل تاريخ الانتهاء';

  @override
  String get valDate => 'يجب أن يكون تاريخًا صالحًا';

  @override
  String get valTimeHm => 'يجب أن يكون وقتًا صالحًا (HH:MM)';

  @override
  String get valDateTime => 'يجب أن يكون تاريخًا ووقتًا صالحين';

  @override
  String get valPickDays => 'اختر يومًا واحدًا على الأقل';

  @override
  String get valPickTz => 'اختر المنطقة الزمنية من القائمة';

  @override
  String get valUnknownKind => 'نوع محتوى غير معروف';

  @override
  String get valItemObject => 'يجب أن يكون العنصر كائنًا';

  @override
  String get valImageBad => 'صورة غير صالحة';

  @override
  String get valFitBad => 'عرض الصورة غير صالح';

  @override
  String get valChoiceBad => 'خيار غير صالح';

  @override
  String get valColourLike => 'يجب أن يكون اللون مثل #12AB34';

  @override
  String get valFontBad => 'خط غير صالح';

  @override
  String get valSizeChoice => 'يجب أن يكون الحجم S أو M أو L أو XL';

  @override
  String get valValueUnknown => 'قيمة غير معروفة';

  @override
  String get kindHintSeries => 'رمز السلسلة للدروس المتتابعة (اختياري)';

  @override
  String get kindHintPhone => 'لأعضاء اللجنة فقط، ولا يظهر على التلفاز';

  @override
  String get kindDescPengumuman => 'إعلانات للمصلّين لفترة محددة.';

  @override
  String get kindDescHadis => 'أحاديث مختارة لبطاقة الحديث على التلفاز.';

  @override
  String get errorRequestFailed => 'فشل الطلب';

  @override
  String get errorFeatureNotFound => 'الميزة غير موجودة';

  @override
  String get tvLangNeedsUpdate => 'حدّث MAX Kiosk Server لاستخدام هذا الخيار';

  @override
  String get prayerErrNotFound => 'غير موجود';

  @override
  String get prayerErrRateLimited =>
      'عمليات بحث كثيرة جدًا. أعد المحاولة بعد قليل';

  @override
  String get prayerErrOffline =>
      'يحتاج البحث عن الموقع إلى اتصال MAXCOM بالإنترنت';

  @override
  String get prayerErrUpstream =>
      'مصدر مواقيت الصلاة لا يستجيب. أعد المحاولة لاحقًا';

  @override
  String get prayerErrZonesUpstream =>
      'تعذّر تنزيل قائمة المناطق الآن. أعد المحاولة لاحقًا';

  @override
  String get prayerErrConflict => 'لم يعد بالإمكان تنفيذ هذا الإجراء';

  @override
  String get prayerErrTooLarge => 'الملف كبير جدًا. اختر ملفًا أصغر';

  @override
  String get prayerErrBadType => 'نوع الملف غير مدعوم';

  @override
  String get prayerErrUnavailable => 'الخدمة غير متاحة حاليًا';

  @override
  String get prayerErrInvalidData => 'بيانات غير صالحة';

  @override
  String get liveSignInFailed =>
      'لم ينجح تسجيل الدخول إلى YouTube. أعد المحاولة.';

  @override
  String get liveStartFailed => 'تعذّر بدء البث';

  @override
  String get liveOtherDevice => 'جهاز آخر';

  @override
  String get liveRateText =>
      'محاولات كثيرة جدًا لبدء البث. أعد المحاولة بعد قليل.';

  @override
  String liveRateUntil(String time) {
    return 'بدأ البث مرات كثيرة جدًا. أعد المحاولة الساعة $time.';
  }

  @override
  String get liveWarnYoutubeNotSignedIn =>
      'لم يُسجَّل الدخول إلى YouTube في MAXCOM. البث إلى تلفاز المصلى يعمل.';

  @override
  String get liveWarnYoutubeOff => 'أوقف المسؤول YouTube';

  @override
  String get liveWarnYoutubeQuota => 'انتهت حصة YouTube لهذا اليوم.';

  @override
  String get liveWarnYoutubeReauth => 'يجب تجديد تسجيل الدخول إلى YouTube.';

  @override
  String get liveWarnYoutubeForbidden => 'رفض YouTube الطلب.';

  @override
  String get liveWarnCloudUnreachable => '⁨YouTube⁩: تعذّر الاتصال بالسحابة';

  @override
  String liveCamUnreachable(String name) {
    return '$name، غير متاحة';
  }

  @override
  String liveCamReady(String name) {
    return '$name، جاهزة';
  }

  @override
  String liveExtBoxPullNote(String camera) {
    return 'على iPad، يسحب MAXCOM الصورة والصوت من $camera ويرسل معاينة إلى هذا الجهاز. يصل البث المدمج في MAXCOM إلى تلفاز المصلى وYouTube متأخرًا ثانية إلى ثانيتين.';
  }

  @override
  String get liveExtControllerOnly =>
      'صوت الكاميرا فقط. يتحكم هذا الجهاز في البث ويعرض المعاينة؛ ولا يرسل أي صوت.';

  @override
  String get liveExtScreenLock =>
      'ضع الجهاز قرب المحاضر وأبقِ الشاشة مفتوحة. قفل الشاشة يوقف الميكروفون.';

  @override
  String get liveExtRecordingFallback =>
      'لا يُنشأ تسجيل عندما يتحكم iPad في الكاميرا الخارجية. نسخة من البث موجودة على YouTube.';

  @override
  String get liveExtSourceName => 'ميكروفون iPad';

  @override
  String liveExtMicLostCamera(String source) {
    return 'انقطع $source. يستمر البث بصوت الكاميرا.';
  }

  @override
  String liveExtMicLostSilent(String source) {
    return 'انقطع $source. يستمر البث بدون صوت.';
  }

  @override
  String get liveExtMicLostHint =>
      'يعاد توصيل الميكروفون تلقائيًا ويعود البث إلى صوته. أبقِ شاشة iPad مفتوحة.';

  @override
  String get liveExtMicRefused =>
      'تعذّر فتح ميكروفون iPad. يستمر البث بصوت الكاميرا.';

  @override
  String get liveExtMicRefusedSilent =>
      'تعذّر فتح ميكروفون iPad وليس في الكاميرا صوت. يستمر البث بدون صوت.';

  @override
  String get liveExtChipRealign => 'يُضبط التوقيت عند العودة';

  @override
  String get liveExtChipOnStart => 'يُضبط التوقيت عند بدء البث';

  @override
  String get liveExtChipAligned => 'متوافق';

  @override
  String get liveExtChipNotAligned => 'غير متوافق بعد';

  @override
  String get liveExtChipManual => 'إزاحة توقيت الصوت';

  @override
  String get liveExtChipAligning => 'جارٍ ضبط التوقيت';

  @override
  String liveExtAlignFailedCamera(String source) {
    return 'لم ينجح الضبط التلقائي بعد، لذلك قد لا يتوافق صوت $source مع الصورة. تأكد من وجود صوت داخل المصلى وأن الكاميرا تسمعه.';
  }

  @override
  String get liveExtAlignFailedSilent =>
      'لم ينجح الضبط التلقائي بعد. قد لا يتوافق الصوت مع الصورة.';

  @override
  String liveExtUseMicOnly(String source) {
    return 'استخدم $source فقط';
  }

  @override
  String liveExtCameraNoAudioMic(String source) {
    return 'هذه الكاميرا بلا صوت. يُستخدم $source وحده، فلا صوت يحتاج إلى مطابقة الصورة.';
  }

  @override
  String get liveExtCameraNoAudioAlone =>
      'هذه الكاميرا بلا صوت. اختر ميكروفونًا من القائمة، وإلا فلن يكون للبث صوت.';

  @override
  String get liveExtAllMuted => 'جميع مصادر الصوت مكتومة. لا يوجد صوت في البث.';

  @override
  String get liveExtPreviewRetry => 'انقطعت المعاينة. جارٍ إعادة الاتصال...';

  @override
  String get liveOnlyEnrol => 'تسجيل جهاز جديد';

  @override
  String get liveOnlyRevoke => 'حذف جهاز';

  @override
  String get liveOnlyRevokeWhy => 'يجب أن يرى المسؤول أن الجهاز حُذف';

  @override
  String get liveOnlyAddUser => 'إضافة مستخدم';

  @override
  String get liveOnlyResetPin => 'إعادة تعيين رمز PIN';

  @override
  String get liveOnlyAppLock => 'قفل التطبيق';

  @override
  String get liveOnlyPairDisplay => 'الموافقة على اقتران شاشة';

  @override
  String get liveOnlyYoutubeSign => 'تسجيل الدخول إلى YouTube والخروج منه';

  @override
  String get liveOnlyLive => 'البث المباشر';

  @override
  String get liveOnlyPrayerOps => 'استيراد مواقيت الصلاة وتصحيحها والبحث عنها';

  @override
  String get liveOnlyPrayerData => 'بيانات مواقيت الصلاة';

  @override
  String get liveOnlyIslamic => 'المحتوى الإسلامي';

  @override
  String get liveOnlyAnalyse => 'تحليل الصورة';

  @override
  String get liveOnlyUploadRecording => 'رفع تسجيل إلى YouTube';

  @override
  String get liveOnlySyncNow => 'المزامنة الآن';

  @override
  String get liveOnlyChangePin => 'تغيير رمز PIN';

  @override
  String get liveOnlyReportPdf => 'تنزيل ملف PDF للتقرير';

  @override
  String get liveOnlyCountPhoto => 'عرض صورة ورقة العدّ';

  @override
  String get liveOnlyReportShared => 'تسجيل مشاركة التقرير';

  @override
  String get liveOnlyFinanceAudit => 'سجل التدقيق المالي';

  @override
  String get hadisGradeNoteSahih => 'أعلى درجة';

  @override
  String get hadisGradeNoteHasan => 'مقبول للاحتجاج به';

  @override
  String get hadisGradeNoteHasanLi => 'حسن بسبب تقوية روايات أخرى';

  @override
  String get hadisGradeNoteDhaif => 'ضعيف؛ لا يُعرض';

  @override
  String get hadisGradeNoteMaudhu => 'لا يُعرض أبدًا';

  @override
  String get valWhatThemeName =>
      'اسم قالب (a-z و 0-9 وشرطة، بحد أقصى 32 حرفًا)';

  @override
  String get valWhatReciter => 'اسم مجلد القارئ';

  @override
  String get valWhatCountry => 'رمز دولة من حرفين مثل MY';

  @override
  String get valWhatTimezone => 'منطقة زمنية مثل Asia/Kuala_Lumpur';

  @override
  String get valWhatZone => 'رمز منطقة مثل SGR01';

  @override
  String get valWhatImageOrEmpty => 'معرّف صورة أو فارغًا';

  @override
  String get valWhatFundOrEmpty => 'معرّف صندوق أو فارغًا';

  @override
  String get valWhatDateOrEmpty => 'تاريخًا بصيغة YYYY-MM-DD أو فارغًا';

  @override
  String get kindDescPenceramah => 'الأساتذة والأستاذات الذين يلقون الدروس.';

  @override
  String get kindDescKitab => 'الكتب التي تُقرأ في الدروس.';

  @override
  String get kindDescKuliah => 'جدول الدروس المعروض على التلفاز.';

  @override
  String get kindDescTicker => 'عبارات قصيرة تتحرك أسفل الشاشة.';

  @override
  String get kindDescPoster => 'صور بملء الشاشة تتناوب على التلفاز.';

  @override
  String get kindDescProgramKhas => 'فعاليات وبرامج قادمة.';

  @override
  String get kindDescTakwim => 'تواريخ مهمة في تقويم المصلى.';

  @override
  String get kindDescWorldTime => 'ساعات مدن أخرى تُعرض على التلفاز.';

  @override
  String get kindDescPetugas => 'الإمام والمؤذن وأعضاء اللجنة المناوبون.';

  @override
  String get kindDescTugasan => 'من المناوب في أي يوم.';

  @override
  String get kindDescZikir => 'أذكار بعد الصلاة بترتيب القراءة.';

  @override
  String get kindDescTilawahSlot => 'تلاوة قرآنية تُشغَّل قبل وقت الصلاة.';

  @override
  String get hadisGradeNoteSahihLi => 'صحيح بسبب تقوية روايات أخرى';

  @override
  String get trustRootMissing => 'شهادة الجذر مفقودة. سجّل من جديد';

  @override
  String get trustRootInvalid => 'شهادة الجذر غير صالحة';

  @override
  String get trustRootMismatch => 'شهادة الجذر غير مطابقة';

  @override
  String get trustCloudFailed => 'فشل الاتصال الآمن بسحابة MAXCOM.';

  @override
  String get trustBadQr => 'رمز QR للتسجيل غير صالح';

  @override
  String get trustRootFetch => 'تعذّر جلب شهادة الجذر من MAXCOM';

  @override
  String get trustNoHttps => 'لا توجد شهادة HTTPS لهذا MAXCOM بعد';

  @override
  String get imageNotReadable =>
      'هذا الملف ليس صورة يمكن قراءتها. اختر ملف JPEG أو PNG أو WebP.';

  @override
  String get errcWrongPin => 'رمز PIN غير صحيح';

  @override
  String errcLocked(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: 'قُفل رمز PIN. أعد المحاولة بعد $minutes دقيقة.',
      few: 'قُفل رمز PIN. أعد المحاولة بعد $minutes دقائق.',
      two: 'قُفل رمز PIN. أعد المحاولة بعد دقيقتين.',
      one: 'قُفل رمز PIN. أعد المحاولة بعد دقيقة واحدة.',
    );
    return '$_temp0';
  }

  @override
  String get errcUnlockFailed => 'لم ينجح فتح القفل. أعد المحاولة.';

  @override
  String get errcPinPolicy =>
      'يجب أن يتكون رمز PIN من 6 أرقام وألا يكون سهل التخمين';

  @override
  String get errcPinExists => 'عُيّن رمز PIN لهذا المستخدم مسبقًا';

  @override
  String get errcPinRequired => 'رمز PIN مطلوب';

  @override
  String get errcPinMissing => 'لم يُعيَّن رمز PIN بعد';

  @override
  String get errcAppLockOff => 'قفل التطبيق غير مفعّل';

  @override
  String get errcSuspended => 'هذا المصلى موقوف مؤقتًا';

  @override
  String get errcBadEnrolCode => 'رمز التسجيل غير صالح أو تم استخدامه';

  @override
  String get errcOpsAppRequired => 'استخدم تطبيق MAXCOM Ops لهذا الحساب';

  @override
  String get errcOpsCliOnly => 'يتم هذا التسجيل عبر سحابة MAXCOM فقط';

  @override
  String get errcNotOpsUser => 'ليس لهذا المستخدم دور في MAXCOM Ops';

  @override
  String get errcOpsDeviceLimit => 'بلغ هذا المستخدم حد التسجيل في MAXCOM Ops';

  @override
  String get errcNotOpsDevice => 'هذا الجهاز ليس لـ MAXCOM Ops';

  @override
  String get errcBadRequest => 'الطلب غير صالح';

  @override
  String get errcBadName => 'الاسم غير صالح';

  @override
  String get errcBadRoles => 'الأدوار غير صالحة';

  @override
  String get errcBadTtl => 'مدة صلاحية الرمز غير صالحة';

  @override
  String get errcBadDevice => 'الجهاز غير صالح';

  @override
  String get errcBadChoice => 'الاختيار غير صالح';

  @override
  String get errcUserNotFound => 'المستخدم غير موجود';

  @override
  String get errcDeviceNotFound => 'الجهاز غير موجود';

  @override
  String get errcNotFound => 'غير موجود';

  @override
  String get errcPairGone => 'انتهى اقتران هذه الشاشة أو تم استخدامه';

  @override
  String get errcBadPairCode => 'رمز الاقتران غير صحيح';

  @override
  String get errcKuliahNotFound => 'الدرس غير موجود';

  @override
  String get errcUploadNotFound => 'الرفع غير موجود';

  @override
  String get errcLastAdmin => 'يجب أن يبقى مسؤول واحد نشط على الأقل';

  @override
  String get errcLastSuperadmin =>
      'يجب أن يبقى مسؤول MAXCOM واحد نشط على الأقل';

  @override
  String get errcLastAdminDevice => 'سجّل جهاز مسؤول آخر أولًا';

  @override
  String get errcRefMismatch =>
      'معرّف المستخدم غير مطابق. افتح صفحة المستخدم مرة أخرى وأعد المحاولة';

  @override
  String get errcOwnAccount => 'لا يمكنك حذف حسابك';

  @override
  String get errcPhoneRequired => 'رقم الهاتف مطلوب';

  @override
  String get errcBadPhone => 'رقم الهاتف غير صالح';

  @override
  String get errcPhoneTaken => 'يستخدم مستخدم آخر رقم الهاتف هذا بالفعل';

  @override
  String get errcSuperadminCliOnly =>
      'يمكن إدارة هذا الدور عبر CLI الخاص بـ MAXCOM فقط';

  @override
  String get errcSuperadminCloudOnly => 'أدر مسؤولي MAXCOM عبر سحابة MAXCOM';

  @override
  String get errcSuperadminExists => 'يوجد مسؤول MAXCOM بالفعل';

  @override
  String get errcBoxOnly =>
      'يجب إنشاء رمز الجهاز في المصلى. استخدم هاتف مسؤول المصلى على شبكة Wi-Fi الخاصة بالمصلى.';

  @override
  String get errcNotEmpty => 'لا تزال في هذا المصلى بيانات ولا يمكن حذفه';

  @override
  String get errcModuleOff => 'هذه الوحدة غير مفعّلة';

  @override
  String get errcLiveBusy =>
      'هناك بث مباشر قيد التشغيل. أعد المحاولة بعد انتهائه.';

  @override
  String get errcControlUnsupported =>
      'لا يمكن التحكم بهذه الكاميرا من MAXCOM، لذا لا يمكن تفعيل التحكم.';

  @override
  String get errcCameraActionNotSupported => 'هذه الكاميرا لا تدعم هذا الأمر.';

  @override
  String get errcNoCamera => 'لم تُحفظ أي كاميرا بعد.';

  @override
  String get errcBadAddress => 'عنوان الكاميرا غير صالح';

  @override
  String get errcUnknownVideo => 'هذا الفيديو ليس من بثوث هذا المصلى';

  @override
  String get ra4StopNotYet => 'لم يتوقف البث بعد. أعد المحاولة.';

  @override
  String get ra4StopRetry => 'إعادة المحاولة';

  @override
  String get ra4EndedByBox => 'أنهى MAXCOM البث.';

  @override
  String get ra4StillLive => 'البث ما زال مستمرًا. افتح البث المباشر لإيقافه.';

  @override
  String get ra4CameraName => 'كاميرا خارجية';

  @override
  String get ra4CameraStoppedByIpad =>
      'أوقف iPad الكاميرا. افتح هذه الشاشة مرة أخرى.';

  @override
  String get ra4CamNotRtsp => 'يجب أن يبدأ العنوان بـ rtsp://';

  @override
  String get ra4CamNotIpv4 =>
      'استخدم عنوان IPv4 للكاميرا في شبكة المصلى (مثل 10.168.1.20) وليس اسمًا.';

  @override
  String get ra4CamNotPrivate =>
      'يجب أن يكون العنوان ضمن شبكة خاصة (10.x.x.x أو 172.16 إلى 172.31 أو 10.168.x.x).';

  @override
  String get ra4CamIsBox => 'هذا عنوان MAXCOM نفسه. أدخل عنوان الكاميرا.';

  @override
  String get ra4CamBadPort => 'يجب أن يكون المنفذ رقمًا من 1 إلى 65535.';

  @override
  String get ra4CamBadLogin =>
      'يحتوي اسم المستخدم أو كلمة المرور في العنوان على حرف يجب ترميزه (اكتب @ هكذا %40).';

  @override
  String get ra4CamBadPath =>
      'يحتوي مسار العنوان على حرف غير مسموح به (مسافة أو علامة اقتباس أو #).';

  @override
  String get ra4CamTooLong => 'العنوان طويل جدًا (400 حرف على الأكثر).';

  @override
  String get errcUnusable => 'لا يمكن استخدام مدخل الصوت هذا';

  @override
  String get errcCameraError => 'تعذّرت معالجة الكاميرا';

  @override
  String get errcCameraNotConfigured => 'لم يتم إعداد كاميرا بعد';

  @override
  String get errcUnavailable => 'الخدمة غير متاحة الآن. أعد المحاولة لاحقًا.';

  @override
  String get errcBadClaim => 'تسجيل MAXCOM غير صالح';

  @override
  String get errcWorkerUnreachable =>
      'لا يستطيع MAXCOM التحقق من التسجيل الآن. أعد المحاولة.';

  @override
  String get errcClaimPending => 'بانتظار موافقة MAXCOM';

  @override
  String get errcBoxRevoked => 'تم إلغاء MAXCOM هذا من السحابة';

  @override
  String get errcYoutubeQuota =>
      'تم بلوغ الحد اليومي لـ YouTube. أعد المحاولة غدًا.';

  @override
  String get errcYoutubeReauthorise => 'يجب تسجيل الدخول إلى YouTube من جديد';

  @override
  String get errcYoutubeNotConfigured => 'لم يتم إعداد YouTube';

  @override
  String get errcYoutubeForbidden => 'رفض YouTube هذا الإجراء';

  @override
  String get errcYoutubeNotFound => 'فيديو YouTube غير موجود';

  @override
  String get errcYoutubeNetwork => 'تعذّر الاتصال بـ YouTube. أعد المحاولة.';

  @override
  String get errcYoutubeAtBox =>
      'يتم تسجيل الدخول إلى YouTube الآن على MAXCOM في المصلى. حدّث التطبيق وحاول عبر شبكة Wi-Fi الخاصة بالمصلى.';

  @override
  String get errcCatchupOff => 'رفع التسجيلات إلى YouTube غير مفعّل';

  @override
  String get errcVideoMismatch => 'الفيديو لا يطابق هذا الرفع';

  @override
  String get errcUploadExpired => 'انتهت صلاحية هذا الرفع';

  @override
  String get errcTooManyUploads => 'عمليات رفع كثيرة قيد التشغيل';

  @override
  String get errcUnknownLiveVideo => 'هذا البث المباشر غير معروف';

  @override
  String get errcThemeGone => 'انتهت صلاحية الفحص. افحص الملف مرة أخرى.';

  @override
  String get errcThemeInUse =>
      'هذا القالب قيد الاستخدام. اختر قالبًا آخر أولًا.';

  @override
  String get errcThemeBuiltIn => 'لا يمكن حذف قوالب MAXCOM المدمجة';

  @override
  String get errcImportLimitDay =>
      'تم بلوغ حد الملفات اليومي لاستيراد الجدول. أعد المحاولة غدًا.';

  @override
  String get errcImportLimitMonth =>
      'تم بلوغ حد الملفات الشهري لاستيراد الجدول. أعد المحاولة الشهر القادم.';

  @override
  String get errcImportNotComplete =>
      'لم تكتمل قراءة الجدول. اضغط «إعادة المحاولة» أو اختر صورة أوضح تُظهر الجدول كاملًا.';

  @override
  String get errcImportReaderFailed =>
      'فشلت قراءة الجدول. أعد المحاولة بعد قليل. إذا استمر الفشل فاختر صورة أخرى.';

  @override
  String get errcImportReaderStopped =>
      'توقفت قراءة الجدول قبل اكتمالها. أعد المحاولة.';

  @override
  String get errcImportReaderUnavailable =>
      'خدمة قراءة الجدول غير متاحة بعد. حاول لاحقًا أو أضف الدروس واحدًا واحدًا.';

  @override
  String get errcImportReaderWaiting =>
      'توقفت قراءة الجدول لأن هذا الملف لم يُقرأ بوضوح. اختر صورة أوضح وأعد المحاولة.';

  @override
  String get errcServerBusy => 'الخادم مشغول. أعد المحاولة بعد قليل.';

  @override
  String errcContentInUse(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'لا يزال مستخدمًا في $count درس قادم',
      many: 'لا يزال مستخدمًا في $count درسًا قادمًا',
      few: 'لا يزال مستخدمًا في $count دروس قادمة',
      two: 'لا يزال مستخدمًا في درسين قادمين',
      one: 'لا يزال مستخدمًا في درس قادم واحد',
    );
    return '$_temp0';
  }

  @override
  String get errcAssetMissing => 'هذه الصورة لم تعد موجودة';

  @override
  String get errcHadisFull => 'تم بلوغ حد الأحاديث';

  @override
  String get errcEntryExists => 'هذا السجل موجود بالفعل';

  @override
  String get errcUncertain => 'تحقق مما إذا كان ذلك الإجراء قد تم بالفعل';

  @override
  String get liveOnlyThemeCheck => 'فحص ملف قالب';

  @override
  String get liveOnlyThemeInstall => 'تثبيت قالب';

  @override
  String get liveOnlyThemeDelete => 'حذف قالب';

  @override
  String get liveOnlyRecoveryCode => 'إنشاء رمز استرداد';

  @override
  String get liveOnlyLeave => 'مغادرة المصلى';

  @override
  String get liveOnlyLogout => 'تسجيل الخروج';

  @override
  String get errcSurauNotFound => 'المصلى غير موجود';

  @override
  String get errcSurauRequired => 'لم يُختر مصلى';

  @override
  String get errcNotRegistered =>
      'لم يتم تسجيل MAXCOM هذا أو انتهت صلاحية تسجيله';

  @override
  String get errcCodeMismatch => 'رمز المطالبة لا يطابق هذا التسجيل';

  @override
  String get errcNoWorker => 'خدمة MAXCOM غير مُعدّة على هذه السحابة بعد';

  @override
  String get errcWorker => 'تعذّر الوصول إلى خدمة MAXCOM أو رفضت الطلب';

  @override
  String get errcNotLinked => 'تم إلغاء MAXCOM هذا بالفعل';

  @override
  String get errcBadBoxName => 'يجب أن يتراوح اسم MAXCOM بين 1 و60 حرفًا';

  @override
  String get errcNotSupport => 'هذا المستخدم ليس مستخدم دعم MAXCOM';

  @override
  String get errcEsolatUnreachable =>
      'تعذّر الوصول إلى e-Solat الآن. أعد المحاولة.';

  @override
  String get errcAlreadyLinked =>
      'MAXCOM هذا مربوط أو موافَق عليه بالفعل. استخدم «إلغاء» لا «رفض».';

  @override
  String errcEsolatNoRecord(int year, String zone) {
    return 'لم تنشر e-Solat مواقيت الصلاة لعام $year للمنطقة $zone بعد. أعد المحاولة لاحقًا أو استورد ملف CSV.';
  }

  @override
  String errcCsvYearMismatch(int year, String from, String to) {
    return 'هذا الملف ليس لعام $year (من $from إلى $to)';
  }

  @override
  String get errcNoOfficialSource =>
      'لا يوجد مصدر رسمي لهذه الدولة. استخدم ملفًا أو الحساب.';

  @override
  String errcUndoBlocked(String date, String by) {
    return 'لا يمكن التراجع عن هذا الاستيراد لأن يوم $date استُبدل أو صُحِّح في $by';
  }

  @override
  String get ra2Month1 => 'يناير';

  @override
  String get ra2Month2 => 'فبراير';

  @override
  String get ra2Month3 => 'مارس';

  @override
  String get ra2Month4 => 'أبريل';

  @override
  String get ra2Month5 => 'مايو';

  @override
  String get ra2Month6 => 'يونيو';

  @override
  String get ra2Month7 => 'يوليو';

  @override
  String get ra2Month8 => 'أغسطس';

  @override
  String get ra2Month9 => 'سبتمبر';

  @override
  String get ra2Month10 => 'أكتوبر';

  @override
  String get ra2Month11 => 'نوفمبر';

  @override
  String get ra2Month12 => 'ديسمبر';

  @override
  String get ra2MonthShort1 => 'يناير';

  @override
  String get ra2MonthShort2 => 'فبراير';

  @override
  String get ra2MonthShort3 => 'مارس';

  @override
  String get ra2MonthShort4 => 'أبريل';

  @override
  String get ra2MonthShort5 => 'مايو';

  @override
  String get ra2MonthShort6 => 'يونيو';

  @override
  String get ra2MonthShort7 => 'يوليو';

  @override
  String get ra2MonthShort8 => 'أغسطس';

  @override
  String get ra2MonthShort9 => 'سبتمبر';

  @override
  String get ra2MonthShort10 => 'أكتوبر';

  @override
  String get ra2MonthShort11 => 'نوفمبر';

  @override
  String get ra2MonthShort12 => 'ديسمبر';

  @override
  String get ra2Weekday1 => 'الاثنين';

  @override
  String get ra2Weekday2 => 'الثلاثاء';

  @override
  String get ra2Weekday3 => 'الأربعاء';

  @override
  String get ra2Weekday4 => 'الخميس';

  @override
  String get ra2Weekday5 => 'الجمعة';

  @override
  String get ra2Weekday6 => 'السبت';

  @override
  String get ra2Weekday7 => 'الأحد';

  @override
  String get ra2WeekdayShort1 => 'اثنين';

  @override
  String get ra2WeekdayShort2 => 'ثلاثاء';

  @override
  String get ra2WeekdayShort3 => 'أربعاء';

  @override
  String get ra2WeekdayShort4 => 'خميس';

  @override
  String get ra2WeekdayShort5 => 'جمعة';

  @override
  String get ra2WeekdayShort6 => 'سبت';

  @override
  String get ra2WeekdayShort7 => 'أحد';

  @override
  String get ra2PrayerImsak => 'الإمساك';

  @override
  String get ra2PrayerSubuh => 'الفجر';

  @override
  String get ra2PrayerSyuruk => 'الشروق';

  @override
  String get ra2PrayerZohor => 'الظهر';

  @override
  String get ra2PrayerAsar => 'العصر';

  @override
  String get ra2PrayerMaghrib => 'المغرب';

  @override
  String get ra2PrayerIsyak => 'العشاء';

  @override
  String get ra2PrayerDhuha => 'الضحى';

  @override
  String get ra2MethodMwl => 'رابطة العالم الإسلامي';

  @override
  String get ra2MethodEgyptian => 'مصر';

  @override
  String get ra2MethodKarachi => 'كراتشي';

  @override
  String get ra2MethodUmmAlQura => 'أم القرى';

  @override
  String get ra2MethodDubai => 'دبي';

  @override
  String get ra2MethodQatar => 'قطر';

  @override
  String get ra2MethodKuwait => 'الكويت';

  @override
  String get ra2MethodMoonsighting => 'لجنة رؤية الهلال';

  @override
  String get ra2MethodSingapore => 'سنغافورة';

  @override
  String get ra2MethodTehran => 'طهران';

  @override
  String get ra2MethodTurkey => 'تركيا (ديانت)';

  @override
  String get ra2MethodNorthAmerica => 'أمريكا الشمالية (ISNA)';

  @override
  String get ra2MethodJakim => 'JAKIM 18/18';

  @override
  String get ra2MethodKemenag => 'وزارة الشؤون الدينية الإندونيسية 20/18';

  @override
  String get ra2MethodUoif => 'UOIF فرنسا 12/12';

  @override
  String get ra2MethodMorocco => 'المغرب 19/17';

  @override
  String get ra2MethodAlgeria => 'الجزائر 18/17';

  @override
  String get ra2MethodRussia => 'روسيا 16/15';

  @override
  String get ra2WarnNoDataToday => 'لا توجد بيانات مواقيت الصلاة لليوم';

  @override
  String get ra2WarnNotLocated =>
      'لم يتم تحديد موقع المصلى؛ لا يمكن حساب مواقيت الصلاة';

  @override
  String get ra2WarnEmergencyToday => 'يُستخدم حساب مؤقت لهذا اليوم';

  @override
  String get ra2WarnZoneNoDataFetch =>
      'لا توجد بيانات لهذه المنطقة؛ سينزّلها MAXCOM';

  @override
  String get ra2WarnZoneNoDataManual =>
      'لا توجد بيانات لهذه المنطقة؛ ارفع البيانات أو فعّل التنزيل التلقائي';

  @override
  String get ra2FieldDate => 'التاريخ';

  @override
  String ra2RowMissingColumn(String field) {
    return 'العمود $field غير موجود';
  }

  @override
  String ra2RowMasjidOnly(String field) {
    return 'العمود $field للمساجد فقط';
  }

  @override
  String ra2RowEmpty(String field) {
    return '$field فارغ';
  }

  @override
  String ra2RowInvalid(String field) {
    return '$field غير صالح';
  }

  @override
  String ra2RowOutOfRange(String field) {
    return '$field خارج الحد المسموح';
  }

  @override
  String get ra2RowDuplicate => 'تاريخ مكرر';

  @override
  String get ra2RowBeforeMidnight => 'يقع الإمساك المشتق قبل منتصف الليل';

  @override
  String get ra2RowOrder => 'الأوقات ليست مرتبة';

  @override
  String get ra2RowNoRows => 'لا توجد في الملف أي صفوف لمواقيت الصلاة';

  @override
  String get ra2RowTooMany => 'الملف يحتوي على صفوف كثيرة جدًا';

  @override
  String get ra2RowGap => 'يوجد تاريخ ناقص قبل هذا الصف';

  @override
  String get ra2CsvRecorded =>
      'سُجّل في «سجلات الاستيراد»؛ يمكن التراجع عنه من هناك.';

  @override
  String get ra2NoOfficialCard =>
      'لا يوجد مصدر رسمي لهذه الدولة. ارفع ملفًا أو استخدم الحساب.';

  @override
  String valRange(int min, int max) {
    return 'من $min إلى $max';
  }

  @override
  String contentRefDeleted(String what) {
    return '$what محذوف';
  }

  @override
  String contentInUseDates(String dates) {
    return 'التواريخ: $dates';
  }

  @override
  String get errcAlreadyVoided => 'تم إلغاء هذا القيد بالفعل';

  @override
  String get errcOpeningExists => 'لهذا الصندوق رصيد افتتاحي بالفعل';

  @override
  String get errcOpeningFundFixed =>
      'لا يمكن نقل الرصيد الافتتاحي إلى صندوق آخر';

  @override
  String get ra3MonthNames =>
      'يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر';

  @override
  String ra3LateEntries(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'وصل $n قيد بعد إغلاق هذا الشهر',
      many: 'وصل $n قيدًا بعد إغلاق هذا الشهر',
      few: 'وصلت $n قيود بعد إغلاق هذا الشهر',
      two: 'وصل قيدان بعد إغلاق هذا الشهر',
      one: 'وصل قيد واحد بعد إغلاق هذا الشهر',
    );
    return '$_temp0';
  }

  @override
  String get ra3AskAdminClose => 'اطلب من المسؤول إغلاق هذا الشهر';

  @override
  String get ra3LateEntriesShow => 'عرض القيود';

  @override
  String get ra5CodeUnknown => 'الرمز غير معروف';

  @override
  String get ra5CodeUnknownBody =>
      'تحقق من الرمز الذي كتبته، أو اطلب من المسؤول رمزًا جديدًا.';

  @override
  String get ra5CodeInvalid =>
      'هذا ليس رمز تسجيل MAXCOM. امسح رمز QR مرة أخرى أو الصق النص كاملًا.';

  @override
  String ra5UnlockTooMany(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: 'محاولات كثيرة جدًا. أعد المحاولة بعد $minutes دقيقة',
      few: 'محاولات كثيرة جدًا. أعد المحاولة بعد $minutes دقائق',
      two: 'محاولات كثيرة جدًا. أعد المحاولة بعد دقيقتين',
      one: 'محاولات كثيرة جدًا. أعد المحاولة بعد دقيقة واحدة',
    );
    return '$_temp0';
  }

  @override
  String get ra5OfflineClosed =>
      'لم يعد فتح القفل دون اتصال متاحًا. اتصل بـ MAXCOM لفتح القفل.';

  @override
  String get ra5RoleSupport => 'دعم MAXCOM';

  @override
  String get ra5ListSeparator => '، ';

  @override
  String get ra5SealCheckFailed =>
      'لا يمكن التحقق من الرمز الآن. اتصل بـ MAXCOM وأعد المحاولة.';

  @override
  String get ra5LeaveHint =>
      'مغادرة المصلى هي الطريقة الوحيدة لحذف هذا الجهاز. يجب على آخر مسؤول تسجيل جهاز مسؤول آخر أولًا.';

  @override
  String get ra6SyncErrorChip => 'خطأ في المزامنة';

  @override
  String get ra6SyncErrorShort => 'خطأ';

  @override
  String get ra6RefusedMonthClosed => 'مرفوض: الشهر مغلق بالفعل';

  @override
  String get ra6RefusedFundArchived => 'مرفوض: الصندوق مؤرشف';

  @override
  String get ra6RefusedAlreadyVoided => 'مرفوض: القيد ملغى بالفعل';

  @override
  String get ra6RefusedOpeningExists => 'مرفوض: الرصيد الافتتاحي موجود بالفعل';

  @override
  String get ra6RefusedBlobMissing => 'الصورة لم تعد موجودة على هذا الجهاز';

  @override
  String get ra6RefusedUserInactive => 'مرفوض: المستخدم غير نشط';

  @override
  String get ra6RefusedLastAdmin => 'مرفوض: يجب أن يبقى مسؤول واحد على الأقل';

  @override
  String get ra6Rejected => 'مرفوض';

  @override
  String get ra6CopyDetails => 'نسخ التفاصيل';

  @override
  String get ra6DetailsCopied => 'تم نسخ التفاصيل';

  @override
  String ra6ConflictPartial(String names) {
    return 'لم تُحفظ بعض الإعدادات لوجود تغيير أحدث: $names';
  }

  @override
  String get ra6ConflictEntityFinance => 'قيد مالي';

  @override
  String get ra6SettingsSavedQueued =>
      'تم الحفظ على هذا الجهاز، بانتظار المزامنة';

  @override
  String get ra6AppLockNeedsBox => 'يتطلب الاتصال بـ MAXCOM';

  @override
  String ra6RangeTo(String min, String max) {
    return 'من $min إلى $max';
  }

  @override
  String ra6FeatureNeeds(String name) {
    return 'فعّل $name أولًا';
  }

  @override
  String get ra6TplLabel => 'عنوان الدرس';

  @override
  String get ra6TplSpeaker => 'المحاضر';

  @override
  String get ra6TplTopic => 'الموضوع';

  @override
  String get ra6TplBook => 'الكتاب';

  @override
  String get ra6TplSurau => 'اسم المصلى';

  @override
  String get ra6TplDate => 'التاريخ';

  @override
  String get ra6TplTime => 'الوقت';

  @override
  String get ra6LiveBadge => 'مباشر';

  @override
  String get ra6LinkCloudError => 'سحابة MAXCOM: خطأ في المزامنة';

  @override
  String get ra6LinkBoxError => 'MAXCOM في المصلى: خطأ';

  @override
  String get liveNoticeShare => 'مشاركة الرابط';

  @override
  String get liveNoticeTitle => 'إشعار البث المباشر';

  @override
  String get liveNoticeEditHint => 'راجع النص وعدّله قبل المشاركة.';

  @override
  String get liveNoticeToOne => 'إرسال إلى شخص واحد';

  @override
  String get liveNoticeReset => 'استعادة النص الأصلي';

  @override
  String get liveNoticePickTitle => 'إلى من تريد الإرسال؟';

  @override
  String get liveNoticePickSearch => 'ابحث بالاسم';

  @override
  String get liveNoticePickEmpty => 'لم يُعثر على مستخدم.';

  @override
  String get liveNoticeStarted => 'البث جارٍ.';

  @override
  String get liveNoticeShareGo => 'مشاركة';

  @override
  String get liveNoticeCardBadge => 'LIVE';

  @override
  String get liveNoticePictureFailed =>
      'تعذّر إعداد الصورة. تمت مشاركة النص فقط.';

  @override
  String get liveNoticeCopiedCaption =>
      'تم نسخ النص، الصقه كتعليق إذا لم يظهر النص';

  @override
  String get liveNoticeQrHint =>
      'امسح الرمز بكاميرا الهاتف. سيفتح واتساب بهذه الرسالة.';

  @override
  String get liveNoticeEditDone => 'تم';

  @override
  String get liveNoticeEditText => 'تعديل النص';

  @override
  String get liveNoticeNoPicture => 'بدون صورة';

  @override
  String get liveNoticeMore => 'المزيد';

  @override
  String get liveNoticeToSelf => 'إرسال إلى نفسي';

  @override
  String get liveNoticeCopy => 'نسخ النص';

  @override
  String get liveNoticeFromPhone => 'إرسال من الهاتف';

  @override
  String get liveNoticeWhatsApp => 'مشاركة عبر واتساب';

  @override
  String get liveNoticeCopied => 'تم نسخ النص. الصقه في واتساب.';

  @override
  String get liveNoticeShareFailed => 'تعذّرت مشاركة النص.';

  @override
  String liveNoticeEditedBy(String name, String time) {
    return 'عدّله $name، $time';
  }

  @override
  String get liveNoticeChangedMeanwhile =>
      'عدّل شخص آخر النص. يظهر أحدث نص، راجعه قبل المشاركة.';

  @override
  String waOpensTo(String number) {
    return 'يفتح WhatsApp مباشرة على $number';
  }

  @override
  String get liveNoticeOpenGo => 'فتح واتساب';

  @override
  String get liveNoticeWhatsAppFailed => 'تعذّر فتح واتساب.';

  @override
  String get peopleNeedsUpdate => 'حدّث MAX Kiosk Server لاستخدام هذه الوظيفة';

  @override
  String get peopleFlagsBoxOnly =>
      'تظهر حالة النشاط عندما تكون على شبكة Wi-Fi الخاصة بالمصلى.';

  @override
  String get peopleNeedsAction => 'يحتاج إلى إجراء';

  @override
  String get peopleNoAdminPhone =>
      'لا يوجد مسؤول لديه هاتف نشط. سجّل هاتف مسؤول.';

  @override
  String get peopleActiveToday => 'نشط اليوم';

  @override
  String get peopleActiveYesterday => 'نشط أمس';

  @override
  String peopleActiveDaysAgo(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'نشط منذ $n يوم',
      many: 'نشط منذ $n يومًا',
      few: 'نشط منذ $n أيام',
      two: 'نشط منذ يومين',
      one: 'نشط منذ يوم',
    );
    return '$_temp0';
  }

  @override
  String peopleUnusedDays(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'غير مستخدم منذ $n يوم',
      many: 'غير مستخدم منذ $n يومًا',
      few: 'غير مستخدم منذ $n أيام',
      two: 'غير مستخدم منذ يومين',
      one: 'غير مستخدم منذ يوم',
    );
    return '$_temp0';
  }

  @override
  String get peopleInactiveBadge => 'غير نشط';

  @override
  String usersAllActive(int n) {
    return 'جميع المستخدمين نشطون ($n)';
  }

  @override
  String usersDeviceCount(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n جهاز',
      many: '$n جهازًا',
      few: '$n أجهزة',
      two: 'جهازان',
      one: 'جهاز واحد',
      zero: 'لا توجد أجهزة بعد',
    );
    return '$_temp0';
  }

  @override
  String usersNoDeviceYet(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'أُضيف منذ $n يوم ولم يُسجَّل هاتف بعد',
      many: 'أُضيف منذ $n يومًا ولم يُسجَّل هاتف بعد',
      few: 'أُضيف منذ $n أيام ولم يُسجَّل هاتف بعد',
      two: 'أُضيف منذ يومين ولم يُسجَّل هاتف بعد',
      one: 'أُضيف منذ يوم ولم يُسجَّل هاتف بعد',
    );
    return '$_temp0';
  }

  @override
  String get usersQrButton => 'رمز QR';

  @override
  String get usersUnlock => 'فتح القفل';

  @override
  String usersUnlocked(String name) {
    return 'فُتح قفل رمز PIN لـ $name. لم يتغير الرمز.';
  }

  @override
  String usersLockedUntil(String time) {
    return 'رمز PIN مقفل حتى $time. ينتهي القفل تلقائيًا، أو افتحه الآن.';
  }

  @override
  String usersSuggestDeactivate(String name) {
    return 'لم يستخدم $name التطبيق منذ أكثر من 90 يومًا. هل تريد إيقاف تفعيله؟';
  }

  @override
  String usersDeactivatedFold(int n) {
    return 'موقوفون ($n)';
  }

  @override
  String get usersDeactivatedHint =>
      'لا يمكنهم فتح القفل. يبقى الاسم في السجلات القديمة.';

  @override
  String usersDeactivatedOn(String date) {
    return 'أُوقف تفعيله في $date';
  }

  @override
  String usersAutoDeleteIn(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'يُحذف تلقائيًا خلال $n يوم',
      many: 'يُحذف تلقائيًا خلال $n يومًا',
      few: 'يُحذف تلقائيًا خلال $n أيام',
      two: 'يُحذف تلقائيًا خلال يومين',
      one: 'يُحذف تلقائيًا خلال يوم واحد',
      zero: 'يُحذف تلقائيًا اليوم',
    );
    return '$_temp0';
  }

  @override
  String get usersActivate => 'إعادة التفعيل';

  @override
  String usersActivated(String name) {
    return 'تمت إعادة تفعيل $name. سجّل هاتفًا برمز QR جديد.';
  }

  @override
  String get usersRecoveryFold => 'رمز الاسترداد';

  @override
  String get usersRecoveryHint =>
      'للدخول من جديد إذا فُقدت جميع هواتف المسؤولين';

  @override
  String get usersRolesFold => 'ما يمكن لكل دور فعله';

  @override
  String get usersHintDismiss => 'إغلاق';

  @override
  String get userRename => 'تغيير الاسم';

  @override
  String get userRenameTitle => 'تغيير الاسم';

  @override
  String get userRenameBody =>
      'يُستخدم الاسم الجديد من الآن في التطبيق والقوائم.';

  @override
  String get userRenameHistory =>
      'لا تتغير السجلات القديمة. يستمر سجل التغييرات والمالية في عرض الاسم المستخدم في ذلك الوقت.';

  @override
  String get userRenameSave => 'حفظ الاسم';

  @override
  String userRenamed(String name) {
    return 'تم تغيير الاسم إلى $name.';
  }

  @override
  String userNameTaken(String name) {
    return 'يوجد مستخدم باسم $name بالفعل. هل تريد الحفظ على أي حال؟';
  }

  @override
  String get nameInvalid => 'يجب أن يتكون الاسم من 1 إلى 80 حرفًا';

  @override
  String userDevicesOf(String name, int n) {
    return 'أجهزة $name ($n)';
  }

  @override
  String userAddedBy(String date, String name) {
    return 'أضافه $name في $date';
  }

  @override
  String get deviceEdit => 'تعديل';

  @override
  String get deviceNameLabel => 'اسم الجهاز';

  @override
  String get deviceNameHint =>
      'مثال: هاتف الأستاذ أحمد، آيباد مكتب أمين الصندوق';

  @override
  String get deviceRenameHistory =>
      'تبقى سطور سجل التغييرات القديمة بالاسم القديم لهذا الجهاز.';

  @override
  String get deviceRenamed => 'تم حفظ اسم الجهاز.';

  @override
  String deviceOwnedBy(String name, String platform, String date) {
    return 'يملكه $name. $platform، سُجّل في $date';
  }

  @override
  String get deviceRemoveThis => 'حذف هذا الجهاز';

  @override
  String get deviceRemoveHint =>
      'لن يتمكن هذا الجهاز من فتح التطبيق بعد الآن. لاستخدامه من جديد، سجّله برمز QR جديد.';

  @override
  String devicesUnusedCard(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n جهاز غير مستخدم منذ أكثر من 60 يومًا',
      many: '$n جهازًا غير مستخدم منذ أكثر من 60 يومًا',
      few: '$n أجهزة غير مستخدمة منذ أكثر من 60 يومًا',
      two: 'جهازان غير مستخدمين منذ أكثر من 60 يومًا',
      one: 'جهاز واحد غير مستخدم منذ أكثر من 60 يومًا',
    );
    return '$_temp0';
  }

  @override
  String get devicesUnusedHint =>
      'تبقى السجلات القديمة. يمكن لصاحبه التسجيل من جديد برمز QR جديد.';

  @override
  String get devicesRemoveAll => 'حذف الكل';

  @override
  String devicesRemoveAllConfirm(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'هل تريد حذف $n جهاز غير مستخدم؟',
      many: 'هل تريد حذف $n جهازًا غير مستخدم؟',
      few: 'هل تريد حذف $n أجهزة غير مستخدمة؟',
      two: 'هل تريد حذف جهازين غير مستخدمين؟',
      one: 'هل تريد حذف جهاز واحد غير مستخدم؟',
    );
    return '$_temp0';
  }

  @override
  String devicesRemovedSome(int n, int m) {
    return 'تم حذف $n وتخطي $m';
  }

  @override
  String get devicesSkipOwn => 'هذا الجهاز نفسه';

  @override
  String get devicesSkipInUse => 'استُخدم مؤخرًا';

  @override
  String get devicesSkipLastAdmin => 'هاتف المسؤول الأخير';

  @override
  String get devicesLastAdmin => 'سجّل جهاز مسؤول آخر أولًا';

  @override
  String devicesOpenCodes(int n) {
    return 'رموز غير مستخدمة ($n)';
  }

  @override
  String devicesCodeExpiresIn(String device, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$device، ينتهي الرمز خلال $n دقيقة',
      few: '$device، ينتهي الرمز خلال $n دقائق',
      two: '$device، ينتهي الرمز خلال دقيقتين',
      one: '$device، ينتهي الرمز خلال دقيقة واحدة',
    );
    return '$_temp0';
  }

  @override
  String get devicesEndCode => 'إنهاء الرمز';

  @override
  String get devicesCodeEnded => 'تم إنهاء الرمز.';

  @override
  String get devicesRemovedNote =>
      'يختفي الجهاز المحذوف من القائمة فورًا. تبقى سجلاته في سجل التغييرات.';

  @override
  String get tvBoxTitle => 'MAXCOM في المصلى';

  @override
  String tvExtraScreens(int n) {
    return 'شاشات إضافية ($n)';
  }

  @override
  String tvPairedSeen(String date, String ago) {
    return 'أُقرنت في $date، وشوهدت $ago';
  }

  @override
  String tvNotSeenDays(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'لم تُشاهد منذ $n يوم',
      many: 'لم تُشاهد منذ $n يومًا',
      few: 'لم تُشاهد منذ $n أيام',
      two: 'لم تُشاهد منذ يومين',
      one: 'لم تُشاهد منذ يوم',
    );
    return '$_temp0';
  }

  @override
  String get tvPairNew => 'إقران شاشة جديدة';

  @override
  String get tvNoneWaiting => 'لا توجد شاشة في الانتظار.';

  @override
  String get tvOn => 'تعمل';

  @override
  String get devicesSkipTv => 'شاشة تلفاز';

  @override
  String get devicesSkipGone => 'لم يعد موجودًا';

  @override
  String tvPaired(String date) {
    return 'أُقرنت في $date';
  }

  @override
  String get tvSeenNow => 'قبل قليل';

  @override
  String tvSeenMinutes(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'منذ $n دقيقة',
      few: 'منذ $n دقائق',
      two: 'منذ دقيقتين',
      one: 'منذ دقيقة',
    );
    return '$_temp0';
  }

  @override
  String tvSeenHours(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'منذ $n ساعة',
      few: 'منذ $n ساعات',
      two: 'منذ ساعتين',
      one: 'منذ ساعة',
    );
    return '$_temp0';
  }

  @override
  String tvSeenDays(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'منذ $n يوم',
      many: 'منذ $n يومًا',
      few: 'منذ $n أيام',
      two: 'منذ يومين',
      one: 'منذ يوم',
    );
    return '$_temp0';
  }

  @override
  String addStep(int n) {
    return 'الخطوة $n من 3';
  }

  @override
  String get addWhatRole => 'ماذا سيفعل؟';

  @override
  String get addNameHint => 'اسم يعرفه باقي أعضاء اللجنة. يمكن تغييره لاحقًا.';

  @override
  String get addRoleAjk => 'للاطلاع فقط: أوقات الصلاة والمحتوى والمالية';

  @override
  String get addRoleBendahari => 'تسجيل التبرعات والمصروفات';

  @override
  String get addRoleMedia => 'الإعلانات والملصقات على شاشة التلفاز';

  @override
  String get addRoleLive => 'البث المباشر والتسجيلات';

  @override
  String get addRoleAdmin => 'كل شيء، بما في ذلك المستخدمون والأجهزة';

  @override
  String addDeviceSummary(String device, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$device، الرمز صالح لمدة $n دقيقة',
      few: '$device، الرمز صالح لمدة $n دقائق',
      two: '$device، الرمز صالح لمدة دقيقتين',
      one: '$device، الرمز صالح لمدة دقيقة واحدة',
    );
    return '$_temp0';
  }

  @override
  String get addChangeDevice => 'تغيير اسم الجهاز أو المدة';

  @override
  String addDefaultDevice(String name) {
    return 'هاتف $name';
  }

  @override
  String get addSaveAndQr => 'حفظ وإنشاء رمز QR';

  @override
  String addSavedNoQr(String name) {
    return 'تم حفظ $name. أنشئ رمز QR عندما تكون على شبكة Wi-Fi الخاصة بالمصلى.';
  }

  @override
  String addScanTitle(String name) {
    return 'يمسح $name هذا الرمز بتطبيق MAX Admin Client';
  }

  @override
  String get addShare => 'مشاركة';

  @override
  String addShareConfirmTitle(String name) {
    return 'الإرسال إلى $name فقط';
  }

  @override
  String addShareConfirmBody(String name) {
    return 'ليس إلى مجموعة. يمكن لأي شخص يحمل هذا الرمز على شبكة Wi-Fi الخاصة بالمصلى الدخول باسم $name إلى أن يُستخدم الرمز.';
  }

  @override
  String addShareText(String name, String surau, int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other:
          'دعوة MAXCOM إلى $name في $surau. صالحة لمدة $n دقيقة ولمرة واحدة. على شبكة Wi-Fi الخاصة بالمصلى، افتح تطبيق MAX Admin Client واختر \"إدخال الرمز يدويًا\" والصق النص أدناه. لا تشاركه مع أي شخص آخر.',
      few:
          'دعوة MAXCOM إلى $name في $surau. صالحة لمدة $n دقائق ولمرة واحدة. على شبكة Wi-Fi الخاصة بالمصلى، افتح تطبيق MAX Admin Client واختر \"إدخال الرمز يدويًا\" والصق النص أدناه. لا تشاركه مع أي شخص آخر.',
      two:
          'دعوة MAXCOM إلى $name في $surau. صالحة لمدة دقيقتين ولمرة واحدة. على شبكة Wi-Fi الخاصة بالمصلى، افتح تطبيق MAX Admin Client واختر \"إدخال الرمز يدويًا\" والصق النص أدناه. لا تشاركه مع أي شخص آخر.',
      one:
          'دعوة MAXCOM إلى $name في $surau. صالحة لمدة دقيقة واحدة ولمرة واحدة. على شبكة Wi-Fi الخاصة بالمصلى، افتح تطبيق MAX Admin Client واختر \"إدخال الرمز يدويًا\" والصق النص أدناه. لا تشاركه مع أي شخص آخر.',
    );
    return '$_temp0';
  }

  @override
  String get addShareAdminInPerson =>
      'يجب مسح رمز المسؤول أمامك أثناء إيقاف قفل التطبيق.';

  @override
  String get addShareUnavailable =>
      'المشاركة غير متاحة على MAXCOM هذا. اعرض رمز QR.';

  @override
  String get addLockOffHint =>
      'قفل التطبيق معطّل. فعّله من الإعدادات لمزيد من الأمان.';

  @override
  String addWaiting(String name) {
    return 'في انتظار تسجيل $name';
  }

  @override
  String get addEndCode => 'إنهاء هذا الرمز';

  @override
  String addDoneTitle(String name) {
    return '$name دخل بالفعل';
  }

  @override
  String addDoneBody(String roles) {
    return 'يمكنه استخدام التطبيق بصفة $roles من الآن.';
  }

  @override
  String addDoneDevice(String platform, String time) {
    return '$platform، سُجّل $time';
  }

  @override
  String addNotTheirs(String name) {
    return 'ليس هاتف $name؟ احذف هذا الجهاز';
  }

  @override
  String addReuseWarning(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'جرت $n محاولة لاستخدام هذا الرمز مرة أخرى بعد ذلك.',
      many: 'جرت $n محاولةً لاستخدام هذا الرمز مرة أخرى بعد ذلك.',
      few: 'جرت $n محاولات لاستخدام هذا الرمز مرة أخرى بعد ذلك.',
      two: 'جرت محاولتان لاستخدام هذا الرمز مرة أخرى بعد ذلك.',
      one: 'جرت محاولة واحدة لاستخدام هذا الرمز مرة أخرى بعد ذلك.',
    );
    return '$_temp0';
  }

  @override
  String get addAnother => 'إضافة مستخدم آخر';

  @override
  String get addBackToList => 'العودة إلى القائمة';

  @override
  String get thisDeviceRename => 'تغيير اسم هذا الجهاز';

  @override
  String get liveOnlyRename => 'تغيير اسم جهاز';

  @override
  String get liveOnlyUnlock => 'فتح قفل رمز PIN';

  @override
  String get liveOnlyCodes => 'إدارة رموز التسجيل';

  @override
  String get liveOnlyActivity => 'عرض حالة النشاط';

  @override
  String get liveOnlyDeleteUser => 'حذف مستخدم';

  @override
  String get liveOnlyRestoreUser => 'استعادة مستخدم';

  @override
  String get liveOnlyPhone => 'تغيير رقم هاتف';

  @override
  String get idLabel => 'ID';

  @override
  String get idPending => 'لا يوجد ID بعد';

  @override
  String get searchNameOrId => 'ابحث بالاسم أو ID';

  @override
  String get userDelete => 'حذف المستخدم';

  @override
  String userDeleteTitle(String name) {
    return 'هل تريد حذف $name؟';
  }

  @override
  String userDeleteBody(String name, String ref) {
    return 'لن يتمكن $name ($ref) من الدخول بعد الآن ويختفي من جميع القوائم. تُلغى جميع أجهزته ويُحذف رقم هاتفه. يحتفظ سجل التغييرات والسجلات المالية بهذا الاسم وبهذا الـ ID.';
  }

  @override
  String userDeleted(String name) {
    return 'تم حذف $name.';
  }

  @override
  String get userDeleteSelf => 'لا يمكنك حذف حسابك';

  @override
  String get userDeleteLastAdmin => 'يجب أن يبقى مسؤول نشط واحد على الأقل';

  @override
  String get userRestore => 'استعادة';

  @override
  String userRestored(String name) {
    return 'تمت استعادة $name موقوفًا. أعد التفعيل وسجّل هاتفًا برمز QR جديد.';
  }

  @override
  String get auditUserDeleted => 'تم حذف المستخدم';

  @override
  String get auditDeviceDeleted => 'تم حذف الجهاز';

  @override
  String get auditPhoneChanged => 'تم تغيير رقم الهاتف';

  @override
  String get autoCleanNote =>
      'تُحذف تلقائيًا الأجهزة غير المستخدمة منذ 180 يومًا والمستخدمون الموقوفون منذ 365 يومًا. يبقى السجل التاريخي.';

  @override
  String autoCleanSoon(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'يُحذف تلقائيًا خلال $n يوم',
      many: 'يُحذف تلقائيًا خلال $n يومًا',
      few: 'يُحذف تلقائيًا خلال $n أيام',
      two: 'يُحذف تلقائيًا خلال يومين',
      one: 'يُحذف تلقائيًا خلال يوم واحد',
    );
    return '$_temp0';
  }

  @override
  String get phoneLabel => 'رقم الهاتف';

  @override
  String get phoneLabelOptional => 'رقم الهاتف للواتساب (اختياري)';

  @override
  String get phoneNone => 'لا يوجد رقم هاتف';

  @override
  String get phoneCleared => 'تمت إزالة رقم الهاتف.';

  @override
  String get phoneHint => 'مثال: 012-000 0000';

  @override
  String get phoneInvalid =>
      'رقم الهاتف غير صالح. للأرقام خارج ماليزيا ابدأ بـ + ثم رمز الدولة.';

  @override
  String phoneTaken(String ref) {
    return 'يستخدم مستخدم آخر هذا الرقم بالفعل ($ref).';
  }

  @override
  String get phoneFill => 'أدخل الرقم';

  @override
  String get phoneDuplicate => 'رقم الهاتف مطابق لرقم مستخدم آخر';

  @override
  String get phoneSaved => 'تم حفظ رقم الهاتف.';

  @override
  String get phoneEdit => 'تغيير الرقم';

  @override
  String get phonePrivate => 'لا يرى هذا الرقم إلا المسؤول وصاحبه.';

  @override
  String waTo(String name) {
    return 'WhatsApp إلى $name';
  }

  @override
  String get waUnavailable => 'تعذّر فتح WhatsApp. استخدم المشاركة.';

  @override
  String get waUnavailablePage => 'WhatsApp غير متوفر على هذا الهاتف.';

  @override
  String get shareContinue => 'متابعة';

  @override
  String userRestoreTitle(String name) {
    return 'هل تريد استعادة $name؟';
  }

  @override
  String userRestoreBody(String name, String ref) {
    return 'يعود $name ($ref) إلى القائمة موقوفًا وبدون أجهزة. أعد التفعيل وسجّل هاتفًا برمز QR جديد.';
  }

  @override
  String get phoneSave => 'حفظ';

  @override
  String get userDeleteHint =>
      'يختفي هذا الشخص من القائمة ولا يمكنه الدخول بعد الآن. يبقى السجل التاريخي. يمكن استعادته من سجل التغييرات.';

  @override
  String get a6Other => 'أخرى';

  @override
  String needsBoth(String first, String second) {
    return '$first و$second';
  }

  @override
  String get errVideoTooBig =>
      'الفيديو كبير جدًا. الحد الأقصى 300 ميغابايت و720p؛ قلّصه أو اقتطعه في معرض الهاتف أولًا.';

  @override
  String get errVideoTooLong =>
      'الفيديو طويل جدًا. الحد الأقصى 10 دقائق؛ اقتطعه في معرض الهاتف أولًا.';

  @override
  String get errVideoNotH264 =>
      'يجب أن يكون الفيديو بصيغة MP4 وترميز H.264. اختر فيديو آخر أو غيّر صيغته أولًا.';

  @override
  String get errVideoNoSpace =>
      'مساحة التخزين في MAXCOM غير كافية. احذف فيديو قديمًا أولًا.';

  @override
  String get errVideoUploadFailed =>
      'فشل رفع الفيديو. تأكد أن الهاتف ما زال على شبكة Wi-Fi في المصلى، ثم أعد المحاولة.';

  @override
  String get kindDescVideo =>
      'مقاطع فيديو ترفعها أو تأخذها من YouTube وتُعرض بملء الشاشة على التلفاز.';

  @override
  String get videoSourceLabel => 'مصدر الفيديو';

  @override
  String get videoSourceUpload => 'رفع';

  @override
  String get videoSourceYoutube => 'YouTube';

  @override
  String get videoSourceRakaman => 'تسجيل';

  @override
  String get videoAfterPrayerLabel => 'التشغيل بعد أذكار الصلاة';

  @override
  String get videoAfterPrayerNone => 'لا';

  @override
  String get videoAfterPrayerZohor => 'الظهر (الجمعة في يوم الجمعة)';

  @override
  String get videoAfterPrayerHint =>
      'عند الاختيار يخرج هذا الفيديو من التناوب المعتاد. يعرضه التلفاز مرة واحدة يوميًا بعد شاشة أذكار تلك الصلاة، في الأيام والتواريخ المختارة.';

  @override
  String get videoPick => 'اختر فيديو من الهاتف';

  @override
  String get videoPickAgain => 'اختر فيديو آخر';

  @override
  String get videoChecking => 'جارٍ فحص الفيديو...';

  @override
  String videoCompressing(int percent) {
    return 'جارٍ تصغير الفيديو إلى 720p... $percent%';
  }

  @override
  String videoUploading(int percent) {
    return 'جارٍ الرفع إلى MAXCOM... $percent%';
  }

  @override
  String get videoUploadedOk => 'تم الرفع إلى MAXCOM';

  @override
  String videoPickedLine(String name, String size) {
    return '$name ($size)';
  }

  @override
  String get videoCloudNote =>
      'لا يمكن رفع الفيديو إلا عبر شبكة Wi-Fi في المصلى. صِل الهاتف بشبكة Wi-Fi في المصلى، أو أضف فيديو YouTube (ممكن من أي مكان).';

  @override
  String videoStorageLeft(String size) {
    return 'مساحة التخزين المتبقية في MAXCOM: $size';
  }

  @override
  String get videoLimitsNote =>
      'الحد الأقصى 300 ميغابايت و10 دقائق و720p. اقتطعه في معرض الهاتف أولًا عند الحاجة.';

  @override
  String get videoCannotCompress =>
      'لا يستطيع هذا الهاتف تصغير الفيديو. اختر فيديو MP4 (H.264) ضمن الحدود.';

  @override
  String get videoYoutubeLink => 'رابط YouTube';

  @override
  String get videoYoutubeHint => 'الصق الرابط أو معرّف الفيديو';

  @override
  String get videoYoutubeBad => 'هذا ليس رابط فيديو YouTube.';

  @override
  String get videoYoutubeLive =>
      'هذا بث مباشر. لعرضه على التلفاز استخدم قائمة «البث المباشر». وبعد انتهائه يمكن اختيار تسجيله هنا.';

  @override
  String get videoYoutubeNote =>
      'قد تعرض فيديوهات القنوات الأخرى إعلانات أو يحذفها صاحبها. يلزم اتصال بالإنترنت في المصلى؛ وبدونه يُتخطّى الفيديو.';

  @override
  String get videoRakamanNote =>
      'مقطع من تسجيل درس المصلى على YouTube. حدّد متى يبدأ ويتوقف.';

  @override
  String get videoClipStart => 'البداية (mm:ss)';

  @override
  String get videoClipEnd => 'النهاية (mm:ss)';

  @override
  String get videoClipOrder => 'يجب أن تكون النهاية بعد البداية.';

  @override
  String get videoClipLong => 'أطول مقطع 10 دقائق.';

  @override
  String get videoNeedsFile => 'اختر فيديو وانتظر حتى يكتمل رفعه.';

  @override
  String get videoWaitUpload => 'انتظر اكتمال الرفع قبل الحفظ.';

  @override
  String get videoEstimate => 'أقصى مدة للتشغيل (بالدقائق)';

  @override
  String get videoEstimateHint =>
      'يتوقف الفيديو عند هذه المدة على أبعد تقدير (من 1 إلى 120 دقيقة). وإذا انتهى قبل ذلك ينتقل التلفاز فورًا.';

  @override
  String get videoEstimateBad => 'أدخل رقمًا من 1 إلى 120.';

  @override
  String get videoEstimateHintClip =>
      'يتوقف الفيديو عند هذه المدة على أبعد تقدير (من 1 إلى 10 دقائق). وإذا انتهى قبل ذلك ينتقل التلفاز فورًا.';

  @override
  String get videoEstimatePrayer =>
      'لا يبدأ الفيديو إلا إذا اتسع الوقت قبل الصلاة التالية لمدته القصوى كاملة.';

  @override
  String get videoEstimateBadClip => 'أدخل رقمًا من 1 إلى 10.';

  @override
  String get videoCloudReadOnly =>
      'لا يمكن تعديل تفاصيل الفيديو المرفوع إلا عبر شبكة Wi-Fi في المصلى.';

  @override
  String get videoPreview => 'معاينة';

  @override
  String get videoPreviewHint =>
      'على التلفاز: يملأ الفيديو الشاشة ويظهر اسم المصلى والساعة فوقه. بلا نص آخر.';

  @override
  String videoRowUpload(String length) {
    return 'رفع، $length';
  }

  @override
  String get videoRowYoutube => 'YouTube';

  @override
  String videoRowRakaman(String start, String end) {
    return 'مقطع تسجيل من $start إلى $end';
  }

  @override
  String get videoSoundOn => 'بصوت';

  @override
  String get videoExpiredSuggest =>
      'انتهى تاريخ العرض. هل تحذفه لتوفير المساحة؟';

  @override
  String get videoFileLost =>
      'الملف غير موجود في جهاز MAXCOM هذا؛ يُتخطّى على التلفاز.';

  @override
  String get videoFetching => 'جارٍ جلب العنوان من YouTube...';

  @override
  String get errcNoMicDevice => 'لم يُعثر على مدخل ميكروفون في جهاز MAXCOM.';

  @override
  String get errcMicAccessDenied =>
      'لا يسمح Windows لـ MAXCOM باستخدام مدخل الميكروفون. شغّل فحص MAXCOM.';

  @override
  String get errcMicListFailed =>
      'تعذّرت قراءة قائمة مداخل الميكروفون. أعد المحاولة بعد قليل.';

  @override
  String get errcMicNoTool =>
      'أداة الصوت في MAXCOM غير موجودة على هذا الجهاز، لذلك لا يمكن استخدام مدخل الميكروفون.';

  @override
  String get errcPlayLiveRunning => 'يجري بث مباشر الآن على شاشة التلفاز.';

  @override
  String get errcPlayPrayerPhase =>
      'لا يمكن التشغيل أثناء عرض شاشة الصلاة أو الشروق أو الإشراق أو الضحى.';

  @override
  String get videoPlayNow => 'تشغيل الآن';

  @override
  String get videoPlayNowDone => 'الفيديو يعمل الآن على شاشة التلفاز.';

  @override
  String get videoStop => 'إيقاف';

  @override
  String get videoPlayingOnTv => 'يُعرض الآن على التلفاز';

  @override
  String get dashBoxName => 'اسم MAXCOM';

  @override
  String get boxNameRenameTitle => 'تغيير اسم MAXCOM';

  @override
  String get boxNameFollowsHint =>
      'يتبع هذا الاسم اسم المصلى ما لم تغيّره بنفسك.';

  @override
  String get phoneWhatsAppHint =>
      'يُستخدم لإرسال الإشعارات والروابط عبر واتساب. يمكن تركه فارغًا.';

  @override
  String get recKeepTitle => 'هل تريد حفظ التسجيل على هذا الجهاز؟';

  @override
  String get recKeepBody =>
      'لدى YouTube نسخة كاملة من هذا البث. يمكنك الاحتفاظ بالتسجيل على هذا الجهاز أو حذفه لتوفير المساحة.';

  @override
  String get recKeepKeep => 'الاحتفاظ به';

  @override
  String get recKeepDelete => 'حذف';

  @override
  String get liveRecJoinedNote => 'تم دمج التسجيل في ملف واحد.';

  @override
  String get liveRecJoinFailedNote =>
      'تعذّر دمج التسجيل. يُحتفظ بكل جزء كما هو.';

  @override
  String get liveRecAskLaterNote =>
      'عندما يؤكد YouTube البث كاملًا، سيُطرح عليك سؤال عن الاحتفاظ بالتسجيل على هذا الجهاز.';

  @override
  String get liveRecKeptUnconfirmedNote =>
      'لم تتأكد نسخة YouTube بعد، لذلك يُحتفظ بالتسجيل على هذا الجهاز.';

  @override
  String get liveRecSavedAsk => 'هل تم حفظ التسجيل في الملفات/التنزيلات؟';

  @override
  String get liveRecSavedYes => 'نعم';

  @override
  String get liveRecSavedNo => 'ليس بعد';

  @override
  String get liveRecSavedNotYetNote =>
      'لم يُحذف شيء. يبقى التسجيل على هذا الجهاز وفي MAXCOM؛ وتنتهي صلاحية النسخة الموجودة في MAXCOM تلقائيًا بعد 7 أيام. اضغط «حفظ التسجيل» مرة أخرى في أي وقت.';

  @override
  String get liveRecSaveTooBigNote =>
      'هذا الملف أكبر من أن يتحمله هذا المتصفح. لم يُحذف شيء؛ يمكن حفظ كل جزء على حدة.';

  @override
  String get liveRecJoinNeedsWifiNote =>
      'تعذّر الوصول إلى MAXCOM. اتصل بشبكة Wi-Fi الخاصة بالمصلى ثم أعد المحاولة. يُحتفظ بكل جزء كما هو.';

  @override
  String get liveRecJoinedUntrackedNote =>
      'تم دمج التسجيل، لكن تعذّر تدوين اسمه. الملف موجود في Movies/MAXCOM.';

  @override
  String get errcMicDeviceUnavailable =>
      'تعذّر فتح مدخل الميكروفون. تأكد من توصيل الميكروفون وأنه غير مستخدم من برنامج آخر.';

  @override
  String get errcMicSilent =>
      'مدخل الميكروفون لا يرسل أي صوت. تأكد من توصيل الميكروفون وأنه غير مكتوم.';

  @override
  String get liveRecBadPieceNote =>
      'ملف التسجيل غير صالح ولم يقبله MAXCOM. يُحتفظ بكل جزء كما هو.';

  @override
  String get linkTitle => 'ربط MAXCOM Kiosk Box';

  @override
  String get linkEntryIntro =>
      'اربط جهازَي MAXCOM Kiosk Box جرى إعدادهما بالفعل. يصبح أحدهما Box الرئيسي ويتبعه الآخر.';

  @override
  String get linkCheckLan =>
      'لا يمكن ربط MAXCOM Kiosk Box إلا على شبكة Wi-Fi في المصلى.';

  @override
  String get linkCheckLive => 'أوقف البث المباشر أولًا، ثم أعد المحاولة.';

  @override
  String get linkCheckFollower =>
      'MAXCOM Kiosk Box هذا هو Box التابع. أجرِ الربط من Box الرئيسي.';

  @override
  String get linkChoiceShow => 'عرض رمز على هذا التلفاز';

  @override
  String get linkChoiceShowSub => 'يمسح مسؤول Box الآخر الرمز بتطبيقه.';

  @override
  String get linkChoiceScan => 'مسح رمز Box آخر';

  @override
  String get linkChoiceScanSub =>
      'امسح الرمز المعروض على تلفاز Box آخر أو Box جديد.';

  @override
  String get linkPinTitle => 'أكّد برمز PIN';

  @override
  String get linkPinLabel => 'رمز PIN';

  @override
  String linkPinBodyShow(String name) {
    return 'سيعرض $name رمز الربط على التلفاز لمدة 5 دقائق.';
  }

  @override
  String linkPinBodyScan(String name) {
    return 'يلزم رمز PIN لربط MAXCOM Kiosk Box لديك بـ $name.';
  }

  @override
  String get linkPinBodyAgree =>
      'يلزم رمز PIN مرة أخرى لأنه أُدخل منذ مدة طويلة.';

  @override
  String get linkShowCode => 'إظهار الرمز';

  @override
  String linkWaitTitle(String name) {
    return 'رمز الربط على تلفاز $name';
  }

  @override
  String get linkWaitBody =>
      'اطلب من مسؤول Box الآخر مسح الرمز بتطبيق MAX Admin Client المتصل بـ Box الخاص به.';

  @override
  String linkWaitExpires(String time) {
    return 'ينتهي الرمز خلال $time';
  }

  @override
  String get linkWaitFact1 => 'للاستخدام مرة واحدة، صالح 5 دقائق';

  @override
  String get linkWaitFact2 =>
      'موقّع من هذا MAXCOM Kiosk Box. صورة الرمز لا تنفع بعد انتهائه.';

  @override
  String get linkWaitFact3 => 'لا تُنسخ أي بيانات حتى توافق';

  @override
  String get linkWaitClose => 'إغلاق الرمز الآن';

  @override
  String get linkCalling => 'جارٍ فحص جهازَي MAXCOM Kiosk Box';

  @override
  String get linkCallingBody => 'لم تُرسل أي بيانات بعد.';

  @override
  String get linkScanHint =>
      'وجّه الكاميرا إلى رمز الربط على تلفاز MAXCOM Kiosk Box الآخر. يجب أن يكون هذا الهاتف وكلا جهازَي Box على شبكة Wi-Fi نفسها في المصلى.';

  @override
  String get linkScanPasteLabel => 'الصق رمز الربط';

  @override
  String linkConfirmTitle(String name) {
    return 'الربط مع $name؟';
  }

  @override
  String get linkFingerprint => 'بصمة مفتاح ذلك MAXCOM Kiosk Box';

  @override
  String get linkConfirmBody =>
      'تأكد أن هذه البصمة هي ما تتوقعه. لا تُرسل أي بيانات قبل موافقة المسؤولين.';

  @override
  String get linkRescan => 'مسح مرة أخرى';

  @override
  String get linkStopTitle => 'توقف الربط';

  @override
  String linkStopVersion(String name, String release) {
    return 'يعمل MAXCOM Kiosk Box $name بالإصدار $release. حدّث ذلك Box ثم أعد المحاولة.';
  }

  @override
  String linkStopOlder(String name) {
    return 'يعمل MAXCOM Kiosk Box $name بإصدار أقدم. حدّث ذلك Box ثم أعد المحاولة.';
  }

  @override
  String get linkStopOlderUnnamed =>
      'أحد جهازَي MAXCOM Kiosk Box يعمل بإصدار أقدم. حدّث ذلك Box ثم أعد المحاولة.';

  @override
  String get linkStopNothingChanged =>
      'لم يتغير شيء في كلا جهازَي MAXCOM Kiosk Box.';

  @override
  String linkCodeApproveTitle(String name) {
    return 'يريد Box $name الربط';
  }

  @override
  String linkCodeApproveFacts(int users, int content) {
    return 'المستخدمون: $users، عناصر المحتوى: $content';
  }

  @override
  String linkCodeApproveBody(String name) {
    return 'قارن هذا الرمز بالرمز على هاتف مسؤول $name. يجب أن يتطابقا.';
  }

  @override
  String get linkCodeNewBoxBody =>
      'قارن هذا الرمز بالرمز على تلفاز MAXCOM Kiosk Box الجديد. يجب أن يتطابقا.';

  @override
  String get linkApprove => 'موافق';

  @override
  String get linkReject => 'رفض';

  @override
  String get linkSameCode => 'الرمز متطابق';

  @override
  String get linkCodeNoData =>
      'لم تُنسخ أي بيانات بعد. بعد الموافقة تجيب عن سؤالين.';

  @override
  String get linkCodeShowTitle => 'أرِ هذا الرمز لمسؤول Box الآخر';

  @override
  String linkWaitingApproval(String name) {
    return 'في انتظار موافقة مسؤول $name';
  }

  @override
  String get linkCodeMismatchTitle => 'الرمز غير متطابق؟';

  @override
  String get linkCodeMismatch => 'اضغط إلغاء. ربما يحاول Box آخر الربط.';

  @override
  String get linkBoxThis => 'هذا Box';

  @override
  String linkBoxThisNamed(String name) {
    return '$name (هذا Box)';
  }

  @override
  String get linkQIntroTitle => 'تم الاتصال، ولم تتغير أي بيانات بعد';

  @override
  String linkQIntro(String a, String b) {
    return '$a و$b يعرف كل منهما الآخر الآن. أجب عن الأسئلة أدناه. يرى المسؤول الآخر الإجابات نفسها ويضغط «موافق» فيبدأ الربط.';
  }

  @override
  String get linkQ1Title => 'بيانات أي MAXCOM Kiosk Box تبقى؟';

  @override
  String get linkQ1Hint => 'تُستبدل بيانات Box الآخر.';

  @override
  String get linkQ2Title => 'أي MAXCOM Kiosk Box يصبح الرئيسي؟';

  @override
  String get linkQ2Hint =>
      'يحتفظ Box الرئيسي بالبيانات ويتصل بالسحابة وYouTube ويرسل نسخة إلى Box التابع خلال ثوانٍ. تُدار الهواتف والآيباد عبر Box الرئيسي فقط.';

  @override
  String get linkQ3Title => 'هواتف مستخدمي Box الآخر';

  @override
  String linkQ3Hint(String name) {
    return 'مستخدمو $name الذين لديهم هاتف، سواء استُبدلت بياناتهم أم نُقلت إلى Box الرئيسي.';
  }

  @override
  String get linkQ3Direct => 'الاتصال مباشرة بـ Box الرئيسي';

  @override
  String get linkQ3DirectHint =>
      'كل من لديه هاتف، بمن فيهم المسؤولون، يتصل بـ Box الرئيسي بنفسه دون رمز انضمام. وافق المسؤولان كلاهما برمز PIN.';

  @override
  String get linkQ3Code => 'طلب رمز انضمام للمسؤولين';

  @override
  String get linkQ3CodeHint =>
      'يتصل الآخرون بأنفسهم. يحتاج المسؤولون إلى رمز انضمام من مسؤول في Box الرئيسي.';

  @override
  String get linkFactContent => 'المحتوى';

  @override
  String linkFactContentValue(int content, int posters, int videos) {
    return 'العناصر: $content، الملصقات: $posters، الفيديو: $videos';
  }

  @override
  String get linkFactFinance => 'السجلات المالية';

  @override
  String get linkFactPeople => 'المستخدمون';

  @override
  String get linkFactLastEdit => 'آخر تعديل';

  @override
  String get linkNoEdit => 'لا تعديلات';

  @override
  String get linkFactDevice => 'الجهاز';

  @override
  String get linkFactStorage => 'المساحة الفارغة';

  @override
  String get linkFactYoutube => 'YouTube';

  @override
  String get linkFactCloud => 'سحابة MAXCOM';

  @override
  String get linkYes => 'نعم';

  @override
  String get linkNo => 'لا';

  @override
  String get linkDeviceWindows => 'حاسوب Windows';

  @override
  String get linkDeviceAndroid => 'Box أندرويد';

  @override
  String get linkDeviceOther => 'MAXCOM Kiosk Box';

  @override
  String get linkConnCable => 'سلكي';

  @override
  String get linkConnWifi => 'Wi-Fi';

  @override
  String get linkRecommended => 'موصى به';

  @override
  String linkAdvice(String name, String hardware) {
    return 'الموصى به: $name ($hardware)';
  }

  @override
  String get linkFixedNew => 'MAXCOM Kiosk Box الجديد لا يحتوي على بيانات';

  @override
  String linkFixedFollowers(String name) {
    return 'لدى $name جهاز MAXCOM Kiosk Box تابع بالفعل، لذلك يبقى هو Box الرئيسي وتبقى بياناته.';
  }

  @override
  String get linkCaseXOff =>
      'في هذا الإصدار يجب أن يكون MAXCOM Kiosk Box الرئيسي هو الذي تبقى بياناته.';

  @override
  String get linkCrossTitle => 'البيانات وBox الرئيسي مختلفان';

  @override
  String linkCrossBody(String kept, String master, String other) {
    return 'تُنسخ بيانات $kept مرة واحدة إلى $master ثم يصبح $master MAXCOM Kiosk Box الرئيسي. ويصبح $other Box التابع.';
  }

  @override
  String get linkReplacedTitle => 'ما سيُستبدل';

  @override
  String linkReplacedLine(
    String name,
    int content,
    int posters,
    int videos,
    int finance,
    String kept,
  ) {
    return 'ستُستبدل بيانات $name: العناصر $content، والملصقات $posters، والفيديو $videos، والسجلات المالية $finance. وتبقى بيانات $kept.';
  }

  @override
  String linkReplacedNone(String kept) {
    return 'لا شيء يُستبدل. تبقى كل بيانات $kept.';
  }

  @override
  String linkBackupLine(String time) {
    return 'تُؤخذ نسخة احتياطية من كلا جهازَي MAXCOM Kiosk Box أولًا: $time. يمكن فك الربط في أي وقت، ويمكن لكل Box العودة إلى هذه النسخة.';
  }

  @override
  String linkFinanceTick(String name) {
    return 'أفهم أن السجلات المالية لـ $name لن تُدمج. وقد صدّرت التقرير عند الحاجة.';
  }

  @override
  String linkFinanceCount(int n, String name) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'يبقى $n سجل مالي لـ $name في النسخة الاحتياطية.',
      many: 'يبقى $n سجلًا ماليًا لـ $name في النسخة الاحتياطية.',
      few: 'تبقى $n سجلات مالية لـ $name في النسخة الاحتياطية.',
      two: 'يبقى سجلان ماليان لـ $name في النسخة الاحتياطية.',
      one: 'يبقى سجل مالي واحد لـ $name في النسخة الاحتياطية.',
    );
    return '$_temp0';
  }

  @override
  String get linkFinanceFirst => 'ضع علامة على تأكيد السجلات المالية أولًا.';

  @override
  String get linkMore => 'تفاصيل أخرى';

  @override
  String linkMorePeople(int a, String nameA, int b, String nameB) {
    return 'يُدمج مستخدمو كلا جهازَي MAXCOM Kiosk Box: $a في $nameA و$b في $nameB.';
  }

  @override
  String linkMoreYoutubeKept(String name) {
    return 'YouTube: يبقى تسجيل الدخول في $name.';
  }

  @override
  String get linkMoreYoutubeAgain =>
      'YouTube: تحتاج إلى تسجيل الدخول مرة أخرى بعد الربط.';

  @override
  String get linkMoreCloud => 'السحابة: يحدّث Box الرئيسي النسخة السحابية.';

  @override
  String get linkMoreCamera =>
      'كاميرا المصلى: تتبع إعدادات الكاميرا البيانات التي تبقى.';

  @override
  String get linkMoreBrowser =>
      'تحتاج شاشات المتصفح إلى اقتران جديد بعد الربط.';

  @override
  String linkAgreeButton(String kept, String master) {
    return 'موافق: تبقى بيانات $kept ويصبح $master Box الرئيسي';
  }

  @override
  String linkWaitingFor(String name) {
    return 'في انتظار $name';
  }

  @override
  String linkNameAgreed(String name) {
    return '$name: موافق';
  }

  @override
  String linkNameNotYet(String name) {
    return '$name: لم يوافق بعد';
  }

  @override
  String get linkAnswersChangeable =>
      'يمكنك تغيير الإجابات حتى يوافق المسؤولان.';

  @override
  String get linkStaleNotice =>
      'غيّر المسؤول الآخر الاختيارات. راجعها ووافق مرة أخرى.';

  @override
  String get linkProgressTitle => 'الربط قيد التنفيذ';

  @override
  String get linkProgressStarting => 'يبدأ الربط';

  @override
  String linkProgressStep(int n, int total, String name) {
    return 'الخطوة $n من $total: $name';
  }

  @override
  String linkProgressStepPercent(int n, int total, String name, int percent) {
    return 'الخطوة $n من $total: $name، $percent%';
  }

  @override
  String get linkProgressNote =>
      'لا تُطفئ أيًّا من جهازَي MAXCOM Kiosk Box. تُرفض التعديلات حتى يكتمل الربط.';

  @override
  String get linkStepBackup => 'نسخ البيانات احتياطيًا';

  @override
  String get linkStepPeople => 'دمج المستخدمين';

  @override
  String get linkStepCommit => 'إتمام الربط';

  @override
  String get linkStepFinish => 'إنهاء الربط';

  @override
  String get linkStepWorking => 'ربط MAXCOM Kiosk Box';

  @override
  String get linkDoneTitle => 'اكتمل الربط';

  @override
  String get linkDoneBody =>
      'جهازا MAXCOM Kiosk Box مرتبطان الآن. تُدار الإعدادات والمحتوى من Box الرئيسي.';

  @override
  String linkDoneMaster(String master, String other) {
    return 'أصبح $master MAXCOM Kiosk Box الرئيسي ويتبعه $other.';
  }

  @override
  String get linkDoneBackup =>
      'حُفظت النسختان الاحتياطيتان لكلا جهازَي MAXCOM Kiosk Box. يمكن فك الربط في أي وقت.';

  @override
  String get linkDoneNext =>
      'مستخدمو MAXCOM Kiosk Box التابع: انضموا إلى Box الرئيسي برمز الانضمام ثم عيّنوا رمز PIN جديدًا.';

  @override
  String get linkDoneList => 'عرض شاشات التلفاز وMAXCOM Kiosk Box';

  @override
  String get linkDoneClose => 'تم';

  @override
  String get linkFailedTitle => 'أُلغي الربط';

  @override
  String linkFollowerTitle(String name) {
    return 'يُدار مصلاك الآن من MAXCOM Kiosk Box الرئيسي $name.';
  }

  @override
  String get linkFollowerTitleNoName =>
      'يُدار مصلاك الآن من MAXCOM Kiosk Box الرئيسي.';

  @override
  String get linkCodePinRequired => 'أدخل رمز PIN للمتابعة.';

  @override
  String get linkCodeWrongPin => 'رمز PIN غير صحيح. أعد المحاولة.';

  @override
  String get linkCodeLocked => 'رمز PIN مقفل مؤقتًا. أعد المحاولة بعد قليل.';

  @override
  String get linkCodeWrongStep => 'تغيرت هذه الخطوة. تم تحديث الشاشة.';

  @override
  String get linkCodeWrongSide => 'هذا الزر لمسؤول Box الآخر.';

  @override
  String get linkCodeSessionOpen =>
      'هناك ربط جارٍ على هذا MAXCOM Kiosk Box. ألغِه أو انتظر حتى ينتهي.';

  @override
  String get linkCodeNoHttps =>
      'ليس لدى هذا MAXCOM Kiosk Box اتصال آمن (HTTPS) بعد، لذلك لا يمكن ربطه.';

  @override
  String get linkCodeLinkLocked =>
      'محاولات ربط فاشلة كثيرة جدًا. أعد المحاولة بعد ساعة.';

  @override
  String get linkCodeBadQr => 'هذا ليس رمز ربط صالحًا لـ MAXCOM Kiosk Box.';

  @override
  String get linkCodeSameBox =>
      'هذا Box الخاص بك. امسح الرمز على تلفاز Box الآخر.';

  @override
  String get linkCodeCodeUsed => 'استُخدم هذا الرمز من قبل. اطلب رمزًا جديدًا.';

  @override
  String get linkCodeCodeExpired => 'انتهى هذا الرمز. اطلب رمزًا جديدًا.';

  @override
  String get linkCodePeerUnreachable =>
      'تعذّر الوصول إلى MAXCOM Kiosk Box الآخر. تأكد أن كلا جهازَي Box على شبكة Wi-Fi نفسها في المصلى.';

  @override
  String get linkCodePeerRefused =>
      'لم يقبل Box الآخر الطلب. راجع وأعد المحاولة.';

  @override
  String get linkCodeBadHello =>
      'MAXCOM Kiosk Box الذي أجاب ليس Box الموجود في الرمز. لم يستمر الربط.';

  @override
  String get linkCodeVersion =>
      'يجب أن يعمل كلا جهازَي MAXCOM Kiosk Box بالإصدار نفسه. حدّث Box الأقدم ثم أعد المحاولة.';

  @override
  String get linkCodeBothHaveFollowers =>
      'لدى كلا جهازَي MAXCOM Kiosk Box جهاز Box تابع بالفعل. لا يمكن ربط Box الرئيسي إلا بجهاز Box ليس له تابع.';

  @override
  String get linkCodeBothNew =>
      'لم يُعَدّ أيٌّ من جهازَي MAXCOM Kiosk Box بعد. جهّز أحدهما أولًا.';

  @override
  String get linkCodeFixedAnswer =>
      'لا يمكن تغيير هذه الإجابة لجهازَي MAXCOM Kiosk Box هذين.';

  @override
  String get linkCodeKeepNewBox =>
      'MAXCOM Kiosk Box الجديد ليس لديه بيانات لإبقائها.';

  @override
  String get linkCodeFinanceTick =>
      'ضع علامة على أنك تفهم أن السجلات المالية لا تُدمج.';

  @override
  String get linkCodeRejected => 'رُفض الربط.';

  @override
  String get linkCodeLinking => 'الربط قيد التنفيذ. حاول بعد قليل.';

  @override
  String get linkCodeNotFound => 'لم يُعثر على ذلك MAXCOM Kiosk Box.';

  @override
  String get linkCodeBadMessage => 'الإجابة غير صالحة. أعد المحاولة.';

  @override
  String get linkCodeUnknown => 'تعذّر متابعة الربط. أعد المحاولة.';

  @override
  String get linkOutcomeFailed =>
      'تعذّر إتمام الربط. افحص حالة كلا جهازَي MAXCOM Kiosk Box ثم أعد المحاولة.';

  @override
  String get linkOutcomeCancelled => 'ألغيت الربط. لم يتغير شيء.';

  @override
  String get linkOutcomeCancelledByPeer =>
      'ألغى مسؤول Box الآخر الربط. لم يتغير شيء.';

  @override
  String get linkOutcomeRejectedByPeer =>
      'رفض مسؤول Box الآخر الربط. لم يتغير شيء.';

  @override
  String get linkOutcomeExpired =>
      'انتهى الوقت قبل اكتمال الربط. لم يتغير شيء.';

  @override
  String get linkOutcomeApproveTimeout =>
      'لم تتم الموافقة على الرمز خلال دقيقتين. لم يتغير شيء.';

  @override
  String get linkOutcomeRestart =>
      'أُعيد تشغيل Box أثناء الربط. لم يتغير شيء؛ ابدأ الربط من جديد.';

  @override
  String get tvsTitle => 'شاشات التلفاز وMAXCOM Kiosk Box';

  @override
  String get tvsIntro =>
      'MAXCOM Kiosk Box رئيسي واحد للمصلى كله. تُضبط الإعدادات والمحتوى مرة واحدة وتتبعها كل الشاشات خلال ثوانٍ.';

  @override
  String tvsCount(int a, int b) {
    return 'الشاشات المتصلة: $a من $b';
  }

  @override
  String get tvsSectionBoxes => 'MAXCOM Kiosk Box';

  @override
  String get tvsSectionBrowsers => 'شاشات المتصفح';

  @override
  String get tvsMainBox => 'Box الرئيسي';

  @override
  String get tvsFollowerBox => 'Box التابع';

  @override
  String get tvsBrowserScreen => 'شاشة متصفح';

  @override
  String tvsRoleLine(String role, String version) {
    return '$role، الإصدار $version';
  }

  @override
  String get tvsConnected => 'متصل';

  @override
  String tvsAwaySince(String when) {
    return 'لا اتصال منذ $when';
  }

  @override
  String get tvsNeverSeen => 'لم يتصل بعد';

  @override
  String tvsNotSeenSince(String date) {
    return 'لم يُشاهد منذ $date';
  }

  @override
  String get tvsRemoveStaleBody =>
      'الإزالة: يُفرَّغ هذا MAXCOM Kiosk Box بما في ذلك نسخته الاحتياطية. إذا أُعيد تشغيل هذا Box وهو لا يزال تابعًا، فإنه يُفرِّغ نفسه.';

  @override
  String tvsLinkedOn(String date) {
    return 'رُبط في $date';
  }

  @override
  String get tvsRemoved => 'أُزيل';

  @override
  String tvsRemovedOn(String date) {
    return 'أُزيل في $date';
  }

  @override
  String get tvsOpenSettings => 'إعدادات هذه الشاشة';

  @override
  String get tvsRemove => 'إزالة';

  @override
  String tvsRemoveTitle(String name) {
    return 'إزالة $name؟';
  }

  @override
  String get tvsRemoveBody =>
      'الإزالة: يُفرَّغ هذا MAXCOM Kiosk Box بما في ذلك نسخته الاحتياطية.';

  @override
  String tvsRemovedToast(String name) {
    return 'أُزيل $name.';
  }

  @override
  String get tvsLinkOther => 'ربط MAXCOM Kiosk Box آخر';

  @override
  String get tvsOlderBox =>
      'هذا MAXCOM Kiosk Box لا يدعم الربط بعد. حدّثه أولًا.';

  @override
  String get tvsEmpty => 'لا توجد شاشات للعرض.';

  @override
  String get tvEdTitle => 'إعدادات هذه الشاشة';

  @override
  String tvEdFor(String name) {
    return 'لـ $name فقط. تتبع الشاشات الأخرى إعدادات المصلى.';
  }

  @override
  String get tvEdName => 'اسم الشاشة';

  @override
  String get tvEdFollows => 'يتبع المصلى';

  @override
  String get tvEdChanged => 'تغيّر';

  @override
  String get tvEdReset => 'إعادة ضبط';

  @override
  String get tvEdLiveSection => 'البث المباشر';

  @override
  String get tvEdShow => 'عرض البث على هذه الشاشة';

  @override
  String get tvEdShowYes => 'عرض';

  @override
  String get tvEdShowNo => 'لا يُعرض';

  @override
  String get tvEdShowOn => 'تُعرض كاميرا الدرس';

  @override
  String get tvEdShowOff => 'تبقى الشاشة على العرض المعتاد';

  @override
  String get tvEdSound => 'صوت البث';

  @override
  String get tvEdSoundYes => 'بصوت';

  @override
  String get tvEdSoundNo => 'بدون صوت';

  @override
  String get tvEdSoundOn => 'الصوت من هذه الشاشة';

  @override
  String get tvEdSoundOff => 'صورة فقط (لتفادي الصدى)';

  @override
  String get tvEdVolume => 'مستوى صوت البث';

  @override
  String get tvEdDisplay => 'العرض';

  @override
  String get tvEdTemplate => 'القالب';

  @override
  String get tvEdTemplatePickTitle => 'القالب لهذه الشاشة';

  @override
  String get tvEdTemplatePickHint =>
      'اختر قالبًا لهذه الشاشة فقط أو اتبع المصلى.';

  @override
  String get tvEdLang => 'لغة الشاشة';

  @override
  String get tvEdLangAuto => 'تلقائي';

  @override
  String get tvEdLangMs => 'Bahasa Melayu';

  @override
  String get tvEdLangEn => 'English';

  @override
  String get tvEdLangAr => 'العربية';

  @override
  String get tvEdContent => 'المحتوى';

  @override
  String get tvEdHide => 'الأنواع المخفية على هذه الشاشة';

  @override
  String get tvEdHideNone => 'لا شيء؛ تُعرض كل الأنواع';

  @override
  String get tvEdHideHint =>
      'اضغط للإخفاء على هذه الشاشة. يبقى المحتوى ظاهرًا على الشاشات الأخرى. لا يمكن إخفاء أوقات الصلاة والأذان والإقامة.';

  @override
  String get tvEdSounds => 'أصوات الشاشة';

  @override
  String get tvEdBeeps => 'تنبيهات أوقات الصلاة';

  @override
  String get tvEdBeepsSub => 'قبل الأذان والإقامة';

  @override
  String get tvEdAzan => 'الأذان';

  @override
  String get tvEdAzanSub => 'يُشغَّل على هذه الشاشة';

  @override
  String get tvEdAzanOffSub => 'لا يُشغَّل (شاشة قريبة تشغّله)';

  @override
  String get tvEdTilawah => 'التلاوة';

  @override
  String get tvEdTilawahSub => 'قبل الفجر ويوم الجمعة';

  @override
  String get tvEdOn => 'تشغيل';

  @override
  String get tvEdOff => 'إيقاف';

  @override
  String get tvEdSaved => 'حُفظت إعدادات الشاشة.';

  @override
  String get tvKindKuliah => 'الدروس';

  @override
  String get tvKindPengumuman => 'الإعلانات';

  @override
  String get tvKindTicker => 'النص المتحرك';

  @override
  String get tvKindPoster => 'الملصقات';

  @override
  String get tvKindVideo => 'الفيديو';

  @override
  String get tvKindProgramKhas => 'البرامج الخاصة';

  @override
  String get tvKindTakwim => 'التقويم';

  @override
  String get tvKindHadis => 'الأحاديث';

  @override
  String get tvKindWorldTime => 'أوقات العالم';

  @override
  String get tvKindTugasan => 'المهام';

  @override
  String get tvKindZikir => 'الأذكار';

  @override
  String get tvKindTabung => 'صندوق المصلى';

  @override
  String backupLine(String time, String size) {
    return 'نسخة احتياطية قبل الربط: $time، $size';
  }

  @override
  String get backupDrop => 'حذف النسخة الاحتياطية';

  @override
  String get backupDropTitle => 'حذف النسخة الاحتياطية؟';

  @override
  String backupDropBody(String date) {
    return 'بعد ذلك لا يمكن لهذا Box العودة إلى بيانات $date.';
  }

  @override
  String get backupWordDrop => 'حذف';

  @override
  String backupConfirmLabel(String word) {
    return 'اكتب $word للتأكيد';
  }

  @override
  String backupKeptLine(String date) {
    return 'يمكن تغيير هذا الاختيار حتى $date';
  }

  @override
  String get backupKeptDrop => 'حذف البيانات القديمة';

  @override
  String get backupKeptDropTitle => 'حذف البيانات القديمة؟';

  @override
  String backupKeptDropBody(String size) {
    return 'تُحذف البيانات القديمة ($size) ولا يمكن استرجاعها.';
  }

  @override
  String get backupRestore => 'العودة إلى البيانات قبل الربط';

  @override
  String get backupRestoreTitle => 'العودة إلى البيانات قبل الربط؟';

  @override
  String backupRestoreBody(String date) {
    return 'تعود البيانات إلى حالة $date. يُعاد تشغيل هذا Box. تبقى هواتف المسؤولين تعمل، وتنضم الهواتف الأخرى إليه من جديد برمز QR من المسؤول.';
  }

  @override
  String get backupWordRestore => 'استعادة';

  @override
  String get backupDroppedToast => 'حُذفت النسخة الاحتياطية.';

  @override
  String get backupKeptDroppedToast => 'حُذفت البيانات القديمة.';

  @override
  String get backupRestoredToast =>
      'يُعاد تشغيل هذا Box. يجب أن ينضم كل هاتف إليه من جديد.';

  @override
  String get linkCodeHasFollowers =>
      'لا يزال لدى هذا Box أجهزة تابعة. أزلها أولًا.';

  @override
  String get linkCodeKeptExists =>
      'ما زالت البيانات القديمة محفوظة. احذفها أولًا.';

  @override
  String get linkCodeOtherVolume =>
      'النسخة الاحتياطية على وحدة تخزين أخرى ولا يمكن استعادتها هنا.';

  @override
  String get linkCodeConfirmRequired => 'اكتب كلمة التأكيد أولًا.';

  @override
  String get linkCodeNoBackup => 'لا توجد نسخة احتياطية بعد الآن.';

  @override
  String linkCodeKeptData(String date) {
    return 'البيانات القديمة محفوظة حتى $date. احذف البيانات القديمة لتربط الآن.';
  }

  @override
  String get linkCodeKeptDataNoDate =>
      'البيانات القديمة ما زالت محفوظة. احذف البيانات القديمة لتربط الآن.';

  @override
  String get liveViewersTitle => 'الشاشات التي تعرض البث';

  @override
  String get liveViewerPlaying => 'تعرض';

  @override
  String get liveViewerConnecting => 'تتصل';

  @override
  String get liveViewerOff => 'لا تعرض البث';

  @override
  String get peopleTabScreens => 'التلفاز وBox';

  @override
  String get linkPeopleTitle => 'المستخدمون بعد الربط';

  @override
  String linkPeopleAdded(int count, String box) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'عدد الأشخاص المضافين من $box: $count',
      one: 'أُضيف شخص واحد من $box',
    );
    return '$_temp0';
  }

  @override
  String linkPeopleAddedNone(String box) {
    return 'لا يوجد أشخاص جدد من $box للإضافة.';
  }

  @override
  String get linkPeopleSameTitle => 'الشخص نفسه (رقم الهاتف نفسه)';

  @override
  String get linkPeopleSameHint =>
      'هم موجودون في كلا جهازَي Box ويُذكرون مرة واحدة فقط. تبقى أدوارهم في Box المحتفظ به سارية.';

  @override
  String get linkPeopleRolesTitle => 'أدوار مختلفة';

  @override
  String linkPeopleRoleHead(String name, String phone4) {
    return '$name، الهاتف المنتهي بـ $phone4';
  }

  @override
  String linkPeopleRoleStays(String roles) {
    return 'يبقى: $roles';
  }

  @override
  String linkPeopleRoleOther(String box, String roles) {
    return 'في $box: $roles';
  }

  @override
  String linkPeopleRoleAddLabel(String box) {
    return 'إضافة دور واحد من $box:';
  }

  @override
  String get linkPeopleRoleChangeNote =>
      'هذا الاختيار يُنشئ مراجعة جديدة. تُلغى موافقة المسؤولَين ويجب إعطاؤها من جديد.';

  @override
  String get linkPeopleNoRole => 'بلا دور';

  @override
  String get linkPeopleNamesTitle => 'الاسم نفسه';

  @override
  String linkPeopleNameAsk(String name, String box, String keptName) {
    return '$name في $box يحمل الاسم نفسه الذي يحمله $keptName، لكن رقم هاتفه غير مطابق.';
  }

  @override
  String get linkPeopleSameYes => 'الشخص نفسه';

  @override
  String get linkPeopleSameNo => 'شخص مختلف';

  @override
  String get linkPeopleAdminsTitle => 'المسؤولون بعد الربط';

  @override
  String get linkPeopleAdminsNone => 'لا يوجد مسؤولون';

  @override
  String linkPeopleTickets(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'سيُطلب من $n هاتف الاتصال بـ Box الرئيسي',
      many: 'سيُطلب من $n هاتفًا الاتصال بـ Box الرئيسي',
      few: 'سيُطلب من $n هواتف الاتصال بـ Box الرئيسي',
      two: 'سيُطلب من هاتفين الاتصال بـ Box الرئيسي',
      one: 'سيُطلب من هاتف واحد الاتصال بـ Box الرئيسي',
      zero: 'لن يُطلب من أي هاتف الاتصال بـ Box الرئيسي',
    );
    return '$_temp0';
  }

  @override
  String get linkCodePeopleAnswer =>
      'لم تعد اختيارات المستخدمين تناسب القوائم. راجع قسم المستخدمين أعلاه.';

  @override
  String moveAskTitle(String master) {
    return 'يُدار مصلاك الآن من MAXCOM Kiosk Box الرئيسي $master. هل تتصل الآن؟';
  }

  @override
  String get moveAskBody =>
      'نقرة واحدة، ثم حدّد رمز PIN جديدًا. لا تحتاج إلى رمز انضمام.';

  @override
  String get moveConnect => 'اتصل الآن';

  @override
  String get moveLater => 'لاحقًا';

  @override
  String get moveChecking => 'جارٍ فحص Box الخاص بك';

  @override
  String movePinBody(String master) {
    return 'حدّد رمز PIN جديدًا لـ $master. لا يُنقل رمز PIN القديم.';
  }

  @override
  String moveWorking(String master) {
    return 'جارٍ الاتصال بـ $master';
  }

  @override
  String moveDone(String master) {
    return 'أنت الآن متصل بـ $master.';
  }

  @override
  String get moveDoneButton => 'متابعة';

  @override
  String get moveNeedCodeTitle => 'مطلوب رمز انضمام';

  @override
  String moveNeedCode(String master) {
    return 'اطلب رمز انضمام من مسؤول $master.';
  }

  @override
  String get moveNeedCodeNoName => 'اطلب رمز انضمام من المسؤول.';

  @override
  String get moveAway =>
      'افتح التطبيق على شبكة Wi-Fi المصلى مرة واحدة للاتصال بـ Box الرئيسي';

  @override
  String get moveTooMany => 'محاولات كثيرة جدًا. أعد المحاولة بعد قليل.';

  @override
  String get moveWrongBox =>
      'الـ Box الذي ردّ ليس Box الرئيسي المذكور. لم يتغيّر شيء.';

  @override
  String get moveBadPointer =>
      'تعذّرت قراءة ردّ Box القديم. أعد المحاولة أو اطلب رمز انضمام من المسؤول.';

  @override
  String get moveRetry => 'إعادة المحاولة';

  @override
  String get moveJoinScan => 'مسح رمز الانضمام';

  @override
  String get moveJoinPaste => 'لصق الرمز';

  @override
  String get moveJoinHint =>
      'ينشئ مسؤول Box الرئيسي رمز الانضمام في «المستخدمون والأجهزة». امسح رمز QR هذا أو الصق نصه.';

  @override
  String get moveJoinCodeLabel => 'رمز الانضمام';

  @override
  String get moveBannerTitle => 'الاتصال بـ Box الرئيسي';

  @override
  String get moveBannerBody =>
      'يُدار مصلّاك الآن من Box الرئيسي. اتصل لمواصلة استخدام التطبيق.';

  @override
  String get openByNameTitle => 'افتح عبر اسم MAXCOM';

  @override
  String openByNameBody(String origin) {
    return 'قد يتغيّر عنوان IP الخاص بـ MAXCOM. إذا سُجّل هذا الـ iPad أو الحاسوب عبر عنوان IP، فسيلزم تسجيله مجددًا عند تغيّر العنوان. افتح $origin وامسح هذا الرمز مرة أخرى هناك.';
  }

  @override
  String openByNameButton(String host) {
    return 'افتح $host';
  }

  @override
  String get openByNameKeepIp => 'المتابعة بعنوان IP';

  @override
  String openByNameDeviceBody(String origin) {
    return 'سُجّل هذا الجهاز عبر عنوان IP. إذا تغيّر عنوان MAXCOM فلن يمكن استخدام هذا التسجيل بعد الآن. للإبقاء عليه، افتح $origin وسجّل هذا الجهاز هناك.';
  }

  @override
  String get liveDestUnconfirmed => 'لم يُؤكَّد مع MAXCOM بعد';

  @override
  String get liveDestSaving => 'جارٍ حفظ الاختيار';

  @override
  String get liveDestPerBoxNote =>
      'يُحفظ هذا الاختيار لهذا MAXCOM Kiosk Box فقط. يستخدم كل MAXCOM Kiosk Box قناته الخاصة على YouTube.';

  @override
  String get liveDestRecUnavailable => 'التسجيل: غير متاح';

  @override
  String get liveMineTitle => 'بثك ما زال جاريًا';

  @override
  String get liveMineResume => 'استئناف';

  @override
  String get liveMineStillSending => 'ما زال البث يُرسل من هذا الهاتف';

  @override
  String get liveStoppedCameraLost =>
      'أُوقف البث بسبب انقطاع الكاميرا الخارجية';

  @override
  String get liveStoppedByBox => 'أوقف MAXCOM البث';

  @override
  String get liveStoppedByAdmin => 'أوقف أحد المسؤولين البث';

  @override
  String get liveVideoPathLabel => 'يُؤخذ الفيديو بواسطة';

  @override
  String get liveVideoPathDevice => 'هذا الهاتف';

  @override
  String get liveVideoPathBox => 'MAXCOM Kiosk Box';

  @override
  String get liveVideoPathBoxNote =>
      'الهاتف يتحكم في البث فقط. التسجيل على الهاتف غير متاح.';

  @override
  String get liveCamCtlTitle => 'التحكم بالكاميرا';

  @override
  String get liveCamCtlBrightness => 'السطوع';

  @override
  String get liveCamCtlBrightnessDown => 'تقليل السطوع';

  @override
  String get liveCamCtlBrightnessUp => 'زيادة السطوع';

  @override
  String get liveCamCtlPosition => 'الموضع';

  @override
  String get liveCamCtlHome => 'الأصلي';

  @override
  String get liveCamCtlTracking => 'التتبع التلقائي';

  @override
  String get liveCamCtlSent => 'تم إرسال الأمر إلى الكاميرا';

  @override
  String get liveCamCtlConfirmed => 'استجابت الكاميرا';

  @override
  String get liveCamCtlFailed => 'لم يصل الأمر إلى الكاميرا';

  @override
  String get liveCamCtlAllow => 'السماح بالتحكم بالكاميرا';

  @override
  String get liveCamCtlAllowNote =>
      'فقط للكاميرات التي تدعم التحكم عبر الشبكة.';

  @override
  String get liveCamCtlApply => 'تطبيق إعدادات الكاميرا';

  @override
  String get liveCamCtlFocus => 'التركيز';

  @override
  String get liveCamCtlFocusContinuous => 'مستمر';

  @override
  String get liveCamCtlFocusSingle => 'مرة واحدة';

  @override
  String get liveCamCtlFocusManual => 'يدوي';

  @override
  String get liveCamCtlTrackingOff => 'إيقاف';

  @override
  String get liveCamCtlTrackingHuman => 'شخص';

  @override
  String get liveCamCtlApplyOnLive => 'التطبيق عند بدء البث';

  @override
  String get liveCamCtlProfileTitle => 'إعدادات الكاميرا';

  @override
  String get liveCamCtlAllowNa => 'غير متاح لهذه الكاميرا.';

  @override
  String get liveCamCtlScanning => 'جارٍ فحص الكاميرا...';

  @override
  String get liveCamCtlScanningNote =>
      'يسأل MAXCOM الكاميرا عمّا يمكن التحكم به، ولا يستغرق ذلك عادةً سوى ثوانٍ.';

  @override
  String get liveCamCtlSupported => 'يمكن التحكم بهذه الكاميرا من MAXCOM';

  @override
  String liveCamCtlModel(String model) {
    return 'الطراز $model';
  }

  @override
  String get liveCamCtlVia => 'عبر';

  @override
  String get liveCamCtlCheckAgain => 'إعادة الفحص';

  @override
  String get liveCamCtlCheckNotDuringLive =>
      'لا يمكن فحص الكاميرا أثناء البث المباشر.';

  @override
  String get liveCamCtlStdNote =>
      'يجري التحكم بهذه الكاميرا عبر معيار عام، لذا لا يتاح سوى الموضع والعودة إلى الوضع الأصلي.';

  @override
  String get liveCamCtlNoneTitle => 'لا يمكن التحكم بهذه الكاميرا من MAXCOM.';

  @override
  String get liveCamCtlNoneNote =>
      'تبقى الصورة والصوت كالمعتاد. إن غُيّرت إعدادات الكاميرا للتو، فأعد الفحص.';

  @override
  String get liveCamCtlBackHome => 'العودة إلى الوضع الأصلي';

  @override
  String get liveCamCtlPowerTitle => 'تشغيل الكاميرا';

  @override
  String get liveCamCtlPowerOn => 'تعمل';

  @override
  String get liveCamCtlPowerStandby => 'في وضع الاستعداد';

  @override
  String get liveCamCtlToStandby => 'وضع الاستعداد';

  @override
  String get liveCamCtlTurnOn => 'تشغيل';

  @override
  String get liveCamCtlPowerNote =>
      'وضع الاستعداد ليس إطفاءً كاملًا، فالكاميرا تبقى متصلة بالشبكة لتتمكن من تشغيلها من هنا.';

  @override
  String get liveCamCtlStandbyNotDuringLive =>
      'لا يمكن إدخال الكاميرا في وضع الاستعداد أثناء البث المباشر.';

  @override
  String get liveCamCtlWakeOnLive => 'تشغيل الكاميرا قبل بدء البث';

  @override
  String get liveCamCtlWakeOnLiveNote =>
      'إن كانت الكاميرا في وضع الاستعداد، يشغّلها MAXCOM أولًا.';

  @override
  String get liveCamCtlStandbyTitle => 'الكاميرا في وضع الاستعداد';

  @override
  String get liveCamCtlStandbyNote =>
      'شغّل الكاميرا أولًا، وبعدها تعمل عناصر التحكم الأخرى.';

  @override
  String get liveCamCtlTurnOnCamera => 'تشغيل الكاميرا';

  @override
  String get liveCamCtlWaking =>
      'الكاميرا قيد التشغيل. ستُفحص حالتها بعد قليل.';

  @override
  String get liveCamCtlResting =>
      'الكاميرا تدخل وضع الاستعداد. ستُفحص حالتها بعد قليل.';

  @override
  String get liveCameraHeavyWarn =>
      'بث الكاميرا أكبر مما يناسب YouTube. اخفضه في الكاميرا إلى 720p، من 3 إلى 4 Mbps.';

  @override
  String get liveRecNoBoxPullStart =>
      'التسجيل غير معروض لأن الفيديو يُؤخذ بواسطة MAXCOM Kiosk Box. هذا الهاتف لا يستقبل صورة الكاميرا، فلا يوجد ما يُسجَّل على الهاتف. للتسجيل، اختر «يُؤخذ الفيديو بواسطة: هذا الهاتف».';

  @override
  String get liveRecNoBoxPullSummary =>
      'لم يُسجَّل هذا البث على الهاتف لأن الفيديو أُخذ بواسطة MAXCOM Kiosk Box وليس بواسطة هذا الهاتف. إذا تم اختيار YouTube فهناك نسخة من البث على YouTube.';

  @override
  String liveCameraInUseBy(String device, String since) {
    return 'يستخدم $device الكاميرا منذ $since.';
  }

  @override
  String liveCameraInUseByBox(String since) {
    return 'يستخدم MAXCOM Kiosk Box الكاميرا منذ $since.';
  }

  @override
  String get liveCameraJoinNote =>
      'يعرض هذا الهاتف الصورة نفسها عبر MAXCOM ولا يتصل بالكاميرا مباشرة.';

  @override
  String get errcCameraInUse =>
      'يستخدم جهاز آخر الكاميرا. تُشارَك الصورة عبر MAXCOM.';

  @override
  String get errcSourceInUse =>
      'مصدر الفيديو هذا مستخدم الآن في البث المباشر. غيّره بعد انتهاء البث.';

  @override
  String get errcSourceNotFound =>
      'مصدر الفيديو هذا لم يعد موجودًا. اختر مصدرًا آخر.';

  @override
  String get errcSourceError => 'تعذّرت معالجة مصدر الفيديو. أعد المحاولة.';

  @override
  String get errcBoxOld =>
      'يجب تحديث MAXCOM في المصلى قبل ضبط مصادر الفيديو من خارج المصلى.';

  @override
  String get liveWarnWeakPhoneWifi =>
      'إشارة Wi-Fi في الهاتف ضعيفة. قد تتقطع الصورة.';

  @override
  String get errcResumeMismatch =>
      'البث الجاري لا يطابق هذه الاختيارات. أوقف ذلك البث أولًا، ثم ابدأ من جديد.';

  @override
  String get errcYoutubeLiveNotEnabled =>
      'البث المباشر غير مفعّل بعد في قناة YouTube هذه.';

  @override
  String get errcBoxClockWrong =>
      'ساعة MAXCOM غير صحيحة. صحّح الساعة وأعد المحاولة.';

  @override
  String get errcYoutubeBusyOtherBox =>
      'يستخدم MAXCOM Kiosk Box آخر YouTube حاليًا.';

  @override
  String get errcTooManyViewers =>
      'تم بلوغ الحد الأقصى لشاشات عرض البث المباشر';

  @override
  String get errcYoutubeBroadcastOpen =>
      'لم يُغلق بث YouTube بعد. أعد المحاولة بعد بضع دقائق.';

  @override
  String get errcAlreadyUploading => 'تسجيل هذا البث يُرفع حاليًا من جهاز آخر.';

  @override
  String get liveNotifStop => 'إيقاف البث';

  @override
  String get liveNotifTitle => 'MAXCOM يبث الآن';

  @override
  String get uploadNotifTitle => 'MAXCOM يرفع التسجيل';

  @override
  String get uploadNotifChannel => 'رفع التسجيلات';

  @override
  String get syncBoxFailed => 'تعذّرت المزامنة مع MAXCOM';

  @override
  String get settingsChangedElsewhereNow =>
      'تم تغيير هذه الإعدادات للتو في جهاز آخر';

  @override
  String get settingsReload => 'إعادة التحميل';

  @override
  String get settingsMaybeStale => 'قد لا تكون محدّثة';

  @override
  String get cameraResetBody =>
      'ستُعاد الخيارات المتقدمة إلى الوضع الافتراضي. تبقى الكاميرا مفعّلة.';

  @override
  String get cameraFoundByPort => 'أجهزة تستجيب على منفذ الكاميرا';

  @override
  String get uploadReasonNoBox => 'تعذّر الاتصال بـ MAXCOM';

  @override
  String get uploadAwaitingConfirm => 'بانتظار التأكيد';

  @override
  String get uploadErrorEmptyFile => 'ملف التسجيل فارغ';

  @override
  String get uploadEarlierEntry => 'رفع تسجيل سابق';

  @override
  String liveGapReplaceAsk(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other:
          'انقطع البث الأخير لمدة $minutes دقيقة. هل تريد استبداله بالتسجيل الكامل؟',
      few:
          'انقطع البث الأخير لمدة $minutes دقائق. هل تريد استبداله بالتسجيل الكامل؟',
      two: 'انقطع البث الأخير لمدة دقيقتين. هل تريد استبداله بالتسجيل الكامل؟',
      one: 'انقطع البث الأخير لمدة دقيقة واحدة. هل تريد استبداله بالتسجيل الكامل؟',
    );
    return '$_temp0';
  }

  @override
  String get liveGapReplaceYes => 'استبدال';

  @override
  String get liveGapReplaceNo => 'لا';

  @override
  String get liveYoutubeSignOutOtherBoxes =>
      'يجب إعادة ربط أجهزة MAXCOM Kiosk Box الأخرى التي تستخدم حساب YouTube هذا.';

  @override
  String get errcYoutubeClientRefused =>
      'رفضت Google ملف عميل YouTube. تواصل مع مسؤول MAXCOM.';

  @override
  String get errcUploadAbandoned => 'أُلغي هذا الرفع';

  @override
  String get liveStoppedUnattended =>
      'أُوقف البث لأن اتصال الهاتف بـ MAXCOM انقطع لأكثر من 10 دقائق';

  @override
  String get liveWarnCameraH265 =>
      'الكاميرا ترسل فيديو H.265 ولا يمكن بثه عبر MAXCOM. غيّر الكاميرا إلى H.264.';

  @override
  String get unlinkTitle => 'فصل الربط';

  @override
  String unlinkSheetTitle(String name) {
    return 'فصل الربط: $name';
  }

  @override
  String get unlinkSheetLineFollower =>
      'سيعمل هذا Box بمفرده من جديد. اختر البيانات التي سيستخدمها بعد ذلك.';

  @override
  String unlinkSheetLineMaster(String name) {
    return 'سيعمل $name بمفرده. اختر البيانات التي سيستخدمها هذا Box بعد ذلك.';
  }

  @override
  String unlinkEligibleAny(String name) {
    return 'لا يوجد مسؤول سابق نشط لـ $name. ستُعيَّن مسؤولًا عن $name.';
  }

  @override
  String unlinkPhoneNote(String name) {
    return 'بعد ذلك يغادر هذا الهاتف Box الرئيسي وينضم إلى $name. ستعيّن هناك رمز PIN جديدًا.';
  }

  @override
  String unlinkAnsweredBy(String name) {
    return 'أجاب: $name';
  }

  @override
  String unlinkChoiceBack(String date) {
    return 'العودة إلى البيانات قبل الربط (نسخة احتياطية في $date)';
  }

  @override
  String get unlinkChoiceBackNoDate => 'العودة إلى البيانات قبل الربط';

  @override
  String get unlinkChoiceBackNote =>
      'يعود هذا Box كما كان في ذلك التاريخ. التغييرات بعد ذلك لن تكون على هذا Box.';

  @override
  String get unlinkChoiceCarry => 'المتابعة بالبيانات الحالية بشكل منفصل';

  @override
  String get unlinkChoiceCarryNoteFollower =>
      'يحتفظ هذا Box بالمحتوى والإعدادات الحالية ويصبح مصلى مستقلًا.';

  @override
  String get unlinkChoiceCarryNoteMaster =>
      'يحتفظ هذا Box بالبيانات الحالية. لا يتغير شيء على هذا Box.';

  @override
  String get unlinkChoiceEmpty => 'إفراغ هذا Box (العودة إلى شاشة الإعداد)';

  @override
  String get unlinkChoiceEmptyNote =>
      'يُفرَّغ هذا Box ويبدأ من جديد في شاشة الإعداد.';

  @override
  String unlinkNumChanges(int n, String date) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n تغيير منذ $date لن تكون على هذا Box بعد ذلك.',
      many: '$n تغييرًا منذ $date لن تكون على هذا Box بعد ذلك.',
      few: '$n تغييرات منذ $date لن تكون على هذا Box بعد ذلك.',
      two: 'تغييران منذ $date لن يكونا على هذا Box بعد ذلك.',
      one: 'تغيير واحد منذ $date لن يكون على هذا Box بعد ذلك.',
    );
    return '$_temp0';
  }

  @override
  String get unlinkNumNoChanges => 'لا تغييرات منذ إنشاء النسخة الاحتياطية.';

  @override
  String get unlinkNumKept7 => 'تُحفظ البيانات الحالية 7 أيام أخرى ثم تُحذف.';

  @override
  String unlinkNumPeopleLead(String date) {
    return 'تعود قائمة المستخدمين كما كانت في $date.';
  }

  @override
  String unlinkNumPeopleBack(int n, String names) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n شخص حُذفوا بعد ذلك سيعودون: $names.',
      many: '$n شخصًا حُذفوا بعد ذلك سيعودون: $names.',
      few: '$n أشخاص حُذفوا بعد ذلك سيعودون: $names.',
      two: 'شخصان حُذفا بعد ذلك سيعودان: $names.',
      one: 'شخص واحد حُذف بعد ذلك سيعود: $names.',
    );
    return '$_temp0';
  }

  @override
  String unlinkNumPeopleAbsent(int n, String names) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n شخص أُضيفوا بعد ذلك لن يكونوا موجودين: $names.',
      many: '$n شخصًا أُضيفوا بعد ذلك لن يكونوا موجودين: $names.',
      few: '$n أشخاص أُضيفوا بعد ذلك لن يكونوا موجودين: $names.',
      two: 'شخصان أُضيفا بعد ذلك لن يكونا موجودين: $names.',
      one: 'شخص واحد أُضيف بعد ذلك لن يكون موجودًا: $names.',
    );
    return '$_temp0';
  }

  @override
  String unlinkNumFinance(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'يبقى $n قيد مالي في Box الرئيسي. يبدأ هذا Box بدفتر فارغ.',
      many: 'يبقى $n قيدًا ماليًا في Box الرئيسي. يبدأ هذا Box بدفتر فارغ.',
      few: 'تبقى $n قيود مالية في Box الرئيسي. يبدأ هذا Box بدفتر فارغ.',
      two: 'يبقى قيدان ماليان في Box الرئيسي. يبدأ هذا Box بدفتر فارغ.',
      one: 'يبقى قيد مالي واحد في Box الرئيسي. يبدأ هذا Box بدفتر فارغ.',
    );
    return '$_temp0';
  }

  @override
  String get unlinkTickLabel => 'أفهم أن السجلات المالية تبقى في Box الرئيسي.';

  @override
  String unlinkNumVideos(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n مقطع فيديو لا تتسع ولن تُنسخ:',
      many: '$n مقطع فيديو لا تتسع ولن تُنسخ:',
      few: '$n مقاطع فيديو لا تتسع ولن تُنسخ:',
      two: 'مقطعا فيديو لا يتسعان ولن يُنسخا:',
      one: 'مقطع فيديو واحد لا يتسع ولن يُنسخ:',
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
      other: 'حذف المستخدمين الذين جاؤوا من $name ($n شخص)',
      many: 'حذف المستخدمين الذين جاؤوا من $name ($n شخصًا)',
      few: 'حذف المستخدمين الذين جاؤوا من $name ($n أشخاص)',
      two: 'حذف المستخدمين الذين جاؤوا من $name (شخصان)',
      one: 'حذف المستخدمين الذين جاؤوا من $name (شخص واحد)',
    );
    return '$_temp0';
  }

  @override
  String get unlinkYoutubeKept =>
      'YouTube: يحتفظ هذا Box بتسجيل الدخول الذي يستخدمه.';

  @override
  String get unlinkYoutubeReturns =>
      'YouTube: يعود تسجيل الدخول الموجود في النسخة الاحتياطية إلى هذا Box.';

  @override
  String get unlinkYoutubeSignIn =>
      'YouTube: سجّل الدخول مرة أخرى على هذا Box.';

  @override
  String get unlinkYoutubeNone =>
      'YouTube: لا يوجد تسجيل دخول. سجّل الدخول بنفسك على هذا Box (يستغرق نحو دقيقة).';

  @override
  String get unlinkAgree => 'موافق';

  @override
  String get unlinkChangeAnswer => 'تغيير إجابتي';

  @override
  String get unlinkConfirmTitle => 'أكّد هذا الاختيار';

  @override
  String get unlinkConfirmBody =>
      'يترك هذا الاختيار تغييرات خلفه. تُحفظ البيانات المتروكة 7 أيام ثم تُحذف.';

  @override
  String get unlinkAgreePinBody => 'أدخل رمز PIN للموافقة.';

  @override
  String get unlinkWord => 'فصل';

  @override
  String get unlinkSideFollower => 'Box التابع';

  @override
  String get unlinkSideMaster => 'Box الرئيسي';

  @override
  String get unlinkStartBody =>
      'يسأل كل MAXCOM Kiosk Box مسؤوله عمّا سيحدث لبياناته. لا يتغير شيء حتى يوافق الاثنان.';

  @override
  String unlinkStartPhoneNote(String name) {
    return 'المسؤول الذي يجيب عن $name يغادر Box الرئيسي بهاتفه وينضم إلى $name.';
  }

  @override
  String get unlinkStartTimeNote =>
      'إذا لم يجب أحد خلال 20 دقيقة فلا يتغير شيء ويبقى الربط.';

  @override
  String get unlinkStartButton => 'ابدأ';

  @override
  String get unlinkStartPinBody => 'أدخل رمز PIN للبدء.';

  @override
  String get unlinkWaitingTitle => 'بانتظار المسؤول الآخر';

  @override
  String get unlinkWaitingBody =>
      'حُفظت إجابتك. يُفصل الربط بعد موافقة المسؤول الآخر. لا يتغير شيء قبل ذلك.';

  @override
  String get unlinkWaitingOther =>
      'يجيب مسؤول آخر على هاتفه. لا يتغير شيء حتى يوافق الجميع.';

  @override
  String get unlinkProgressTitle => 'جارٍ فصل الربط';

  @override
  String get unlinkProgressStarting => 'جارٍ بدء العمل';

  @override
  String get unlinkProgressNote =>
      'لا تُطفئ أيًّا من جهازَي MAXCOM Kiosk Box حتى ينتهي العمل.';

  @override
  String get unlinkStepCopy => 'نسخ البيانات إلى Box التابع';

  @override
  String get unlinkStepBack => 'استعادة البيانات قبل الربط';

  @override
  String get unlinkStepCarryOn => 'حفظ البيانات الحالية';

  @override
  String get unlinkStepEmpty => 'إفراغ Box';

  @override
  String get unlinkStepJoin => 'بانتظار انضمام الهاتف إلى Box التابع';

  @override
  String unlinkJoinTitle(String name) {
    return 'الاتصال بـ $name';
  }

  @override
  String unlinkJoinBody(String name) {
    return 'هذا الهاتف يتبع الآن $name. عيّن رمز PIN جديدًا للانضمام إليه. يكتمل فصل الربط بعد ذلك.';
  }

  @override
  String unlinkJoinWaitTitle(String name) {
    return 'بانتظار هاتف مسؤول $name';
  }

  @override
  String get unlinkJoinWaitBody =>
      'يكتمل فصل الربط بعد أن ينضم المسؤول إلى ذلك Box بهاتفه ويعيّن رمز PIN. يواصل ذلك Box العمل بمفرده في هذه الأثناء.';

  @override
  String get unlinkDoneTitle => 'فُصل الربط';

  @override
  String unlinkDoneBody(String name) {
    return '$name يعمل الآن بمفرده.';
  }

  @override
  String get unlinkFailedTitle => 'لم يُفصل الربط';

  @override
  String get unlinkKeptSection => 'البيانات القديمة بعد فصل الربط';

  @override
  String get unlinkKeptNone => 'لا توجد بيانات قديمة محفوظة.';

  @override
  String unlinkKeptMasterRow(String name) {
    return 'Box الرئيسي، بعد مغادرة $name';
  }

  @override
  String unlinkKeptFollowerRow(String name) {
    return '$name';
  }

  @override
  String get unlinkKeptChosenBack => 'الاختيار: العودة إلى البيانات قبل الربط';

  @override
  String get unlinkKeptChosenCarry => 'الاختيار: المتابعة بالبيانات الحالية';

  @override
  String get unlinkSwitch => 'تغيير الاختيار';

  @override
  String get unlinkSwitchTitle => 'تغيير الاختيار؟';

  @override
  String unlinkSwitchBodyToBack(String date) {
    return 'يعود هذا Box إلى البيانات قبل الربط. تُحفظ البيانات الحالية حتى $date.';
  }

  @override
  String unlinkSwitchBodyToCarry(String date) {
    return 'يتابع هذا Box بالبيانات الحالية. تُحفظ النسخة الاحتياطية حتى $date.';
  }

  @override
  String get unlinkSwitchedToast => 'تم تغيير الاختيار. هذا Box يعمل الآن.';

  @override
  String get unlinkDropBody => 'تُحذف البيانات القديمة ولا يمكن استعادتها.';

  @override
  String get unlinkCodeOpen => 'هناك عملية فصل ربط قيد التنفيذ.';

  @override
  String get unlinkCodeNotLinked => 'هذا Box لم يعد مرتبطًا.';

  @override
  String get unlinkCodeNotAllowed =>
      'لا يمكنك الإجابة عن هذا Box. يجيب مسؤول آخر.';

  @override
  String get unlinkCodeSamePhone =>
      'لا يمكن لهاتف واحد أن يجيب عن كلا جهازَي Box.';

  @override
  String get unlinkCodeOptionUnavailable => 'هذا الاختيار غير متاح لهذا Box.';

  @override
  String get unlinkCodeStaleSession =>
      'تغيّر فصل الربط هذا أو انتهى. حُدّثت الشاشة.';

  @override
  String get unlinkCodeKeptOver => 'انتهى وقت تغيير الاختيار.';

  @override
  String get unlinkCodeNoKept => 'لا توجد بيانات قديمة محفوظة.';

  @override
  String get unlinkCodeNotLocal =>
      'لا يمكن تنفيذ هذا إلا على شاشة الصيانة في ذلك Box نفسه.';

  @override
  String get unlinkCodeWrongCode => 'رمز الاستعادة غير صحيح.';

  @override
  String get unlinkCodeHasBackup =>
      'لدى هذا Box نسخة احتياطية. استخدم «العودة إلى البيانات قبل الربط».';

  @override
  String unlinkKeptMasterNamed(String master, String follower) {
    return '$master، بعد مغادرة $follower';
  }

  @override
  String unlinkKeptListLine(String date) {
    return 'البيانات القديمة محفوظة حتى $date';
  }

  @override
  String get unlinkVideosNotFitTitle =>
      'هذه المقاطع لا تتسع في ذلك Box ولن تُنسخ:';

  @override
  String get unlinkJoinStay => 'ابقَ هنا';

  @override
  String unlinkJoinStayNote(String master, String follower) {
    return 'إذا بقيت هنا، يُسجَّل خروج هذا الهاتف من $master بعد انضمام $follower. اختر «اتصل الآن» لمواصلة إدارة $follower بهذا الهاتف.';
  }

  @override
  String get linkRecoveryTitle => 'احفظ هذا الرمز';

  @override
  String get errcSurauAsleep =>
      'يجري تحديث نسخة هذا المصلى في السحابة من MAXCOM Kiosk Box. أعد المحاولة بعد قليل.';

  @override
  String get liveYoutubeLaterButton => 'البث على YouTube';

  @override
  String get liveYoutubeLaterHint =>
      'هذا البث يذهب إلى تلفاز المصلى فقط. يمكنك إضافة YouTube الآن.';

  @override
  String get liveYoutubeLaterStarting => 'جارٍ تشغيل YouTube';

  @override
  String get liveYoutubeLaterNotSignedIn =>
      'لم يُربط YouTube بهذا الـ MAXCOM. اربط حساب YouTube من الإعدادات أولًا.';

  @override
  String get liveYoutubeLaterNotOwner =>
      'لا يستطيع إضافة YouTube إلى هذا البث إلا الجهاز الذي بدأه أو المسؤول.';

  @override
  String get liveYoutubeLaterBusy =>
      'جارٍ تشغيل YouTube بالفعل. أعد المحاولة بعد قليل.';

  @override
  String get liveRecNoSpaceNote =>
      'لا توجد مساحة كافية على MAXCOM لدمج التسجيل. احفظ التسجيلات القديمة أو احذفها أولًا. يُحتفظ بكل جزء كما هو.';

  @override
  String get uploadErrorClaimLost =>
      'أُوقف الرفع لأن جهازًا آخر تولّى هذا البث. لا حاجة لأي إجراء.';

  @override
  String get liveYoutubeLaterSheetTitle => 'البث على YouTube';

  @override
  String get liveYoutubeLaterTitleLabel => 'العنوان على YouTube';

  @override
  String get liveYoutubeLaterPrivacyLabel => 'الظهور';

  @override
  String get liveYoutubePrivacyPrivate => 'خاص';

  @override
  String get liveYoutubePrivacyUnlisted => 'غير مدرج';

  @override
  String get liveYoutubePrivacyPublic => 'عام';

  @override
  String get liveYoutubeLaterConfirm => 'ابدأ البث الآن';

  @override
  String get liveYoutubeLaterConfirmNote =>
      'سيبدأ البث بالظهور على YouTube بهذا العنوان وهذا الظهور.';

  @override
  String get liveYoutubeLaterUpdateBox => 'حدّث MAXCOM لاستخدام هذه الميزة.';

  @override
  String get liveYoutubeLaterNoSession =>
      'انتهى هذا البث بالفعل. ابدأ بثًا جديدًا.';

  @override
  String get liveYoutubeLaterBadRequest =>
      'العنوان أو الظهور غير صالح. تحقق وأعد المحاولة.';

  @override
  String get liveYoutubeLaterYoutubeOff =>
      'YouTube معطّل في إعدادات MAXCOM هذا.';

  @override
  String get liveYoutubeLaterToolsMissing =>
      'أدوات بث YouTube غير مثبتة على هذا الـ MAXCOM بعد.';

  @override
  String get liveYoutubeLaterNoInternet =>
      'لا يوجد اتصال بالإنترنت على MAXCOM. أعد المحاولة بعد قليل.';

  @override
  String get liveYoutubeLaterPrivacyNotAllowed =>
      'هذا الظهور أكثر انفتاحًا مما تسمح به إعدادات المصلى. اختر خيارًا أكثر تقييدًا.';

  @override
  String unlinkJoinWebBody(String name) {
    return 'أنت تستخدم متصفح الويب. افتح تطبيق الويب لـ $name للانضمام إليه. هناك تختار اسم الجهاز ورمز PIN جديدًا.';
  }

  @override
  String unlinkJoinWebOpen(String name) {
    return 'افتح تطبيق $name';
  }

  @override
  String get unlinkJoinWebTrust =>
      'قد يطلب المتصفح منك الوثوق بذلك الـ MAXCOM مرة واحدة. اقبل ثم تابع.';

  @override
  String get unlinkJoinWebFailed =>
      'تعذّر على المتصفح فتح ذلك التطبيق. أعد المحاولة.';

  @override
  String unlinkJoinUnreachable(String name) {
    return 'لا يستطيع هذا الهاتف الوصول إلى $name. تحقق من اتصال الشبكة وأعد المحاولة.';
  }

  @override
  String get unlinkNumBackRecovery =>
      'تبقى هواتف المسؤولين تعمل. تنضم الهواتف الأخرى من جديد برمز QR من أحد المسؤولين. لا حاجة إلى رمز الاسترداد إلا إذا لم يبق أي هاتف مسؤول.';

  @override
  String get unlockUseRecoveryCode => 'استخدم رمز الاسترداد';

  @override
  String get unlockRecoveryHint =>
      'لا يوجد مسؤول يستطيع الدخول إلى هذا الـ MAXCOM. امسح رمز QR للاسترداد على شاشة تلفاز MAXCOM، ثم أدخل رمز الاسترداد المكتوب على الورق.';

  @override
  String get linkKeptOtherBox =>
      'تلك البيانات القديمة محفوظة على الـ MAXCOM الآخر. احذف البيانات القديمة هناك بهاتف مسؤوله لتربط الآن.';

  @override
  String get liveCtlNoVideo =>
      'لا يُعرض الفيديو على هذا الجهاز. شاهده على التلفاز أو على YouTube.';

  @override
  String get liveCtlCloseApp => 'أغلق تطبيق الكاميرا أثناء البث.';

  @override
  String get liveCtlCloseAppWhy =>
      'إذا قرأ تطبيقان الكاميرا معًا، تنخفض الصورة إلى 4 إلى 6 إطارات في الثانية.';

  @override
  String get liveCtlLevels => 'مستويات الصوت';

  @override
  String liveCtlStartedBy(String name, String device, String time) {
    return 'بدأه $name من $device، $time';
  }

  @override
  String liveCtlStartedByNoDevice(String name, String time) {
    return 'بدأه $name، $time';
  }

  @override
  String get liveCtlTvsSub => 'تلفاز المصلى عبر شبكة Wi-Fi في المصلى';

  @override
  String get liveCtlTvsWaiting => 'سيُستأنف البث بعد قليل';

  @override
  String get liveCtlTvsOff => 'تلفاز المصلى معطّل لهذا البث';

  @override
  String get liveCtlYtWaiting => 'بانتظار الصورة';

  @override
  String get liveCtlYtNo => 'لا';

  @override
  String liveCtlCamOk(String mbps) {
    return 'متصلة';
  }

  @override
  String get liveCtlCamConnected => 'متصلة';

  @override
  String liveCtlCamSlow(String mbps) {
    return 'متصلة، الصورة بطيئة';
  }

  @override
  String get liveCtlCamGone => 'انقطع الاتصال';

  @override
  String liveCtlSubOnAir(int vol) {
    return 'على الهواء، $vol%';
  }

  @override
  String liveCtlSubOff(int vol) {
    return '$vol%، ليس على الهواء';
  }

  @override
  String get liveCtlSubBenched => 'متوقف مؤقتًا، تُعاد المحاولة';

  @override
  String get liveCtlSubWaitingCam => 'بانتظار الكاميرا';

  @override
  String get liveCtlSubMeanwhile => 'مستخدم مؤقتًا';

  @override
  String get liveCtlRecHere => 'التسجيل على هذا iPad';

  @override
  String get liveCtlWatchYoutube => 'شاهد على YouTube';

  @override
  String get liveQuietTitle => 'البث مستمر ولا يوجد جهاز يتحكم به';

  @override
  String liveQuietBody(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other:
          'لم يظهر الجهاز الذي بدأ البث منذ $minutes دقيقة. يستمر البث إلى تلفاز المصلى وYouTube.',
      few:
          'لم يظهر الجهاز الذي بدأ البث منذ $minutes دقائق. يستمر البث إلى تلفاز المصلى وYouTube.',
      two: 'لم يظهر الجهاز الذي بدأ البث منذ دقيقتين. يستمر البث إلى تلفاز المصلى وYouTube.',
      one: 'لم يظهر الجهاز الذي بدأ البث منذ دقيقة. يستمر البث إلى تلفاز المصلى وYouTube.',
    );
    return '$_temp0';
  }

  @override
  String get liveQuietStop => 'إيقاف البث';

  @override
  String get liveKioskRestored =>
      'تعذّر البث على YouTube. أُعيد تشغيل تلفاز المصلى حتى يبقى البث على الهواء.';

  @override
  String get liveCamSlowTitle => 'صورة الكاميرا بطيئة';

  @override
  String get liveMicBenchedTitle =>
      'أُوقف ميكروفون MAXCOM مؤقتًا ويُستخدم صوت الكاميرا';

  @override
  String get liveMicBenchedBody =>
      'البث ليس صامتًا. تُعاد تجربة ميكروفون MAXCOM تلقائيًا خلال دقيقة.';

  @override
  String get liveCamGoneTitle => 'الكاميرا مقطوعة والبث مستمر';

  @override
  String get liveCamGoneBody =>
      'يعرض تلفاز المصلى عبارة «سيُستأنف البث بعد قليل». تعود الصورة والصوت تلقائيًا عند اتصال الكاميرا. لا يتوقف البث تلقائيًا؛ اضغط إيقاف عند انتهاء الدرس.';

  @override
  String get liveStopOtherTitle => 'إيقاف البث';

  @override
  String liveStopOtherBody(String name, String device) {
    return 'بدأ هذا البث $name من $device. هل تريد إيقافه؟';
  }

  @override
  String liveStopOtherBodyNoDevice(String name) {
    return 'بدأ هذا البث $name. هل تريد إيقافه؟';
  }

  @override
  String liveStopOtherLog(String name) {
    return 'يُسجَّل اسمك واسم $name في سجل التغييرات.';
  }

  @override
  String get liveLeaveBoxPulled =>
      'يستمر MAXCOM في البث. افتح التطبيق مرة أخرى للتحكم به أو إيقافه.';

  @override
  String get liveAudioBoxMicMain => 'ميكروفون MAXCOM (الأساسي)';

  @override
  String get liveAudioBoxMicMainHint =>
      'مدخل الميكروفون في MAXCOM. عند تشغيله يكون الصوت الوحيد للبث.';

  @override
  String get liveAudioCamBoxHint => 'اختيار صوت الكاميرا يستبدل الميكروفون';

  @override
  String get liveAudioCamNotOnAir => 'ليس على الهواء';

  @override
  String get liveAudioBoxMicOnAir => 'على الهواء';

  @override
  String get liveSyncTitle => 'مزامنة الصوت والصورة';

  @override
  String get liveSyncAuto => 'مزامنة تلقائية';

  @override
  String get liveSyncAutoBody =>
      'يُؤخَّر صوت ميكروفون MAXCOM ليتوافق مع صورة الكاميرا. يُقاس التأخير تلقائيًا من صوت الكاميرا.';

  @override
  String get liveSyncBusy => 'جارٍ المزامنة (الصوت يبقى على الهواء)';

  @override
  String liveSyncBusyBody(int ms) {
    return 'يبقى ميكروفون MAXCOM على الهواء بتأخير البث السابق (+$ms ms) أثناء قياس MAXCOM.';
  }

  @override
  String get liveSyncManual => 'ضبط يدوي';

  @override
  String get liveSyncManualBody =>
      'أخِّر الصوت ليتوافق مع صورة الكاميرا. راقب شفتي المحاضر على التلفاز أثناء الضبط.';

  @override
  String get liveSyncRange => 'من 0 إلى 2000 ms بخطوات 50 ms.';

  @override
  String get liveSyncBack => 'العودة إلى التلقائي';

  @override
  String get liveSyncLess => 'أقل بمقدار 50 ms';

  @override
  String get liveSyncMore => 'أكثر بمقدار 50 ms';

  @override
  String get liveDestPickOne => 'اختر وجهة واحدة على الأقل';

  @override
  String get liveDestLastOne => 'لا يمكن إيقاف آخر وجهة أثناء البث';

  @override
  String get liveDestKioskOldBox => 'حدّث MAXCOM Kiosk Box لهذا الخيار';

  @override
  String get liveDestKioskOffSub => 'معطّل لهذا البث';

  @override
  String get liveDestKioskLabelOff => 'تلفاز المصلى: لا';

  @override
  String get liveDestRecSwitchNotNow =>
      'لا يمكن تغييره أثناء البث على هذا الجهاز';

  @override
  String get liveCtlTvsTitle => 'التلفازات التي تعرض';

  @override
  String get liveCtlDuration => 'مدة البث';

  @override
  String get liveStartMicNotIncluded =>
      'لم يُكتشف ميكروفون MAXCOM. هذا البث لا يتضمن صوت ميكروفون MAXCOM.';

  @override
  String get liveStartMicToolsMissing =>
      'لا يستطيع هذا الـ MAXCOM استخدام ميكروفون MAXCOM في هذا البث بعد، لذلك لم يبدأ البث. اختر صوتًا آخر.';

  @override
  String get liveMicLostBoxTitle => 'لم يُكتشف ميكروفون MAXCOM';

  @override
  String get liveMicLostBoxBody =>
      'قد يكون البث صامتًا. تحقق من توصيل الميكروفون بجهاز MAXCOM.';

  @override
  String get liveMicLostDeviceTitle => 'لم يُكتشف ميكروفون الجهاز';

  @override
  String get liveMicLostDeviceBody =>
      'قد يكون البث صامتًا. تحقق من الميكروفون في الجهاز الذي يرسل البث.';

  @override
  String get liveRecordingStopped => 'متوقف، وحُفظ ما سُجّل حتى الآن';

  @override
  String get liveRetrying => 'جارٍ إعادة الاتصال';

  @override
  String get liveDestYoutubeLive => 'يمكن تشغيله أثناء البث ولا يمكن إيقافه';

  @override
  String get liveSyncRangeSaved =>
      'من 0 إلى 2000 ms بخطوات 50 ms. يُحفظ للبثوث القادمة على MAXCOM هذا.';

  @override
  String get liveDestLiveYt => 'إلى YouTube فقط';

  @override
  String get liveDestLiveRec => 'تسجيل فقط، لا بث إلى تلفاز المصلى أو YouTube';

  @override
  String get liveCtlSubMicLost => 'غير مكتشف';

  @override
  String get liveTvShowTitle => 'عرض البث المباشر';

  @override
  String get liveTvShowHint =>
      'أوقفه لجهاز Box البطيء أثناء البث. يبقى تلفاز ذلك Box على عرضه المعتاد.';

  @override
  String get liveTvShowServer => 'خادم البث';

  @override
  String get liveTvShowOff => 'العرض المعتاد أثناء البث';

  @override
  String get liveTvShowAllOff => 'لن يعرض أي تلفاز البث.';

  @override
  String liveTvShowSwitch(String name) {
    return 'عرض البث المباشر، $name';
  }

  @override
  String liveTvShowCpuNow(int n) {
    return 'المعالج $n%';
  }

  @override
  String liveTvShowCpuLast(int n) {
    return 'المعالج $n% أثناء البث السابق';
  }

  @override
  String liveCtlTvsShowing(int n, String names) {
    return 'التلفازات التي تعرض البث: $n ($names)';
  }

  @override
  String liveCtlTvNormal(String name) {
    return '$name: العرض المعتاد';
  }

  @override
  String get liveViewerShowing => 'يعرض البث';

  @override
  String get liveViewerNormal => 'العرض المعتاد';

  @override
  String get liveViewersHint => 'غيّر ذلك في إعدادات البث، عرض البث المباشر.';

  @override
  String liveBusyTitle(String name, int n) {
    return '$name مشغول جدًا';
  }

  @override
  String get liveBusyBody =>
      'قد تتقطع الصورة على التلفازات وYouTube. يعرض تلفاز آخر البث، لذا يمكن لتلفاز جهاز Box هذا العودة إلى عرضه المعتاد. يمكن تشغيله من جديد في إعدادات البث.';

  @override
  String get liveBusyAction => 'إيقاف عرض البث على جهاز Box هذا';

  @override
  String get liveBusyLater => 'ليس الآن';

  @override
  String get liveMicSilentTitle => 'لا صوت من ميكروفون MAXCOM';

  @override
  String liveMicSilentBody(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'البث على الهواء بلا صوت المحاضر منذ $n دقيقة.',
      few: 'البث على الهواء بلا صوت المحاضر منذ $n دقائق.',
      two: 'البث على الهواء بلا صوت المحاضر منذ دقيقتين.',
      one: 'البث على الهواء بلا صوت المحاضر منذ دقيقة.',
    );
    return '$_temp0';
  }

  @override
  String get liveMicSilentTip1 =>
      'افحص كابل الميكروفون في مدخل الميكروفون في MAXCOM.';

  @override
  String get liveMicSilentTip2 => 'استخدم بطاقة صوت USB لها مدخل ميكروفون.';

  @override
  String get liveMicSilentTip3 => 'أو اختر صوت الكاميرا الخارجية.';

  @override
  String get liveMicSilentUseCamera => 'استخدام صوت الكاميرا';

  @override
  String liveMicSilentRow(String time) {
    return 'على الهواء، لا صوت منذ $time';
  }

  @override
  String get liveMicSilentCamTitle => 'يُستخدم صوت الكاميرا';

  @override
  String get liveMicSilentCamBody =>
      'يحتوي البث الآن على صوت الكاميرا الخارجية. إذا عاد الصوت إلى ميكروفون MAXCOM فسيُسمع من جديد.';

  @override
  String get liveMicTestHint =>
      'تحدث إلى الميكروفون أثناء الاختبار لمدة 5 ثوانٍ. اختر مدخلًا فيه صوت.';

  @override
  String get liveMicTestBusy => 'جارٍ الاختبار...';

  @override
  String get liveMicTestSound => 'تم الاختبار: يوجد صوت';

  @override
  String get liveMicTestSilent => 'تم الاختبار: صامت';

  @override
  String get liveMicTestFailed => 'تعذّر الاختبار';

  @override
  String get liveMicTestNone => 'لم يُختبر بعد';

  @override
  String get liveMicTestAgain => 'أعد الاختبار (5 ثوانٍ)';

  @override
  String liveMicTestAt(String time) {
    return 'تم الاختبار في $time.';
  }

  @override
  String get liveMicTestSilentTitle => 'المدخل المختار صامت';

  @override
  String get liveMicTestSilentBody =>
      'سيذهب البث إلى الهواء بلا صوت المحاضر. اختر مدخلًا آخر أو افحص الكابل ثم أعد الاختبار.';

  @override
  String get liveYoutubeLaterWhySignIn =>
      'لم يتم ربط YouTube بجهاز MAXCOM بعد.';

  @override
  String get liveYoutubeLaterWhyUnreachable => 'تعذّر الوصول إلى MAXCOM.';

  @override
  String get liveYoutubeLaterWhyStarter =>
      'الجهاز الذي بدأ البث وحده يستطيع إضافة YouTube.';

  @override
  String get liveTvShowFailed => 'تعذّر حفظ الاختيار. أعد المحاولة.';

  @override
  String get liveCtlSubNoSound => 'لا صوت';

  @override
  String get liveAudioSwitchConfirm =>
      'تغيير الصوت؟ سيتوقف البث لحظة (من ثانيتين إلى 3 ثوانٍ).';

  @override
  String get liveAudioSwitchDo => 'تغيير';

  @override
  String get liveAudioSwitchCancel => 'إلغاء';

  @override
  String get liveWarnMicDropsTitle => 'صوت ميكروفون MAXCOM متقطع';

  @override
  String get liveWarnMicDropsBody =>
      'افحص كابل الميكروفون أو اختر صوت الكاميرا.';

  @override
  String get liveWarnBehindTitle => 'الرفع إلى YouTube بطيء';

  @override
  String liveWarnBehindBody(int seconds) {
    String _temp0 = intl.Intl.pluralLogic(
      seconds,
      locale: localeName,
      other: 'البث متأخر بـ $seconds ثانية. يستمر البث.',
      few: 'البث متأخر بـ $seconds ثوانٍ. يستمر البث.',
      two: 'البث متأخر بثانيتين. يستمر البث.',
      one: 'البث متأخر بثانية واحدة. يستمر البث.',
    );
    return '$_temp0';
  }

  @override
  String get liveWarnQualityTitle => 'تم خفض جودة الصورة (480p)';

  @override
  String get liveWarnQualityBody =>
      'الإنترنت بطيء. تعود الجودة تلقائيًا عند تحسن الاتصال.';

  @override
  String get liveWarnTvSoundTitle => 'تعذّر إعادة صوت التلفاز';

  @override
  String get liveWarnTvSoundBody =>
      'الصورة تعمل بشكل سليم. يحاول MAXCOM إعادة صوت التلفاز تلقائيًا.';

  @override
  String liveRelayReconnects(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'أُعيد الاتصال بـ YouTube $count مرة',
      few: 'أُعيد الاتصال بـ YouTube $count مرات',
      two: 'أُعيد الاتصال بـ YouTube مرتين',
      one: 'أُعيد الاتصال بـ YouTube مرة واحدة',
    );
    return '$_temp0';
  }

  @override
  String get kimpEntryButton => 'استيراد الجدول';

  @override
  String get kimpEntryButtonHint =>
      'صورة أو ملف PDF للجدول الشهري، يُقرأ تلقائيًا';

  @override
  String get kimpRecordsLink => 'سجلات الاستيراد';

  @override
  String get kimpStripReadingTitle => 'جارٍ قراءة الجدول';

  @override
  String kimpStripReadingBody(String file, String time) {
    return '$file، أُرسل $time. يمكنك متابعة استخدام التطبيق. تظهر قائمة المراجعة هنا عند الانتهاء.';
  }

  @override
  String get kimpStripReadyTitle => 'تمت قراءة الجدول';

  @override
  String kimpStripReadyBody(String file, int count, String time) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$file: $count صف بانتظار المراجعة. يبقى محفوظًا حتى $time.',
      many: '$file: $count صفًا بانتظار المراجعة. يبقى محفوظًا حتى $time.',
      few: '$file: $count صفوف بانتظار المراجعة. يبقى محفوظًا حتى $time.',
      two: '$file: صفان بانتظار المراجعة. يبقى محفوظًا حتى $time.',
      one: '$file: صف واحد بانتظار المراجعة. يبقى محفوظًا حتى $time.',
    );
    return '$_temp0';
  }

  @override
  String get kimpStripReadyAction => 'راجع الآن';

  @override
  String get kimpTitle => 'استيراد جدول الدروس';

  @override
  String get kimpTargetLabel => 'وجهة الاستيراد';

  @override
  String get kimpTargetWhere => 'المحتوى، الدروس';

  @override
  String get kimpStepPick => 'اختيار الملف';

  @override
  String get kimpStepRead => 'القراءة';

  @override
  String get kimpStepReview => 'المراجعة';

  @override
  String get kimpStepConfirm => 'التأكيد';

  @override
  String get kimpIntroTitle => 'قراءة الجدول تلقائيًا';

  @override
  String get kimpIntroBody =>
      'ارفع صورة أو ملف PDF لجدول الدروس الشهري. يقرأ MAXCOM التواريخ والمحاضرين والعناوين، ثم تراجع القائمة قبل حفظ أي شيء.';

  @override
  String get kimpPickCamera => 'التقاط صورة';

  @override
  String get kimpPickCameraHint => 'استخدام كاميرا الهاتف';

  @override
  String get kimpPickGallery => 'اختيار من المعرض';

  @override
  String get kimpPickGalleryHint => 'صور موجودة على الجهاز';

  @override
  String get kimpPickPdf => 'اختيار ملف PDF';

  @override
  String get kimpPickPdfHint => 'مثال: جدول أُرسل عبر واتساب';

  @override
  String get kimpLimitsTitle => 'حدود الملف';

  @override
  String get kimpLimitsImage => 'صور JPEG أو PNG أو WebP حتى 8 ميغابايت.';

  @override
  String get kimpLimitsPdf => 'ملف PDF حتى 10 ميغابايت و6 صفحات.';

  @override
  String get kimpLimitsNote =>
      'جدول واحد لهذا المصلى. الخط اليدوي لا يمكن قراءته بعد.';

  @override
  String get kimpQuotaTitle => 'المتبقي لهذا المصلى';

  @override
  String kimpQuotaMonth(int left, int max) {
    return 'الملفات المتبقية هذا الشهر: $left من $max';
  }

  @override
  String kimpQuotaDay(int left, int max) {
    return 'الملفات المتبقية اليوم: $left من $max';
  }

  @override
  String get kimpPrivacy =>
      'يُرسل الملف إلى سحابة MAXCOM ليُقرأ تلقائيًا. يُحذف فور تأكيدك، أو بعد 24 ساعة.';

  @override
  String get kimpChosenOther => 'اختيار ملف آخر';

  @override
  String get kimpChosenSend => 'رفع وقراءة';

  @override
  String kimpRefusedPages(int pages) {
    String _temp0 = intl.Intl.pluralLogic(
      pages,
      locale: localeName,
      other:
          'يحتوي ملف PDF هذا على $pages صفحة. الحد هو 6 صفحات. احفظ صفحة الجدول فقط كملف PDF جديد، أو التقط صورة للجدول.',
      many:
          'يحتوي ملف PDF هذا على $pages صفحةً. الحد هو 6 صفحات. احفظ صفحة الجدول فقط كملف PDF جديد، أو التقط صورة للجدول.',
      few:
          'يحتوي ملف PDF هذا على $pages صفحات. الحد هو 6 صفحات. احفظ صفحة الجدول فقط كملف PDF جديد، أو التقط صورة للجدول.',
    );
    return '$_temp0';
  }

  @override
  String get kimpRefusedBig => 'هذا الملف يتجاوز 8 ميغابايت.';

  @override
  String get kimpRefusedBigPdf => 'ملف PDF هذا يتجاوز 10 ميغابايت.';

  @override
  String get kimpRefusedType => 'هذا الملف ليس صورة أو ملف PDF يمكن قراءته.';

  @override
  String get kimpRefusedNotCounted => 'لا يُحتسب هذا الملف من حصة هذا الشهر.';

  @override
  String get kimpNoCloudTitle => 'هذا المصلى غير مرتبط بسحابة MAXCOM بعد';

  @override
  String get kimpNoCloudBody =>
      'يُقرأ الجدول تلقائيًا في سحابة MAXCOM. يجب ربط المصلى بالسحابة أولًا. لا يزال بإمكانك إضافة الدروس واحدًا واحدًا.';

  @override
  String get kimpNoCloudHowTitle => 'طريقة الربط';

  @override
  String get kimpNoCloudHow1 => 'افتح الإعدادات، ثم السحابة.';

  @override
  String get kimpNoCloudHow2 => 'فعّل مزامنة السحابة واتبع خطواتها.';

  @override
  String get kimpNoCloudHow3 => 'عد إلى هنا واختر استيراد الجدول.';

  @override
  String get kimpNoCloudOpenSettings => 'افتح إعدادات السحابة';

  @override
  String get kimpNoCloudMedia =>
      'لا يستطيع ربط المصلى بالسحابة إلا مسؤول المصلى. اطلب من المسؤول فتح الإعدادات ثم السحابة.';

  @override
  String get kimpOfflineTitle => 'تعذّر الوصول إلى سحابة MAXCOM';

  @override
  String get kimpOfflineBody =>
      'يُقرأ الجدول في سحابة MAXCOM، لذا يحتاج هذا الجهاز إلى الإنترنت. تحقق من اتصال الإنترنت وأعد المحاولة.';

  @override
  String get kimpAddOneByOne => 'إضافة الدروس واحدًا واحدًا';

  @override
  String get kimpTryAgain => 'إعادة المحاولة';

  @override
  String get kimpBackToKuliah => 'العودة إلى الدروس';

  @override
  String get kimpWaitUploadTitle => 'جارٍ رفع الجدول';

  @override
  String kimpWaitUploadSize(String sent, String total) {
    return '$sent من $total';
  }

  @override
  String get kimpWaitCloudTitle => 'جارٍ تجهيز سحابة MAXCOM';

  @override
  String get kimpWaitCloudBody =>
      'جارٍ تشغيل السحابة. في أول مرة اليوم قد يستغرق ذلك دقيقة.';

  @override
  String get kimpWaitReadTitle => 'جارٍ قراءة الجدول';

  @override
  String get kimpWaitReadBody => 'عادةً أقل من دقيقتين.';

  @override
  String get kimpWaitStep1 => 'استُلم الملف';

  @override
  String get kimpWaitStep2 => 'جُهزت الصفحات';

  @override
  String get kimpWaitStep3 => 'قراءة التواريخ والمحاضرين والعناوين';

  @override
  String get kimpWaitStep4 => 'مطابقة المحاضرين الحاليين';

  @override
  String get kimpWaitMayClose =>
      'يمكنك إغلاق التطبيق أو هذه الشاشة. تستمر القراءة في السحابة، وستجد قائمة المراجعة في «المحتوى» ثم «الدروس».';

  @override
  String get kimpWaitClose => 'إغلاق، سأراجع لاحقًا';

  @override
  String get kimpWaitCancel => 'إلغاء القراءة';

  @override
  String get kimpFailNoneTitle => 'لم يُعثر على جدول دروس';

  @override
  String get kimpFailNoneBody =>
      'لا يحتوي هذا الملف على تواريخ وأسماء محاضرين يمكن قراءتها.';

  @override
  String get kimpFailNoneWhy => 'أسباب شائعة';

  @override
  String get kimpFailNoneWhy1 => 'الصورة مقطوعة: الجدول كله غير ظاهر.';

  @override
  String get kimpFailNoneWhy2 =>
      'الصورة غير واضحة أو مظلمة أو ملتقطة بزاوية مائلة.';

  @override
  String get kimpFailNoneWhy3 => 'الملف ليس جدول دروس، مثل ملصق برنامج.';

  @override
  String get kimpFailNoneWhy4 => 'الجدول مكتوب بخط اليد.';

  @override
  String get kimpFailRetryTitle => 'لم تكتمل القراءة';

  @override
  String kimpFailRetryBody(String time) {
    return 'تعذّر على سحابة MAXCOM إكمال قراءة هذا الجدول الآن. ملفك محفوظ حتى $time.';
  }

  @override
  String get kimpFailRetryNote => 'إعادة المحاولة لا تُحتسب كملف جديد.';

  @override
  String get kimpFailMonthTitle => 'بلغ هذا المصلى حده الشهري';

  @override
  String kimpFailMonthBody(int max, String when) {
    String _temp0 = intl.Intl.pluralLogic(
      max,
      locale: localeName,
      other:
          'أرسل هذا المصلى $max ملف هذا الشهر. يمكن استخدام استيراد الجدول مجددًا في $when.',
      many:
          'أرسل هذا المصلى $max ملفًا هذا الشهر. يمكن استخدام استيراد الجدول مجددًا في $when.',
      few:
          'أرسل هذا المصلى $max ملفات هذا الشهر. يمكن استخدام استيراد الجدول مجددًا في $when.',
      two:
          'أرسل هذا المصلى ملفين هذا الشهر. يمكن استخدام استيراد الجدول مجددًا في $when.',
      one:
          'أرسل هذا المصلى ملفًا واحدًا هذا الشهر. يمكن استخدام استيراد الجدول مجددًا في $when.',
    );
    return '$_temp0';
  }

  @override
  String get kimpFailDayTitle => 'بلغ هذا المصلى حده اليومي';

  @override
  String kimpFailDayBody(int max, String when) {
    String _temp0 = intl.Intl.pluralLogic(
      max,
      locale: localeName,
      other: 'أرسل هذا المصلى $max ملف اليوم. أعد المحاولة $when.',
      many: 'أرسل هذا المصلى $max ملفًا اليوم. أعد المحاولة $when.',
      few: 'أرسل هذا المصلى $max ملفات اليوم. أعد المحاولة $when.',
      two: 'أرسل هذا المصلى ملفين اليوم. أعد المحاولة $when.',
      one: 'أرسل هذا المصلى ملفًا واحدًا اليوم. أعد المحاولة $when.',
    );
    return '$_temp0';
  }

  @override
  String get kimpFailBusyTitle => 'جدول آخر قيد القراءة';

  @override
  String kimpFailBusyBody(String name, String file, String time) {
    return 'أرسل $name الملف $file في $time. يُقرأ جدول واحد في كل مرة لكل مصلى.';
  }

  @override
  String get kimpFailBusyOpen => 'عرض تلك القراءة';

  @override
  String get kimpFailOffTitle => 'استيراد الجدول متوقف مؤقتًا';

  @override
  String get kimpFailOffBody =>
      'يجري MAXCOM صيانة لقراءة الجداول. لا يزال بإمكانك إضافة الدروس واحدًا تلو الآخر.';

  @override
  String kimpSummaryFound(int found, int lectures, int other) {
    return 'عدد الصفوف: $found. الدروس: $lectures. غير الدروس: $other.';
  }

  @override
  String kimpSummaryRest(int newLecturers, int duplicates, int attention) {
    return 'محاضرون جدد: $newLecturers. موجودة مسبقًا: $duplicates. تحتاج إلى انتباه: $attention. لم يُحفظ شيء بعد.';
  }

  @override
  String get kimpFilterAll => 'كل الصفوف';

  @override
  String get kimpFilterAttention => 'تحتاج إلى انتباه';

  @override
  String get kimpFilterNotLecture => 'ليست درسًا';

  @override
  String get kimpPosterTapRow => 'اضغط على صف لتصحيحه';

  @override
  String get kimpPosterZoom => 'تكبير';

  @override
  String get kimpChipDup => 'موجود مسبقًا';

  @override
  String get kimpChipNew => 'جديد';

  @override
  String get kimpChipComputed => 'محسوب';

  @override
  String get kimpChipSet => 'محدد';

  @override
  String get kimpChipLow => 'ثقة منخفضة';

  @override
  String get kimpWhyDup => 'موجود مسبقًا في الجدول. لن يُستورد.';

  @override
  String get kimpWhyNewFace => 'محاضر جديد. صورته من الملصق بانتظار القبول.';

  @override
  String get kimpWhyNewNoFace => 'محاضر جديد. لم توجد صورة على الملصق.';

  @override
  String get kimpNameShort => 'يجب أن يتكون اسم المحاضر من 3 أحرف على الأقل.';

  @override
  String get kimpDupOtherTime =>
      'موجود مسبقًا في وقت آخر؟ غيّر الوقت لحفظه درسًا جديدًا.';

  @override
  String get kimpWhyNear => 'اختر المحاضر المقصود.';

  @override
  String get kimpWhyOutside =>
      'قد لا يعود هذا التاريخ إلى شهر هذا الجدول. تحقق من التاريخ قبل التحديد.';

  @override
  String get kimpWhyNoTime => 'لا توجد أوقات صلاة لهذا التاريخ. أدخل الوقت.';

  @override
  String get kimpWhyBadDate => 'تاريخ غير صالح. صحح التاريخ.';

  @override
  String get kimpWhyNoLecturer => 'لا يوجد اسم محاضر. اختر محاضرًا.';

  @override
  String get kimpWhyNotLecture => 'ليس درسًا. لن يُحفظ.';

  @override
  String get kimpWhyChooseSlot =>
      'لا يحدد الجدول وقت هذا الدرس. اختر الفجر أو المغرب أو وقتًا آخر.';

  @override
  String get kimpContinue => 'متابعة';

  @override
  String kimpContinueBlocked(int count) {
    return 'صفوف حمراء يجب تصحيحها أو إلغاء تحديدها أولًا: $count';
  }

  @override
  String get kimpEditTitle => 'تصحيح الصف';

  @override
  String get kimpEditDate => 'التاريخ';

  @override
  String get kimpEditLabel => 'اسم الدرس';

  @override
  String get kimpEditTime => 'الوقت';

  @override
  String get kimpEditTopic => 'العنوان';

  @override
  String get kimpEditLecturer => 'المحاضر';

  @override
  String kimpEditTimeComputed(String prayer, String time, int gap, int round) {
    return 'محسوب: وقت $prayer $time زائد $gap د، مقرّبًا إلى $round د. غيّره لتحدد وقتك بنفسك.';
  }

  @override
  String get kimpEditTimeHow => 'كيف يُحسب الوقت';

  @override
  String get kimpNearTitle => 'هل تقصد';

  @override
  String get kimpNearExisting => 'محاضر موجود';

  @override
  String kimpNearNew(String name) {
    return 'محاضر جديد: $name';
  }

  @override
  String get kimpNearPickOther => 'اختيار محاضر آخر';

  @override
  String get kimpNewNote => 'يُنشأ سجل المحاضر الجديد عند الحفظ';

  @override
  String get kimpFaceTitle => 'صورة المحاضر من الملصق';

  @override
  String get kimpFaceOnTv => 'هكذا تظهر على التلفاز';

  @override
  String kimpFaceFrom(String date) {
    return 'مقتطعة من خلية $date. يمكن تغيير الصورة لاحقًا في المحاضرين.';
  }

  @override
  String get kimpFaceAccept => 'قبول الصورة';

  @override
  String get kimpFaceReject => 'رفض الصورة';

  @override
  String get kimpHowTitle => 'كيف يُحسب وقت الدرس';

  @override
  String get kimpHowBody =>
      'لا يذكر هذا الجدول وقتًا. يؤخذ الوقت من أوقات صلاة هذا المصلى في ذلك التاريخ، مع التصحيحات، ثم تُضاف المدة الفاصلة.';

  @override
  String kimpHowPrayer(String prayer, String date) {
    return 'وقت $prayer، $date';
  }

  @override
  String get kimpHowGap => 'إضافة المدة الفاصلة';

  @override
  String get kimpHowTotal => 'المجموع';

  @override
  String kimpHowRounded(int round) {
    String _temp0 = intl.Intl.pluralLogic(
      round,
      locale: localeName,
      other: 'مقرّب إلى الأعلى إلى $round دقيقة',
      few: 'مقرّب إلى الأعلى إلى $round دقائق',
      two: 'مقرّب إلى الأعلى إلى دقيقتين',
      one: 'مقرّب إلى الأعلى إلى دقيقة واحدة',
    );
    return '$_temp0';
  }

  @override
  String get kimpHowLegendComputed => 'محسوب من وقت الصلاة';

  @override
  String get kimpHowLegendPoster => 'مكتوب على الملصق ويُستخدم دائمًا';

  @override
  String get kimpHowLegendSet => 'غيّرته أنت';

  @override
  String get kimpHowLegendMissing => 'لا يوجد وقت صلاة لذلك التاريخ';

  @override
  String kimpNoPrayerBody(String date, String last) {
    return 'لا توجد أوقات صلاة ليوم $date. تنتهي بيانات أوقات الصلاة لهذا المصلى في $last، لذا لا يمكن حساب الوقت.';
  }

  @override
  String kimpNoPrayerAction(String year) {
    return 'استورد أوقات الصلاة لعام $year أولًا';
  }

  @override
  String kimpNoPrayerActionHint(String time) {
    return 'بعد ذلك يُحسب الوقت تلقائيًا. تُحفظ قائمة المراجعة هذه حتى $time.';
  }

  @override
  String get kimpConfirmTitle => 'حفظ هذه الدروس؟';

  @override
  String get kimpConfirmNew => 'دروس جديدة';

  @override
  String kimpConfirmRange(String from, String to) {
    return '$from إلى $to';
  }

  @override
  String get kimpConfirmLecturers => 'محاضرون جدد';

  @override
  String get kimpConfirmSkipDup => 'تم التخطي: موجودة مسبقًا';

  @override
  String get kimpConfirmSkipOther => 'تم التخطي: ليست دروسًا';

  @override
  String get kimpConfirmNote =>
      'يُنشأ سجل استيراد واحد ويمكن التراجع عنه لاحقًا في سجلات الاستيراد.';

  @override
  String get kimpConfirmSave => 'حفظ';

  @override
  String get kimpSaving => 'جارٍ الحفظ';

  @override
  String kimpDoneTitle(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'حُفظ $count درس',
      many: 'حُفظ $count درسًا',
      few: 'حُفظت $count دروس',
      two: 'حُفظ درسان',
      one: 'حُفظ درس واحد',
    );
    return '$_temp0';
  }

  @override
  String get kimpDoneTv => 'ستظهر هذه الدروس على التلفاز خلال دقيقتين تقريبًا.';

  @override
  String get kimpDoneSee => 'عرض جدول الدروس';

  @override
  String get kimpDoneRecords => 'عرض سجلات الاستيراد';

  @override
  String get kimpRecIntro =>
      'كل استيراد لجدول الدروس لهذا المصلى فقط. الدروس المضافة واحدًا واحدًا لا تُعرض هنا.';

  @override
  String get kimpRecActive => 'نشط';

  @override
  String kimpRecUndone(String date) {
    return 'أُلغي في $date';
  }

  @override
  String get kimpRecLectures => 'الدروس';

  @override
  String get kimpRecNewLecturers => 'محاضرون جدد';

  @override
  String get kimpRecRange => 'المدى';

  @override
  String get kimpRecBy => 'بواسطة';

  @override
  String get kimpRecWhen => 'متى';

  @override
  String get kimpRecUndo => 'إلغاء الاستيراد';

  @override
  String get kimpUndoTitle => 'إلغاء الاستيراد؟';

  @override
  String kimpUndoBody(int count, String file) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'يُحذف $count درس من $file من الجدول ومن التلفاز.',
      many: 'يُحذف $count درسًا من $file من الجدول ومن التلفاز.',
      few: 'تُحذف $count دروس من $file من الجدول ومن التلفاز.',
      two: 'يُحذف درسان من $file من الجدول ومن التلفاز.',
      one: 'يُحذف درس واحد من $file من الجدول ومن التلفاز.',
    );
    return '$_temp0';
  }

  @override
  String get kimpUndoBody2 =>
      'يُحذف المحاضرون الجدد من هذا الاستيراد أيضًا إذا لم يستخدمهم درس آخر. الدروس الموجودة قبل هذا الاستيراد لا تُمس.';

  @override
  String get kimpUndoBlockedTitle => 'لا يمكن الإلغاء بعد الآن';

  @override
  String kimpUndoBlockedBody(String date, String name, String when) {
    return 'لا يمكن إلغاء هذا الاستيراد لأن درس $date صححه $name في $when، بعد الاستيراد.';
  }

  @override
  String get kimpUndoBlockedBody2 =>
      'تبقى الدروس الأخرى من هذا الاستيراد. إذا لزم الأمر، احذف الدروس أو صححها واحدًا واحدًا في الدروس.';

  @override
  String kimpUndoBlockedOpen(String date) {
    return 'فتح درس $date';
  }

  @override
  String get kimpUnderstood => 'فهمت';

  @override
  String kimpUndoDone(int lectures, int lecturers) {
    return 'أُلغي الاستيراد. الدروس المحذوفة: $lectures، والمحاضرون المحذوفون: $lecturers.';
  }

  @override
  String get kimpPinTitle => 'أدخل رمز PIN';

  @override
  String get kimpPinBody =>
      'لإرسال الجدول إلى سحابة MAXCOM، أدخل رمز PIN للتطبيق مرة أخرى.';

  @override
  String get kimpAddHint => 'درس واحد في كل مرة';

  @override
  String get kimpChosenInfo =>
      'تأكد من ظهور الجدول كاملًا ومن إمكانية قراءة الكتابة. لا يُحفظ شيء قبل أن تراجعه وتؤكده.';

  @override
  String get kimpFailRetryBodyPlain =>
      'تعذّر على سحابة MAXCOM إكمال قراءة هذا الجدول الآن. أعد المحاولة.';

  @override
  String get kimpKindImage => 'صورة';

  @override
  String get kimpKindPdf => 'PDF';

  @override
  String kimpPageCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count صفحة',
      many: '$count صفحةً',
      few: '$count صفحات',
      two: 'صفحتان',
      one: 'صفحة واحدة',
    );
    return '$_temp0';
  }

  @override
  String kimpWeekHead(int n, String from, String to) {
    return 'الأسبوع $n: $from إلى $to';
  }

  @override
  String kimpTickedCount(int count) {
    return 'الدروس المحددة: $count';
  }

  @override
  String get kimpReviewTitle => 'مراجعة جدول الدروس';

  @override
  String get kimpHowChangeGap => 'تغيير المدة الفاصلة';

  @override
  String kimpUseTimeForMissing(int count, String month) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'استخدام هذا الوقت لـ $count صف في $month',
      many: 'استخدام هذا الوقت لـ $count صفًا في $month',
      few: 'استخدام هذا الوقت لـ $count صفوف في $month',
      two: 'استخدام هذا الوقت لصفين في $month',
      one: 'استخدام هذا الوقت لصف واحد في $month',
    );
    return '$_temp0';
  }

  @override
  String get kimpEditTimeRequired => 'الوقت (مطلوب)';

  @override
  String get kimpEditTimeHint => 'مثال: 19:20';

  @override
  String get kimpEditTimeSave => 'حفظ الوقت';

  @override
  String get kimpFromPoster => 'من الملصق';

  @override
  String kimpPosterName(String name) {
    return 'الاسم على الملصق: $name';
  }

  @override
  String get kimpConfirmFailed =>
      'تعذّر الحفظ الآن. تحقق من اتصال الإنترنت وأعد المحاولة. لن يؤدي الضغط على «إعادة المحاولة» إلى الحفظ مرتين.';

  @override
  String get kimpUndoFailedTitle => 'لم يُلغَ الاستيراد';

  @override
  String get kimpUndoFailed =>
      'تعذّر إلغاء الاستيراد الآن. تحقق من اتصال الإنترنت وأعد المحاولة.';

  @override
  String kimpConfirmLecturerFace(String name) {
    return '$name مع صورة';
  }

  @override
  String kimpConfirmLecturerNoFace(String name) {
    return '$name بدون صورة';
  }

  @override
  String get capTitle => 'قدرة جهاز Box';

  @override
  String get capLevelLabel => 'المستوى';

  @override
  String get capLevelBasic => 'أساسي';

  @override
  String get capLevelReencode => 'إعادة ترميز';

  @override
  String get capLevelPip => 'صورتان';

  @override
  String get capMeasuredLabel => 'وقت القياس';

  @override
  String get capNotMeasured => 'لم يُقَس بعد';

  @override
  String get capMeasuring => 'جارٍ القياس';

  @override
  String get capMeasureQueued => 'سيُقاس عندما لا يكون جهاز Box مشغولًا';

  @override
  String get capReportedNote => 'كما أبلغ عنه جهاز Box آخر مرة';

  @override
  String get capUnavailableHeading => 'غير متاح';

  @override
  String get capLimitTitle => 'حدّ جهاز Box هذا';

  @override
  String get capLimitFollow => 'حسب القياس';

  @override
  String get capLimitHelp =>
      'يمكن خفض الحدّ فقط، ولا يمكن رفعه فوق المستوى المَقيس.';

  @override
  String get capLimitAtSurau =>
      'لا يمكن تغيير هذا الحدّ إلا على شبكة Wi-Fi الخاصة بالمصلى.';

  @override
  String get capMeasureAgain => 'أعد القياس';

  @override
  String capNumRow(String trial, String what) {
    return '$trial: $what';
  }

  @override
  String get capNumTrialReencode => 'اختبار إعادة الترميز';

  @override
  String get capNumTrialPip => 'اختبار الصورتين';

  @override
  String get capNumProcessors => 'المعالجات';

  @override
  String get capNumMemory => 'الذاكرة';

  @override
  String get capNumEncoder => 'المرمّز العتادي';

  @override
  String get capNumNone => 'لا يوجد';

  @override
  String get capNumOutcome => 'النتيجة';

  @override
  String get capOutcomeDone => 'اكتمل';

  @override
  String get capOutcomeTimeout => 'انتهت المهلة';

  @override
  String get capOutcomeError => 'خطأ';

  @override
  String get capNumFrames => 'الإطارات';

  @override
  String get capNumGap => 'أطول انقطاع بين الإطارات';

  @override
  String get capNumLoop => 'تأخر جهاز Box';

  @override
  String get capNumHealth => 'أبطأ استجابة لفحص الحالة';

  @override
  String get capNumFree => 'أقل ذاكرة حرة';

  @override
  String get capReasonAndroidNoEncoder =>
      'لا يستطيع جهاز Box الذي يعمل بنظام Android ترميز الفيديو.';

  @override
  String get capReasonNoFfmpeg => 'برنامج الفيديو غير موجود على جهاز Box هذا.';

  @override
  String get capReasonNoEncoder => 'مرمّز الفيديو غير موجود على جهاز Box هذا.';

  @override
  String get capReasonNoHardwareEncoder =>
      'لا يحتوي جهاز Box هذا على مرمّز فيديو عتادي.';

  @override
  String get capReasonFewProcessors =>
      'عدد المعالجات في جهاز Box هذا قليل جدًا.';

  @override
  String get capReasonLittleMemory => 'ذاكرة جهاز Box هذا غير كافية.';

  @override
  String get capReasonEncoderBehind =>
      'أثناء الاختبار، لم يستطع جهاز Box هذا ترميز الفيديو بسرعة كافية.';

  @override
  String get capReasonBoxSlow =>
      'أثناء الاختبار، أصبح جهاز Box هذا أبطأ من أن يستجيب للأوامر.';

  @override
  String get capReasonMemoryLow =>
      'أثناء الاختبار، انخفضت الذاكرة الحرة في جهاز Box هذا كثيرًا.';

  @override
  String get capReasonNotMeasured => 'لم يُقَس جهاز Box هذا بعد.';

  @override
  String get capReasonUnreliable =>
      'تكرر خفض هذا المستوى في عمليات البث المباشر الأخيرة. ويعود حين يُقاس جهاز Box من جديد.';

  @override
  String get capReasonLimitedByAdmin =>
      'حدّد المسؤول مستوى أدنى لجهاز Box هذا.';

  @override
  String get errcCapabilityUnavailable => 'لا يقيس جهاز Box هذا قدراته.';

  @override
  String get errcCapabilityNotReady =>
      'لم ينتهِ جهاز Box هذا من قراءة تفاصيله. أعد المحاولة بعد قليل.';

  @override
  String settingsReencodeUnavailable(String reason) {
    return 'إعادة الترميز غير متاحة. $reason استخدم النسخ المباشر.';
  }

  @override
  String get liveWarnStepDownTitle => 'توقفت إعادة الترميز';

  @override
  String get liveWarnStepDownBody =>
      'لم يستطع جهاز Box مواكبة إعادة الترميز. تُنسخ الصورة إلى YouTube الآن مباشرة حتى ينتهي هذا البث.';

  @override
  String get errcScanRunning =>
      'فحص الكاميرا قيد التنفيذ بالفعل. حاول بعد قليل.';

  @override
  String get errcCameraChanged =>
      'تغيّر عنوان الكاميرا أثناء الفحص. افحص مرة أخرى.';

  @override
  String get liveCamCtlUnreachable => 'لم تردّ الكاميرا أثناء الفحص';

  @override
  String get liveCamCtlLoginHint =>
      'صحّح عنوان الكاميرا أو بيانات الدخول ثم افحص مرة أخرى.';

  @override
  String get liveAutoFrameTitle => 'تكبير الخطيب تلقائيًا';

  @override
  String get liveAutoFrameHint =>
      'تُقصّ صورة البث ليملأ الخطيب الشاشة. للتلفاز وYouTube والتسجيل.';

  @override
  String get liveAutoFrameNoAndroid =>
      'غير متاح على هذا MAXCOM. لا يستطيع جهاز Box بنظام Android تقديم الصورة المقصوصة.';

  @override
  String get liveAutoFrameNoLevel =>
      'غير متاح على هذا MAXCOM. يحتاج إلى مستوى «صورتان»، ولم يبلغه هذا Box.';

  @override
  String get liveAutoFrameNoWeak =>
      'غير متاح على هذا MAXCOM. هذا Box ليس قويًا بما يكفي لتكبير المحاضر أثناء البث.';

  @override
  String get liveAutoFrameChecking =>
      'جارٍ الفحص. يتغيّر هذا الخيار تلقائيًا عند اكتمال الفحص.';

  @override
  String get liveAutoFrameNoDetector => 'كاشف الخطيب غير جاهز على هذا Box.';

  @override
  String get liveAutoFrameNo => 'غير متاح على هذا MAXCOM.';

  @override
  String get liveYoutubePipTitle => 'الصورة الصغيرة على YouTube';

  @override
  String get liveYoutubePipOff => 'يعرض YouTube الصورة الرئيسية فقط.';

  @override
  String get liveYoutubePipOn => 'تُرسَل الصورتان إلى YouTube.';

  @override
  String get liveYoutubePipNote =>
      'يعمل MAXCOM بجهد أكبر. إذا زاد انشغاله، يعود YouTube إلى الصورة الرئيسية ولا يتأثر التلفاز.';

  @override
  String get liveYoutubePipNo => 'هذا MAXCOM ليس قويًا بما يكفي لدمج الصورتين.';

  @override
  String get liveYoutubePipPhone =>
      'يرسل الهاتف الصورة مباشرة إلى YouTube في هذا البث.';

  @override
  String get liveYoutubePipDownTitle => 'عاد YouTube إلى الصورة الرئيسية';

  @override
  String get liveYoutubePipDownBody =>
      'لم يتمكن MAXCOM من مواصلة دمج الصورتين. البث مستمر ولا يتأثر التلفاز.';

  @override
  String get liveYoutubePipLoad =>
      'أوقف عرض البث المباشر على Box الرئيسي لتخفيف الحمل عليه.';

  @override
  String get liveYoutubePipLoadOpen => 'فتح إعداد العرض';

  @override
  String get liveMeasureButton => 'دع MAXCOM يقيس';

  @override
  String get liveMeasureRunning =>
      'MAXCOM يفحص. تحدّث قرب الميكروفون نحو 10 ثوانٍ.';

  @override
  String get liveMeasureDone => 'تمت مطابقة الصوت مع الصورة.';

  @override
  String get errcMeasureUnsupported =>
      'القياس غير متاح لهذا الميكروفون. استخدم الزرّين.';

  @override
  String get errcMeasureNoMic => 'لا يوجد ميكروفون صالح للاستخدام في MAXCOM.';

  @override
  String get errcMeasureBusy => 'الكاميرا مشغولة بفحص آخر. حاول بعد قليل.';

  @override
  String get errcMeasureNoCameraSound =>
      'هذه الكاميرا بلا صوت خاص بها. استخدم الزرّين.';

  @override
  String get errcMeasureCameraUnreachable =>
      'تعذّر الوصول إلى الكاميرا. تحقق من عنوانها وبيانات الدخول.';

  @override
  String get errcMeasureNoSound =>
      'لم يُسمع صوت واضح في القاعة. تحدّث قرب الميكروفون ثم أعد المحاولة.';

  @override
  String get errcMeasureOutOfRange =>
      'صوت الميكروفون متأخر عن الكاميرا ولا يصلحه التأخير. استخدم الزرّين.';

  @override
  String get errcMeasureRate => 'انتظر 15 ثانية ثم أعد المحاولة.';

  @override
  String get errcMeasureFailed => 'فشل القياس. أعد المحاولة.';

  @override
  String get cameraUseTitle => 'عرض الكاميرا الخارجية كخيار';

  @override
  String get cameraUseOn => 'تظهر كخيار قبل البث';

  @override
  String get cameraUseOff => 'لا تظهر كخيار للبث';

  @override
  String get cameraUrlLabel => 'عنوان RTSP';

  @override
  String get cameraUrlHelp =>
      'من دليل الكاميرا أو تطبيقها. إذا كان العنوان يحتوي على اسم المستخدم وكلمة المرور فيُحفظ كما أُدخل ويمكن ترك الحقلين أدناه فارغين.';

  @override
  String get cameraDiscover => 'البحث عن كاميرات في الشبكة';

  @override
  String get cameraDiscoverTitle => 'كاميرات في شبكة المصلى';

  @override
  String get cameraDiscoverSearching => 'جارٍ البحث عن كاميرات في شبكة المصلى';

  @override
  String get cameraDiscoverHelp => 'اضغط على كاميرا لملء عنوانها.';

  @override
  String get cameraDiscoverNone => 'لم يُعثر على كاميرا';

  @override
  String get cameraDiscoverNoneHelp =>
      'لم يُعثر على كاميرا في شبكة المصلى. تأكد من تشغيل الكاميرا وتفعيل ONVIF، أو الصق عنوان RTSP.';

  @override
  String get cameraDiscoverAgain => 'بحث من جديد';

  @override
  String get cameraDiscoverClose => 'إغلاق';

  @override
  String get cameraDiscoverNoName => 'كاميرا';

  @override
  String get cameraLoginTitle => 'تسجيل الدخول إلى الكاميرا';

  @override
  String get cameraLoginHelp =>
      'أدخل اسم المستخدم وكلمة مرور هذه الكاميرا إن وُجدا. يستخدمهما MAXCOM للحصول على عنوان RTSP.';

  @override
  String get cameraLoginFill => 'ملء العنوان';

  @override
  String get cameraLoginBack => 'رجوع';

  @override
  String get cameraLoginFilling => 'MAXCOM يسأل الكاميرا';

  @override
  String get cameraUserLabel => 'اسم المستخدم';

  @override
  String get cameraOptional => 'اختياري';

  @override
  String get cameraPassLabel => 'كلمة المرور';

  @override
  String get cameraPassAgain => 'أدخل كلمة المرور من جديد للعنوان الجديد';

  @override
  String get cameraUserMissing => 'أدخل اسم المستخدم مع كلمة المرور.';

  @override
  String get externalMixFailedMessage =>
      'تعذّر تشغيل مازج الصوت في MAXCOM. قد يكون البث بلا صورة أو صوت؛ جرّب الإيقاف ثم البدء من جديد.';

  @override
  String get cameraPassShow => 'إظهار كلمة المرور';

  @override
  String get cameraPassHide => 'إخفاء كلمة المرور';

  @override
  String get cameraPassHelpKept =>
      'تُحفظ مشفّرة في MAXCOM فقط، ولا تُحفظ في السحابة. ولا تُعرض مرة أخرى.';

  @override
  String get cameraPassHelpNew =>
      'تُحفظ مشفّرة في MAXCOM فقط، ولا تُحفظ في السحابة.';

  @override
  String get cameraTest => 'اختبار الاتصال';

  @override
  String get cameraTestRunning => 'MAXCOM يتصل بالكاميرا';

  @override
  String cameraTestRunningDetail(String host) {
    return 'جارٍ الاتصال بـ $host. يستغرق هذا حتى 15 ثانية.';
  }

  @override
  String get cameraTestOk => 'نجح الاختبار. يستقبل MAXCOM الصورة من الكاميرا.';

  @override
  String get cameraTestUnreachable => 'فشل الاختبار: تعذّر الوصول إلى الكاميرا';

  @override
  String cameraTestUnreachableDetail(String host) {
    return 'لم يتلقَّ MAXCOM ردًّا من $host. تحقق من العنوان وتأكد من تشغيل الكاميرا واتصالها بشبكة Wi-Fi أو شبكة المصلى نفسها.';
  }

  @override
  String get cameraTestLogin =>
      'فشل الاختبار: اسم المستخدم أو كلمة المرور غير صحيحين';

  @override
  String get cameraTestLoginDetail =>
      'رفضت الكاميرا تسجيل الدخول. تحقق من اسم المستخدم وكلمة المرور هنا أو داخل عنوان RTSP. بعض الكاميرات تقفل الحساب بعد عدة محاولات خاطئة.';

  @override
  String get cameraTestPath => 'فشل الاختبار: لم يُعثر على عنوان البث';

  @override
  String get cameraTestPathDetail =>
      'ردّت الكاميرا لكن لا يوجد بث على هذا العنوان. تحقق من المسار في دليل الكاميرا، مثل /stream1 أو /live/ch0.';

  @override
  String get cameraTestCodec =>
      'فشل الاختبار: صيغة الفيديو غير مدعومة، استخدم H.264';

  @override
  String get cameraTestCodecDetail =>
      'ترسل الكاميرا صيغة فيديو لا يمكن قراءتها. غيّر ترميز البث الرئيسي إلى H.264 في إعدادات الكاميرا، ثم اختبر من جديد.';

  @override
  String get cameraTestNeedUrl => 'أدخل عنوان الكاميرا أولًا.';

  @override
  String get cameraTestOther => 'تعذّر إجراء الاختبار';

  @override
  String get cameraTestBoxAway =>
      'تعذّر الوصول إلى MAXCOM. حاول مرة أخرى في المصلى.';

  @override
  String get cameraTransportHelp =>
      'يجرّب الوضع التلقائي TCP أولًا ثم UDP إذا لم تصل الصورة. اختر TCP أو UDP فقط إذا لم ينجح الوضع التلقائي.';

  @override
  String get cameraBrightnessHelp =>
      'لا يُضيء الوضع التلقائي الصورة إلا عند الظلام، مثل وقت الغروب. اختر «ساطع» أو «أكثر سطوعًا» إذا كانت الصورة داكنة دائمًا.';

  @override
  String get cameraTestSurauOnly =>
      'اختبار الكاميرا متاح فقط على شبكة Wi-Fi الخاصة بالمصلى.';

  @override
  String get cameraCloudNoBox =>
      'MAXCOM غير متصل بالسحابة، لذا يمكن ضبط الكاميرا على شبكة Wi-Fi الخاصة بالمصلى فقط.';

  @override
  String get cameraCloudUnsigned =>
      'لا يُسمح لهذا الهاتف بإجراء هذا التغيير عن بُعد. سجّل الدخول مرة أخرى أو حدِّث MAX Admin Client، أو اطلب المساعدة من المسؤول.';

  @override
  String get cameraLoadFailed => 'تعذّر تحميل إعدادات الكاميرا.';

  @override
  String get liveSourceVideoTitle => 'مصدر الفيديو';

  @override
  String get liveSourcePhoneCamera => 'كاميرا الهاتف';

  @override
  String get liveSourceIpadCamera => 'كاميرا iPad';

  @override
  String get liveSourceExternalCamera => 'الكاميرا الخارجية';

  @override
  String get liveAudioTitle => 'الصوت';

  @override
  String get liveAudioCameraRow => 'صوت الكاميرا الخارجية';

  @override
  String get liveAudioPhoneMicRow => 'ميكروفون هذا الهاتف';

  @override
  String get liveAudioIpadMicRow => 'ميكروفون هذا الـ iPad';

  @override
  String get liveAudioPhoneMicShort => 'ميكروفون الهاتف';

  @override
  String get liveAudioIpadMicShort => 'ميكروفون iPad';

  @override
  String get liveAudioBoxInputRow => 'ميكروفون MAXCOM';

  @override
  String get liveAudioVolume => 'مستوى الصوت';

  @override
  String get liveAudioBoxInputMissing => 'لا يوجد مدخل صوت في جهاز MAXCOM هذا';

  @override
  String get liveAudioCameraNone => 'هذه الكاميرا بلا صوت';

  @override
  String get liveAudioPhoneNearSpeaker =>
      'ضع الهاتف قرب المحاضر وأبقِ الشاشة مفتوحة.';

  @override
  String get liveAudioCameraVolumeHint =>
      'ميكروفون الكاميرا يكون عادةً بعيدًا ومزعجًا. اخفض مستوى صوته إذا لم تكن الأصوات واضحة.';

  @override
  String get liveAudioAllMuted =>
      'كُتمت جميع مصادر الصوت. لا يوجد صوت في البث.';

  @override
  String get liveAudioBoxInputInPhoneLive =>
      'لا يحتوي التسجيل على الهاتف على صوت مدخل الميكروفون في MAXCOM.';

  @override
  String get liveAudioNoCameraNoneAdded =>
      'هذه الكاميرا بلا صوت. اختر ميكروفونًا من القائمة، وإلا فلن يكون للبث صوت.';

  @override
  String liveAudioSourceLostAudible(String source) {
    return 'انقطع $source. يستمر البث بصوت الكاميرا.';
  }

  @override
  String liveAudioSourceLostMuted(String source) {
    return 'انقطع $source. يستمر البث بدون صوت.';
  }

  @override
  String get liveSourceSwitchFailed =>
      'تعذّر تغيير مصدر الفيديو. ما زال المصدر السابق قيد الاستخدام.';

  @override
  String get liveSoundChangeFailed =>
      'تعذّر تغيير الصوت. ما زال الصوت السابق قيد الاستخدام.';

  @override
  String get liveCameraSourceFailed =>
      'تعذّر جلب عنوان الكاميرا الخارجية من MAXCOM. تُستخدم كاميرا الهاتف.';

  @override
  String get liveAudioStatusReceived => 'مستلَم';

  @override
  String liveMicNewToast(String name) {
    return 'ميكروفون جديد: $name. يُستخدم في البث.';
  }

  @override
  String liveMicUnplugged(String name) {
    return 'تم فصل الميكروفون $name. العودة إلى ميكروفون الجهاز.';
  }

  @override
  String get liveMicBuiltinName => 'ميكروفون الجهاز';

  @override
  String get liveMicExternalName => 'ميكروفون خارجي';

  @override
  String liveMicUnavailable(String name) {
    return 'تعذّر استخدام الميكروفون $name؛ يستخدم البث ميكروفون الجهاز.';
  }

  @override
  String get liveMicTrrsHint =>
      'تم اكتشاف سماعات بدون ميكروفون. استخدم ميكروفونًا رباعي الأقطاب (TRRS) أو محوّل TRRS.';

  @override
  String get liveMicUndo => 'تراجع';

  @override
  String get liveAudioLift => 'رفع الصوت الخافت';

  @override
  String get liveAudioInputUse => 'استخدام هذا المصدر';

  @override
  String get liveAudioStatusOff => 'غير مستخدم';

  @override
  String get liveAudioInputGone => 'غير متصل';

  @override
  String get liveAudioOnePhoneInput =>
      'ميكروفون واحد فقط في كل مرة على هذا الجهاز. تشغيل هذا الميكروفون يوقف الميكروفون الآخر على الجهاز.';

  @override
  String get liveAudioBluetoothQuality =>
      'جودة صوت البلوتوث مثل جودة المكالمات الهاتفية.';

  @override
  String get liveAudioBluetoothDenied =>
      'يلزم إذن البلوتوث لهذا الميكروفون. اسمح به من إعدادات الهاتف. يستمر البث بالميكروفون الحالي.';

  @override
  String get liveMicBluetoothName => 'ميكروفون بلوتوث';

  @override
  String get liveAudioMuteSource => 'كتم هذا المصدر';

  @override
  String get liveAudioUnmuteSource => 'تشغيل صوت هذا المصدر';

  @override
  String get liveAudioStatusReady => 'جاهز';

  @override
  String get liveCameraUnreachableShort => 'تعذّر الوصول إلى الكاميرا';

  @override
  String get liveAudioStatusCameraLost => 'انقطع مع الصورة';

  @override
  String get liveAudioStatusCameraBack => 'عاد';

  @override
  String get liveAudioStatusMuted => 'مكتوم';

  @override
  String get liveAudioStatusBoxSignal => 'رُصدت إشارة في MAXCOM';

  @override
  String liveAudioOffsetChip(int ms) {
    return 'إزاحة +$ms ms';
  }

  @override
  String get liveAudioStatusAlone => 'يُستخدم وحده';

  @override
  String get liveAudioStatusMicLost => 'انقطع. جارٍ إعادة الاتصال';

  @override
  String get liveAudioAllMutedBody =>
      'ارفع مستوى صوت مصدر واحد على الأقل إذا كان البث يحتاج إلى صوت.';

  @override
  String get liveBoxLateNote =>
      'يمر صوت هذا الميكروفون عبر MAXCOM أولًا، لذلك يصل البث إلى تلفاز المصلى وYouTube متأخرًا من ثانية إلى ثانيتين.';

  @override
  String liveBoxPullNote(String cameraName) {
    return 'على iPad، يسحب MAXCOM الصورة والصوت من $cameraName ويرسل معاينة إلى هذا الجهاز. يصل البث عبر MAXCOM إلى تلفاز المصلى وYouTube متأخرًا من ثانية إلى ثانيتين.';
  }

  @override
  String get liveAudioSummaryMuted => 'كُتمت جميع المصادر';

  @override
  String get liveAudioSummaryCamera => 'صوت الكاميرا';

  @override
  String get liveAudioSummaryNoCameraAudio => '، الكاميرا بلا صوت';

  @override
  String get liveAudioSummaryNone => 'بلا صوت';

  @override
  String get liveAudioMute => 'كتم الميكروفون';

  @override
  String get liveAudioUnmute => 'تشغيل الميكروفون';

  @override
  String get liveSectionOutputsNoRecording =>
      'التسجيل: غير متاح، يأخذ MAXCOM Kiosk Box الفيديو';

  @override
  String get liveSectionSettings => 'إعدادات البث';

  @override
  String get liveSettingsMovedRow =>
      'إعدادات البث أصبحت الآن في قائمة البث المباشر';

  @override
  String get liveSettingsMovedHint =>
      'مصادر الفيديو والصوت، البث على تلفاز المصلى، YouTube، التسجيل';

  @override
  String get liveSettingsCameraRow => 'الكاميرا الخارجية';

  @override
  String get liveSettingsKioskRow => 'البث المباشر على تلفاز المصلى';

  @override
  String get liveSettingsAudioRow => 'مصادر الصوت';

  @override
  String get liveSettingsAudioHint => 'ميكروفون MAXCOM والصوت الخافت';

  @override
  String get liveAudioSetupMicTitle => 'ميكروفون MAXCOM';

  @override
  String get liveAudioSetupNoMic =>
      'لا يوجد في هذا MAXCOM ميكروفون يمكن اختباره.';

  @override
  String get liveAudioSetupLiftHelp =>
      'يرفع صوت المتحدث الخافت إلى مستوى مريح. يُحفظ هذا الاختيار على هذا الهاتف.';

  @override
  String get liveSetupAllAdmins =>
      'تسري التغييرات هنا على جميع المشرفين ابتداءً من البث التالي.';

  @override
  String get liveSettingsKioskHint => 'الصوت، مستوى الصوت، ملء الشاشة';

  @override
  String get liveSettingsYoutubeRow => 'بث YouTube المباشر';

  @override
  String get liveSettingsYoutubeHint => 'الظهور والعنوان والوصف';

  @override
  String get liveSettingsRecordingRow => 'التسجيل';

  @override
  String get liveSettingsRecordingHint => 'طول الملف والتخزين';

  @override
  String get liveSettingsCameraOn => 'معروضة كخيار';

  @override
  String get liveSettingsCameraOff => 'غير معروضة';

  @override
  String get liveSourcesRemembered =>
      'يُحتفظ بآخر مصدر فيديو وصوت البث للبث التالي.';

  @override
  String get liveSourcePhoneCameraHint =>
      'الكاميرا الخلفية لهذا الهاتف مع ميكروفونه';

  @override
  String get liveSourceIpadCameraHint =>
      'الكاميرا الخلفية لهذا الـ iPad مع ميكروفونه';

  @override
  String get liveSourceExternalHint => 'صورة الكاميرا وصوتها معًا';

  @override
  String get liveSourceExternalOffTitle => 'الكاميرا الخارجية متوقفة';

  @override
  String liveSourceExternalOffBody(String name) {
    return 'لا يظهر $name لأن مفتاحه متوقف في إعدادات البث. وإعداداته ما زالت محفوظة.';
  }

  @override
  String get liveSourceOpenCamera => 'فتح الكاميرا الخارجية';

  @override
  String liveSourceCameraUnreachableNote(String name) {
    return 'تعذّر الوصول إلى $name الآن. سيبدأ البث بلا صورة الكاميرا حتى يتم توصيلها؛ ويعرض تلفاز المصلى وYouTube عبارة «سيُستأنف البث بعد قليل».';
  }

  @override
  String get liveSourceCameraReady => 'جاهزة';

  @override
  String get liveSourceCameraUnreachable => 'تعذّر الوصول';

  @override
  String get liveSourceCameraUntested => 'لم تُختبر بعد';

  @override
  String get liveNoSound => 'بلا صوت';

  @override
  String get liveCameraLostTitle => 'انقطعت صورة الكاميرا لحظة';

  @override
  String get liveSwitchToPhone => 'التبديل إلى كاميرا الهاتف';

  @override
  String get liveSwitchToPhoneHint =>
      'يتحول الصوت إلى ميكروفون هذا الهاتف فقط. ولا يتوقف بث YouTube.';

  @override
  String get liveSwitchToIpad => 'التبديل إلى كاميرا iPad';

  @override
  String get liveSwitchToExternal => 'التبديل إلى الكاميرا الخارجية';

  @override
  String get liveEmergencyStop => 'إيقاف طارئ';

  @override
  String liveEmergencyTitle(String starter) {
    return 'إيقاف بث $starter؟';
  }

  @override
  String liveEmergencyBody(String starter) {
    return 'بدأ هذا البث $starter. سيتوقف تلفاز المصلى وYouTube عن استقبال البث. يُسجَّل هذا الإيقاف في سجل التغييرات.';
  }

  @override
  String liveOtherDeviceTitle(String starter) {
    return 'يجري بث من $starter';
  }

  @override
  String get liveOtherDeviceBody =>
      'لا يستطيع تغيير مستوى الصوت أو إيقاف البث إلا ذلك الجهاز.';

  @override
  String liveOnlyStarterStops(String starter) {
    return 'لا يستطيع إيقاف هذا البث إلا $starter.';
  }

  @override
  String get liveAudioUseOnlyNote =>
      'مستوى صوت الكاميرا مضبوط على 0%. يستمر ضبط التوقيت في الخلفية.';

  @override
  String liveCameraBackTitle(String name) {
    return 'عادت الصورة من $name';
  }

  @override
  String liveCameraBackBody(String source) {
    return 'يبقى صوت البث $source.';
  }

  @override
  String get liveCamLinkLost => 'منقطعة';

  @override
  String get liveCamLinkReconnecting => 'جارٍ إعادة الاتصال';

  @override
  String get liveCamLinkBack => 'عادت';

  @override
  String get liveCamLinkReceived => 'مستلمة';

  @override
  String get liveCamPulledByBox => 'يسحبها MAXCOM';

  @override
  String get liveCamLastPicture => 'آخر صورة';

  @override
  String get liveLipSyncTitle => 'مطابقة الصوت مع الصورة';

  @override
  String get liveLipSyncHelp =>
      'إذا لم يتطابق صوت المتحدث مع حركة الشفاه فاضغط أحد الزرين حتى يتطابق. يتذكر MAXCOM ذلك لهذا الميكروفون وهذه الكاميرا.';

  @override
  String get liveLipSyncEarly => 'الصوت مبكر جدًا';

  @override
  String get liveLipSyncLate => 'الصوت متأخر جدًا';

  @override
  String get srcPageTitle => 'مصادر الفيديو';

  @override
  String get srcAdd => 'إضافة مصدر';

  @override
  String srcCount(int n, int max) {
    return 'المصادر المستخدمة: $n من $max.';
  }

  @override
  String get srcFull => 'تم حفظ ثمانية مصادر. احذف مصدرًا لإضافة مصدر جديد.';

  @override
  String get srcEmptyTitle => 'لا يوجد مصدر فيديو بعد';

  @override
  String get srcEmptyBody =>
      'أضف كاميرا المصلى أو حاسوب الشرائح ليمكن اختياره قبل البث. كاميرا الهاتف تعمل دائمًا دون إضافتها هنا.';

  @override
  String get srcNetworkNote =>
      'يجب أن تكون الكاميرا والحاسوب على شبكة المصلى نفسها مع MAXCOM. لا حاجة إلى الإنترنت للعرض على تلفاز المصلى.';

  @override
  String get srcStateReady => 'جاهز';

  @override
  String get srcStateUnreachable => 'تعذر الاتصال';

  @override
  String get srcStateWaitingLaptop => 'في انتظار إرسال الحاسوب';

  @override
  String get srcStateWaitingCamera => 'في انتظار إرسال الكاميرا';

  @override
  String get srcPickTitle => 'ماذا لديك؟';

  @override
  String get srcPickBody => 'اختر الأقرب. يمكنك تغييره لاحقًا.';

  @override
  String get srcPickHint =>
      'غير متأكد؟ ابحث عن RTSP أو RTMP أو SRT في دليل الكاميرا أو قائمتها.';

  @override
  String get srcKindIpCamera => 'كاميرا IP أو كاميرا مراقبة';

  @override
  String get srcKindIpCameraSub =>
      'يأخذ MAXCOM الصورة من كاميرا على شبكة المصلى.';

  @override
  String get srcKindLaptop => 'حاسوب محمول أو مكتبي';

  @override
  String get srcKindLaptopSub =>
      'للشرائح. تطبيق البث على الحاسوب يرسل الصورة إلى MAXCOM.';

  @override
  String get srcKindPushCamera => 'كاميرا تستطيع إرسال البث';

  @override
  String get srcKindPushCameraSub => 'انسخ عنوان MAXCOM إلى قائمة الكاميرا.';

  @override
  String get srcKindSrtCamera => 'كاميرا تعطي عنوان SRT';

  @override
  String get srcKindSrtCameraSub => 'انسخ العنوان من الكاميرا إلى MAXCOM.';

  @override
  String get srcKindNdi => 'كاميرا شبكة NDI';

  @override
  String get srcSoon => 'قريبًا';

  @override
  String get srcChange => 'تغيير';

  @override
  String get srcName => 'اسم المصدر';

  @override
  String get srcNameHint => 'يظهر هذا الاسم كخيار قبل البث.';

  @override
  String get srcNameTaken => 'هذا الاسم مستخدم بالفعل.';

  @override
  String get srcOffer => 'عرض هذا المصدر كخيار';

  @override
  String get srcSrtAddress => 'عنوان SRT';

  @override
  String get srcStepCopyAddress => 'انسخ هذا العنوان إلى تطبيق البث';

  @override
  String get srcStepCopyKey => 'انسخ مفتاح البث هذا';

  @override
  String srcKeyNote(String name) {
    return 'هذا المفتاح خاص بـ $name فقط. كل من يملكه على شبكة المصلى يستطيع إرسال صورة.';
  }

  @override
  String get srcStepStartLaptop => 'ابدأ الإرسال من الحاسوب';

  @override
  String get srcStepStartCamera => 'ابدأ الإرسال من الكاميرا';

  @override
  String get srcWaitingLaptopPicture => 'في انتظار الصورة من الحاسوب';

  @override
  String get srcWaitingCameraPicture => 'في انتظار الصورة من الكاميرا';

  @override
  String get srcCopy => 'نسخ';

  @override
  String get srcCopied => 'تم النسخ';

  @override
  String get srcNewKey => 'إنشاء مفتاح جديد';

  @override
  String get srcNewKeyAsk => 'سيتوقف المفتاح القديم عن العمل فورًا. هل تتابع؟';

  @override
  String get srcKeyRemade =>
      'تم إنشاء مفتاح جديد. انسخه مرة أخرى إلى الحاسوب أو الكاميرا.';

  @override
  String get srcCameraMenuSays => 'قائمة الكاميرا تذكر';

  @override
  String get srcPreferSrt => 'إن وجد الاثنان فاختر SRT.';

  @override
  String get srcStepCopyIntoCamera => 'انسخ إلى قائمة الكاميرا';

  @override
  String get srcAddress => 'العنوان';

  @override
  String get srcStreamId => 'معرف البث';

  @override
  String get srcPassphrase => 'كلمة المرور';

  @override
  String srcTestOk(String name) {
    return 'نجح الاختبار. يستقبل MAXCOM الصورة من $name.';
  }

  @override
  String get srcHasPicture => 'توجد صورة';

  @override
  String get srcHasSound => 'يوجد صوت';

  @override
  String get srcNoSound => 'لا يوجد صوت';

  @override
  String get srcNoSoundNote =>
      'لا بأس بعدم وجود صوت من الحاسوب. يُختار صوت البث قبل البث، مثل ميكروفون MAXCOM.';

  @override
  String srcTestFailPush(String name) {
    return 'فشل: لا توجد صورة من $name بعد';
  }

  @override
  String get srcCheckLaptop => 'تحقق على الحاسوب:';

  @override
  String get srcCheck1 => 'تطبيق البث بدأ الإرسال.';

  @override
  String get srcCheck2 => 'العنوان والمفتاح منسوخان بدقة.';

  @override
  String get srcCheck3 => 'الحاسوب على شبكة المصلى نفسها.';

  @override
  String get srcShowAddressKey => 'عرض العنوان والمفتاح';

  @override
  String get srcSaveFirstNote => 'يمكن حفظ المصدر الآن واختباره لاحقًا.';

  @override
  String get srcDelete => 'حذف هذا المصدر';

  @override
  String get srcInUse => 'هذا المصدر مستخدم في بث الآن. أوقف البث أولًا.';

  @override
  String get srcWrongKey => 'هناك محاولة إرسال بمفتاح خاطئ.';

  @override
  String get srcRtmpAfterLive =>
      'يمكن لمصدر الحاسوب هذا الإرسال بعد انتهاء البث.';

  @override
  String get srcRtmpPortBlocked =>
      'لا يستطيع الحاسوب الاتصال بـ MAXCOM بعد. شغّل Semak MAXCOM على حاسوب MAXCOM.';

  @override
  String get srcIdentityTitle => 'الاسم والعنوان وكلمة المرور';

  @override
  String get srcIdentitySrtTitle => 'الاسم والعنوان';

  @override
  String get srcIdentityMore => 'ويشمل بروتوكول الشبكة';

  @override
  String get srcFirewallNote =>
      'إذا تعذّر اتصال الحاسوب، فشغّل Semak MAXCOM على حاسوب MAXCOM.';

  @override
  String get srcSrtBad =>
      'عنوان SRT غير صالح. ابدأ بـ srt:// واستخدم عنوانًا خاصًا وأدخل المنفذ، مثل srt://10.168.1.60:9000.';

  @override
  String get srcDeleteAskTitle => 'حذف هذا المصدر؟';

  @override
  String srcDeleteAskBody(String name) {
    return 'يُحذف $name من MAXCOM. عليك إضافته من جديد لاستخدامه.';
  }

  @override
  String get srcSecretAgain => 'يجب إدخال كلمة مرور الكاميرا من جديد.';

  @override
  String get srcLoadFailed => 'تعذر تحميل قائمة المصادر.';

  @override
  String get srcViaCloudSent =>
      'تم إرسال التغيير. سيطبقه MAXCOM في المصلى عند الفحص التالي.';

  @override
  String get srcKeyOnlyAtSurau =>
      'لا يمكن عرض العنوان والمفتاح إلا عندما تكون على شبكة المصلى.';

  @override
  String get srcSavedFirst => 'احفظ المصدر أولًا للحصول على العنوان والمفتاح.';

  @override
  String get picMain => 'الصورة الرئيسية';

  @override
  String get picPhone => 'كاميرا الهاتف';

  @override
  String get picPhoneSub => 'الكاميرا الخلفية لهذا الهاتف';

  @override
  String get picChoose => 'اختيار';

  @override
  String get picReceived => 'مستقبلة';

  @override
  String get picLost => 'منقطعة';

  @override
  String get picChooseMainTitle => 'اختر الصورة الرئيسية';

  @override
  String get picChooseMainBody =>
      'يتغير التلفاز وYouTube معًا. الصوت لا يتغير.';

  @override
  String get picChooseMainBodyTogether => 'يتغير التلفاز وYouTube معًا.';

  @override
  String picMainSoundNote(String name) {
    return 'سيتغير صوت الكاميرا أيضًا إلى $name.';
  }

  @override
  String get picInUse => 'قيد الاستخدام';

  @override
  String get picChangeBtn => 'تغيير الصورة';

  @override
  String get picUnavailable => 'غير متاح على هذا MAXCOM';

  @override
  String get picRefuseGone => 'هذا المصدر لم يعد موجودًا. اختر مصدرًا آخر.';

  @override
  String get picRefuseOff => 'لم يعد هذا المصدر معروضًا. اختر مصدرًا آخر.';

  @override
  String get picRefuseNotSet => 'لم يتم إعداد هذا المصدر بعد. اختر مصدرًا آخر.';

  @override
  String get picRefuseTestBusy =>
      'اختبار اتصال الكاميرا قيد التشغيل. حاول مرة أخرى بعد قليل.';

  @override
  String get picRefuseH265 =>
      'ترسل هذه الكاميرا H.265 ولا يستطيع MAXCOM سحبها. غيّر الكاميرا إلى H.264.';

  @override
  String get picRefuseNotPulled => 'لا يمكن تغيير صورة هذا البث أثناء تشغيله.';

  @override
  String get picRefuseServerDown =>
      'خادم البث في MAXCOM لا يعمل. حاول مرة أخرى بعد قليل.';

  @override
  String get picRefuseFailed => 'تعذر تغيير الصورة. تستمر الصورة السابقة.';

  @override
  String get picRefuseAway => 'تعذر الاتصال بـ MAXCOM. تستمر الصورة السابقة.';

  @override
  String get picSmall => 'الصورة الصغيرة';

  @override
  String get picNone => 'بدون';

  @override
  String get picNoneSub => 'الصورة الرئيسية فقط';

  @override
  String get picAlreadyMain => 'مختارة بالفعل كصورة رئيسية';

  @override
  String get picCorner => 'موضع الصورة الصغيرة';

  @override
  String get picCornerTl => 'أعلى اليسار';

  @override
  String get picCornerTr => 'أعلى اليمين';

  @override
  String get picCornerBl => 'أسفل اليسار';

  @override
  String get picCornerBr => 'أسفل اليمين';

  @override
  String get picSideRight => 'جنبًا إلى جنب، الصغيرة على اليمين';

  @override
  String get picSideLeft => 'جنبًا إلى جنب، الصغيرة على اليسار';

  @override
  String get picSwap => 'تبديل الموضعين';

  @override
  String get picShowSmall => 'إظهار الصورة الصغيرة';

  @override
  String get picHidden => 'مخفية';

  @override
  String get picSmallLostTitle => 'انقطعت الصورة الصغيرة والبث مستمر';

  @override
  String picSmallLostBody(String name) {
    return 'يعرض التلفاز وYouTube الصورة الرئيسية فقط. الصوت لم يتأثر. يعود $name تلقائيًا عند عودة الاتصال.';
  }

  @override
  String get picInUseAsSmall => 'مستخدمة كصورة صغيرة';

  @override
  String get picOneOnlyTitle => 'هذا MAXCOM يعرض صورة واحدة فقط';

  @override
  String get picOneOnlyBody =>
      'جهاز MAXCOM الرئيسي في هذا المصلى صندوق Android. لعرض الشرائح والمحاضر معًا يحتاج MAXCOM الرئيسي إلى حاسوب Windows مناسب.';

  @override
  String get picOneOnlyBodyPc => 'حاسوب MAXCOM هذا لا يستطيع دمج صورتين.';

  @override
  String get picChooseSmallTitle => 'اختر الصورة الصغيرة';

  @override
  String get picSmallAddWarning =>
      'تتوقف الصورة والصوت لحظة عند إضافة الصورة الصغيرة.';

  @override
  String liveMsgMore(int n) {
    return 'و$n أخرى';
  }

  @override
  String get liveMsgAllTitle => 'يحتاج إلى انتباه';

  @override
  String get liveMsgGenericTitle => 'هناك أمر يحتاج إلى انتباه';

  @override
  String get liveMsgGenericBody =>
      'لا يزال MAXCOM يبث. افتح وجهات البث لمعرفة التفاصيل.';

  @override
  String get liveMsgPicLostTitle => 'انقطعت الصورة';

  @override
  String get liveMsgPicLostBody =>
      'يعيد MAXCOM الاتصال. يستمر البث وتبقى آخر صورة معروضة.';

  @override
  String get liveMsgPipTitle => 'توقف عرض الصورتين والبث مستمر';

  @override
  String get liveMsgPipBody =>
      'تعذر على MAXCOM دمج الصورتين. يعرض التلفاز وYouTube الصورة الرئيسية فقط.';

  @override
  String get srcFindManual => 'لم تجد كاميرتك؟';

  @override
  String get srcFindManualSub => 'اختر نوع المصدر وأدخل عنوانه بنفسك.';

  @override
  String get srcLegacyUpdate => 'حدّث MAXCOM';

  @override
  String get srcLegacyOldBody =>
      'لا يستطيع MAXCOM هذا حفظ عدة مصادر فيديو بعد. تبقى الكاميرا المحفوظة مستخدمة في البث. حدّث MAXCOM لإضافة كاميرا أو تغييرها.';

  @override
  String get srcLegacyCloudBody =>
      'تُغيَّر هذه الكاميرا عندما يكون الهاتف على شبكة المصلى. يعرضها الاتصال عن بُعد فقط.';

  @override
  String get srcLegacyNone => 'لا توجد كاميرا محفوظة بعد';

  @override
  String get phoneTileName => 'كاميرا هذا الهاتف';

  @override
  String get phoneTileOffAir => 'غير مبثوثة';

  @override
  String get phoneTileSmallOn => 'صورة صغيرة، على الهواء';

  @override
  String get phoneTileMainOn => 'الصورة الرئيسية، على الهواء';

  @override
  String get phoneTileMake => 'اجعلها الصورة الصغيرة';

  @override
  String get phoneTileTakeOff => 'أزلها من البث';

  @override
  String get phoneTileSwitch => 'أغلق كاميرا الهاتف';

  @override
  String get phoneTileSwitchSave => 'يوفر البطارية عند عدم البث.';

  @override
  String get phoneTileSwitchLocked => 'أزلها من البث أولًا.';

  @override
  String get phoneTileCameraOff => 'الكاميرا مغلقة';

  @override
  String get phoneTileKeepScreen =>
      'أبقِ الشاشة مضاءة. تتوقف الصورة إذا قُفل الهاتف.';

  @override
  String get webTitle => 'WEB API';

  @override
  String get webIntro =>
      'شغّل المعلومات التي تريد عرضها في الموقع. لكل منها واجهة برمجية ورمز تضمين خاص بها.';

  @override
  String get webItemSolatToday => 'أوقات الصلاة اليوم';

  @override
  String get webItemSolatMonth => 'جدول أوقات الصلاة لهذا الشهر';

  @override
  String get webItemKuliahToday => 'محاضرات اليوم';

  @override
  String get webItemKuliahMonth => 'جدول محاضرات هذا الشهر';

  @override
  String get webItemLive => 'البث المباشر الآن';

  @override
  String get webPublic => 'عام';

  @override
  String get webNotShared => 'غير منشور';

  @override
  String get webCopyApi => 'نسخ الواجهة البرمجية';

  @override
  String get webCopyEmbed => 'نسخ رمز التضمين';

  @override
  String webCopiedApi(String item) {
    return 'تم نسخ الواجهة البرمجية: $item.';
  }

  @override
  String webCopiedEmbed(String item) {
    return 'تم نسخ رمز التضمين: $item.';
  }

  @override
  String webOnTitle(String item) {
    return 'تشغيل $item؟';
  }

  @override
  String get webOnBody => 'يمكن لأي شخص لديه العنوان أن يقرأها.';

  @override
  String get webOnNames => 'تصبح أسماء المحاضرين وصورهم عامة.';

  @override
  String get webLiveNote => 'يظهر الفيديو للبث العام فقط، ولا يظهر البث الخاص.';

  @override
  String get webWaiting => 'بانتظار الإرسال';

  @override
  String get webNotArrived =>
      'لم تصل المعلومات إلى الموقع بعد. ستعيد MAXCOM المحاولة.';

  @override
  String get webTurnOn => 'تشغيل';

  @override
  String webOffTitle(String item) {
    return 'إيقاف $item؟';
  }

  @override
  String get webOffBody =>
      'تتوقف المواقع التي تستخدم هذه المعلومات عن استقبالها. ولا تتأثر المعلومات الأخرى.';

  @override
  String get webOffBodyToday =>
      'تتوقف المواقع التي تستخدم هذه المعلومات عن استقبالها. وتستخدمها أيضًا بطاقة «اليوم في المصلى» فتتوقف كذلك. ولا تتأثر المعلومات الأخرى.';

  @override
  String get webTurnOff => 'إيقاف';

  @override
  String get webPinBody => 'يلزم رقمك السري لتغيير ما يُنشر على الموقع.';

  @override
  String get webPinOpen => 'يلزم رقمك السري لفتح سحابة MAXCOM.';

  @override
  String get webApi => 'الواجهة البرمجية';

  @override
  String get webEmbed => 'رمز التضمين';

  @override
  String get webView => 'طريقة العرض';

  @override
  String get webViewTable => 'جدول';

  @override
  String get webViewCalendar => 'تقويم';

  @override
  String get webLanguage => 'اللغة';

  @override
  String get webLook => 'المظهر';

  @override
  String get webLight => 'فاتح';

  @override
  String get webDark => 'داكن';

  @override
  String get webItemHariIni => 'اليوم في المصلى';

  @override
  String get webHariIniHint =>
      'رمز تضمين. يستخدم أوقات الصلاة اليوم ومحاضرات اليوم، ويجب تشغيلهما معًا.';

  @override
  String webHariIniTurnOn(String item) {
    return 'شغّل $item أولًا.';
  }

  @override
  String webHariIniNoAddress(String item) {
    return 'تعذر عرض عنوان $item. غيّر عنوانه.';
  }

  @override
  String get webHariIniMismatch =>
      'العنوانان غير متطابقين. غيّرهما للحصول على عنوانين جديدين.';

  @override
  String get webViewList => 'قائمة';

  @override
  String get webViewBox => 'صندوق أخضر';

  @override
  String get webViewNext => 'القادمة';

  @override
  String get webPreview => 'معاينة';

  @override
  String get webPreviewFailed => 'تعذر فتح المتصفح.';

  @override
  String get webSites => 'المواقع المسموح بها';

  @override
  String get webSitesAll => 'جميع المواقع';

  @override
  String get webSitesHint =>
      'اسم موقع واحد في كل سطر، مثل www.contoh.my. اتركه فارغًا للسماح بجميع المواقع.';

  @override
  String get webSitesNote =>
      'يحدد هذا أماكن ظهور البطاقة، لكنه لا يمنع نسخ المعلومات العامة ولا يحمي الواجهة البرمجية.';

  @override
  String get webSitesBad =>
      'لم يُقبل عنوان الموقع. اكتب اسم الموقع مثل www.contoh.my.';

  @override
  String webSitesNotSecure(String line) {
    return 'يجب أن يبدأ الموقع بـ https: $line';
  }

  @override
  String webSitesUnclear(String line) {
    return 'هذا العنوان غير مفهوم: $line. اكتب اسم الموقع مثل www.contoh.my.';
  }

  @override
  String get webSitesTooMany => '10 مواقع كحد أقصى.';

  @override
  String get webRotate => 'تغيير العنوان';

  @override
  String get webRotateHint => 'لهذه المعلومات فقط';

  @override
  String webRotateTitle(String item) {
    return 'تغيير عنوان $item؟';
  }

  @override
  String get webRotateBody =>
      'يتوقف العنوان القديم عن العمل. انسخ الرمز الجديد إلى موقعك. ولا تتأثر المعلومات الأخرى.';

  @override
  String get webRotateBodyToday =>
      'يتوقف العنوان القديم عن العمل. انسخ الرمز الجديد إلى موقعك. وتستخدم بطاقة «اليوم في المصلى» هذا العنوان أيضًا، فانسخ رمزها من جديد. ولا تتأثر المعلومات الأخرى.';

  @override
  String get webOffItem => 'لم تُشغّل هذه المعلومات بعد.';

  @override
  String get webNoAddress =>
      'تعذر عرض العنوان. غيّر العنوان للحصول على عنوان جديد.';

  @override
  String get webNoCloudBody =>
      'يحتاج موقع المصلى إلى سحابة MAXCOM. اربط المصلى في إعدادات السحابة أولًا.';

  @override
  String get webOfflineBody =>
      'تحتاج هذه الصفحة إلى الإنترنت. تحقق من الاتصال وحاول مرة أخرى. لم يتغير شيء.';

  @override
  String get webOldTitle => 'تحتاج سحابة MAXCOM إلى تحديث';

  @override
  String get webOldBody =>
      'سحابة هذا المصلى لا تدعم موقع المصلى بعد. حاول مرة أخرى بعد تحديث السحابة.';

  @override
  String get webOldRelayBody =>
      'تتصل هذه الصفحة بسحابة MAXCOM عبر Box المصلى، وسحابة هذا المصلى لا تدعم ذلك بعد. استخدم تطبيق MAXCOM على أندرويد مؤقتًا.';

  @override
  String get webBlockedTitle => 'تعذّر الوصول إلى سحابة MAXCOM من هنا';

  @override
  String get webBlockedBody =>
      'لا يستطيع هذا الجهاز الاتصال بسحابة MAXCOM مباشرة. استخدم تطبيق MAXCOM على أندرويد مؤقتًا.';

  @override
  String get webRefusedTitle => 'لم تقبل سحابة MAXCOM هذا الطلب';

  @override
  String get webRefusedBody =>
      'تحقق من دورك ومن التاريخ والوقت في Box المصلى، ثم حاول مرة أخرى. لم يتغير شيء.';

  @override
  String get webUnreachable => 'تعذر الوصول إلى سحابة MAXCOM. حاول مرة أخرى.';

  @override
  String get webAlreadyOff => 'هذه المعلومات متوقفة بالفعل.';

  @override
  String get webUnavailable =>
      'النشر على الموقع غير متاح بعد في سحابة MAXCOM. حاول مرة أخرى لاحقًا.';

  @override
  String get webAsleep =>
      'يتبع Box هذا المصلى الآن Box رئيسيًا آخر، لذلك لا يمكن تغيير معلومات الموقع هنا.';

  @override
  String get webTooManyChanges =>
      'تغييرات كثيرة في الموقع. حاول مرة أخرى لاحقًا. ما زال بإمكانك إزالة ما يظهر في الموقع.';

  @override
  String get webFailed => 'لم يُحفظ التغيير. حاول مرة أخرى.';

  @override
  String get liveAudioBoxMicNone => 'لم يُكتشف أي ميكروفون في MAXCOM';

  @override
  String get liveAudioBoxMicUnchecked => 'تعذّر التحقق من MAXCOM حاليًا';

  @override
  String get liveAudioCheckAgain => 'تحقّق مجددًا';

  @override
  String get liveChoiceNotSaved => 'تعذّر حفظ هذا الاختيار في MAXCOM.';

  @override
  String get liveVideoByOnlyIp => 'لكاميرا IP فقط.';

  @override
  String get liveVideoByWaiting => 'في انتظار رد MAXCOM. اختيارك الأخير محفوظ.';

  @override
  String get liveVideoByLive => 'لا يمكن تغييره أثناء البث.';

  @override
  String get liveVideoByOther => 'يأخذه جهاز آخر.';

  @override
  String get liveAudioBoxMicBeforeStart => 'اختره قبل بدء البث.';

  @override
  String get liveAudioPhoneMicNotSent => 'لا يُرسل عندما يأخذ MAXCOM الفيديو';

  @override
  String get liveYoutubePipDirectNote =>
      'لا أثر له عندما تكون الصورة الرئيسية من كاميرا هاتف ترسل مباشرة إلى YouTube.';

  @override
  String get webItemHebahan => 'إعلانات المصلى';

  @override
  String webPublicShown(int count) {
    return 'عام، الحالية والقادمة: $count';
  }

  @override
  String get webOfflineRow => 'يلزم الإنترنت للوصول إلى سحابة MAXCOM.';

  @override
  String get postWebShow => 'العرض في الموقع';

  @override
  String get postWebYes => 'نعم';

  @override
  String get postWebNo => 'لا';

  @override
  String get postWebHelp =>
      'نعم: يمكن لأي شخص رؤية العنوان والنص والتواريخ والصورة في موقع المصلى. تحقق منها أولًا من أرقام الهواتف والحسابات المصرفية.';

  @override
  String get postWebEdits =>
      'تظهر تعديلات هذا المنشور في الموقع أيضًا بعد دقائق من وصولها إلى سحابة MAXCOM.';

  @override
  String get postWebItemOff => 'سيظهر بعد تشغيل إعلانات المصلى في WEB API.';

  @override
  String get postWebPictureFailed =>
      'لا يمكن وضع هذه الصورة في الموقع. جرّب صورة JPG أو PNG أصغر.';

  @override
  String get postWebPosterHidden => 'الملصق بدون صورته لا يظهر في الموقع.';

  @override
  String get postWebFull =>
      'يوجد 30 منشورًا حاليًا وقادمًا للموقع بالفعل. اختر لا في أحدها أولًا.';

  @override
  String get postWebWaiting =>
      'تم الحفظ. ما زال اختيارك للموقع قيد الإرسال. أبقِ التطبيق مفتوحًا بضع دقائق حتى يصل التأكيد.';

  @override
  String get postWebNotYet =>
      'تم الحفظ، لكنه لم يظهر في الموقع بعد. افتح المنشور مرة أخرى واختر نعم ثم احفظ.';

  @override
  String postWebNotChanged(String reason) {
    return 'تم الحفظ، لكنه لم يظهر في الموقع بعد. $reason';
  }

  @override
  String postWebStillShown(String reason) {
    return 'تم الحفظ، لكنه ما زال ظاهرًا في الموقع. $reason';
  }

  @override
  String get postWebItemOffAsk =>
      'سيظهر بعد أن يشغّل المسؤول إعلانات المصلى في WEB API.';

  @override
  String get postWebLate =>
      'لم يستلم الموقع آخر تعديل بعد. يواصل MAXCOM المحاولة.';

  @override
  String get postWebWaitingRow =>
      'في انتظار تأكيد سحابة MAXCOM. أبقِ التطبيق مفتوحًا بضع دقائق.';

  @override
  String get postWebSession =>
      'انتهت جلسة سحابة MAXCOM قبل أن يكتمل ذلك. افتح المنشور مرة أخرى وأعد المحاولة.';

  @override
  String get postWebOpenAgain => 'افتح المنشور مرة أخرى وأعد المحاولة.';

  @override
  String get postWebUnknown =>
      'تم الحفظ، لكن لا يمكن التأكد من تغيّر الموقع. افتح المنشور مرة أخرى بعد قليل للتحقق.';

  @override
  String get postWebDeletedShown =>
      'تم الحذف، لكنه سيبقى ظاهرًا في الموقع حتى يصل الحذف إلى سحابة MAXCOM.';

  @override
  String get postWebDeletedUnknown =>
      'تم الحذف، لكن لا يمكن التأكد من إزالته من الموقع. سيُزال عندما يصل الحذف إلى سحابة MAXCOM.';

  @override
  String get postWebWaitingNo =>
      'تم الحفظ. ما زالت إزالة هذا المنشور من الموقع جارية. أبقِ التطبيق مفتوحًا بضع دقائق حتى يصل التأكيد.';

  @override
  String get postWebWaitingDeleted =>
      'تم الحذف. ما زالت إزالة هذا المنشور من الموقع جارية. أبقِ التطبيق مفتوحًا بضع دقائق حتى يصل التأكيد.';

  @override
  String get postWebSending => 'جارٍ إرسال اختيار الموقع إلى سحابة MAXCOM.';

  @override
  String get postWebRemoving => 'جارٍ إزالة هذا المنشور من الموقع.';

  @override
  String get postWebOnNow => 'تم اختيار هذا المنشور للموقع.';

  @override
  String get postWebOffNow => 'لم يعد هذا المنشور ظاهرًا في الموقع.';

  @override
  String get postWebStillOn => 'ما زال هذا المنشور ظاهرًا في الموقع.';

  @override
  String get postWebMaybeOn =>
      'لا يمكن التأكد مما إذا كان هذا المنشور ما زال ظاهرًا في الموقع.';

  @override
  String get postWebKeptTitle => 'ما زال في الموقع';

  @override
  String get postWebKeptBody =>
      'لم يُزَل هذا المنشور من الموقع بعد. إذا حفظت الآن فقد تظهر تعديلاتك هناك.';

  @override
  String get postWebSaveAnyway => 'احفظ على أي حال';

  @override
  String get contentSessionChanged =>
      'تغيّرت جلستك قبل أن يكتمل ذلك. سجّل الدخول مرة أخرى وأعد المحاولة.';

  @override
  String contentNotSaved(String kind, String reason) {
    return 'لم يتم حفظ $kind. $reason';
  }

  @override
  String contentNotDeleted(String kind, String reason) {
    return 'لم يتم حذف $kind. $reason';
  }
}
