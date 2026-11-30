// The calls of the timetable import. Every call goes to the cloud's client with the cloud's token (see
// cloud_door.dart), never to the box. A failure is a [KiError] with the cloud's reason code; `offline` and `waking`
// are made here.

import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import '../../box/box_client.dart';
import 'cloud_door.dart';
import 'models.dart';

const String _base = '/api/kuliah';

/// Tries at an upload the cloud answers `server_busy` to.
const int _uploadTries = 3;

/// The server's own words for its generic rate limit (a 429 with no reason of its own).
const Set<String> _genericLimit = {'error', 'rate_limited', 'too_many', 'too_many_requests'};

class KuliahImportRepository {
  KuliahImportRepository(
    this._cloud, {
    this.pollEvery = const Duration(seconds: 3),
    Future<void> Function(Duration)? delay,
    this.uploadTimeout = const Duration(minutes: 4),
  }) : _delay = delay ?? Future<void>.delayed;

  final KiCloud _cloud;

  /// How often [watch] asks while a job is queued or reading.
  final Duration pollEvery;
  final Future<void> Function(Duration) _delay;

  /// The whole upload, send and answer.
  final Duration uploadTimeout;

  BoxClient get _client => _cloud.client;
  String get _token => _cloud.token;

  /// What the cloud says about the feature for this surau: switch, limits, balance, and the open jobs.
  Future<KiState> state() async =>
      _read(() async => KiState.fromJson(await _client.getJson('$_base/import/state', token: _token)));

  /// Asks the cloud to start the reading service now, so it is ready when a file is chosen. Never throws: an older
  /// box or cloud (404), a busy or off feature (409, 503) and a lost connection are all ignored.
  Future<void> warm() async {
    try {
      await _client.postJson('$_base/import/warm', const <String, Object?>{}, token: _token);
    } on Object {
      // nothing is shown to the member about this call
    }
  }

  /// Sends the picture or PDF as the raw body; the name travels in the query, percent encoded. [onProgress] is told
  /// how many bytes have left the device.
  Future<KiJob> create(
    Uint8List bytes,
    String name,
    String contentType, {
    void Function(int sent, int total)? onProgress,
  }) async {
    final uri = _client.box.replace(path: '$_base/import/jobs', query: 'name=${Uri.encodeComponent(name)}');
    http.Response res;
    // `server_busy` (too many uploads in flight) is waited out: the same file again after the seconds the cloud
    // asked for, up to [_uploadTries] tries in all.
    for (var attempt = 1; ; attempt++) {
      final req = _UploadRequest(uri, bytes, onProgress)
        ..headers['authorization'] = 'Bearer $_token'
        ..headers['content-type'] = contentType;
      try {
        final streamed = await _client.client.send(req).timeout(uploadTimeout);
        res = await http.Response.fromStream(streamed).timeout(uploadTimeout);
      } on TimeoutException {
        throw const KiError.offline();
      } on Exception {
        throw const KiError.offline();
      }
      if (res.statusCode >= 400) {
        final e = _errorOf(res);
        if (e.code == 'server_busy' && attempt < _uploadTries) {
          await _delay(Duration(seconds: (e.retryAfterSec ?? 5).clamp(1, 30)));
          continue;
        }
        throw e;
      }
      break;
    }
    try {
      return KiJob.fromJson(_object(res.bodyBytes, 'job'));
    } on FormatException {
      throw const KiError(0, 'bad_answer');
    }
  }

  Future<KiJob> job(String id) async => _read(() async => _jobOf(await _client.getJson(_job(id), token: _token)));

  /// The job now and after every change, every [pollEvery] while it is queued or reading; ends with the first other
  /// status. A cloud that is waking is waited for (its retry-after), not reported.
  Stream<KiJob> watch(String id) async* {
    while (true) {
      final KiJob j;
      try {
        j = await job(id);
      } on KiError catch (e) {
        if (e.code == 'waking') {
          await _delay(Duration(seconds: (e.retryAfterSec ?? 5).clamp(1, 30)));
          continue;
        }
        rethrow;
      }
      yield j;
      if (!j.isWorking) return;
      await _delay(pollEvery);
    }
  }

  /// The bytes of page [n] (1 based, a [KiPage.index]) for `Image.memory`: an image tag cannot send the token on the web.
  Future<Uint8List> page(String jobId, int n) async =>
      _read(() => _client.getBytes('${_job(jobId)}/pages/$n', token: _token));

  Future<Uint8List> face(String jobId, int n) async =>
      _read(() => _client.getBytes('${_job(jobId)}/faces/$n', token: _token));

