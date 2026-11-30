// On the surau network the box carries the import to its cloud: the door uses the box client and token, and never
// unlocks, asks a PIN or wakes the cloud from the app. The box's answers map to the door's states.

import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:surau_app/box/box_client.dart';
import 'package:surau_app/features/kuliah_import/cloud_door.dart';

final Uri _cloud = Uri.parse('https://api.example.test');
final Uri _lan = Uri.parse('https://192.0.2.10:8443');
const SessionUser _user = SessionUser(id: 'u1', name: 'Ustaz Kamal Ariffin', roles: ['media']);

SessionDto _viaBox() =>
    const SessionDto(token: 'box-token', expiresAt: '', user: _user).issuedBy(_lan, SessionDto.viaBox);
SessionDto _viaCloud() =>
    const SessionDto(token: 'main-cloud-token', expiresAt: '', user: _user).issuedBy(_cloud, SessionDto.viaCloud);
SessionDto _second() =>
    const SessionDto(token: 'second-cloud-token', expiresAt: '', user: _user).issuedBy(_cloud, SessionDto.viaCloud);

http.Response _j(int status, Map<String, Object?> body, {Map<String, String>? headers}) =>
    http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json', ...?headers});

class _Rig {
  _Rig(this.answer);

  http.Response Function(http.Request r) answer;
  final List<String> boxSeen = [];
  final List<String> cloudCalls = [];
  final List<Duration> waits = [];
  String token = 'box-token';
  bool boxUp = true;

  KuliahCloudDoor door({SessionDto? main, Duration cap = const Duration(seconds: 90), bool withBox = true, bool appLock = true}) {
    final client = BoxClient(
      _lan,
      MockClient((r) async {
        boxSeen.add('${r.method} ${r.url.path} ${r.headers['authorization']}');
        return answer(r);
      }),
    );
    return KuliahCloudDoor(
      session: () => main ?? _viaBox(),
      clientFor: (base) async {
        cloudCalls.add('clientFor');
        return BoxClient(base, MockClient((_) async => http.Response('{}', 200)));
      },
      linked: () async {
        cloudCalls.add('linked');
        return true;
      },
      appLockOn: () => appLock,
      pin: () => null,
      unlockCloud: (pin) async {
        cloudCalls.add('unlock');
        return _second();
      },
      wake: () async => cloudCalls.add('wake'),
      boxSession: withBox ? () => boxUp ? (client: client, token: token) : null : () => null,
      delay: (d) async => waits.add(d),
      wakeCap: cap,
    );
  }
}

