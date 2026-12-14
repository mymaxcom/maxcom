// The saved-source calls of the box gateway (Task 11): paths, verbs, bodies, the masked answers, the box's refusals
// reaching the caller, the key that stays out of the model's text, and the sealed relay of one source per message
// with its cap checked before anything is sent.

import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:pointycastle/export.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/box/box_client.dart';
import 'package:surau_app/box/device_key.dart' show b64url;
import 'package:surau_app/box/device_key_software.dart';
import 'package:surau_app/features/labels_cam.dart' show cameraCloudRefused, cameraCloudUnsigned;
import 'package:surau_app/features/settings_widgets/video_sources/sources_controller.dart';
import 'package:surau_app/features/settings_widgets/video_sources/sources_list.dart' show srcInUseOrFailed;
import 'package:surau_app/features/shell/box_gateway.dart';
import 'package:surau_app/features/shell/live_camera_gateway.dart' show CameraRelayTarget;
import 'package:surau_app/features/shell/read_cache.dart';
import 'package:surau_app/features/shell/video_sources_gateway.dart';
import 'package:surau_app/sync/camera_relay_seal.dart';

import 'fakes.dart';

class _Reach implements ReachSink {
  BoxReach state = BoxReach.unknown;
  @override
  BoxReach get reach => state;
  @override
  void markUp(DateTime at) => state = state.up(at);
  @override
  void markDown(DateTime at) => state = state.failed(at);
}

const _rtsp = {
  'id': 'external',
  'name': 'Kamera Mimbar',
  'kind': 'ipCamera',
  'type': 'rtsp',
  'mode': 'pull',
  'enabled': true,
  'url': 'rtsp://siaran:••••••@10.168.1.50:554/utama',
  'username': 'siaran',
  'hasPassword': true,
  'slot': null,
  'state': 'ready',
  'lastTest': {'code': 'ok', 'ok': true, 'at': '2026-12-08T10:00:00.000Z', 'hasAudio': true, 'codecs': ['H264'], 'transport': 'tcp'},
  'control': {'enabled': true, 'protocol': 'http'},
};

const _laptop = {
  'id': 's1abc2def',
  'name': 'Laptop Slaid',
  'kind': 'laptop',
  'type': 'rtmp',
  'mode': 'push',
  'enabled': true,
  'url': '',
  'username': null,
  'hasPassword': false,
  'slot': 2,
  'state': 'waiting',
  'lastTest': null,
  'control': null,
  'secretNeeded': true,
};

({FakeBox box, BoxGateway gateway}) _rig(Future<dynamic> Function(String method, String path, Map<String, dynamic>? body) answer) {
  final box = FakeBox((r) async {
    final body = r.body.isEmpty ? null : jsonDecode(r.body) as Map<String, dynamic>;
    final out = await answer(r.method, r.url.path, body);
    if (out is Map) return jsonResponse(200, out);
    return out as http.Response;
  });
  final gateway = BoxGateway(
    client: box.client(Uri.parse('https://127.0.0.1:8443')),
    token: 'tok-1',
    cache: ReadCache(),
    reach: _Reach(),
    now: () => DateTime.utc(2026, 12, 8, 10),
    onSessionExpired: () {},
    relaySigner: _signer,
  );
  return (box: box, gateway: gateway);
}

/// This phone's device key (fixed): a relayed change is signed with it.
final _phone = SoftwareDeviceKey.random();
final _signer = RelaySigner(deviceId: 'dev-1', key: _phone);

/// Opens the sealed text and checks the phone's signature over exactly `maxcom-relay-sig-v1|<kind>|` + body; returns the body.
Future<Map<String, dynamic>> _signedBody(Map<String, dynamic> priv, String sealed, String boxId, int seq, {RelayKind kind = RelayKind.source, String deviceId = 'dev-1'}) async {
  final w = jsonDecode(openCameraRelay(boxPrivateJwk: priv, sealed: sealed, aad: cameraRelayAad(boxId, seq))) as Map<String, dynamic>;
  expect(w.keys.toSet(), {'v', 'body', 'sig'});
  expect(w['v'], 2);
  final body = w['body'] as String;
  final sig = base64Url.decode(base64Url.normalize(w['sig'] as String));
  expect(verifyP256(await _phone.publicJwk(), Uint8List.fromList(utf8.encode('maxcom-relay-sig-v1|${kind.name}|$body')), Uint8List.fromList(sig)), isTrue);
  final inner = jsonDecode(body) as Map<String, dynamic>;
  expect(inner['deviceId'], deviceId);
  // the box key it was sealed to, so the box refuses a re-seal to any other key
  expect(inner['boxKey'], relayKeyThumbprint(priv));
  return inner;
}

