// The seal of a camera address sent to the box through the cloud ("Kamera luaran" set from anywhere).
//
// The twin of `apps/box-server/src/sync/cameraRelayCrypto.ts`: ECIES on the box's own P-256 key. A fresh
// ephemeral key per message, ECDH, HKDF-SHA256 into an AES-256-GCM key. The cloud keeps the sealed text and
// cannot open it. The associated text binds the value to one box and one number. Inside the seal the change is signed
// with this phone's device key ([signedRelayPlaintext]), so the box knows a phone of its surau wrote it.
//
// Wire form `e1.<ephemeral point, 65 bytes>.<iv, 12>.<ciphertext>.<tag, 16>`, each part base64url.
// [open] is here for the tests (a fixed vector from the box keeps the two sides honest); the phone only seals.

import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';

import 'package:pointycastle/export.dart';

import '../box/device_key.dart' show DeviceKey, b64url, fixed32, unB64url;

final ECDomainParameters _p256 = ECDomainParameters('prime256v1');

const String _info = 'maxcom-camera-relay-v1';

/// The text the seal is bound to: this box, this number.
String cameraRelayAad(String boxId, int seq) => '$_info|$boxId|$seq';

SecureRandom _secureRandom() {
  final rnd = Random.secure();
  final seed = Uint8List.fromList(List.generate(32, (_) => rnd.nextInt(256)));
  return FortunaRandom()..seed(KeyParameter(seed));
}

BigInt _toBigInt(Uint8List b) {
  var v = BigInt.zero;
  for (final x in b) {
    v = (v << 8) | BigInt.from(x);
  }
  return v;
}

ECPublicKey _publicOf(String x, String y) {
  final xb = unB64url(x);
  final yb = unB64url(y);
  if (xb.length != 32 || yb.length != 32) {
    throw const FormatException('kunci kotak tidak sah'); // lang-ok: diagnostic exception text, not shown
  }
  final q = _p256.curve.createPoint(_toBigInt(xb), _toBigInt(yb));
  return ECPublicKey(q, _p256);
}

Uint8List _derive(BigInt shared, String aad) {
  final kdf = HKDFKeyDerivator(SHA256Digest())
    ..init(
      HkdfParameters(
        fixed32(shared),
        32,
        Uint8List(0),
        Uint8List.fromList(utf8.encode('$_info\n$aad')),
      ),
    );
  final out = Uint8List(32);
  kdf.deriveKey(null, 0, out, 0);
  return out;
}

Uint8List _gcm(bool encrypt, Uint8List key, Uint8List iv, String aad, Uint8List input) {
  final c = GCMBlockCipher(AESEngine())
    ..init(
      encrypt,
      AEADParameters(KeyParameter(key), 128, iv, Uint8List.fromList(utf8.encode(aad))),
    );
  return c.process(input);
}

/// Seals [plaintext] (JSON text) to the box's public key [boxPublicJwk] (`x`, `y` of a P-256 JWK).
/// [random] is for tests only.
String sealCameraRelay({
  required Map<String, dynamic> boxPublicJwk,
  required String plaintext,
  required String aad,
  SecureRandom? random,
}) {
  final x = boxPublicJwk['x'];
  final y = boxPublicJwk['y'];
  if (boxPublicJwk['kty'] != 'EC' || boxPublicJwk['crv'] != 'P-256' || x is! String || y is! String) {
    throw const FormatException('kunci kotak tidak sah'); // lang-ok: diagnostic exception text, not shown
  }
  final rng = random ?? _secureRandom();
  final gen = ECKeyGenerator()..init(ParametersWithRandom(ECKeyGeneratorParameters(_p256), rng));
  final eph = gen.generateKeyPair();
  final ephPriv = eph.privateKey;
  final ephPub = eph.publicKey;
  final agreement = ECDHBasicAgreement()..init(ephPriv);
  final shared = agreement.calculateAgreement(_publicOf(x, y));
  final iv = Uint8List.fromList(List.generate(12, (_) => rng.nextUint8()));
  final both = _gcm(true, _derive(shared, aad), iv, aad, Uint8List.fromList(utf8.encode(plaintext)));
  final ct = Uint8List.sublistView(both, 0, both.length - 16);
  final tag = Uint8List.sublistView(both, both.length - 16);
  return ['e1', b64url(Uint8List.fromList(ephPub.Q!.getEncoded(false))), b64url(iv), b64url(Uint8List.fromList(ct)), b64url(Uint8List.fromList(tag))].join('.');
}

/// The longest ciphertext part (base64url characters) the cloud relays: box `cameraRelayCrypto.ts` `RELAY_CIPHER_MAX`,
/// 3600 bytes of plaintext. The largest change the forms can legally make, signed, fits with room.
const int relayCiphertextMax = 4800;

/// Throws a [FormatException] when [sealed] is longer than the cloud relays, so nothing leaves the phone.
String _withinCap(String sealed) {
  final parts = sealed.split('.');
  if (parts.length != 5 || parts[3].length > relayCiphertextMax) {
    throw const FormatException('too long'); // lang-ok: diagnostic exception text, not shown
  }
  return sealed;
}

/// The start of the bytes this phone signs for a relayed change (box `relaySignature.ts`). The device key signs
/// nothing else that starts this way (`surau-unlock\n`, `surau-op\n`, `maxcom-link-move\n`, `maxcom-wake-dev\n`).
const String relaySigPrefix = 'maxcom-relay-sig-v1';

