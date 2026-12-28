// No base answers for a lost session while the offline vault is still being read.

import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/providers.dart';
import 'package:surau_app/features/unlock/offline_vault.dart';
import 'package:surau_app/features/unlock/session_keeper.dart';
import 'package:surau_app/store/local_store.dart';

import '../fakes.dart';
import '../shell/harness.dart';

void main() {
  testWidgets('signed out while the vault was read: no offline session is set', (tester) async {
    final late = Completer<OfflineVault?>();
    final vault = OfflineVault(store: MemoryLocalStore(), now: fixedNow);
    await vault.saveProfile(OfflineProfile(userId: 'u1', name: 'Ustaz Contoh', roles: const ['admin'], at: fixedNow()));
    final h = ShellHarness(roles: const ['admin'], overrides: [offlineVaultProvider.overrideWith((ref) => late.future)]);
    h.unlock();
    final done = h.container.read(sessionKeeperProvider).onUnavailable();
    h.container.read(sessionProvider.notifier).clear();
    late.complete(vault);
    await done;
    expect(h.container.read(sessionProvider), isNull);
    h.container.dispose();
    await tester.pump(const Duration(seconds: 1));
  });
}
