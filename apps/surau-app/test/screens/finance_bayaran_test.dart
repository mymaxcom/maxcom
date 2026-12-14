// Bayaran: the kuliah picker (grouped, a coming kuliah greyed), the fields
// filled from the kuliah, the suggested fee, the balance after the payment
// and the overdraw warning that still saves, and other spending.
// Golden: finance_bayaran.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/finance/finance_widgets.dart' show FinanceSettings;
import 'package:surau_app/finance/entry_check.dart';
import 'package:surau_app/store/local_store.dart';

import '../features/shell/harness.dart';
import '../golden_sizes.dart';
import 'finance_a_harness.dart';

const _review = Key('fin-review');

Future<void> _openPicker(WidgetTester tester) =>
    tapAt(tester, find.byKey(const Key('fin-kuliah-field')));

void main() {
  late FinA f;

  setUp(() async {
    f = await FinA.create();
  });
  tearDown(() => f.dispose());

  testWidgets('the picker groups the lectures and offers the coming one too', (
    tester,
  ) async {
    await pumpFinance(tester, f, route: '/finance/bayaran');
    await _openPicker(tester);
    expect(find.byKey(const Key('fin-kuliah-sheet')), findsOneWidget);
    for (final g in ['Malam ini', 'Belum dibayar', 'Dibayar', 'Akan datang']) {
      expect(find.text(g), findsOneWidget, reason: g);
    }
    // Tonight (k3), due (k2, k5), paid (k1), coming (k4).
    for (final id in ['k1', 'k2', 'k3', 'k4', 'k5']) {
      expect(find.byKey(Key('fin-kuliah-$id')), findsOneWidget, reason: id);
    }
    expect(find.text('Dibatalkan'), findsOneWidget, reason: 'k5 is cancelled');
    // Order: Malam ini above Belum dibayar above Dibayar above Akan datang.
    double y(String t) => tester.getTopLeft(find.text(t)).dy;
    expect(y('Malam ini'), lessThan(y('Belum dibayar')));
    expect(y('Belum dibayar'), lessThan(y('Dibayar')));
    expect(y('Dibayar'), lessThan(y('Akan datang')));
    // A coming lecture can be picked too.
    final future = tester.widget<ListTile>(find.byKey(const Key('fin-kuliah-k4')));
    expect(future.enabled, isTrue);
    // A past one can.
    final past = tester.widget<ListTile>(find.byKey(const Key('fin-kuliah-k2')));
    expect(past.enabled, isTrue);
  });

  testWidgets('tonight fills the speaker and suggests the last fee', (
    tester,
  ) async {
    final h = await pumpFinance(tester, f, route: '/finance/bayaran');
    await _openPicker(tester);
    await tapAt(tester, find.byKey(const Key('fin-kuliah-k3')));
    expect(find.byKey(const Key('fin-kuliah-sheet')), findsNothing);
    expect(
      tester.widget<Text>(find.byKey(const Key('fin-penceramah-name'))).data,
      'Ustaz Haji Ahmad Fauzi bin Ismail',
    );
    expect(find.text('Sifat 20: Wujud, Qidam dan Baqa'), findsWidgets);
    expect(
      tester.widget<TextField>(find.byKey(const Key('fin-amount'))).controller!.text,
      '150.00',
    );
    expect(
      find.text('Dicadangkan daripada bayaran terakhir kepada penceramah ini: RM 150.00'),
      findsOneWidget,
    );
    expect(find.byKey(const Key('fin-kuliah-tonight')), findsOneWidget);
    // The fund of that last payment (Jumaat) is chosen, and the balance after.
    expect(
      find.text('Baki Tabung Jumaat: RM 1,984.30. Selepas bayaran ini: RM 1,834.30'),
      findsOneWidget,
    );
    expect(find.byKey(const Key('fin-overdraw')), findsNothing);
    expect(await buttonEnabled(tester, find.byKey(_review)), isTrue);
    await tester.drag(find.byType(ListView).first, const Offset(0, 4000));
    await settle(tester);
    await expectGoldens(tester, h.app, 'finance_bayaran');
  });

  testWidgets('the penceramah fund from the settings is the default', (
    tester,
  ) async {
    await pumpFinance(
      tester,
      f,
      route: '/finance/bayaran',
      settings: const FinanceSettings(penceramahFundId: 'f2'),
    );
    await _openPicker(tester);
    await tapAt(tester, find.byKey(const Key('fin-kuliah-k3')));
    expect(
      find.text('Baki Tabung Am: RM 500.00. Selepas bayaran ini: RM 350.00'),
      findsOneWidget,
    );
  });

  testWidgets('paying more than the balance warns but still saves', (
    tester,
  ) async {
    final h = await pumpFinance(tester, f, route: '/finance/bayaran');
    await _openPicker(tester);
    await tapAt(tester, find.byKey(const Key('fin-kuliah-k2')));
    await tapAt(tester, find.byKey(const Key('fin-chip-f2')));
    await typeAt(tester, find.byKey(const Key('fin-amount')), '600');
    expect(find.byKey(const Key('fin-overdraw')), findsOneWidget);
    expect(
      find.text('Baki Tabung Am: RM 500.00. Selepas bayaran ini: -RM 100.00'),
      findsOneWidget,
    );
    expect(await buttonEnabled(tester, find.byKey(_review)), isTrue);
    await tapAt(tester, find.byKey(_review));
    expect(find.text('Simpan bayaran ini?'), findsOneWidget);
    await tapAt(tester, find.byKey(const Key('fin-confirm-save')));

    expect(find.text('Disimpan di peranti ini'), findsOneWidget);
    final ops = await f.ops();
    expect(ops, hasLength(1));
    final p = ops.single.payload as Map;
    expect(ops.single.kind, 'finance.append');
    expect(p['kind'], 'out');
    expect(p['amountSen'], 60000);
    expect(p['fundId'], 'f2');
    expect(p['perihalId'], 'out-pc');
    expect(p['kuliahId'], 'k2');
    expect(p['penceramahId'], 'p2');
    expect(p['penceramahName'], 'Ustaz Mohd Hafiz bin Rahman');
    expect(p['entryDate'], '2026-11-02', reason: "the kuliah's own day");
    expect(p['method'], 'tunai');
    // Back on home the new payment shows, waiting.
    await tapAt(tester, find.byKey(const Key('fin-to-home')));
    expect(h.location, '/finance');
    expect(find.text('1 catatan belum di skrin TV'), findsOneWidget);
  });

  testWidgets('[F1] a default cash payment is queued with no counters and passes the check', (
    tester,
  ) async {
    await pumpFinance(tester, f, route: '/finance/bayaran');
    await tapAt(tester, find.text('Perbelanjaan lain'));
    await tapAt(tester, find.byKey(const Key('fin-chip-out-u')));
    await typeAt(tester, find.byKey(const Key('fin-amount')), '20');
    await typeAt(tester, find.byKey(const Key('fin-payee')), 'Kedai Contoh');
    await tapAt(tester, find.byKey(_review));
    await tapAt(tester, find.byKey(const Key('fin-confirm-save')));
    expect(find.text('Disimpan di peranti ini'), findsOneWidget);
    final p = (await f.ops()).single.payload as Map<String, dynamic>;
    expect(p['method'], 'tunai');
    expect(p.containsKey('counters'), isFalse);
    expect(validateEntryPayload(p, todayKl: '2026-11-04'), isEmpty);
  });

  testWidgets('[F3] Enter, < and > cannot be typed in the note', (tester) async {
    await pumpFinance(tester, f, route: '/finance/bayaran');
    await tapAt(tester, find.text('Perbelanjaan lain'));
    await typeAt(tester, find.byKey(const Key('fin-note')), 'baris 1\nbaris <2>');
    expect(
      tester.widget<TextField>(find.byKey(const Key('fin-note'))).controller!.text,
      'baris 1baris 2',
    );
  });

  testWidgets('[F9] payee stops at 80, reference at 60 and note at 200 characters', (
    tester,
  ) async {
    await pumpFinance(tester, f, route: '/finance/bayaran');
    await tapAt(tester, find.text('Perbelanjaan lain'));
    await tapAt(tester, find.byKey(const Key('fin-chip-bank')));
    String text(String k) =>
        tester.widget<TextField>(find.byKey(Key(k))).controller!.text;
    await typeAt(tester, find.byKey(const Key('fin-payee')), 'a' * 81);
    expect(text('fin-payee').length, 80);
    await typeAt(tester, find.byKey(const Key('fin-reference')), 'r' * 61);
    expect(text('fin-reference').length, 60);
    await typeAt(tester, find.byKey(const Key('fin-note')), 'n' * 201);
    expect(text('fin-note').length, 200);
  });

  testWidgets('a kuliah of a closed month keeps its own day, with the late note', (
    tester,
  ) async {
    await f.store.putDoc(Collections.content('kuliah'), 'k6', {
      'id': 'k6',
      'date': '2026-10-28',
      'time': '19:30',
      'topic': 'Fiqh Puasa',
      'penceramahId': 'p2',
      'status': 'aktif',
    });
    await f.store.putDoc(Collections.financeMonths, '2026-10', {
      'id': '2026-10',
      'ym': '2026-10',
      'status': 'closed',
    });
    await pumpFinance(tester, f, route: '/finance/bayaran');
    await _openPicker(tester);
    await tapAt(tester, find.byKey(const Key('fin-kuliah-k6')));
    expect(find.byKey(const Key('fin-closed-month-note')), findsOneWidget);
    await typeAt(tester, find.byKey(const Key('fin-amount')), '100');
    await tapAt(tester, find.byKey(_review));
    await tapAt(tester, find.byKey(const Key('fin-confirm-save')));
    final p = (await f.ops()).single.payload as Map;
    expect(p['entryDate'], '2026-10-28');
  });

  testWidgets('a coming kuliah can be paid, dated today, with a note', (tester) async {
    await pumpFinance(tester, f, route: '/finance/bayaran');
    await _openPicker(tester);
    await tapAt(tester, find.byKey(const Key('fin-kuliah-k4')));
    expect(find.byKey(const Key('fin-kuliah-coming')), findsOneWidget);
    await typeAt(tester, find.byKey(const Key('fin-amount')), '100');
    await tapAt(tester, find.byKey(_review));
    await tapAt(tester, find.byKey(const Key('fin-confirm-save')));
    final p = (await f.ops()).single.payload as Map;
    expect(p['entryDate'], '2026-11-04');
    expect(p['kuliahId'], 'k4');
  });

  testWidgets('a penceramah payment needs no kuliah', (tester) async {
    await pumpFinance(tester, f, route: '/finance/bayaran');
    await typeAt(tester, find.byKey(const Key('fin-amount')), '100');
    expect(await buttonEnabled(tester, find.byKey(_review)), isTrue);
    await typeAt(tester, find.byKey(const Key('fin-payee')), 'Ustaz Ali');
    await tapAt(tester, find.byKey(_review));
    await tapAt(tester, find.byKey(const Key('fin-confirm-save')));
    final p = (await f.ops()).single.payload as Map;
    expect(p.containsKey('kuliahId'), isFalse);
    expect(p['payee'], 'Ustaz Ali');
  });

  testWidgets('a cancelled and an already paid kuliah show their warning', (
    tester,
  ) async {
    await pumpFinance(tester, f, route: '/finance/bayaran');
    await _openPicker(tester);
    await tapAt(tester, find.byKey(const Key('fin-kuliah-k5')));
    expect(find.byKey(const Key('fin-kuliah-cancelled')), findsOneWidget);
    await _openPicker(tester);
    await tapAt(tester, find.byKey(const Key('fin-kuliah-k1')));
    expect(find.byKey(const Key('fin-kuliah-paid')), findsOneWidget);
    expect(find.byKey(const Key('fin-kuliah-cancelled')), findsNothing);
  });

  testWidgets('other spending needs a payee and posts under its perihal', (
    tester,
  ) async {
    await pumpFinance(tester, f, route: '/finance/bayaran');
    await tapAt(tester, find.text('Perbelanjaan lain'));
    expect(find.byKey(const Key('fin-kuliah-field')), findsNothing);
    expect(find.text('Penceramah'), findsOneWidget, reason: 'the segment only');
    await tapAt(tester, find.byKey(const Key('fin-chip-out-u')));
    await typeAt(tester, find.byKey(const Key('fin-amount')), '471.20');
    expect(await buttonEnabled(tester, find.byKey(_review)), isFalse);
    await typeAt(tester, find.byKey(const Key('fin-payee')), 'Tenaga Nasional Berhad');
    expect(await buttonEnabled(tester, find.byKey(_review)), isTrue);
    await tapAt(tester, find.byKey(const Key('fin-chip-bank')));
    expect(await buttonEnabled(tester, find.byKey(_review)), isFalse);
    await typeAt(tester, find.byKey(const Key('fin-reference')), 'FPX 7790514');
    await tapAt(tester, find.byKey(_review));
    await tapAt(tester, find.byKey(const Key('fin-confirm-save')));
    final p = (await f.ops()).single.payload as Map;
    expect(p['kind'], 'out');
    expect(p['perihalId'], 'out-u');
    expect(p['payee'], 'Tenaga Nasional Berhad');
    expect(p['method'], 'bank');
    expect(p['reference'], 'FPX 7790514');
    expect(p['amountSen'], 47120);
    expect(p.containsKey('kuliahId'), isFalse);
  });
}
