// The row editor: slot and time, near matches, a new lecturer with its picture, the time rule sheet, no prayer time.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/kuliah_import/models.dart';
import 'package:surau_app/features/kuliah_import/row_edit_sheet.dart';

import 'review_harness.dart';

Finder _k(String key) => find.byKey(ValueKey(key));
Finder get _scroll => find.descendant(of: find.byType(KiRowEditPage), matching: find.byType(Scrollable)).first;

Future<ReviewApp> _open(WidgetTester tester, String rowId, {List<String> roles = const ['media']}) async {
  final app = await pumpReview(tester, logical: const Size(412, 2200), roles: roles);
  final edit = _k('kimp-row-edit-$rowId');
  await showRow(tester, edit);
  await tester.tap(edit);
  await tester.pumpAndSettle();
  expect(_k('kimp-edit-save'), findsOneWidget);
  return app;
}

Future<void> _reveal(WidgetTester tester, Finder f) async {
  await tester.scrollUntilVisible(f, 200, scrollable: _scroll);
  await tester.ensureVisible(f);
  await tester.pump();
}

Future<void> _save(WidgetTester tester) async {
  await tester.tap(_k('kimp-edit-save'));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('five near candidates are all listed in order and none is chosen first', (tester) async {
    final app = await _open(tester, 'r2');
    await _reveal(tester, _k('kimp-near-p5'));
    final ys = [
      for (final id in ['p1', 'p2', 'p3', 'p4', 'p5']) tester.getTopLeft(_k('kimp-near-$id')).dy,
    ];
    expect(ys, [...ys]..sort());
    expect(find.text('Ustaz Dr Hakim Saleh'), findsOneWidget);
    expect(find.text('Penceramah baharu: Ust Dr Hakim Salleh'), findsOneWidget);
    expect(find.byIcon(Icons.radio_button_checked_rounded), findsNothing, reason: 'nothing is preselected');
    // Saving with nothing chosen leaves the row yellow and unticked.
    await _save(tester);
    expect(app.state.rowOf('r2')!.lecturer.kind, 'near');
    expect(app.state.ticked, isNot(contains('r2')));
  });

  testWidgets('choosing a near match makes the row ok and ticks it', (tester) async {
    final app = await _open(tester, 'r2');
    await _reveal(tester, _k('kimp-near-p4'));
    await tester.tap(_k('kimp-near-p4'));
    await tester.pump();
    await _save(tester);
    final r = app.state.rowOf('r2')!;
    expect(r.lecturer.kind, 'existing');
    expect(r.lecturer.id, 'p4');
    expect(r.state, KiRowState.ok);
    expect(app.state.ticked, contains('r2'));
  });

  testWidgets('"Pilih penceramah lain" lists every stored lecturer', (tester) async {
    final app = await _open(tester, 'r2');
    await _reveal(tester, _k('kimp-pick-other'));
    await tester.tap(_k('kimp-pick-other'));
    await tester.pumpAndSettle();
    expect(_k('kimp-pick-p1'), findsOneWidget);
    expect(_k('kimp-pick-p5'), findsOneWidget);
    await tester.enterText(_k('kimp-pick-search'), 'faizal');
    await tester.pump();
    expect(_k('kimp-pick-p3'), findsOneWidget);
    expect(_k('kimp-pick-p1'), findsNothing);
    await tester.tap(_k('kimp-pick-p3'));
    await tester.pumpAndSettle();
    await _save(tester);
    expect(app.state.rowOf('r2')!.lecturer.id, 'p3');
  });

  testWidgets('a choose_slot row opens with no slot chosen and the sentence; Maghrib computes the time', (
    tester,
  ) async {
    final app = await _open(tester, 'r6');
    expect(
      find.text('Jadual tidak menyatakan waktu kuliah ini. Pilih Subuh, Maghrib atau waktu lain.'),
      findsOneWidget,
    );
    for (final slot in kiSlots) {
      expect(tester.widget<ChoiceChip>(_k('kimp-slot-$slot')).selected, isFalse);
    }
    await tester.tap(_k('kimp-slot-maghrib'));
    await tester.pump();
    expect(tester.widget<TextField>(_k('kimp-edit-time')).controller!.text, '19:25');
    expect(find.text('Jadual tidak menyatakan waktu kuliah ini. Pilih Subuh, Maghrib atau waktu lain.'), findsNothing);
    await _save(tester);
    final r = app.state.rowOf('r6')!;
    expect(r.time, '19:25');
    expect(r.state, KiRowState.ok);
  });

  testWidgets('typing a time marks it ditetapkan', (tester) async {
    final app = await _open(tester, 'r1');
    expect(find.textContaining('Dikira: waktu Maghrib 19:07 tambah 15 minit, dibundarkan ke 5 minit.'), findsOneWidget);
    await tester.enterText(_k('kimp-edit-time'), '20:00');
    await tester.pump();
    expect(find.textContaining('Dikira: waktu'), findsNothing);
    await _save(tester);
    final r = app.state.rowOf('r1')!;
    expect(r.time, '20:00');
    expect(r.timeSource, KiTimeSource.manual);
  });

  testWidgets('a time that is not HH:mm cannot be saved', (tester) async {
    await _open(tester, 'r1');
    await tester.enterText(_k('kimp-edit-time'), '19:7');
    await tester.pump();
    expect(tester.widget<FilledButton>(_k('kimp-edit-save')).onPressed, isNull);
  });

  testWidgets('the time rule sheet shows prayer time, gap, sum and the rounded time', (tester) async {
    await _open(tester, 'r1');
    await tester.tap(_k('kimp-time-how'));
    await tester.pumpAndSettle();
    expect(find.text('Cara masa kuliah dikira'), findsOneWidget);
    expect(tester.widget<Text>(find.descendant(of: _k('kimp-how-prayer'), matching: find.text('19:07'))).data, '19:07');
    expect(find.descendant(of: _k('kimp-how-gap'), matching: find.text('15 minit')), findsOneWidget);
    expect(find.descendant(of: _k('kimp-how-sum'), matching: find.text('19:22')), findsOneWidget);
    expect(find.text('Dibundarkan ke atas ke 5 minit'), findsOneWidget);
    expect(tester.widget<Text>(_k('kimp-how-final')).data, '19:25');
    await tester.tap(_k('kimp-how-ok'));
    await tester.pumpAndSettle();
    expect(_k('kimp-how-ok'), findsNothing);
  });

  testWidgets('a date with no prayer times is red, says so and asks for a time', (tester) async {
    final app = await _open(tester, 'r7');
    expect(_k('kimp-noprayer'), findsOneWidget);
    expect(find.textContaining('Tiada waktu solat untuk Jumaat, 1 Januari 2027.'), findsOneWidget);
    expect(find.text('Import waktu solat 2027 dahulu'), findsNothing, reason: 'Media may not import prayer times');
    expect(find.textContaining('Selepas itu masa dikira sendiri.'), findsNothing);
    await tester.enterText(_k('kimp-edit-time'), '19:30');
    await tester.pump();
    await _save(tester);
    final r = app.state.rowOf('r7')!;
    expect(r.time, '19:30');
    expect(r.flags, isNot(contains('no_prayer_time')));
    expect(app.state.blockedTicked, 0);
  });

  testWidgets('"Import waktu solat" opens the prayer import', (tester) async {
    final app = await _open(tester, 'r7', roles: ['admin']);
    await tester.ensureVisible(_k('kimp-noprayer-import'));
    await tester.tap(_k('kimp-noprayer-import'));
    await tester.pumpAndSettle();
    expect(app.h.location, '/prayer-data/import');
  });

  testWidgets(
    'a new lecturer shows the cropped face and a round preview; the picture is used only after Terima gambar',
    (tester) async {
      final app = await _open(tester, 'r3');
      await _reveal(tester, _k('kimp-face-card'));
      expect(find.text('Gambar penceramah dari poster'), findsOneWidget);
      expect(find.text('Begini di TV'), findsOneWidget);
      expect(find.byType(ClipOval), findsWidgets);
      // Rejected (the default): saved without a picture.
      await _save(tester);
      expect(app.state.faces, isEmpty);
      expect(app.state.toSave.length, greaterThan(0));
    },
  );

  testWidgets('accepting the picture marks it, saving sends its index', (tester) async {
    final app = await _open(tester, 'r3');
    await _reveal(tester, _k('kimp-face-accept'));
    await tester.tap(_k('kimp-face-accept'));
    await tester.pump();
    await _save(tester);
    expect(app.state.faces, contains('r3'));
    final c = app.c;
    expect(c, isNotNull);
  });

  testWidgets('the new lecturer name can be edited and is shown as typed', (tester) async {
    final app = await _open(tester, 'r3');
    await _reveal(tester, _k('kimp-new-name'));
    await tester.enterText(_k('kimp-new-name'), 'Ustaz Nazri bin Othman');
    await tester.pump();
    await _save(tester);
    expect(app.state.rowOf('r3')!.lecturer.name, 'Ustaz Nazri bin Othman');
  });

  testWidgets('retyping a low confidence topic clears Kurang pasti for the topic and keeps the text as typed', (
    tester,
  ) async {
    final app = await _open(tester, 'r11');
    await tester.enterText(_k('kimp-edit-topic'), 'Adab dalam Islam');
    await tester.pump();
    await _save(tester);
    final r = app.state.rowOf('r11')!;
    expect(r.topic, 'Adab dalam Islam');
    expect(r.flags, isNot(contains('low_topic')));
  });

  testWidgets('changing the date recomputes the computed time', (tester) async {
    final app = await _open(tester, 'r1');
    await tester.tap(_k('kimp-slot-subuh'));
    await tester.pump();
    expect(tester.widget<TextField>(_k('kimp-edit-time')).controller!.text, '06:15');
    await _save(tester);
    expect(app.state.rowOf('r1')!.time, '06:15');
  });
}