/// What a relayed change says it is: a saved video source or the saved camera ("Kamera luaran").
enum RelayKind { source, camera }

/// The phone that signs a relayed change: its enrolled device id and its device key. The box applies a change only
/// when this phone is enrolled in the surau, not removed, and its person may change live settings: the cloud holds
/// the box's public key and could otherwise seal a change itself.
class RelaySigner {
  const RelaySigner({required this.deviceId, required this.key});

  final String deviceId;
  final DeviceKey key;
}

/// RFC 7638 thumbprint of the box key a change is sealed to: SHA-256 of `{"crv","kty","x","y"}` in that order,
/// base64url. Signed into the body (`boxKey`), so the box refuses a change sealed to any key but its current one (a key
/// the cloud swapped in, or the key of an earlier link). Box twin: `relaySignature.ts` `jwkThumbprint`.
String relayKeyThumbprint(Map<String, dynamic> boxPublicJwk) {
  final canonical = jsonEncode({'crv': boxPublicJwk['crv'], 'kty': boxPublicJwk['kty'], 'x': boxPublicJwk['x'], 'y': boxPublicJwk['y']});
  return b64url(SHA256Digest().process(Uint8List.fromList(utf8.encode(canonical))));
}

/// UTF-8 of `maxcom-relay-sig-v1|<kind>|<body>`: the exact bytes that are signed.
Uint8List relaySigMessage(RelayKind kind, String body) => Uint8List.fromList(utf8.encode('$relaySigPrefix|${kind.name}|$body'));

/// The plaintext that is sealed: `{"v":2,"body":"<json text>","sig":"<base64url r||s>"}`, where body is [change] with
/// the signer's device id and the signature covers [relaySigMessage] of that very text.
Future<String> signedRelayPlaintext({
  required RelaySigner signer,
  required RelayKind kind,
  required Map<String, Object?> change,
}) async {
  final body = jsonEncode({...change, 'deviceId': signer.deviceId});
  final sig = await signer.key.sign(relaySigMessage(kind, body));
  if (sig.length != 64) throw const FormatException('signature'); // lang-ok: diagnostic exception text, not shown
  return jsonEncode({'v': 2, 'body': body, 'sig': b64url(sig)});
}

/// Seals ONE saved source change `{ seq, boxId, op, source, boxKey }`, signed by [signer], to the box (`op` is `put` or
/// `delete`; a delete holds only `{ id }`). Same seal and same associated text as the camera. The cap is checked here,
/// before anything is sent: a text over it throws a [FormatException] and nothing leaves the phone.
Future<String> sealSourceRelay({
  required Map<String, dynamic> boxPublicJwk,
  required String boxId,
  required int seq,
  required String op,
  required Map<String, Object?> source,
  required RelaySigner signer,
  SecureRandom? random,
}) async {
  final sealed = sealCameraRelay(
    boxPublicJwk: boxPublicJwk,
    plaintext: await signedRelayPlaintext(
      signer: signer,
      kind: RelayKind.source,
      change: {'seq': seq, 'boxId': boxId, 'op': op, 'source': source, 'boxKey': relayKeyThumbprint(boxPublicJwk)},
    ),
    aad: cameraRelayAad(boxId, seq),
    random: random,
  );
  return _withinCap(sealed);
}

/// Seals ONE camera change `{ seq, boxId, op, ..., boxKey }`, signed by [signer], to the box: [fields] starts with `op` (`put`
/// with the address and login, or `delete`, a clear, with nothing else). The cap is checked before anything is sent.
Future<String> sealCameraChange({
  required Map<String, dynamic> boxPublicJwk,
  required String boxId,
  required int seq,
  required Map<String, Object?> fields,
  required RelaySigner signer,
  SecureRandom? random,
}) async {
  final sealed = sealCameraRelay(
    boxPublicJwk: boxPublicJwk,
    plaintext: await signedRelayPlaintext(
      signer: signer,
      kind: RelayKind.camera,
      change: {'seq': seq, 'boxId': boxId, ...fields, 'boxKey': relayKeyThumbprint(boxPublicJwk)},
    ),
    aad: cameraRelayAad(boxId, seq),
    random: random,
  );
  return _withinCap(sealed);
}

/// Opens a sealed value with the box's private JWK. Tests only: the phone never holds the box's key.
String openCameraRelay({
  required Map<String, dynamic> boxPrivateJwk,
  required String sealed,
  required String aad,
}) {
  final parts = sealed.split('.');
  if (parts.length != 5 || parts[0] != 'e1') throw const FormatException('format'); // lang-ok: diagnostic exception text, not shown
  final d = boxPrivateJwk['d'];
  if (d is! String) throw const FormatException('format'); // lang-ok: diagnostic exception text, not shown
  final point = unB64url(parts[1]);
  final q = _p256.curve.decodePoint(point);
  final shared = (ECDHBasicAgreement()..init(ECPrivateKey(_toBigInt(unB64url(d)), _p256))).calculateAgreement(ECPublicKey(q, _p256));
  final ct = unB64url(parts[3]);
  final tag = unB64url(parts[4]);
  final joined = Uint8List(ct.length + tag.length)
    ..setRange(0, ct.length, ct)
    ..setRange(ct.length, ct.length + tag.length, tag);
  return utf8.decode(_gcm(false, _derive(shared, aad), unB64url(parts[2]), aad, joined));
}
