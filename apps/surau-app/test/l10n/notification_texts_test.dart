// The phone notifications (a live, a recording upload) speak the language the
// person chose in the app. This pins the texts Dart sends per language, and the
// part line's template that Android fills in. Needs the generated catalogue to
// have the keys liveNotifTitle, uploadNotifTitle and uploadNotifChannel.

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/l10n/notification_texts.dart';
import 'package:surau_app/l10n/s_lookup.dart';

void main() {
  const keys = ['liveTitle', 'liveStop', 'liveChannel', 'uploadTitle', 'uploadCancel', 'uploadChannel', 'uploadPart'];

  test('Bahasa Malaysia keeps the wording the notifications always had', () {
    final t = notificationTextsOf(sFor(AppLang.ms));
    expect(t.keys, keys);
    expect(t['liveTitle'], 'MAXCOM sedang bersiaran');
    expect(t['liveStop'], 'Hentikan siaran');
    expect(t['liveChannel'], 'Siaran langsung');
    expect(t['uploadTitle'], 'MAXCOM memuat naik rakaman');
    expect(t['uploadCancel'], 'Batal');
    expect(t['uploadChannel'], 'Muat naik rakaman');
    expect(t['uploadPart'], 'Bahagian {i} daripada {n}: {pct}%');
  });

  test('English and Arabic carry their own words, not Bahasa Malaysia', () {
    final en = notificationTextsOf(sFor(AppLang.en));
    expect(en['liveTitle'], 'MAXCOM is broadcasting');
    expect(en['liveStop'], 'Stop the broadcast');
    expect(en['liveChannel'], 'Live broadcast');
    expect(en['uploadTitle'], 'MAXCOM is uploading a recording');
    expect(en['uploadCancel'], 'Cancel');
    expect(en['uploadChannel'], 'Recording uploads');
    expect(en['uploadPart'], 'Part {i} of {n}: {pct}%');
    final ar = notificationTextsOf(sFor(AppLang.ar));
    expect(ar['liveTitle'], 'MAXCOM يبث الآن');
    expect(ar['liveStop'], 'إيقاف البث');
    expect(ar['liveChannel'], 'البث المباشر');
    expect(ar['uploadTitle'], 'MAXCOM يرفع التسجيل');
    expect(ar['uploadCancel'], 'إلغاء');
    expect(ar['uploadChannel'], 'رفع التسجيلات');
    expect(ar['uploadPart'], 'الجزء {i} من {n}: {pct}%');
  });

  test('every text is filled and the part line keeps all three placeholders, in each language', () {
    for (final lang in AppLang.values) {
      final t = notificationTextsOf(sFor(lang));
      for (final k in keys) {
        expect(t[k], isNotEmpty, reason: '$k in ${lang.code}');
        expect(t[k]!.length, lessThan(200));
      }
      for (final p in ['{i}', '{n}', '{pct}']) {
        expect(t['uploadPart'], contains(p), reason: lang.code);
      }
      expect(t['uploadPart'], isNot(contains('91000')), reason: 'no mark left');
    }
  });

  test('the three new keys exist in all three ARB files, MAXCOM stays in Latin letters, no long dash or arrow', () {
    for (final f in ['ms', 'en', 'ar']) {
      final m = jsonDecode(File('lib/l10n/app_$f.arb').readAsStringSync()) as Map<String, dynamic>;
      for (final k in ['liveNotifTitle', 'uploadNotifTitle', 'uploadNotifChannel']) {
        final v = m[k] as String;
        expect(v, isNotEmpty, reason: '$k in $f');
        expect(v, isNot(matches(RegExp('[–—→≈]'))), reason: '$k in $f');
      }
      expect(m['liveNotifTitle'], startsWith('MAXCOM'));
      expect(m['uploadNotifTitle'], startsWith('MAXCOM'));
    }
  });
}
