// Edge to edge: from Android 15 the app draws under the status bar, the
// navigation bar and the display cutout. Each screen below is pumped with
// non-zero view padding and its key controls must lie inside the safe area.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/theme.dart';
import 'package:surau_app/content/image_ref.dart';
import 'package:surau_app/features/common/help_card.dart' show TechnicalDetails;
import 'package:surau_app/l10n/generated/s.dart';

import '../content/image_adjust_test.dart' as adjust;
import '../features/shell/harness.dart';
import '../golden_sizes.dart';

const _top = 48.0;
const _bottom = 34.0;
const _side = 40.0;

/// Gives the test window system bars and a cutout, in logical pixels.
void insets(WidgetTester tester, {double top = _top, double bottom = _bottom, double side = 0}) {
  final dpr = tester.view.devicePixelRatio;
  final pad = FakeViewPadding(left: side * dpr, top: top * dpr, right: side * dpr, bottom: bottom * dpr);
  tester.view.padding = pad;
  tester.view.viewPadding = pad;
  addTearDown(tester.view.resetPadding);
  addTearDown(tester.view.resetViewPadding);
}

double viewHeight(WidgetTester tester) => tester.view.physicalSize.height / tester.view.devicePixelRatio;

double viewWidth(WidgetTester tester) => tester.view.physicalSize.width / tester.view.devicePixelRatio;

void main() {
  testWidgets('image adjust: Simpan and Batal sit above the navigation bar', (tester) async {
    final bytes = adjust.photo();
    final s = adjust.screenFor(bytes: bytes, slot: ImageSlot.poster);
    await pumpAtSize(tester, s.app, GoldenSize.phone);
    insets(tester);
    await tester.pumpAndSettle();
    await adjust.open(tester);
    insets(tester);
    await tester.pumpAndSettle();

    final save = tester.getRect(find.byKey(const ValueKey('adjust-save')));
    expect(save.bottom, lessThanOrEqualTo(viewHeight(tester) - _bottom));
    final cancel = tester.getRect(find.text('Batal'));
    expect(cancel.bottom, lessThanOrEqualTo(viewHeight(tester) - _bottom));
  });

  testWidgets('image adjust: controls clear a cutout on the sides', (tester) async {
    final bytes = adjust.photo();
    final s = adjust.screenFor(bytes: bytes, slot: ImageSlot.poster);
    await pumpAtSize(tester, s.app, GoldenSize.ipadMiniLandscape);
    insets(tester, top: 24, bottom: 0, side: _side);
    await tester.pumpAndSettle();
    await adjust.open(tester);

    final save = tester.getRect(find.byKey(const ValueKey('adjust-save')));
    expect(save.right, lessThanOrEqualTo(viewWidth(tester) - _side));
    final cancel = tester.getRect(find.text('Batal'));
    expect(cancel.left, greaterThanOrEqualTo(_side));
  });

  testWidgets('the person sheet: the last row clears the navigation bar', (tester) async {
    await pumpShell(tester, roles: const ['admin', 'treasurer', 'media']);
    insets(tester);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Lagi'));
    await settle(tester);

    final version = tester.getRect(find.byKey(const ValueKey('app-version')));
    expect(version.bottom, lessThanOrEqualTo(viewHeight(tester) - _bottom));
    final lock = tester.getRect(find.text('Log keluar'));
    expect(lock.bottom, lessThanOrEqualTo(viewHeight(tester) - _bottom));
  });

  testWidgets('the help sheet: the last block clears the navigation bar', (tester) async {
    await pumpShell(tester, roles: const ['admin']);
    insets(tester);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Lagi'));
    await settle(tester);
    await tester.tap(find.text('Perlukan bantuan?'));
    await settle(tester);

    expect(find.byType(TechnicalDetails), findsOneWidget);
    final tech = tester.getRect(find.byType(TechnicalDetails));
    expect(tech.bottom, lessThanOrEqualTo(viewHeight(tester) - _bottom));
  });

  testWidgets('the wide rail keeps its name and menu clear of the status bar', (tester) async {
    await pumpShell(tester, roles: const ['admin'], size: GoldenSize.ipadMiniPortrait);
    insets(tester);
    await tester.pumpAndSettle();

    final rail = find.ancestor(of: find.text('UA'), matching: find.byType(SafeArea));
    expect(rail, findsWidgets);
    final initials = tester.getRect(find.text('UA'));
    expect(initials.bottom, lessThanOrEqualTo(viewHeight(tester) - _bottom));
    final firstItem = tester.getRect(find.text('Surau Contoh').first);
    expect(firstItem.top, greaterThanOrEqualTo(_top));
  });

  testWidgets('a scrolling page: the last row clears the navigation bar', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: SurauTheme.light(),
        locale: const Locale('ms'),
        localizationsDelegates: S.localizationsDelegates,
        supportedLocales: S.supportedLocales,
        home: Scaffold(
          body: SurauTheme.page(
            children: [
              for (var i = 0; i < 40; i++) SizedBox(height: 60, child: Text('Baris $i')),
              const SizedBox(key: ValueKey('last'), height: 40, child: Text('Akhir')),
            ],
          ),
        ),
      ),
    );
    insets(tester);
    await tester.pumpAndSettle();
    await tester.drag(find.byType(ListView), const Offset(0, -20000));
    await tester.pumpAndSettle();
    final last = tester.getRect(find.byKey(const ValueKey('last')));
    expect(last.bottom, lessThanOrEqualTo(viewHeight(tester) - _bottom));
  });
}
