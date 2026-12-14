import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/decode_size.dart';

Future<BuildContext> _context(WidgetTester t, double dpr) async {
  late BuildContext ctx;
  await t.pumpWidget(
    MediaQuery(
      data: MediaQueryData(devicePixelRatio: dpr),
      child: Builder(
        builder: (c) {
          ctx = c;
          return const SizedBox();
        },
      ),
    ),
  );
  return ctx;
}

void main() {
  testWidgets('decodePx is null for null, infinite, NaN, zero and negative sizes', (t) async {
    final c = await _context(t, 2);
    expect(decodePx(c, null), isNull);
    expect(decodePx(c, double.infinity), isNull);
    expect(decodePx(c, double.nan), isNull);
    expect(decodePx(c, 0), isNull);
    expect(decodePx(c, -5), isNull);
  });

  testWidgets('decodePx is the logical size times the pixel ratio, rounded', (t) async {
    final c = await _context(t, 2.625);
    expect(decodePx(c, 56), 147);
    expect(decodePx(c, 112), 294);
    expect(decodePx(c, 100.2), 263);
  });

  testWidgets('decodePx never returns zero for a tiny size', (t) async {
    final c = await _context(t, 1);
    expect(decodePx(c, 0.2), isNull);
    expect(decodePx(c, 0.6), 1);
  });

  testWidgets('coverDecodePx gives the width at which the picture covers the box', (t) async {
    final c = await _context(t, 2);
    // A wide picture in a square box: the height decides, so the width is larger than the box.
    expect(coverDecodePx(c, const Size(100, 100), const Size(400, 200)), 400);
    // A tall picture: the width decides.
    expect(coverDecodePx(c, const Size(100, 100), const Size(200, 400)), 200);
    expect(coverDecodePx(c, const Size(100, 100), null), isNull);
    expect(coverDecodePx(c, const Size(100, 100), Size.zero), isNull);
    expect(coverDecodePx(c, const Size(double.infinity, 100), const Size(200, 400)), isNull);
  });
}