  Future<KiJob> retry(String id) async =>
      _read(() async => _jobOf(await _client.postJson('${_job(id)}/retry', const <String, Object?>{}, token: _token)));

  Future<KiJob> cancel(String id) async =>
      _read(() async => _jobOf(await _client.postJson('${_job(id)}/cancel', const <String, Object?>{}, token: _token)));

  Future<KiConfirmResult> confirm(String jobId, KiConfirm body) async => _read(
    () async => KiConfirmResult.fromJson(
      await _client.postJson('${_job(jobId)}/confirm', body.toJson(), token: _token, read: const Duration(seconds: 90)),
    ),
  );

  Future<List<KiRecord>> imports() async => _read(() async {
    final body = await _client.getJson('$_base/imports', token: _token);
    final list = body['imports'];
    if (list is! List) throw const FormatException('imports');
    return [for (final e in list) KiRecord.fromJson(e as Map<String, dynamic>)];
  });

  Future<KiUndoResult> undo(String importId) async => _read(
    () async => KiUndoResult.fromJson(
      await _client.postJson(
        '$_base/imports/${Uri.encodeComponent(importId)}/undo',
        const <String, Object?>{},
        token: _token,
        read: const Duration(seconds: 60),
      ),
    ),
  );

  // ---- internals ----

  String _job(String id) => '$_base/import/jobs/${Uri.encodeComponent(id)}';

  KiJob _jobOf(Map<String, dynamic> body) {
    final j = body['job'];
    if (j is! Map<String, dynamic>) throw const FormatException('job');
    return KiJob.fromJson(j);
  }

  Map<String, dynamic> _object(List<int> bytes, String key) {
    final v = jsonDecode(utf8.decode(bytes));
    if (v is Map<String, dynamic>) {
      final j = v[key];
      if (j is Map<String, dynamic>) return j;
    }
    throw const FormatException('answer');
  }

  /// Runs one call and turns every failure into a [KiError].
  Future<T> _read<T>(Future<T> Function() call) async {
    try {
      return await call();
    } on KiError {
      rethrow;
    } on BoxError catch (e) {
      throw _fromBox(e);
    } on BoxUnreachable {
      throw const KiError.offline();
    } on FormatException {
      throw const KiError(0, 'bad_answer');
    } on TypeError {
      throw const KiError(0, 'bad_answer');
    }
  }

  KiError _fromBox(BoxError e) {
    if (e.status == 503 && (e.code == 'waking' || (e.code == null && e.retryAfterSec != null))) {
      return KiError.waking(retryAfterSec: e.retryAfterSec);
    }
    if (e.status == 429 && (e.code == null || _genericLimit.contains(e.code))) {
      return KiError(429, 'too_many', retryAfterSec: e.retryAfterSec);
    }
    return KiError.fromBox(e);
  }

  KiError _errorOf(http.Response res) {
    var code = res.statusCode == 401 ? 'session_expired' : 'error';
    var detail = const <String, Object?>{};
    try {
      final body = jsonDecode(utf8.decode(res.bodyBytes));
      if (body is Map) {
        final c = body['code'];
        if (c is String && c.isNotEmpty && c.length <= 64) code = c;
        final d = body['detail'];
        if (d is Map) detail = Map<String, Object?>.from(d);
      }
    } on FormatException {
      // keep the plain code
    }
    final retry = int.tryParse(res.headers['retry-after'] ?? '');
    if (res.statusCode == 503 && (code == 'waking' || (code == 'error' && retry != null))) {
      return KiError.waking(retryAfterSec: retry);
    }
    if (res.statusCode == 429 && _genericLimit.contains(code)) return KiError(429, 'too_many', retryAfterSec: retry);
    return KiError(res.statusCode, code, detail: detail, retryAfterSec: retry);
  }
}

/// A POST whose body is sent in chunks as the transport asks for them, so [onProgress] follows what has left the
/// device and not how fast the bytes were queued.
class _UploadRequest extends http.BaseRequest {
  _UploadRequest(Uri url, this._bytes, this._onProgress) : super('POST', url) {
    contentLength = _bytes.length;
  }

  final Uint8List _bytes;
  final void Function(int sent, int total)? _onProgress;

  static const int _chunk = 64 * 1024;

  @override
  http.ByteStream finalize() {
    super.finalize();
    return http.ByteStream(_chunks());
  }

  Stream<List<int>> _chunks() async* {
    final total = _bytes.length;
    var sent = 0;
    if (total == 0) _onProgress?.call(0, 0);
    while (sent < total) {
      final end = sent + _chunk > total ? total : sent + _chunk;
      yield Uint8List.sublistView(_bytes, sent, end);
      sent = end;
      _onProgress?.call(sent, total);
    }
  }
}