/// A box key pair for the seal: the public JWK the phone seals to, and the private one that opens it (tests only).
({Map<String, dynamic> pub, Map<String, dynamic> priv}) _boxKey() {
  final params = ECDomainParameters('prime256v1');
  final seed = List<int>.generate(32, (i) => i * 7 + 1);
  final rng = FortunaRandom()..seed(KeyParameter(Uint8List.fromList(seed)));
  final gen = ECKeyGenerator()..init(ParametersWithRandom(ECKeyGeneratorParameters(params), rng));
  final pair = gen.generateKeyPair();
  final pub = pair.publicKey;
  final priv = pair.privateKey;
  List<int> fix(BigInt v) {
    final out = List<int>.filled(32, 0);
    var x = v;
    for (var i = 31; i >= 0; i--) {
      out[i] = (x & BigInt.from(255)).toInt();
      x = x >> 8;
    }
    return out;
  }

  final pubJwk = {'kty': 'EC', 'crv': 'P-256', 'x': b64url(Uint8List.fromList(fix(pub.Q!.x!.toBigInteger()!))), 'y': b64url(Uint8List.fromList(fix(pub.Q!.y!.toBigInteger()!)))};
  return (pub: pubJwk, priv: {...pubJwk, 'd': b64url(Uint8List.fromList(fix(priv.d!)))});
}

