// The SRT target in a Box answer is taken only when its parts cannot add to the address the phone builds.

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/box/wire.dart';

void main() {
  Map<String, dynamic> target({Object host = 'box.local', Object port = 8890, Object streamId = 'publish:surau-in:u1:abc123', Object passphrase = 'abcdef1234567890'}) =>
      {'host': host, 'port': port, 'streamId': streamId, 'passphrase': passphrase};

  LiveStartResult start(Map<String, dynamic> srt) => LiveStartResult.fromJson({
    'session': {'id': 's1'},
    'ingest': {
      'srt': srt,
      'picture': {'srt': srt},
    },
  });

  test('a target the Box sends is kept as it is', () {
    for (final host in ['box.local', 'maxcom-box', '10.0.0.2', 'fd00::2', '[fd00::2]']) {
      final r = start(target(host: host));
      expect(r.srt?.host, host);
      expect(r.pictureSrt?.host, host);
      expect(r.srt?.streamId, 'publish:surau-in:u1:abc123');
      expect(r.srt?.passphrase, 'abcdef1234567890');
      expect(r.srt?.port, 8890);
    }
  });

  test('a host, port, stream id or passphrase that could change the address is refused', () {
    final bad = [
      target(host: ''),
      target(host: 'box.local/x'),
      target(host: 'u@other.example'),
      target(host: 'box.local?mode=listener'),
      target(host: 'box local'),
      target(port: 0),
      target(port: 70000),
      target(streamId: 'publish:a&mode=listener'),
      target(streamId: 'a#b'),
      target(streamId: 'a b'),
      target(passphrase: 'x&latency=9'),
    ];
    for (final t in bad) {
      final r = start(t);
      expect(r.srt, isNull, reason: '$t');
      expect(r.pictureSrt, isNull, reason: '$t');
    }
  });
}
