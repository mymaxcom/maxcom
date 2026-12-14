// Who may change the four live features: Siaran Langsung (`live:settings`)
// edits liveOnKiosk, liveYoutube, recording and liveCamera and nothing else;
// Media edits none of them; the Pentadbir edits all (core LIVE_SETTINGS_FEATURES).

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/shell/permissions.dart';

import '../features/shell/harness.dart';

const _live = ['liveOnKiosk', 'liveYoutube', 'recording', 'liveCamera'];

Finder get _featureSwitch => find.descendant(
  of: find.byKey(const ValueKey('feature-switch')),
  matching: find.byType(Switch),
);

Future<bool?> _switchWritable(
  WidgetTester tester,
  String role,
  String feature,
) async {
  final h = await pumpShell(tester, roles: [role]);
  h.router.go('/settings/$feature');
  await settle(tester);
  if (_featureSwitch.evaluate().isEmpty) return null;
  return tester.widget<Switch>(_featureSwitch).onChanged != null;
}

void main() {
  test(
    'the helper mirrors core: live role writes the four live features only',
    () {
      for (final f in _live) {
        expect(canWriteSettingsFeature({'live'}, f), isTrue, reason: f);
        expect(canWriteSettingsFeature({'media'}, f), isFalse, reason: f);
        expect(canWriteSettingsFeature({'admin'}, f), isTrue, reason: f);
      }
      expect(canWriteSettingsFeature({'live'}, 'beeps'), isFalse);
      expect(canWriteSettingsFeature({'admin'}, 'beeps'), isTrue);
    },
  );

  for (final f in ['liveOnKiosk', 'liveYoutube', 'recording']) {
    testWidgets('live role can switch $f', (tester) async {
      expect(await _switchWritable(tester, 'live', f), isTrue);
    });
    testWidgets(
      'media cannot open $f at all (the form is under Siaran langsung, for live:settings)',
      (tester) async {
        expect(await _switchWritable(tester, 'media', f), isNull);
      },
    );
    testWidgets('admin can switch $f', (tester) async {
      expect(await _switchWritable(tester, 'admin', f), isTrue);
    });
  }

  testWidgets('live role cannot switch an ordinary feature', (tester) async {
    expect(await _switchWritable(tester, 'live', 'beeps'), isFalse);
  });

  testWidgets(
    'the old Konfigurasi address of a live feature opens its form under Siaran langsung',
    (tester) async {
      final h = await pumpShell(tester, roles: const ['live']);
      for (final f in _live) {
        h.router.go('/settings/$f');
        await settle(tester);
        expect(h.location, '/live/settings/$f', reason: f);
      }
    },
  );

  testWidgets(
    'the Konfigurasi list has no live row; a search gives one pointer for the live role',
    (tester) async {
      final h = await pumpShell(tester, roles: const ['live']);
      h.router.go('/settings');
      await settle(tester);
      for (final q in ['kamera', 'rakaman', 'youtube', 'siaran', 'onvif']) {
        await tester.enterText(
          find.byKey(const ValueKey('settings-search')),
          q,
        );
        await settle(tester);
        for (final f in _live) {
          expect(
            find.byKey(ValueKey('settings-row-$f')),
            findsNothing,
            reason: '$q $f',
          );
        }
        expect(
          find.byKey(const ValueKey('settings-live-moved')),
          findsOneWidget,
          reason: q,
        );
      }
    },
  );

  testWidgets(
    'the Siaran langsung group counts what the member sees: the live entries of a holder of live:settings',
    (tester) async {
      final h = await pumpShell(tester, roles: const ['live']);
      h.router.go('/settings');
      await settle(tester);
      await reveal(tester, find.byKey(const ValueKey('settings-group-live')));
      expect(
        find.descendant(
          of: find.byKey(const ValueKey('settings-group-count-live')),
          matching: find.text('5'),
        ),
        findsOneWidget,
      );
    },
  );
}
