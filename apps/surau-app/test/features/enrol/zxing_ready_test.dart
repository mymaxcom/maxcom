// The QR reader's "ready" future must be one object: a widget that waits on it drops back to "waiting" (and closes the
// camera) when it gets a new one on every rebuild.

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/enrol/zxing_stub.dart';

void main() {
  test('prepareZxing returns the same completed future on every call', () async {
    final a = prepareZxing();
    final b = prepareZxing();
    expect(identical(a, b), isTrue);
    await a;
  });
}
