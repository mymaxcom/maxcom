// A timetable picture is made ready on the device before it is uploaded: decoded (JPEG, PNG or WebP), turned upright
// by its EXIF orientation, scaled down to 2000 px on the long side, and always written as a JPEG. A WebP therefore
// never leaves the device as a WebP, and the position data and other metadata of the original file are dropped.
// The decoding runs in a background isolate off the web, inline on the web (no isolates there).

import 'package:flutter/foundation.dart';
import 'package:image/image.dart' as img;

import 'picked.dart';

/// The longest side of an uploaded picture.
const int kiPictureMaxSide = 2000;

/// The JPEG quality tried in turn until the file fits [kiPictureMaxBytes].
const List<int> kiPictureQualities = [88, 75, 60];

/// A picture up to this size is taken by the cloud.
const int kiPictureMaxBytes = 8 * 1024 * 1024;

class _Job {
  const _Job(this.input, this.maxBytes);

  final Uint8List input;
  final int maxBytes;
}

class _Out {
  const _Out(this.bytes, this.width, this.height);

  final Uint8List bytes;
  final int width;
  final int height;
}

/// Decodes, turns upright, scales and encodes as JPEG quality 88 (lower only when the result would pass
/// [kiPictureMaxBytes]). Null when the bytes cannot be decoded as a picture. [name] only gives the new name its stem.
Future<KiPicked?> preparePicture(Uint8List bytes, String name, {int maxBytes = kiPictureMaxBytes}) async {
  final job = _Job(bytes, maxBytes);
  final _Out? out;
  try {
    out = kIsWeb ? _run(job) : await compute(_run, job);
  } on Object {
    return null;
  }
  if (out == null) return null;
  return KiPicked(
    name: _jpegName(name),
    bytes: out.bytes,
    contentType: 'image/jpeg',
    width: out.width,
    height: out.height,
  );
}

String _jpegName(String name) {
  var stem = name.split(RegExp(r'[\\/]')).last.trim();
  final dot = stem.lastIndexOf('.');
  if (dot > 0) stem = stem.substring(0, dot);
  if (stem.isEmpty) stem = 'jadual';
  return '$stem.jpg';
}

_Out? _run(_Job job) {
  img.Image? decoded;
  try {
    decoded = img.decodeImage(job.input);
  } on Object {
    decoded = null;
  }
  if (decoded == null || decoded.width == 0 || decoded.height == 0) return null;
  // A multi-frame file (animated WebP or PNG): the first frame is the picture.
  var im = decoded.numFrames > 1 ? decoded.frames.first : decoded;
  im = img.bakeOrientation(im);
  final longest = im.width > im.height ? im.width : im.height;
  if (longest > kiPictureMaxSide) {
    im = im.width >= im.height
        ? img.copyResize(im, width: kiPictureMaxSide, interpolation: img.Interpolation.average)
        : img.copyResize(im, height: kiPictureMaxSide, interpolation: img.Interpolation.average);
  }
  if (im.numChannels == 4 || im.hasAlpha) {
    // JPEG has no alpha: a transparent corner would turn black, so flatten on white.
    final flat = img.Image(width: im.width, height: im.height, numChannels: 3);
    img.fill(flat, color: img.ColorRgb8(255, 255, 255));
    img.compositeImage(flat, im);
    im = flat;
  }
  // The position data and every other tag of the original must not reach the cloud: write a bare picture.
  im.exif = img.ExifData();
  im.iccProfile = null;
  Uint8List? best;
  for (final q in kiPictureQualities) {
    best = Uint8List.fromList(img.encodeJpg(im, quality: q));
    if (best.length <= job.maxBytes) break;
  }
  return _Out(best!, im.width, im.height);
}
