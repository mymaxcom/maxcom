// `Susunan` (a kind's `order`): a short hint instead of the 0 to 1000000 range, new values 0..999, an older stored value
// above 999 still opens and saves.

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/content/kinds.dart';
import 'package:surau_app/features/labels.dart' show contentFieldHint;

import '../features/shell/harness.dart';
import '../golden_sizes.dart';

Finder get order => find.byKey(const ValueKey('field-order'));
Finder get save => find.byKey(const ValueKey('content-save'));

const hintMs = 'Nombor kecil dipaparkan dahulu. Jika nombor sama, susunannya tidak dapat dipilih.';

Future<ShellHarness> open(WidgetTester tester, String path, {int? storedOrder}) async {
  final h = await pumpShell(tester, roles: const ['admin']);
  if (storedOrder != null) h.content['poster']![0]['order'] = storedOrder;
  h.router.go(path);
  await settle(tester);
  await pumpAtSize(tester, h.app, GoldenSize.phone);
  return h;
}

void main() {
  test('every order field has the hint in all three languages and no range', () {
    for (final k in ['poster', 'video', 'worldTime', 'zikir']) {
      final f = contentKinds.firstWhere((x) => x.key == k).field('order');
      expect([f.min, f.max, f.storedMax], [0, 999, 1000000], reason: k);
      expect(contentFieldHint(k, 'order', AppLang.ms, ms: f.hintMs), hintMs);
      expect(contentFieldHint(k, 'order', AppLang.en, ms: f.hintMs), startsWith('Smaller numbers show first.'));
      expect(contentFieldHint(k, 'order', AppLang.ar, ms: f.hintMs), isNot(hintMs));
    }
  });

  test('0 and 999 accepted, 1000 refused for a changed value; an unchanged older value stays valid', () {
    Map<String, dynamic> p(int o) => {
      'title': 'Poster', 'assetId': 'a' * 64, 'days': ['umum'], 'from': '2026-11-01', 'to': '2026-11-30', 'order': o,
    };
    bool ok(int o, {Map<String, dynamic>? initial}) => validateContent('poster', p(o), initial: initial).ok;
    expect(ok(0, initial: p(1)), isTrue);
    expect(ok(999, initial: p(1)), isTrue);
    expect(ok(1000, initial: p(1)), isFalse);
    expect(ok(5000, initial: p(5000)), isTrue, reason: 'unchanged older value');
    expect(ok(5001, initial: p(5000)), isFalse, reason: 'changed above 999');
    expect(ok(1000000), isTrue, reason: 'core parity without initial');
  });

  testWidgets('the poster form shows the hint and never the range', (tester) async {
    await open(tester, '/content/poster/new');
    await reveal(tester, order);
    expect(find.text(hintMs), findsOneWidget);
    expect(find.textContaining('1000000'), findsNothing);
    expect(find.textContaining('0 hingga'), findsNothing);
  });

  testWidgets('a poster with order 5000 opens and saves unchanged', (tester) async {
    final h = await open(tester, '/content/poster/o1', storedOrder: 5000);
    await reveal(tester, order);
    expect(tester.widget<TextField>(order).controller!.text, '5000');
    await reveal(tester, save);
    await tester.tap(save);
    await settle(tester);
    final put = h.box.seen.firstWhere((r) => r.method == 'PUT');
    expect((jsonDecode(put.body) as Map)['order'], 5000);
  });

  testWidgets('typing 1000 into a poster is refused, 999 is fine', (tester) async {
    final h = await open(tester, '/content/poster/o1');
    await reveal(tester, order);
    await tester.enterText(order, '1000');
    await settle(tester);
    expect(find.textContaining('999'), findsWidgets);
    await reveal(tester, save);
    await tester.tap(save);
    await settle(tester);
    expect(h.box.seen.where((r) => r.method == 'PUT'), isEmpty);
    await reveal(tester, order);
    await tester.enterText(order, '999');
    await settle(tester);
    await reveal(tester, save);
    await tester.tap(save);
    await settle(tester);
    final put = h.box.seen.firstWhere((r) => r.method == 'PUT');
    expect((jsonDecode(put.body) as Map)['order'], 999);
  });
}
