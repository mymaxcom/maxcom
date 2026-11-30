// Choosing the timetable: a photo from the camera, a picture from the gallery, or a PDF. Camera and gallery go through
// `image_picker` (Android, iOS, web; Windows has the gallery only), the PDF through the document picker of the prayer
// import (`pickFile`: Android and web). A picture always goes through `preparePicture`. A PDF must start with `%PDF-`
// within its first 1024 bytes. Nothing here talks to the cloud.

import 'dart:typed_data';

import 'package:flutter/foundation.dart' show defaultTargetPlatform, kIsWeb, TargetPlatform;
import 'package:flutter/services.dart' show PlatformException;
import 'package:image_picker/image_picker.dart' show ImagePicker, ImageSource, XFile;

import '../prayer/file_pick.dart';
import 'picked.dart';
import 'picture_prep.dart';

export 'picked.dart';

enum KiSource { camera, gallery, pdf }

/// A PDF is taken up to this size (the cloud refuses more).
const int kiPdfMaxBytes = 10 * 1024 * 1024;

/// A picture from the camera or gallery is read up to this size before it is made smaller; the upload itself is at
/// most [kiPictureMaxBytes].
const int kiPictureRawMaxBytes = 25 * 1024 * 1024;

typedef KiImagePick = Future<PickedFile?> Function(KiSource source);
typedef KiPdfPick = Future<PickedFile?> Function(int maxBytes);

/// The two pickers, replaceable in tests.
class KiPickers {
  const KiPickers({this.image = _pickImage, this.pdf = _pickPdf});

  final KiImagePick image;
  final KiPdfPick pdf;
}

Future<PickedFile?> _pickImage(KiSource source) async {
  final XFile? x;
  try {
    x = await ImagePicker().pickImage(
      source: source == KiSource.camera ? ImageSource.camera : ImageSource.gallery,
      maxWidth: kiPictureMaxSide.toDouble(),
      maxHeight: kiPictureMaxSide.toDouble(),
      imageQuality: 88,
      requestFullMetadata: false,
    );
  } on PlatformException {
    return null; // no camera, or the permission was refused: the same as backing out
  }
  if (x == null) return null;
  if (await x.length() > kiPictureRawMaxBytes) return PickedFile.tooBig(x.name);
  return PickedFile(x.name, await x.readAsBytes());
}

Future<PickedFile?> _pickPdf(int maxBytes) => pickFile(extensions: const ['pdf'], maxBytes: maxBytes);

/// The sources this platform can offer: the camera where `image_picker` has one, the PDF where a document picker
/// exists (Android and web).
Set<KiSource> kiAvailableSources() {
  final out = <KiSource>{KiSource.gallery};
  if (kIsWeb) {
    out.add(KiSource.camera);
  } else {
    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
      case TargetPlatform.iOS:
        out.add(KiSource.camera);
      case TargetPlatform.windows:
      case TargetPlatform.linux:
      case TargetPlatform.macOS:
      case TargetPlatform.fuchsia:
        break;
    }
  }
  if (filePickSupported) out.add(KiSource.pdf);
  return out;
}

/// A [KiPicked], a [KiPickRefused], or null when the person backed out (or this platform cannot pick).
Future<Object?> pickTimetable(KiSource source, {KiPickers pickers = const KiPickers()}) async {
  if (source == KiSource.pdf) return _pdf(await pickers.pdf(kiPdfMaxBytes));
  return _picture(await pickers.image(source));
}

Object? _pdf(PickedFile? f) {
  if (f == null) return null;
  if (f.tooBig) {
    return KiPickRefused('too_big', maxBytes: kiPdfMaxBytes, name: f.name, bytes: f.bytes.length, isPdf: true);
  }
  if (f.wrongType) return KiPickRefused('wrong_type', name: f.name, bytes: f.bytes.length, isPdf: true);
  if (f.bytes.length > kiPdfMaxBytes) {
    return KiPickRefused('too_big', maxBytes: kiPdfMaxBytes, name: f.name, bytes: f.bytes.length, isPdf: true);
  }
  if (!_startsWithPdf(f.bytes)) return KiPickRefused('wrong_type', name: f.name, bytes: f.bytes.length, isPdf: true);
  return KiPicked(name: f.name, bytes: f.bytes, contentType: 'application/pdf', width: 0, height: 0);
}

Future<Object?> _picture(PickedFile? f) async {
  if (f == null) return null;
  if (f.tooBig) return KiPickRefused('too_big', maxBytes: kiPictureMaxBytes, name: f.name, bytes: f.bytes.length);
  if (f.wrongType) return KiPickRefused('wrong_type', name: f.name, bytes: f.bytes.length);
  if (f.bytes.isEmpty) return KiPickRefused('unreadable', name: f.name, bytes: f.bytes.length);
  if (!_isPicture(f.bytes)) return KiPickRefused('wrong_type', name: f.name, bytes: f.bytes.length);
  final out = await preparePicture(f.bytes, f.name);
  if (out == null) return KiPickRefused('unreadable', name: f.name, bytes: f.bytes.length);
  if (out.bytes.length > kiPictureMaxBytes) {
    return KiPickRefused('too_big', maxBytes: kiPictureMaxBytes, name: f.name, bytes: f.bytes.length);
  }
  return out;
}

bool _startsWithPdf(Uint8List b) {
  final end = b.length < 1024 ? b.length : 1024;
  const sig = [0x25, 0x50, 0x44, 0x46, 0x2D]; // %PDF-
  for (var i = 0; i + sig.length <= end; i++) {
    var hit = true;
    for (var j = 0; j < sig.length; j++) {
      if (b[i + j] != sig[j]) {
        hit = false;
        break;
      }
    }
    if (hit) return true;
  }
  return false;
}

/// JPEG, PNG or WebP by the first bytes (the name and the type the picker reports are not trusted).
bool _isPicture(Uint8List b) {
  if (b.length < 12) return false;
  final jpeg = b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF;
  final png = b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47;
  final webp =
      b[0] == 0x52 &&
      b[1] == 0x49 &&
      b[2] == 0x46 &&
      b[3] == 0x46 &&
      b[8] == 0x57 &&
      b[9] == 0x45 &&
      b[10] == 0x42 &&
      b[11] == 0x50;
  return jpeg || png || webp;
}
