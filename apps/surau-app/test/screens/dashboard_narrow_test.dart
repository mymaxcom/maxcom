// The home header on the narrowest phone, also with larger text, in the three languages.

import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/features/common/surau_logo.dart';

import '../features/shell/harness.dart';

void main() {
  testWidgets('nothing overflows at 320 px', (tester) async {
    // a wordmark, as wide as a logo may be
    final logo = Uint8List.fromList(img.encodePng(img.Image(width: 500, height: 100)));
    for (final lang in AppLang.values) {
      for (final scale in [1.0, 1.3]) {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        tester.platformDispatcher.textScaleFactorTestValue = scale;
        final h = await pumpShell(
          tester,
          roles: const ['admin', 'media', 'treasurer', 'ajk', 'live'],
          overrides: [
            appLangStoreProvider.overrideWithValue(MemoryAppLangStore(lang)),
            surauLogoProvider.overrideWith((ref) async => logo),
          ],
        );
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        h.router.go('/');
        await settle(tester);
        expect(tester.takeException(), isNull, reason: '$lang $scale');
        await tester.pumpWidget(const SizedBox());
        await tester.pump(const Duration(seconds: 30));
      }
    }
    tester.view.reset();
    tester.platformDispatcher.clearTextScaleFactorTestValue();
  });
}
