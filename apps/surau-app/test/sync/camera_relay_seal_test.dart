import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/box/device_key.dart' show unB64url;
import 'package:surau_app/box/device_key_software.dart';
import 'package:surau_app/sync/camera_relay_seal.dart';

// Made by `apps/box-server` (cameraRelayCrypto.ts): the box's key pair and a value sealed to it.
const _box = {
  'kty': 'EC',
  'crv': 'P-256',
  'x': '_3cj-DakG4KtizzNP0ZmsiA6N2jVMtLgLYY9iZNxEUg',
  'y': 'RsoTz1uetxQljH94us22AGtsGHfpQERE_jECHeqtlN0',
  'd': 'Mgiv-LvGFamfSh93EKF5BuhllvQSDIO-GKY9TTdPZ98',
};
const _boxId = 'aaaa000000000001';
const _plain =
    '{"seq":7,"boxId":"aaaa000000000001","url":"rtsp://10.168.1.20:554/main","username":"viewer","password":"p@ss w0rd"}';
const _fromBox =
    'e1.BLJ3rGA1elNhBlg2_xGfgY4VzUN_SYBw14SSZz0tyFvd9I_XDhVu6UtjZQpJSKdE53PPPO4gtdgy0YGSdwYuqQ0.iYq35cS-7_Cq9hCF.Jw2adMgyDNmHZu4aWho6zoc-2pTTumKuNZswws59lz_ePjtxXddC5vf4jiElQzT2X62cbhQ-k34O9beXTsVm9n3kl67baCkXMkSTtXRsQZjL7Uhi-nQNhlOxFXY428iL_xApIWrrGzgTrlAfYyKIbD239bI.wX-vvZDKKExTDPrUEfFaSA';

