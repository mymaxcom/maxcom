// What picking a timetable file gives back (see timetable_pick.dart).

import 'dart:typed_data';

/// A file ready to upload: a JPEG made by `preparePicture`, or a PDF whose first bytes were checked.
class KiPicked {
  const KiPicked({
    required this.name,
    required this.bytes,
    required this.contentType,
    required this.width,
    required this.height,
  });

  final String name;
  final Uint8List bytes;

  /// `image/jpeg` or `application/pdf`.
  final String contentType;

  /// The picture's size in pixels; 0 for a PDF.
  final int width;
  final int height;

  bool get isPdf => contentType == 'application/pdf';
}

/// A file the device refused before any upload (so it is not counted against the balance).
class KiPickRefused {
  const KiPickRefused(this.reason, {this.maxBytes, this.name = '', this.bytes = 0, this.isPdf = false});

  /// `too_big`, `wrong_type` or `unreadable`.
  final String reason;

  /// The limit that was passed, for `too_big`.
  final int? maxBytes;

  /// The file that was refused, so the refusal can show it (empty when the picker gave no name).
  final String name;

  /// Its size on the device (0 when not known) and whether it was picked as a PDF.
  final int bytes;
  final bool isPdf;
}
