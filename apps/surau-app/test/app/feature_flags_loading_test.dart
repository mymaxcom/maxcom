// M11: while the settings are still being read, a page that is off by default (Kewangan, Laman jemaah) is not judged
// off and refused; once they arrive the real flags decide.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/providers.dart';
import 'package:surau_app/features/shell/read_cache.dart' show Read;

class _Settings extends SettingsNotifier {
  _Settings(this.answer);

  final Completer<Read<Map<String, dynamic>>?> answer;

  @override
  Future<Read<Map<String, dynamic>>?> build() => answer.future;
}

void main() {
  test('Kewangan is not refused while the settings load; it is when they say off', () async {
    final answer = Completer<Read<Map<String, dynamic>>?>();
    final c = ProviderContainer(overrides: [settingsProvider.overrideWith(() => _Settings(answer))]);
    addTearDown(c.dispose);
    c.listen(settingsProvider, (_, _) {});
    expect(c.read(featureFlagsProvider).isOn('finance'), isTrue);
    answer.complete(Read<Map<String, dynamic>>({'finance': {'enabled': false}}, at: DateTime(2026), stale: false));
    await c.read(settingsProvider.future);
    expect(c.read(featureFlagsProvider).isOn('finance'), isFalse);
  });
}
