// A real file pick for the prayer data: a CSV or an Excel sheet.
// Web uses an `<input type=file>`, Android the system
// document picker through the `FilePickChannel`; elsewhere
// [filePickSupported] is false and the CSV paste box stays the only way.
// The file is read into memory only up to `maxBytes`; a bigger one comes
// back as [PickedFile.tooBig] with no bytes.

import 'dart:typed_data';

import 'file_pick_stub.dart'
    if (dart.library.js_interop) 'file_pick_web.dart'
    if (dart.library.io) 'file_pick_android.dart'
    as platform;

/// Largest file accepted by default (a year of days is far below this).
const int pickMaxBytes = 2 * 1024 * 1024;

/// What the pick gave back. [tooBig] means the file was over the cap and
/// [bytes] is empty.
class PickedFile {
  PickedFile(this.name, this.bytes) : tooBig = false, wrongType = false;
  PickedFile.tooBig(this.name) : bytes = Uint8List(0), tooBig = true, wrongType = false;
  PickedFile.wrongType(this.name) : bytes = Uint8List(0), tooBig = false, wrongType = true;

  final String name;
  final Uint8List bytes;
  final bool tooBig;

  /// The name did not end with what the caller required.
  final bool wrongType;
}

bool get filePickSupported => platform.supported;

/// [extensions] are lower-case without the dot (`csv`, `xlsx`, `zip`).
/// Null when the person backs out or the platform has no pick. With
/// [mustEndWith] (`.maxtheme`) a file of another name comes back as
/// [PickedFile.wrongType] with no bytes (the file is not read).
Future<PickedFile?> pickFile({
  required List<String> extensions,
  required int maxBytes,
  String? mustEndWith,
}) => platform.pick(extensions, maxBytes, mustEndWith);

/// The MIME types a document picker should offer for [extensions].
List<String> mimeTypesFor(List<String> extensions) {
  const known = {
    'csv': ['text/csv', 'text/comma-separated-values'],
    'xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    // The lecture timetable: a PDF or a picture.
    'pdf': ['application/pdf'],
    'jpg': ['image/jpeg'],
    'jpeg': ['image/jpeg'],
    'png': ['image/png'],
    'webp': ['image/webp'],
    // A theme file has no registered type: providers call it a zip or a plain binary.
    'maxtheme': ['application/octet-stream', 'application/vnd.maxcom.theme+zip', 'application/zip', 'application/x-zip-compressed'],
  };
  final out = <String>[];
  for (final e in extensions) {
    for (final m in known[e.toLowerCase()] ?? const <String>[]) {
      if (!out.contains(m)) out.add(m);
    }
  }
  return out;
}