void main() {
  test('listVideoSources reads the list, the maximum and the wrong-key warning', () async {
    final rig = _rig((m, p, b) async => {
      'sources': [_rtsp, _laptop],
      'max': 8,
      'warnings': ['ingest_wrong_key'],
    });
    final l = await rig.gateway.listVideoSources();
    expect(rig.box.seen.single.method, 'GET');
    expect(rig.box.seen.single.url.path, '/api/live/sources');
    expect(rig.box.seen.single.headers['authorization'], 'Bearer tok-1');
    expect(l.sources.map((s) => s.id), ['external', 's1abc2def']);
    expect(l.max, 8);
    expect(l.wrongKey, isTrue);
    expect(l.full, isFalse);
    final a = l.sources.first;
    expect(a.kind, VideoSourceKind.ipCamera);
    expect(a.url, contains('••••••'));
    expect(a.hasPassword, isTrue);
    expect(a.state, VideoSourceState.ready);
    expect(a.lastTest!.ok, isTrue);
    expect(a.controlEnabled, isTrue);
    final b = l.sources.last;
    expect(b.isPush, isTrue);
    expect(b.slot, 2);
    expect(b.state, VideoSourceState.waiting);
    expect(b.secretNeeded, isTrue);
  });

  test('a row of a kind this app does not know is left out, not a crash', () async {
    final rig = _rig((m, p, b) async => {
      'sources': [
        _rtsp,
        {..._rtsp, 'id': 'sxxxxxxxx', 'kind': 'ndiCamera'},
      ],
      'max': 8,
    });
    expect((await rig.gateway.listVideoSources()).sources.map((s) => s.id), ['external']);
  });

  test('eight sources fill the list', () async {
    final rig = _rig((m, p, b) async => {
      'sources': [for (var i = 0; i < 8; i++) {..._rtsp, 'id': 's0000000$i', 'name': 'K$i'}],
      'max': 8,
    });
    expect((await rig.gateway.listVideoSources()).full, isTrue);
  });

  test('createVideoSource posts the contract body and reads the masked answer', () async {
    final rig = _rig((m, p, b) async => _laptop);
    final s = await rig.gateway.createVideoSource(
      videoSourceBody(name: 'Laptop Slaid', kind: VideoSourceKind.laptop, type: 'rtmp'),
    );
    final r = rig.box.seen.single;
    expect(r.method, 'POST');
    expect(r.url.path, '/api/live/sources');
    expect(jsonDecode(r.body), {'name': 'Laptop Slaid', 'kind': 'laptop', 'type': 'rtmp'});
    expect(s.id, 's1abc2def');
  });

  test('updateVideoSource puts only what is given', () async {
    final rig = _rig((m, p, b) async => _rtsp);
    await rig.gateway.updateVideoSource('external', {'enabled': false});
    final r = rig.box.seen.single;
    expect(r.method, 'PUT');
    expect(r.url.path, '/api/live/sources/external');
    expect(jsonDecode(r.body), {'enabled': false});
  });

  test('deleteVideoSource and the refusal source_in_use reach the caller with their code', () async {
    final rig = _rig((m, p, b) async => jsonResponse(409, {'errors': ['x'], 'code': 'source_in_use'}));
    await expectLater(
      rig.gateway.deleteVideoSource('s1abc2def'),
      throwsA(isA<BoxError>().having((e) => e.code, 'code', 'source_in_use').having((e) => e.status, 'status', 409)),
    );
    expect(rig.box.seen.single.method, 'DELETE');
    expect(rig.box.seen.single.url.path, '/api/live/sources/s1abc2def');
  });

  test('testVideoSource posts to the source and reads the outcome', () async {
    final rig = _rig((m, p, b) async => {'code': 'ok', 'ok': true, 'at': 'x', 'hasAudio': false, 'codecs': ['H264'], 'transport': null});
    final out = await rig.gateway.testVideoSource('s1abc2def');
    expect(rig.box.seen.single.method, 'POST');
    expect(rig.box.seen.single.url.path, '/api/live/sources/s1abc2def/test');
    expect(out.ok, isTrue);
    expect(out.hasAudio, isFalse);
  });

  test('videoSourceIngest reads the address and key; the key is not in the text of the object', () async {
    final rig = _rig((m, p, b) async => {'type': 'rtmp', 'address': 'rtmp://10.168.1.10:1935', 'streamKey': 'surau-src-2?user=src2&pass=SECRETKEY123'});
    final i = await rig.gateway.videoSourceIngest('s1abc2def');
    expect(rig.box.seen.single.method, 'GET');
    expect(rig.box.seen.single.url.path, '/api/live/sources/s1abc2def/ingest');
    expect(i.streamKey, contains('SECRETKEY123'));
    expect(i.toString(), isNot(contains('SECRETKEY123')));
    expect(i.toString(), isNot(contains('192.168')));
  });

  test('an SRT ingest carries the stream id and the passphrase', () async {
    final rig = _rig((m, p, b) async => {'type': 'srt', 'address': 'srt://10.168.1.10:8890', 'streamId': 'publish:surau-src-1:src1:abc', 'passphrase': 'abcdefghijklmnop'});
    final i = await rig.gateway.videoSourceIngest('s1abc2def');
    expect(i.type, 'srt');
    expect(i.streamId, startsWith('publish:'));
    expect(i.passphrase, hasLength(16));
  });

  test('rotateVideoSourceKey posts to /key and answers the new values', () async {
    final rig = _rig((m, p, b) async => {'type': 'rtmp', 'address': 'rtmp://10.168.1.10:1935', 'streamKey': 'new'});
    final i = await rig.gateway.rotateVideoSourceKey('s1abc2def');
    expect(rig.box.seen.single.method, 'POST');
    expect(rig.box.seen.single.url.path, '/api/live/sources/s1abc2def/key');
    expect(i.streamKey, 'new');
  });

  test('setVideoSourceControl puts the opt-in on the source', () async {
    final rig = _rig((m, p, b) async => _rtsp);
    final s = await rig.gateway.setVideoSourceControl('external', enabled: true);
    expect(rig.box.seen.single.url.path, '/api/live/sources/external/control');
    expect(jsonDecode(rig.box.seen.single.body), {'enabled': true});
    expect(s.controlEnabled, isTrue);
  });

  test('build 2: a source is scanned and told power on its own routes', () async {
    final rig = _rig((m, p, b) async => p.endsWith('/scan') ? {'capability': {'protocol': 'onvif', 'actions': ['preset', 'reset'], 'presets': 3}} : {'sent': true, 'confirmed': true});
    final c = (await rig.gateway.scanVideoSource('external')).capability;
    expect(rig.box.seen.single.url.path, '/api/live/sources/external/control/scan');
    expect((c.protocol, c.presetCount), ('onvif', 3));
    await rig.gateway.controlVideoSource('external', power: false);
    expect(rig.box.seen.last.url.path, '/api/live/sources/external/control');
    expect(jsonDecode(rig.box.seen.last.body), {'action': 'power', 'on': false});
  });

  test('controlVideoSource sends the body of each action the box route reads', () async {
    final rig = _rig((m, p, b) async => {'sent': true, 'confirmed': true});
    final g = rig.gateway;
    await g.controlVideoSource('s1', exposure: -2.3);
    await g.controlVideoSource('s1', preset: 2);
    await g.controlVideoSource('s1', aiTracking: false);
    await g.controlVideoSource('s1', applyProfile: true);
    await g.controlVideoSource('s1', resetPosition: true);
    final bodies = [for (final r in rig.box.seen) jsonDecode(r.body)];
    expect(bodies, [
      {'action': 'exposure', 'ev': -2.3},
      {'action': 'preset', 'preset': 2},
      {'action': 'aiTracking', 'on': false},
      {'action': 'applyProfile'},
      {'action': 'resetPosition'},
    ]);
    expect({for (final r in rig.box.seen) r.url.path}, {'/api/live/sources/s1/control'});
  });

  test('build 2: a source power read is a GET of its power route; a word the app does not know is null', () async {
    final rig = _rig((m, p, b) async => {'power': p.contains('/external/') ? 'standby' : 'maybe'});
    expect(await rig.gateway.videoSourcePower('external'), 'standby');
    expect(rig.box.seen.last.method, 'GET');
    expect(rig.box.seen.last.url.path, '/api/live/sources/external/control/power');
  });

  test('the cloud list reads the relay target and the pending flag', () async {
    final k = _boxKey();
    final rig = _rig((m, p, b) async => {
      'sources': [_rtsp],
      'max': 8,
      'boxHasSources': true,
      'pending': true,
      'failure': {'code': 'in_use', 'sourceId': 'external'},
      'relay': {'boxId': 'box-1', 'key': k.pub, 'seq': 3},
    });
    final l = await rig.gateway.listVideoSources();
    expect(l.pending, isTrue);
    expect(l.failure, 'in_use');
    expect(l.relay!.boxId, 'box-1');
    expect(l.relay!.seq, 3);
  });

  group('sealSourceRelay', () {
    test('one source per message, bound to the box and the number, opened only with the box key', () async {
      final k = _boxKey();
      final sealed = await sealSourceRelay(
        boxPublicJwk: k.pub,
        boxId: 'box-1',
        seq: 4,
        op: 'put',
        source: {'id': 's1abc2def', 'name': 'Laptop Slaid', 'kind': 'laptop', 'type': 'rtmp'},
        signer: _signer,
      );
      expect(sealed, startsWith('e1.'));
      expect(sealed.split('.')[3].length, lessThanOrEqualTo(relayCiphertextMax));
      final plain = await _signedBody(k.priv, sealed, 'box-1', 4);
      expect(plain['seq'], 4);
      expect(plain['boxId'], 'box-1');
      expect(plain['op'], 'put');
      expect((plain['source'] as Map)['name'], 'Laptop Slaid');
      expect(() => openCameraRelay(boxPrivateJwk: k.priv, sealed: sealed, aad: cameraRelayAad('box-1', 5)), throwsA(anything));
    });

    test('the longest legal source fits: ASCII address of 400, name and login of characters escaped twice', () async {
      final k = _boxKey();
      const head = 'rtsp://10.168.1.20:65535/';
      for (final ch in ['"', r'\']) {
        final source = {
          'id': 's1a2b3c4d',
          'name': ch * 40,
          'kind': 'ipCamera',
          'type': 'rtsp',
          'url': head + 'a' * (400 - head.length),
          'username': ch * 128,
          'password': ch * 128,
          'enabled': true,
        };
        final sealed = await sealSourceRelay(boxPublicJwk: k.pub, boxId: 'aaaa000000000001', seq: 9007199254740991, op: 'put', source: source, signer: RelaySigner(deviceId: 'd' * 100, key: _phone));
        expect(sealed.split('.')[3].length, lessThanOrEqualTo(relayCiphertextMax));
        expect((await _signedBody(k.priv, sealed, 'aaaa000000000001', 9007199254740991, deviceId: 'd' * 100))['source'], source);
      }
    });

    test('a text over the cap is refused before anything is sent', () async {
      final k = _boxKey();
      await expectLater(
        sealSourceRelay(
          boxPublicJwk: k.pub,
          boxId: 'box-1',
          seq: 1,
          op: 'put',
          source: {'name': 'x', 'url': 'srt://10.168.1.60:9000?streamid=${'a' * 3700}'},
          signer: _signer,
        ),
        throwsFormatException,
      );
    });
  });

  group('saveVideoSourceViaCloud', () {
    test('a new source: POST /api/live/sources with only boxId, seq and the sealed text', () async {
      final k = _boxKey();
      final rig = _rig((m, p, b) async => {'sources': <Object>[], 'max': 8, 'pending': true});
      final relay = CameraRelayTarget(boxId: 'box-1', key: k.pub, seq: 1);
      final out = await rig.gateway.saveVideoSourceViaCloud(
        relay: relay,
        op: 'put',
        source: videoSourceBody(name: 'Laptop Slaid', kind: VideoSourceKind.laptop, type: 'rtmp'),
      );
      expect(out.pending, isTrue);
      final r = rig.box.seen.single;
      expect(r.method, 'POST');
      expect(r.url.path, '/api/live/sources');
      final body = jsonDecode(r.body) as Map<String, dynamic>;
      expect(body.keys.toSet(), {'boxId', 'seq', 'sealed'});
      expect(r.body, isNot(contains('Laptop Slaid')));
      final plain = await _signedBody(k.priv, body['sealed'] as String, 'box-1', 1);
      expect(plain['op'], 'put');
      expect((plain['source'] as Map)['kind'], 'laptop');
    });

    test('a change of a saved source goes to its own id; a delete is sealed and sent with a body', () async {
      final k = _boxKey();
      final rig = _rig((m, p, b) async => {'sources': [_rtsp], 'max': 8});
      final relay = CameraRelayTarget(boxId: 'box-1', key: k.pub, seq: 2);
      await rig.gateway.saveVideoSourceViaCloud(relay: relay, op: 'put', id: 's1abc2def', source: {'name': 'Dewan'});
      expect(rig.box.seen.first.method, 'PUT');
      expect(rig.box.seen.first.url.path, '/api/live/sources/s1abc2def');
      await rig.gateway.saveVideoSourceViaCloud(relay: relay, op: 'delete', id: 's1abc2def');
      final del = rig.box.seen.firstWhere((r) => r.method == 'DELETE');
      expect(del.url.path, '/api/live/sources/s1abc2def');
      final body = jsonDecode(del.body) as Map<String, dynamic>;
      expect(body.keys.toSet(), {'boxId', 'seq', 'sealed'});
      final plain = await _signedBody(k.priv, body['sealed'] as String, 'box-1', 2);
      expect(plain['op'], 'delete');
      expect(plain['source'], {'id': 's1abc2def'});
    });

    test('with no device key nothing is sent: the box would refuse an unsigned change', () async {
      final k = _boxKey();
      final rig = _rig((m, p, b) async => {'sources': <Object>[], 'max': 8});
      final bare = BoxGateway(
        client: rig.gateway.client,
        token: 'tok-1',
        cache: ReadCache(),
        reach: _Reach(),
        now: () => DateTime.utc(2026, 12, 8, 10),
        onSessionExpired: () {},
      );
      await expectLater(
        bare.saveVideoSourceViaCloud(relay: CameraRelayTarget(boxId: 'box-1', key: k.pub, seq: 1), op: 'put', source: {'name': 'Dewan'}),
        throwsA(isA<BoxError>().having((e) => e.code, 'code', 'unsigned')),
      );
      expect(rig.box.seen, isEmpty);
    });
  });

  test('a change the box refused as `unsigned` shows the neutral refusal text, in all three languages', () {
    final c = SourcesController(() => null, viaCloud: () => true);
    for (final l in AppLang.values) {
      expect(srcInUseOrFailed(l, 'unsigned'), cameraCloudUnsigned(l));
      expect(cameraCloudRefused(l, 'unsigned'), cameraCloudUnsigned(l));
      expect(cameraCloudUnsigned(l), contains('MAX Admin Client'));
      // the source save and delete show it too, for the box's refusal and for a phone with no device key
      c.lang = l;
      expect(c.errorWords(const BoxError(403, BoxError.genericMessage, code: 'unsigned')), cameraCloudUnsigned(l));
    }
    expect(cameraCloudUnsigned(AppLang.ms), contains('Pentadbir'));
    expect(cameraCloudUnsigned(AppLang.en), contains('admin'));
    expect(cameraCloudUnsigned(AppLang.ar), contains('المسؤول'));
    expect(cameraCloudUnsigned(AppLang.ms), isNot(cameraCloudUnsigned(AppLang.en)));
    expect(cameraCloudUnsigned(AppLang.ar), isNot(cameraCloudUnsigned(AppLang.en)));
  });
}
