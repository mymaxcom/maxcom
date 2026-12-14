// The SRT address rules (core `srtUrlError`): the phone says why an address is refused before it is sent.
// The host rules are the camera's (`cameraAddressReason`); on top of them an SRT address carries no login and no
// path, and its query may hold each of `streamid`, `passphrase`, `latency`, `pbkeylen` and `mode=caller` once.
// test/fixtures/vectors/source-url-vectors.json is read by this twin and by the box's own test, so the two cannot
// drift apart.

import '../../app/app_lang.dart';
import '../../l10n/generated/s.dart';
import '../labels_src.dart';
import 'camera_url.dart';

const String _scheme = 'srt://';

/// A private host that stands in for the real one when the query is checked with the camera's character rules.
const String _probeHost = '10.0.0.1';
const int _passphraseMin = 10;
const int _passphraseMax = 79;
const int _latencyMax = 60000;
const List<String> _keyLengths = ['16', '24', '32'];
const List<String> _queryKeys = ['streamid', 'passphrase', 'latency', 'pbkeylen', 'mode'];

final RegExp _control = RegExp(r'[\u0000-\u001f\u007f]');

bool _valueBad(String key, String raw) {
  if (key == 'mode') return raw != 'caller';
  if (key == 'latency') return !(RegExp(r'^[0-9]{1,5}$').hasMatch(raw) && int.parse(raw) <= _latencyMax);
  if (key == 'pbkeylen') return !_keyLengths.contains(raw);
  final String text;
  try {
    text = Uri.decodeComponent(raw);
  } on Object {
    return true;
  }
  if (_control.hasMatch(text) || RegExp(r'[&?%]').hasMatch(text)) return true;
  if (key == 'passphrase' && (text.length < _passphraseMin || text.length > _passphraseMax)) return true;
  return false;
}

/// Why [url] is refused as an SRT address the box pulls from, or null when it is acceptable. The reasons of the
/// camera's host rules keep their words (`not_ipv4`, `not_private`, `is_box`, `bad_port`, `bad_path`, `too_long`);
/// the others are `empty`, `not_srt`, `login`, `path` and `bad_query`.
String? srtAddressReason(String url, {List<String> boxIps = const []}) {
  if (url.isEmpty) return 'empty';
  if (url.length > cameraUrlMax) return 'too_long';
  if (!url.startsWith(_scheme)) return 'not_srt';
  final rest = url.substring(_scheme.length);
  final cut = rest.indexOf(RegExp(r'[/?#]'));
  final authority = cut == -1 ? rest : rest.substring(0, cut);
  final tail = cut == -1 ? '' : rest.substring(cut);

  if (authority.contains('@')) return 'login';
  if (!authority.contains(':')) return 'bad_port';
  final host = cameraAddressReason('rtsp://$authority', boxIps: boxIps);
  if (host != null) return host;
  if (tail.isEmpty) return null;

  if (!tail.startsWith('?')) return 'path';
  final chars = cameraAddressReason('rtsp://$_probeHost$tail');
  if (chars != null) return chars;

  final seen = <String>{};
  for (final pair in tail.substring(1).split('&')) {
    final eq = pair.indexOf('=');
    if (eq <= 0) return 'bad_query';
    final key = pair.substring(0, eq);
    final value = pair.substring(eq + 1);
    if (!_queryKeys.contains(key)) return 'bad_query';
    if (!seen.add(key)) return 'bad_query';
    if (value.isEmpty) return 'bad_query';
    if (_valueBad(key, value)) return 'bad_query';
  }
  return null;
}

/// The person's words for an SRT refusal. The camera's host reasons keep the camera's words.
String srtReasonText(S s, AppLang l, String reason) => switch (reason) {
  'empty' || 'not_srt' || 'login' || 'path' || 'bad_query' => srcSrtBad(l),
  _ => cameraReasonText(s, reason) ?? srcSrtBad(l),
};
