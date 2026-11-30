// A timetable picture leaves the device as an upright JPEG of at most 2000 px, whatever it was.

import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:surau_app/features/kuliah_import/picture_prep.dart';

// A 1 x 1 lossy WebP.
final Uint8List _webp = base64Decode('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA');

Uint8List _jpeg(int w, int h, {int? orientation}) {
  final im = img.Image(width: w, height: h);
  img.fill(im, color: img.ColorRgb8(30, 120, 200));
  // A bright block in the top left corner shows which way up the result is.
  img.fillRect(im, x1: 0, y1: 0, x2: w ~/ 8, y2: h ~/ 8, color: img.ColorRgb8(250, 250, 40));
  if (orientation != null) im.exif.imageIfd.orientation = orientation;
  return Uint8List.fromList(img.encodeJpg(im, quality: 85));
}

void main() {
  test('preparePicture turns a WebP into a JPEG', () async {
    final out = await preparePicture(_webp, 'jadual Disember.webp');
    expect(out, isNotNull);
    expect(out!.contentType, 'image/jpeg');
    expect(out.name, 'jadual Disember.jpg');
    expect(out.bytes[0], 0xFF);
    expect(out.bytes[1], 0xD8);
    expect(out.width, 1);
    expect(out.height, 1);
    expect(out.isPdf, isFalse);
  });

  test('preparePicture scales 4000 px to 2000 px and applies orientation', () async {
    // 4000 x 2000 stored sideways: EXIF 6 means it shows 2000 wide and 4000 tall, so the long side is scaled to 2000.
    final out = await preparePicture(_jpeg(4000, 2000, orientation: 6), 'IMG_0001.JPG');
    expect(out, isNotNull);
    expect(out!.width, 1000);
    expect(out.height, 2000);
    final back = img.decodeJpg(out.bytes)!;
    expect(back.width, 1000);
    expect(back.height, 2000);
    expect(back.exif.imageIfd.orientation ?? 1, 1, reason: 'orientation is baked in');
    // The bright block was top left of the stored picture and is top right once turned upright.
    final p = back.getPixel(back.width - 20, 20);
    expect(p.r, greaterThan(200));
    expect(p.b, lessThan(120));
  });

  test('a picture already within 2000 px keeps its size', () async {
    final out = await preparePicture(_jpeg(1200, 800), 'a.jpeg');
    expect(out!.width, 1200);
    expect(out.height, 800);
    expect(out.name, 'a.jpg');
  });

  test('a transparent PNG is flattened on white', () async {
    final im = img.Image(width: 40, height: 40, numChannels: 4);
    img.fill(im, color: img.ColorRgba8(0, 0, 0, 0));
    final out = await preparePicture(Uint8List.fromList(img.encodePng(im)), 'logo.png');
    final back = img.decodeJpg(out!.bytes)!;
    final p = back.getPixel(20, 20);
    expect(p.r, greaterThan(240));
    expect(p.g, greaterThan(240));
    expect(p.b, greaterThan(240));
  });

  test('the metadata of the original (position data included) is dropped', () async {
    final im = img.Image(width: 64, height: 64);
    im.exif.imageIfd.make = 'Kamera Contoh';
    im.exif.imageIfd.orientation = 1;
    final src = Uint8List.fromList(img.encodeJpg(im, quality: 90));
    expect(img.decodeJpg(src)!.exif.isEmpty, isFalse, reason: 'the fixture carries metadata');
    final out = await preparePicture(src, 'x.jpg');
    expect(img.decodeJpg(out!.bytes)!.exif.isEmpty, isTrue);
  });

  test('bytes that are not a picture give null', () async {
    expect(await preparePicture(Uint8List.fromList(List.filled(64, 7)), 'x.jpg'), isNull);
    expect(await preparePicture(Uint8List(0), 'x.jpg'), isNull);
  });

  test('a name with a path keeps only its last part', () async {
    final out = await preparePicture(_jpeg(64, 64), r'C:\Users\x\jadual.PNG');
    expect(out!.name, 'jadual.jpg');
    final none = await preparePicture(_jpeg(64, 64), '');
    expect(none!.name, 'jadual.jpg');
  });
}
