// Leaving a settings page with unsaved changes asks first; signing out never waits.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/providers.dart';
import 'package:surau_app/l10n/generated/s_ms.dart';

import '../features/fakes.dart';
import '../features/shell/harness.dart';
import 'settings_test.dart' show cell, openResetMenu, openSettings, tapSave;

const _page = '/settings/iqamahCountdown';

Finder get _ask => find.text(SMs().themeDiscardTitle);

Future<ShellHarness> _edited(WidgetTester tester) async {
  final h = await openSettings(tester, _page);
  await reveal(tester, cell('jumaat', 'subuh'));
  await tester.enterText(cell('jumaat', 'subuh'), '17');
  await settle(tester);
  return h;
}

Future<void> _tap(WidgetTester tester, String key) async {
  await tester.tap(find.byKey(ValueKey(key)));
  await settle(tester);
}

void main() {
  testWidgets('a go elsewhere and the system Back ask first; Keep stays with the edits, Discard leaves', (tester) async {
    for (final back in [false, true]) {
      final h = await _edited(tester);
      Future<void> leave() async {
        if (back) {
          await tester.binding.handlePopRoute();
        } else {
          h.router.go('/');
        }
        await settle(tester);
      }

      await leave();
      expect(_ask, findsOneWidget, reason: '$back');
      await _tap(tester, 'discard-keep');
      expect(h.location, _page);
      expect(tester.widget<TextField>(cell('jumaat', 'subuh')).controller!.text, '17');
      // a refresh of the router must not ask again
      h.router.refresh();
      await settle(tester);
      expect(_ask, findsNothing, reason: 'refresh $back');
      await leave();
      await _tap(tester, 'discard-yes');
      expect(h.location, isNot(_page));
      h.router.go(_page);
      await settle(tester);
      await reveal(tester, cell('jumaat', 'subuh'));
      expect(tester.widget<TextField>(cell('jumaat', 'subuh')).controller!.text, isNot('17'));
      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(seconds: 30));
    }
  });

  testWidgets('nothing changed, after Simpan and read only: no question', (tester) async {
    var h = await openSettings(tester, _page);
    h.router.go('/');
    await settle(tester);
    expect(_ask, findsNothing);
    h.router.go(_page);
    await settle(tester);
    await reveal(tester, cell('jumaat', 'subuh'));
    await tester.enterText(cell('jumaat', 'subuh'), '17');
    await settle(tester);
    await tapSave(tester);
    await settle(tester);
    h.router.go('/');
    await settle(tester);
    expect(_ask, findsNothing);
    expect(h.location, isNot(_page));
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 30));

    h = await openSettings(tester, _page, const ['ajk']);
    h.router.go('/');
    await settle(tester);
    expect(_ask, findsNothing);
  });

  testWidgets('a lost session never waits for the question, also while it is open', (tester) async {
    for (final open in [false, true]) {
      final h = await _edited(tester);
      if (open) {
        h.router.go('/');
        await settle(tester);
        expect(_ask, findsOneWidget);
      }
      h.container.read(sessionProvider.notifier).clear();
      await settle(tester);
      expect(_ask, findsNothing, reason: '$open');
      expect(h.location, isNot(_page));
      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(seconds: 30));
    }
  });

  testWidgets('leaving while the save runs waits for it: asked only when it failed; signing out never waits', (tester) async {
    for (final (status, signOut) in [(200, false), (400, false), (200, true)]) {
      final h = await _edited(tester);
      final answer = Completer<void>();
      h.handlers['PUT /api/settings/iqamahCountdown'] = (r) async {
        await answer.future;
        return jsonResponse(status, status == 200 ? {'ok': true} : {'errors': ['x']});
      };
      await tapSave(tester);
      await tester.pump();
      h.router.go('/');
      await tester.pump(const Duration(milliseconds: 100));
      expect(_ask, findsNothing, reason: 'still saving');
      expect(h.location, _page);
      if (signOut) {
        h.container.read(sessionProvider.notifier).clear();
        await settle(tester);
        expect(h.location, isNot(_page));
      }
      final at = h.location;
      answer.complete();
      await settle(tester);
      expect(_ask, status == 400 ? findsOneWidget : findsNothing, reason: '$status $signOut');
      if (signOut) expect(h.location, at);
      if (status == 200 && !signOut) expect(h.location, isNot(_page));
      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(seconds: 30));
    }
  });

  testWidgets('a saved value set again after the Box or a reset changed it is asked about', (tester) async {
    for (final reset in [false, true]) {
      final h = await _edited(tester);
      h.handlers['PUT /api/settings/iqamahCountdown'] = (r) async => jsonResponse(200, {'ok': true});
      await tapSave(tester);
      await settle(tester);
      if (reset) {
        await openResetMenu(tester);
        await tester.tap(find.widgetWithText(FilledButton, SMs().settingsReset));
      } else {
        h.settings['iqamahCountdown'] = {
          'minutes': {
            'jumaat': {'subuh': 20},
          },
        };
        h.container.invalidate(settingsProvider);
      }
      await settle(tester);
      await reveal(tester, cell('jumaat', 'subuh'));
      await tester.enterText(cell('jumaat', 'subuh'), '17');
      await settle(tester);
      h.router.go('/');
      await settle(tester);
      expect(_ask, findsOneWidget, reason: 'reset $reset');
      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(seconds: 30));
    }
  });
}

