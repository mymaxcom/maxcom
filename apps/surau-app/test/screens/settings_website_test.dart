// Surau details: the website field ("Alamat laman web"), in three languages,
// saved in a form the box accepts, and left alone on a box that does not know it.

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/app/providers.dart';
import 'package:surau_app/features/common/surau_info.dart';
import 'package:surau_app/features/validate.dart';
import 'package:surau_app/screens/settings_feature_screen.dart' show unsupportedByBox;

import '../features/shell/harness.dart';

const _site = 'https://www.contoh.my/siaran-langsung';

Finder get save => find.widgetWithText(FilledButton, 'Simpan');
Finder get field => find.widgetWithText(TextField, 'Alamat laman web');

Future<ShellHarness> open(WidgetTester tester, {required bool boxKnowsIt}) async {
  final h = await pumpShell(tester, roles: const ['admin']);
  final info = Map<String, Object?>.from(h.settings['surauInfo'] as Map? ?? const {});
  if (boxKnowsIt) {
    info['website'] = '';
  } else {
    info.remove('website');
  }
  h.settings['surauInfo'] = info;
  h.container.invalidate(settingsProvider);
  h.router.go('/settings/surauInfo');
  await settle(tester);
  return h;
}

void main() {
  test('the app takes the same addresses as the box, and adds https to a bare one', () {
    expect(normalizeWebsite(' www.contoh.my '), 'https://www.contoh.my');
    expect(normalizeWebsite('HTTPS://contoh.my/a'), 'https://contoh.my/a');
    expect(normalizeWebsite('  '), '');
    expect(isPublicWebsite(_site), isTrue);
    for (final bad in ['http://contoh.my', 'https://10.168.1.2', 'https://box.local', 'https://a@contoh.my', 'https://contoh.my:8443', 'https://contoh.my/a_b', 'https://contoh.my/a b', normalizeWebsite('localhost')]) {
      expect(isPublicWebsite(bad), isFalse, reason: bad);
    }
  });

  test('the surau answer keeps only a public https website', () {
    expect(SurauInfo.fromJson({'name': 'Surau Contoh', 'website': _site})!.website, _site);
    expect(SurauInfo.fromJson({'name': 'Surau Contoh', 'website': _site})!.toJson()['website'], _site);
    expect(SurauInfo.fromJson({'name': 'Surau Contoh', 'website': 'http://contoh.my'})!.website, isNull);
    expect(SurauInfo.fromJson({'name': 'Surau Contoh'})!.website, isNull);
  });

  test('unsupportedByBox names the website on an older box', () {
    expect(unsupportedByBox('surauInfo', const {'name': 'x'}), contains('website'));
    expect(unsupportedByBox('surauInfo', const {'name': 'x', 'website': ''}), isNot(contains('website')));
  });

  testWidgets('the field and its two lines, in ms, en and ar', (tester) async {
    final h = await open(tester, boxKnowsIt: true);
    await reveal(tester, field);
    expect(find.text('Contoh: https://www.contoh.my/siaran-langsung. Kosongkan jika tiada.'), findsOneWidget);
    expect(find.text('Dihantar bersama pautan YouTube dalam makluman siaran langsung.'), findsOneWidget);
    await h.container.read(appLangProvider.notifier).set(AppLang.en);
    await settle(tester);
    expect(find.text('Website address'), findsOneWidget);
    await h.container.read(appLangProvider.notifier).set(AppLang.ar);
    await settle(tester);
    expect(find.text('عنوان الموقع الإلكتروني'), findsOneWidget);
  });

  testWidgets('www. without https is saved with it, and only the website is sent', (tester) async {
    final h = await open(tester, boxKnowsIt: true);
    await reveal(tester, field);
    await tester.enterText(field, 'www.contoh.my/siaran-langsung');
    await settle(tester);
    await reveal(tester, save);
    await tester.tap(save);
    await settle(tester);
    expect(jsonDecode(h.box.byPath('/api/settings/surauInfo')!.body), {'website': _site});
    // the field shows the stored form, and what the box now holds is no change from elsewhere
    expect(tester.widget<TextField>(field).controller!.text, _site);
    h.settings['surauInfo'] = {...(h.settings['surauInfo']! as Map).cast<String, Object?>(), 'website': _site};
    h.container.invalidate(settingsProvider);
    await settle(tester);
    expect(tester.widget<TextField>(field).controller!.text, _site);
    expect(tester.widgetList<FilledButton>(save).every((b) => b.onPressed == null), isTrue);
    expect(find.byKey(const ValueKey('settings-changed-elsewhere')), findsNothing);
  });

  testWidgets('an older box gets no field, and the other details still save', (tester) async {
    final h = await open(tester, boxKnowsIt: false);
    expect(field, findsNothing);
    final name = find.byType(TextField).first;
    await tester.enterText(name, 'Surau Contoh Baharu');
    await settle(tester);
    await reveal(tester, save);
    await tester.tap(save);
    await settle(tester);
    final body = jsonDecode(h.box.byPath('/api/settings/surauInfo')!.body) as Map;
    expect(body.containsKey('website'), isFalse);
    expect(body.values, contains('Surau Contoh Baharu'));
  });
}
