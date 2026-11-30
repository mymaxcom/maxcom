// Choosing the timetable on the device: what is refused before any upload, and the document picker's contract.


import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:surau_app/features/kuliah_import/timetable_pick.dart';
import 'package:surau_app/features/prayer/file_pick.dart';
import 'package:surau_app/features/prayer/file_pick_android.dart' as android;

Uint8List _pdf([int extra = 0]) {
  final head = '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n'.codeUnits;
  return Uint8List.fromList([...head, ...List.filled(extra, 0x20)]);
}

Uint8List _jpeg(int w, int h) {
  final im = img.Image(width: w, height: h);
  img.fill(im, color: img.ColorRgb8(10, 100, 200));
  return Uint8List.fromList(img.encodeJpg(im, quality: 85));
}

KiPickers _pdfOnly(PickedFile? f, {void Function(int)? seenMax}) => KiPickers(
  pdf: (max) async {
    seenMax?.call(max);
    return f;
  },
);

KiPickers _imageOnly(PickedFile? f, {void Function(KiSource)? seen}) => KiPickers(
  image: (s) async {
    seen?.call(s);
    return f;
  },
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  tearDown(() {
    android.debugAndroid = null;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(android.channel, null);
  });

  test('mimeTypesFor pdf and pictures', () {
    expect(mimeTypesFor(['pdf']), ['application/pdf']);
    expect(mimeTypesFor(['jpg', 'jpeg']), ['image/jpeg']);
    expect(mimeTypesFor(['png']), ['image/png']);
    expect(mimeTypesFor(['webp']), ['image/webp']);
    expect(mimeTypesFor(['pdf', 'PNG', 'webp']), ['application/pdf', 'image/png', 'image/webp']);
    expect(mimeTypesFor(['csv']), ['text/csv', 'text/comma-separated-values']);
  });

  test('pickTimetable pdf gives the file when it starts with %PDF-', () async {
    int? max;
    final r = await pickTimetable(KiSource.pdf, pickers: _pdfOnly(PickedFile('jadual.pdf', _pdf()), seenMax: (m) => max = m));
    expect(r, isA<KiPicked>());
    final p = r! as KiPicked;
    expect(p.contentType, 'application/pdf');
    expect(p.isPdf, isTrue);
    expect(p.width, 0);
    expect(p.name, 'jadual.pdf');
    expect(max, 10 * 1024 * 1024);
  });

  test('pickTimetable pdf refuses a file that does not start with %PDF-', () async {
    final r = await pickTimetable(KiSource.pdf, pickers: _pdfOnly(PickedFile('jadual.pdf', Uint8List.fromList(List.filled(2000, 65)))));
    expect(r, isA<KiPickRefused>().having((e) => e.reason, 'reason', 'wrong_type'));
  });

  test('pickTimetable pdf accepts the signature a little way in, not beyond 1024 bytes', () async {
    final inside = Uint8List.fromList([...List.filled(500, 0), ..._pdf()]);
    expect(await pickTimetable(KiSource.pdf, pickers: _pdfOnly(PickedFile('a.pdf', inside))), isA<KiPicked>());
    final beyond = Uint8List.fromList([...List.filled(1100, 0), ..._pdf()]);
    expect(await pickTimetable(KiSource.pdf, pickers: _pdfOnly(PickedFile('a.pdf', beyond))), isA<KiPickRefused>());
  });

  test('pickTimetable refuses 10 MB plus one byte without reading on', () async {
    final r = await pickTimetable(KiSource.pdf, pickers: _pdfOnly(PickedFile.tooBig('besar.pdf')));
    expect(r, isA<KiPickRefused>().having((e) => e.reason, 'reason', 'too_big').having((e) => e.maxBytes, 'max', 10 * 1024 * 1024));
    // even when a picker hands over the bytes, the size is checked first
    final big = Uint8List(10 * 1024 * 1024 + 1)..setRange(0, 5, [0x25, 0x50, 0x44, 0x46, 0x2D]);
    final r2 = await pickTimetable(KiSource.pdf, pickers: _pdfOnly(PickedFile('besar.pdf', big)));
    expect(r2, isA<KiPickRefused>().having((e) => e.reason, 'reason', 'too_big'));
  });

  test('pickTimetable returns null when the person backs out', () async {
    expect(await pickTimetable(KiSource.pdf, pickers: _pdfOnly(null)), isNull);
    expect(await pickTimetable(KiSource.gallery, pickers: _imageOnly(null)), isNull);
  });

  test('the pdf goes through the document picker with the pdf type and the 10 MB cap', () async {
    android.debugAndroid = true;
    MethodCall? seen;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(android.channel, (c) async {
      seen = c;
      return {'name': 'jadual.pdf', 'bytes': _pdf()};
    });
    final r = await pickTimetable(KiSource.pdf);
    expect(r, isA<KiPicked>());
    expect(seen!.method, 'pick');
    final args = seen!.arguments as Map;
    expect(args['mimeTypes'], ['application/pdf']);
    expect(args['maxBytes'], 10 * 1024 * 1024);
  });

  test('a picture from the camera is made upright and small, and named .jpg', () async {
    KiSource? src;
    final r = await pickTimetable(KiSource.camera, pickers: _imageOnly(PickedFile('IMG_1.JPG', _jpeg(300, 200)), seen: (s) => src = s));
    expect(src, KiSource.camera);
    final p = r! as KiPicked;
    expect(p.contentType, 'image/jpeg');
    expect(p.name, 'IMG_1.jpg');
    expect(p.width, 300);
    expect(p.height, 200);
  });

  test('a file that is not a picture is wrong_type, a broken picture is unreadable', () async {
    final text = await pickTimetable(KiSource.gallery, pickers: _imageOnly(PickedFile('a.jpg', Uint8List.fromList('hello world, this is text'.codeUnits))));
    expect(text, isA<KiPickRefused>().having((e) => e.reason, 'reason', 'wrong_type'));
    final broken = Uint8List.fromList([0xFF, 0xD8, 0xFF, 0xE0, 0, 16, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    final r = await pickTimetable(KiSource.gallery, pickers: _imageOnly(PickedFile('a.jpg', broken)));
    expect(r, isA<KiPickRefused>().having((e) => e.reason, 'reason', 'unreadable'));
    final empty = await pickTimetable(KiSource.gallery, pickers: _imageOnly(PickedFile('a.jpg', Uint8List(0))));
    expect(empty, isA<KiPickRefused>().having((e) => e.reason, 'reason', 'unreadable'));
  });

  test('a picture over the raw cap is too_big and says the picture limit', () async {
    final r = await pickTimetable(KiSource.gallery, pickers: _imageOnly(PickedFile.tooBig('foto.jpg')));
    expect(r, isA<KiPickRefused>().having((e) => e.reason, 'reason', 'too_big').having((e) => e.maxBytes, 'max', 8 * 1024 * 1024));
  });

  test('the sources offered always include the gallery', () {
    expect(kiAvailableSources(), contains(KiSource.gallery));
  });
}