void main() {
  test('opens a value the box side sealed (same ECDH, HKDF and AES-GCM)', () {
    expect(
      openCameraRelay(boxPrivateJwk: _box, sealed: _fromBox, aad: cameraRelayAad(_boxId, 7)),
      _plain,
    );
  });

  test('a value it seals opens with the box key, only under its own box and number', () {
    final sealed = sealCameraRelay(boxPublicJwk: _box, plaintext: _plain, aad: cameraRelayAad(_boxId, 7));
    expect(sealed.startsWith('e1.'), isTrue);
    expect(sealed.split('.').length, 5);
    expect(sealed.contains('viewer'), isFalse);
    expect(openCameraRelay(boxPrivateJwk: _box, sealed: sealed, aad: cameraRelayAad(_boxId, 7)), _plain);
    expect(() => openCameraRelay(boxPrivateJwk: _box, sealed: sealed, aad: cameraRelayAad(_boxId, 8)), throwsA(anything));
    expect(() => openCameraRelay(boxPrivateJwk: _box, sealed: sealed, aad: cameraRelayAad('bbbb000000000002', 7)), throwsA(anything));
  });

  test('two seals of the same text differ', () {
    final a = sealCameraRelay(boxPublicJwk: _box, plaintext: _plain, aad: 'x');
    final b = sealCameraRelay(boxPublicJwk: _box, plaintext: _plain, aad: 'x');
    expect(a, isNot(b));
  });

  test('a key that is not a P-256 public key is refused', () {
    expect(() => sealCameraRelay(boxPublicJwk: const {'kty': 'RSA'}, plaintext: 'x', aad: 'x'), throwsFormatException);
  });

  group('the change is signed by this phone (shared with box test/sourceRelaySigned.test.ts)', () {
    // A fixed device key, box key, bodies and signatures: the box checks the same ones.
    const dev = {
      'kty': 'EC',
      'crv': 'P-256',
      'x': 'XszHBqLyXNRoTpE3yRKSsblidbu6mMTDbvk1EZH6j8Q',
      'y': 'uRBGHlzCqKRHiVEAQ6jCU2OMjzawsAd_vjIfRpYO2ZA',
      'd': '8vsy3oTcYkGG_XCxkWzYYGGRwrW_0Eg--KZpKpO39ms',
    };
    final pub = {'kty': 'EC', 'crv': 'P-256', 'x': dev['x']!, 'y': dev['y']!};
    // RFC 7638 thumbprint of the fixed box key [_box]
    const thumb = '-jZr7TI6H2AIfJaMoeXv4ek_uBBrn6PkpvJHiLxA2sU';
    Map<String, Object?> changeOf(String name) => {
          'seq': 3,
          'boxId': 'aaaa000000000001',
          'op': 'put',
          'source': {'name': name, 'kind': 'ipCamera', 'type': 'rtsp', 'url': 'rtsp://10.168.1.20:554/main'},
          'boxKey': thumb,
        };
    String bodyOf(String name) =>
        '{"seq":3,"boxId":"aaaa000000000001","op":"put","source":{"name":"$name","kind":"ipCamera","type":"rtsp","url":"rtsp://10.168.1.20:554/main"},"boxKey":"$thumb","deviceId":"dev-vector-1"}';
    // (name, made by the box side, made here)
    const vectors = [
      ('Dewan', 'j4HznxNQu_OAgCcrzKdpj78Xgk34EfHE3YPYByeAZZT34VcwK6b0iZ2gP96lko4tf-cy8augalY_52d4yjqpWw', 'ls5yfj9uZRVuBLaXfje5bu3oW3sdltkdBkL7-imqkiQDFyD-kGjeKCXEQukVDkz7onU0nCrV6QsClBqgAG1Vsw'),
      ('كاميرا المنبر', 'sbesUll_SBHLD8Mmz71DDv9DFxWxzRS3fKHylolT196Izz4PJI0h4fVYnCn5GCU6TAPD0_cOKh8TE9crabJ33g', '0ota-74871gq-6FCzBcUqjPzeXVxr_npmbWs0NIG7_ybbb6bCs_edNr_H0Lep4fxS5oBJTbkyo1g4U9cyZnlZw'),
    ];
    final signer = RelaySigner(deviceId: 'dev-vector-1', key: SoftwareDeviceKey.fromJwk(dev));

    test('the box key thumbprint is RFC 7638 (SHA-256 of crv, kty, x, y), base64url', () {
      expect(relayKeyThumbprint(_box), thumb);
    });

    test('the signed bytes are the prefix, the kind and the body text (UTF-8, an Arabic name included)', () {
      expect(relaySigPrefix, 'maxcom-relay-sig-v1');
      for (final v in vectors) {
        final body = bodyOf(v.$1);
        expect(relaySigMessage(RelayKind.source, body), utf8.encode('maxcom-relay-sig-v1|source|$body'));
        expect(relaySigMessage(RelayKind.camera, body), utf8.encode('maxcom-relay-sig-v1|camera|$body'));
      }
    });

    test('the plaintext is v2: the body with the device id, and a signature over exactly prefix + body', () async {
      for (final v in vectors) {
        final body = bodyOf(v.$1);
        final plain = jsonDecode(await signedRelayPlaintext(signer: signer, kind: RelayKind.source, change: changeOf(v.$1))) as Map<String, dynamic>;
        expect(plain.keys.toList(), ['v', 'body', 'sig']);
        expect(plain['v'], 2);
        expect(plain['body'], body);
        final sig = unB64url(plain['sig'] as String);
        expect(sig, hasLength(64));
        expect(verifyP256(pub, relaySigMessage(RelayKind.source, body), sig), isTrue);
        expect(verifyP256(pub, relaySigMessage(RelayKind.camera, body), sig), isFalse);
      }
    });

    test('a signature made by the box side and one made here both verify over those bytes', () {
      for (final v in vectors) {
        for (final s in [v.$2, v.$3]) {
          expect(verifyP256(pub, relaySigMessage(RelayKind.source, bodyOf(v.$1)), unB64url(s)), isTrue);
          expect(verifyP256(pub, relaySigMessage(RelayKind.camera, bodyOf(v.$1)), unB64url(s)), isFalse);
        }
      }
    });

    test('a sealed source or camera change names the box key it was sealed to', () async {
      final sealed = await sealSourceRelay(boxPublicJwk: _box, boxId: _boxId, seq: 3, op: 'put', source: const {'name': 'Dewan'}, signer: signer);
      final plain = jsonDecode(openCameraRelay(boxPrivateJwk: _box, sealed: sealed, aad: cameraRelayAad(_boxId, 3))) as Map<String, dynamic>;
      expect(plain['v'], 2);
      final inner = jsonDecode(plain['body'] as String) as Map<String, dynamic>;
      expect(inner, {'seq': 3, 'boxId': _boxId, 'op': 'put', 'source': {'name': 'Dewan'}, 'boxKey': thumb, 'deviceId': 'dev-vector-1'});
      expect(verifyP256(pub, relaySigMessage(RelayKind.source, plain['body'] as String), unB64url(plain['sig'] as String)), isTrue);
      final cam = await sealCameraChange(boxPublicJwk: _box, boxId: _boxId, seq: 4, fields: const {'op': 'delete'}, signer: signer);
      final w = jsonDecode(openCameraRelay(boxPrivateJwk: _box, sealed: cam, aad: cameraRelayAad(_boxId, 4))) as Map<String, dynamic>;
      expect(jsonDecode(w['body'] as String), {'seq': 4, 'boxId': _boxId, 'op': 'delete', 'boxKey': thumb, 'deviceId': 'dev-vector-1'});
    });
  });
}
