// App lock off: after `Log keluar` the sign-in page stays until it is asked to open.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/providers.dart';
import 'package:surau_app/l10n/generated/s_ms.dart';

import '../features/shell/harness.dart';
import '../golden_sizes.dart';

void main() {
  testWidgets('a tablet stays on the sign-in page after Log keluar; one tap opens the app again', (tester) async {
    final h = ShellHarness(roles: const ['admin'], features: const {'appLock': false});
    h.unlock();
    await pumpAtSize(tester, h.app, GoldenSize.ipadMiniLandscape);
    await h.container.read(enrolledBoxProvider.notifier).setAppLock(false);
    h.router.go('/this-device');
    await settle(tester);
    await tester.ensureVisible(find.text(SMs().actionLogout));
    await tester.tap(find.text(SMs().actionLogout));
    await settle(tester);
    await tester.pump(const Duration(seconds: 12));
    await settle(tester);
    expect(h.location, '/unlock');
    expect(h.container.read(sessionProvider), isNull);
    await tester.tap(find.text(SMs().unlockButton));
    await settle(tester);
    await settle(tester);
    expect(h.container.read(sessionProvider), isNotNull);
    expect(h.location, isNot('/unlock'));
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 30));
  });
}
