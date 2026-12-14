// The words of the saved video sources (labels_src.dart): the three languages are filled, nothing holds a dash, an
// arrow or an approx sign, and BM, English and Arabic are word for word the plan's table (Task 11).

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/features/labels_src.dart';

void main() {
  // key, call, BM, English, Arabic ({n}, {max} and {name} filled with the sample values 3, 8 and Kamera Mimbar)
  final table = <(String, String Function(AppLang), String, String, String)>[
    ('srcPageTitle', srcPageTitle, 'Sumber video', 'Video sources', 'مصادر الفيديو'),
    ('srcAdd', srcAdd, 'Tambah sumber', 'Add a source', 'إضافة مصدر'),
    ('srcCount', (l) => srcCount(l, 3, 8), '3 daripada 8 sumber digunakan.', '3 of 8 sources used.', 'المصادر المستخدمة: 3 من 8.'),
    ('srcFull', srcFull, 'Lapan sumber sudah disimpan. Padam satu untuk menambah yang baharu.', 'Eight sources are saved. Delete one to add another.', 'تم حفظ ثمانية مصادر. احذف مصدرًا لإضافة مصدر جديد.'),
    ('srcEmptyTitle', srcEmptyTitle, 'Belum ada sumber video', 'No video source yet', 'لا يوجد مصدر فيديو بعد'),
    ('srcEmptyBody', srcEmptyBody, 'Tambah kamera surau atau laptop untuk slaid supaya ia boleh dipilih sebelum siaran. Kamera telefon sentiasa boleh digunakan tanpa ditambah di sini.', 'Add the musalla camera or the slides laptop so it can be chosen before a broadcast. The phone camera always works without being added here.', 'أضف كاميرا المصلى أو حاسوب الشرائح ليمكن اختياره قبل البث. كاميرا الهاتف تعمل دائمًا دون إضافتها هنا.'),
    ('srcNetworkNote', srcNetworkNote, 'Kamera dan laptop mesti berada pada Wi-Fi atau rangkaian surau yang sama dengan MAXCOM. Internet tidak diperlukan untuk siaran ke TV surau.', 'The camera and laptop must be on the same musalla Wi-Fi or network as MAXCOM. No internet is needed to show on the musalla TV.', 'يجب أن تكون الكاميرا والحاسوب على شبكة المصلى نفسها مع MAXCOM. لا حاجة إلى الإنترنت للعرض على تلفاز المصلى.'),
    ('srcStateReady', srcStateReady, 'Sedia', 'Ready', 'جاهز'),
    ('srcStateUnreachable', srcStateUnreachable, 'Tidak dapat dihubungi', 'Cannot be reached', 'تعذر الاتصال'),
    ('srcStateWaitingLaptop', srcStateWaitingLaptop, 'Menunggu laptop menghantar', 'Waiting for the laptop to send', 'في انتظار إرسال الحاسوب'),
    ('srcStateWaitingCamera', srcStateWaitingCamera, 'Menunggu kamera menghantar', 'Waiting for the camera to send', 'في انتظار إرسال الكاميرا'),
    ('srcPickTitle', srcPickTitle, 'Apa yang anda ada?', 'What do you have?', 'ماذا لديك؟'),
    ('srcPickBody', srcPickBody, 'Pilih yang paling hampir. Anda boleh menukarnya kemudian.', 'Pick the closest one. You can change it later.', 'اختر الأقرب. يمكنك تغييره لاحقًا.'),
    ('srcPickHint', srcPickHint, 'Tidak pasti? Cari perkataan RTSP, RTMP atau SRT dalam manual atau menu kamera.', 'Not sure? Look for RTSP, RTMP or SRT in the camera manual or menu.', 'غير متأكد؟ ابحث عن RTSP أو RTMP أو SRT في دليل الكاميرا أو قائمتها.'),
    ('srcKindIpCamera', srcKindIpCamera, 'Kamera IP atau CCTV', 'IP camera or CCTV', 'كاميرا IP أو كاميرا مراقبة'),
    ('srcKindIpCameraSub', srcKindIpCameraSub, 'MAXCOM mengambil gambar dari kamera pada rangkaian surau.', 'MAXCOM takes the picture from a camera on the musalla network.', 'يأخذ MAXCOM الصورة من كاميرا على شبكة المصلى.'),
    ('srcKindLaptop', srcKindLaptop, 'Laptop atau komputer', 'Laptop or computer', 'حاسوب محمول أو مكتبي'),
    ('srcKindLaptopSub', srcKindLaptopSub, 'Untuk slaid. Aplikasi siaran pada laptop menghantar gambar ke MAXCOM.', 'For slides. A streaming app on the laptop sends the picture to MAXCOM.', 'للشرائح. تطبيق البث على الحاسوب يرسل الصورة إلى MAXCOM.'),
    ('srcKindPushCamera', srcKindPushCamera, 'Kamera yang boleh menghantar siaran', 'A camera that can send a stream', 'كاميرا تستطيع إرسال البث'),
    ('srcKindPushCameraSub', srcKindPushCameraSub, 'Salin alamat MAXCOM ke dalam menu kamera.', 'Copy the MAXCOM address into the camera menu.', 'انسخ عنوان MAXCOM إلى قائمة الكاميرا.'),
    ('srcKindSrtCamera', srcKindSrtCamera, 'Kamera yang memberi alamat SRT', 'A camera that gives an SRT address', 'كاميرا تعطي عنوان SRT'),
    ('srcKindSrtCameraSub', srcKindSrtCameraSub, 'Salin alamat dari kamera ke MAXCOM.', 'Copy the address from the camera into MAXCOM.', 'انسخ العنوان من الكاميرا إلى MAXCOM.'),
    ('srcKindNdi', srcKindNdi, 'Kamera rangkaian NDI', 'NDI network camera', 'كاميرا شبكة NDI'),
    ('srcSoon', srcSoon, 'Akan datang', 'Coming soon', 'قريبًا'),
    ('srcChange', srcChange, 'Tukar', 'Change', 'تغيير'),
    ('srcName', srcName, 'Nama sumber', 'Source name', 'اسم المصدر'),
    ('srcNameHint', srcNameHint, 'Nama ini dipaparkan sebagai pilihan sebelum siaran.', 'This name is shown as a choice before the broadcast.', 'يظهر هذا الاسم كخيار قبل البث.'),
    ('srcNameTaken', srcNameTaken, 'Nama ini sudah digunakan.', 'This name is already used.', 'هذا الاسم مستخدم بالفعل.'),
    ('srcOffer', srcOffer, 'Tawarkan sumber ini', 'Offer this source', 'عرض هذا المصدر كخيار'),
    ('srcSrtAddress', srcSrtAddress, 'Alamat SRT', 'SRT address', 'عنوان SRT'),
    ('srcStepCopyAddress', srcStepCopyAddress, 'Salin alamat ini ke aplikasi siaran', 'Copy this address into the streaming app', 'انسخ هذا العنوان إلى تطبيق البث'),
    ('srcStepCopyKey', srcStepCopyKey, 'Salin kunci strim ini', 'Copy this stream key', 'انسخ مفتاح البث هذا'),
    ('srcKeyNote', (l) => srcKeyNote(l, 'Kamera Mimbar'), 'Kunci ini untuk Kamera Mimbar sahaja. Sesiapa yang ada kunci ini pada rangkaian surau boleh menghantar gambar.', 'This key is for Kamera Mimbar only. Anyone on the musalla network who has it can send a picture.', 'هذا المفتاح خاص بـ Kamera Mimbar فقط. كل من يملكه على شبكة المصلى يستطيع إرسال صورة.'),
    ('srcStepStartLaptop', srcStepStartLaptop, 'Mula menghantar dari laptop', 'Start sending from the laptop', 'ابدأ الإرسال من الحاسوب'),
    ('srcStepStartCamera', srcStepStartCamera, 'Mula menghantar dari kamera', 'Start sending from the camera', 'ابدأ الإرسال من الكاميرا'),
    ('srcWaitingLaptopPicture', srcWaitingLaptopPicture, 'Menunggu gambar dari laptop', 'Waiting for the picture from the laptop', 'في انتظار الصورة من الحاسوب'),
    ('srcWaitingCameraPicture', srcWaitingCameraPicture, 'Menunggu gambar dari kamera', 'Waiting for the picture from the camera', 'في انتظار الصورة من الكاميرا'),
    ('srcCopy', srcCopy, 'Salin', 'Copy', 'نسخ'),
    ('srcCopied', srcCopied, 'Disalin', 'Copied', 'تم النسخ'),
    ('srcNewKey', srcNewKey, 'Buat kunci baharu', 'Make a new key', 'إنشاء مفتاح جديد'),
    ('srcNewKeyAsk', srcNewKeyAsk, 'Kunci lama akan berhenti berfungsi serta-merta. Teruskan?', 'The old key stops working at once. Go on?', 'سيتوقف المفتاح القديم عن العمل فورًا. هل تتابع؟'),
    ('srcKeyRemade', srcKeyRemade, 'Kunci baharu dibuat. Salin semula ke laptop atau kamera.', 'A new key was made. Copy it again to the laptop or camera.', 'تم إنشاء مفتاح جديد. انسخه مرة أخرى إلى الحاسوب أو الكاميرا.'),
    ('srcCameraMenuSays', srcCameraMenuSays, 'Menu kamera menyebut', 'The camera menu says', 'قائمة الكاميرا تذكر'),
    ('srcPreferSrt', srcPreferSrt, 'Jika kedua-duanya ada, pilih SRT.', 'If both are there, pick SRT.', 'إن وجد الاثنان فاختر SRT.'),
    ('srcStepCopyIntoCamera', srcStepCopyIntoCamera, 'Salin ke dalam menu kamera', 'Copy into the camera menu', 'انسخ إلى قائمة الكاميرا'),
    ('srcAddress', srcAddress, 'Alamat', 'Address', 'العنوان'),
    ('srcStreamId', srcStreamId, 'ID strim', 'Stream ID', 'معرف البث'),
    ('srcPassphrase', srcPassphrase, 'Kata laluan', 'Password', 'كلمة المرور'),
    ('srcTestOk', (l) => srcTestOk(l, 'Kamera Mimbar'), 'Berjaya. MAXCOM menerima gambar dari Kamera Mimbar.', 'It works. MAXCOM receives the picture from Kamera Mimbar.', 'نجح الاختبار. يستقبل MAXCOM الصورة من Kamera Mimbar.'),
    ('srcHasPicture', srcHasPicture, 'Ada gambar', 'Picture', 'توجد صورة'),
    ('srcHasSound', srcHasSound, 'Ada bunyi', 'Sound', 'يوجد صوت'),
    ('srcNoSound', srcNoSound, 'Tiada bunyi', 'No sound', 'لا يوجد صوت'),
    ('srcNoSoundNote', srcNoSoundNote, 'Tidak mengapa jika laptop tiada bunyi. Bunyi siaran dipilih sebelum siaran, contohnya Mikrofon MAXCOM.', 'No sound from the laptop is fine. The broadcast sound is chosen before the broadcast, for example the MAXCOM microphone.', 'لا بأس بعدم وجود صوت من الحاسوب. يُختار صوت البث قبل البث، مثل ميكروفون MAXCOM.'),
    ('srcTestFailPush', (l) => srcTestFailPush(l, 'Kamera Mimbar'), 'Gagal: belum ada gambar dari Kamera Mimbar', 'Failed: no picture from Kamera Mimbar yet', 'فشل: لا توجد صورة من Kamera Mimbar بعد'),
    ('srcCheckLaptop', srcCheckLaptop, 'Semak pada laptop:', 'Check on the laptop:', 'تحقق على الحاسوب:'),
    ('srcCheck1', srcCheck1, 'Aplikasi siaran sudah mula menghantar.', 'The streaming app has started sending.', 'تطبيق البث بدأ الإرسال.'),
    ('srcCheck2', srcCheck2, 'Alamat dan kunci disalin dengan tepat.', 'The address and key were copied exactly.', 'العنوان والمفتاح منسوخان بدقة.'),
    ('srcCheck3', srcCheck3, 'Laptop pada Wi-Fi surau yang sama.', 'The laptop is on the same musalla Wi-Fi.', 'الحاسوب على شبكة المصلى نفسها.'),
    ('srcShowAddressKey', srcShowAddressKey, 'Lihat alamat dan kunci', 'Show the address and key', 'عرض العنوان والمفتاح'),
    ('srcSaveFirstNote', srcSaveFirstNote, 'Sumber boleh disimpan dahulu dan diuji kemudian.', 'The source can be saved now and tested later.', 'يمكن حفظ المصدر الآن واختباره لاحقًا.'),
    ('srcDelete', srcDelete, 'Padam sumber ini', 'Delete this source', 'حذف هذا المصدر'),
    ('srcInUse', srcInUse, 'Sumber ini sedang digunakan dalam siaran. Hentikan siaran dahulu.', 'This source is in use in a broadcast. Stop the broadcast first.', 'هذا المصدر مستخدم في بث الآن. أوقف البث أولًا.'),
    ('srcWrongKey', srcWrongKey, 'Ada percubaan menghantar dengan kunci yang salah.', 'Something tried to send with a wrong key.', 'هناك محاولة إرسال بمفتاح خاطئ.'),
    ('srcFirewallNote', srcFirewallNote, 'Jika laptop tidak dapat menyambung, jalankan Semak MAXCOM pada komputer MAXCOM.', 'If the laptop cannot connect, run Semak MAXCOM on the MAXCOM computer.', 'إذا تعذّر اتصال الحاسوب، فشغّل Semak MAXCOM على حاسوب MAXCOM.'),
  ];

  test('the table has every key of the plan', () {
    expect(table.length, 64);
  });

  for (final (key, call, ms, en, ar) in table) {
    test('$key is word for word in the three languages', () {
      expect(call(AppLang.ms), ms);
      expect(call(AppLang.en), en);
      expect(call(AppLang.ar), ar);
    });
  }

  // the words added with the task (not in the plan's table)
  final extra = <String, String Function(AppLang)>{
    'srcDeleteAskBody': (l) => srcDeleteAskBody(l, 'Kamera Mimbar'),
    'srcDeleteAskTitle': srcDeleteAskTitle,
    'srcKeyOnlyAtSurau': srcKeyOnlyAtSurau,
    'srcLoadFailed': srcLoadFailed,
    'srcSavedFirst': srcSavedFirst,
    'srcSecretAgain': srcSecretAgain,
    'srcSrtBad': srcSrtBad,
    'srcViaCloudSent': srcViaCloudSent,
  };
  final banned = RegExp('[\u2014\u2013\u2192\u2190\u2248\u007e]');
  for (final e in {for (final r in table) r.$1: r.$2, ...extra}.entries) {
    test('${e.key} is filled and clean in every language', () {
      for (final l in AppLang.values) {
        final t = e.value(l);
        expect(t.trim(), isNotEmpty, reason: '${e.key} ${l.name}');
        expect(banned.hasMatch(t), isFalse, reason: '${e.key} ${l.name}: $t');
      }
    });
  }
}