void main() {
  test('box door: ready with the box client and token, nothing asked of the cloud', () async {
    final rig = _Rig((_) => _j(200, {'enabled': true}));
    final door = rig.door();
    expect(await door.open(), KiDoor.ready);
    expect(door.isOpen, isTrue);
    expect(door.token, 'box-token');
    expect(door.client.box.origin, _lan.origin);
    expect(rig.boxSeen, ['GET /api/kuliah/import/state Bearer box-token']);
    expect(rig.cloudCalls, isEmpty, reason: 'no linked check, unlock, PIN or signed wake from the app');
    expect(await door.open(), KiDoor.ready);
    expect(rig.boxSeen, hasLength(1));
  });

  test('box door: the quiet door never calls through the box (it could wake the cloud)', () async {
    final rig = _Rig((_) => _j(200, {}));
    final door = rig.door();
    expect(await door.openIfQuiet(), isNull);
    expect(rig.boxSeen, isEmpty);
    expect(rig.cloudCalls, isEmpty);
  });

  test('box door: cloud_not_linked gives notLinked', () async {
    final rig = _Rig(
      (_) => _j(409, {
        'code': 'cloud_not_linked',
        'errors': ['x'],
      }),
    );
    final door = rig.door();
    expect(await door.open(), KiDoor.notLinked);
    expect(door.isOpen, isFalse);
    expect(rig.cloudCalls, isEmpty);
  });

  test('box door: waking is waited for by its Retry-After, shown on the clock, then ready', () async {
    var n = 0;
    final rig = _Rig((_) => ++n <= 2 ? _j(503, {'code': 'waking'}, headers: {'retry-after': '4'}) : _j(200, {}));
    final door = rig.door();
    final clock = <int>[];
    final sub = door.wakingSeconds.listen(clock.add);
    expect(await door.open(), KiDoor.ready);
    await Future<void>.delayed(Duration.zero);
    await sub.cancel();
    expect(rig.waits, [const Duration(seconds: 4), const Duration(seconds: 4)]);
    expect(clock, [0, 4, 4, 8]);
    expect(rig.boxSeen, hasLength(3));
    expect(rig.cloudCalls, isEmpty);
  });

  test('box door: a cloud that does not wake within the cap is offline', () async {
    final rig = _Rig((_) => _j(503, {'code': 'waking'}, headers: {'retry-after': '10'}));
    final door = rig.door(cap: const Duration(seconds: 25));
    expect(await door.open(), KiDoor.offline);
    expect(rig.waits, hasLength(2));
    expect(door.isOpen, isFalse);
  });

  test('box door: 503 offline gives offline, and a box that cannot be reached too', () async {
    final rig = _Rig((_) => _j(503, {'code': 'offline'}));
    expect(await rig.door().open(), KiDoor.offline);
    final down = _Rig((_) => throw http.ClientException('away'));
    expect(await down.door().open(), KiDoor.offline);
  });

  test('box door: a refusal (forbidden, server_busy) leaves the door open for the screens to say it', () async {
    for (final r in [
      _j(403, {'code': 'forbidden'}),
      _j(503, {'code': 'server_busy'}, headers: {'retry-after': '3'}),
    ]) {
      final rig = _Rig((_) => r);
      final door = rig.door();
      expect(await door.open(), KiDoor.ready);
      expect(rig.cloudCalls, isEmpty);
    }
  });

  test('box door: the token is read fresh (a renewed session is used)', () async {
    final rig = _Rig((_) => _j(200, {}));
    final door = rig.door();
    await door.open();
    expect(door.token, 'box-token');
    rig.token = 'renewed';
    expect(door.token, 'renewed');
  });

  test('box door: with no box session a cloud session is used as before', () async {
    final rig = _Rig((_) => _j(200, {}));
    final door = rig.door(main: _viaCloud(), withBox: false);
    expect(await door.open(), KiDoor.ready);
    expect(door.token, 'main-cloud-token');
    expect(door.client.box.origin, _cloud.origin);
    expect(rig.boxSeen, isEmpty);
  });

  test('box door: an older box answering cloud_only (or a bare 404) falls back to the cloud path', () async {
    for (final r in [
      _j(409, {'code': 'cloud_only'}),
      _j(404, {}),
    ]) {
      final rig = _Rig((_) => r);
      final door = rig.door(appLock: false);
      expect(await door.open(), KiDoor.ready);
      expect(rig.cloudCalls, containsAllInOrder(['linked', 'wake', 'unlock', 'clientFor']));
      expect(door.token, 'second-cloud-token');
      expect(door.client.box.origin, _cloud.origin);
    }
  });

  test('box door: a box of this version (normal answers) stays on the box path', () async {
    final rig = _Rig((_) => _j(200, {'enabled': true}));
    final door = rig.door();
    expect(await door.open(), KiDoor.ready);
    expect(door.token, 'box-token');
    expect(rig.cloudCalls, isEmpty);
  });

  test('box door: opened on the box, the box session gone later says BoxUnreachable, never StateError', () async {
    final rig = _Rig((_) => _j(200, {}));
    final door = rig.door();
    await door.open();
    rig.boxUp = false;
    expect(() => door.client, throwsA(isA<BoxUnreachable>()));
    expect(() => door.token, throwsA(isA<BoxUnreachable>()));
    final never = _Rig((_) => _j(200, {})).door(main: _viaCloud(), withBox: false);
    expect(() => never.token, throwsA(isA<StateError>()));
  });
}
