// How the import gets a session at the MAXCOM cloud, on the surau Wi-Fi and away from it.

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:surau_app/box/box_client.dart';
import 'package:surau_app/box/locator.dart' show CloudWaking;
import 'package:surau_app/features/kuliah_import/cloud_door.dart';
import 'package:surau_app/features/unlock/unlock_flow.dart';

final Uri _cloud = Uri.parse('https://api.example.test');
final Uri _lan = Uri.parse('https://192.0.2.10:8443');
const SessionUser _user = SessionUser(id: 'u1', name: 'Ustaz Kamal Ariffin', roles: ['media']);

SessionDto _viaBox() => const SessionDto(token: 'box-token', expiresAt: '', user: _user).issuedBy(_lan, SessionDto.viaBox);
SessionDto _viaCloud() => const SessionDto(token: 'main-cloud-token', expiresAt: '', user: _user).issuedBy(_cloud, SessionDto.viaCloud);
SessionDto _second() => const SessionDto(token: 'second-cloud-token', expiresAt: '', user: _user).issuedBy(_cloud, SessionDto.viaCloud);

class _Rig {
  _Rig({
    this.main,
    this.isLinked = true,
    this.lock = false,
    this.memory,
    this.unlock,
  });

  SessionDto? main;
  bool? isLinked;
  bool lock;
  String? memory;
  Future<SessionDto> Function(String? pin)? unlock;

  final List<String> calls = [];
  final List<Duration> waits = [];
  final List<Uri> clientsFor = [];
  final List<String?> pinsSeen = [];

  KuliahCloudDoor door({Duration cap = const Duration(seconds: 90)}) => KuliahCloudDoor(
    session: () => main,
    clientFor: (base) async {
      clientsFor.add(base);
      return BoxClient(base, MockClient((_) async => http.Response('{}', 200)));
    },
    linked: () async {
      calls.add('linked');
      return isLinked;
    },
    appLockOn: () => lock,
    pin: () => memory,
    unlockCloud: (pin) async {
      calls.add('unlock');
      pinsSeen.add(pin);
      return (unlock ?? (_) async => _second())(pin);
    },
    wake: () async => calls.add('wake'),
    delay: (d) async => waits.add(d),
    wakeCap: cap,
  );
}

void main() {
  test('door: a cloud session is used as is', () async {
    final rig = _Rig(main: _viaCloud());
    final door = rig.door();
    expect(await door.open(), KiDoor.ready);
    expect(door.token, 'main-cloud-token');
    expect(door.client.box.origin, _cloud.origin);
    expect(rig.calls, isEmpty);
  });

  test('door: on the surau Wi-Fi a not linked surau gives notLinked and no cloud call', () async {
    final rig = _Rig(main: _viaBox(), isLinked: false);
    final door = rig.door();
    expect(await door.open(), KiDoor.notLinked);
    expect(rig.calls, ['linked']);
    expect(rig.clientsFor, isEmpty);
    expect(() => door.client, throwsStateError);
  });

  test('door: linked and reachable opens a second session at the cloud', () async {
    final rig = _Rig(main: _viaBox());
    final door = rig.door();
    expect(await door.open(), KiDoor.ready);
    expect(rig.calls, containsAllInOrder(['linked', 'wake', 'unlock']));
    expect(door.token, 'second-cloud-token');
    expect(door.token, isNot('box-token'));
    expect(door.client.box.origin, _cloud.origin);
    expect(rig.pinsSeen, [null]);
    // a second call reuses it
    expect(await door.open(), KiDoor.ready);
    expect(rig.calls.where((c) => c == 'unlock'), hasLength(1));
  });

  test('door: an unknown link state goes on to the cloud', () async {
    final rig = _Rig(main: _viaBox(), isLinked: null);
    expect(await rig.door().open(), KiDoor.ready);
  });

  test('door: app lock on and no PIN in memory gives needsPin', () async {
    final rig = _Rig(main: _viaBox(), lock: true);
    final door = rig.door();
    expect(await door.open(), KiDoor.needsPin);
    expect(rig.calls, ['linked']);
    await door.openWithPin('2468');
    expect(rig.pinsSeen, ['2468']);
    expect(door.token, 'second-cloud-token');
  });

  test('door: the PIN in memory is used without asking', () async {
    final rig = _Rig(main: _viaBox(), lock: true, memory: '1357');
    expect(await rig.door().open(), KiDoor.ready);
    expect(rig.pinsSeen, ['1357']);
  });

  test('door: a remembered PIN the cloud refuses asks again, a typed one throws', () async {
    final rig = _Rig(
      main: _viaBox(),
      lock: true,
      memory: '1357',
      unlock: (_) async => throw const UnlockWrongPin('PIN salah'),
    );
    final door = rig.door();
    expect(await door.open(), KiDoor.needsPin);
    await expectLater(door.openWithPin('0000'), throwsA(isA<UnlockWrongPin>()));
    expect(door.isOpen, isFalse);
  });

  test('door: no internet gives offline', () async {
    final rig = _Rig(main: _viaBox(), unlock: (_) async => throw const BoxUnreachable('no route'));
    expect(await rig.door().open(), KiDoor.offline);
  });

  test('door: a sleeping cloud is waited for, with a clock', () async {
    var n = 0;
    final rig = _Rig(
      main: _viaBox(),
      unlock: (_) async {
        n++;
        if (n < 3) throw const CloudWaking(retryAfterSec: 6);
        return _second();
      },
    );
    final door = rig.door();
    final ticks = <int>[];
    final sub = door.wakingSeconds.listen(ticks.add);
    expect(await door.open(), KiDoor.ready);
    await Future<void>.delayed(Duration.zero);
    await sub.cancel();
    expect(rig.waits, [const Duration(seconds: 6), const Duration(seconds: 6)]);
    expect(ticks, containsAllInOrder([0, 6, 12]));
    expect(rig.calls.where((c) => c == 'wake'), hasLength(1));
  });

  test('door: a cloud that does not wake within the cap gives offline', () async {
    final rig = _Rig(main: _viaBox(), unlock: (_) async => throw const CloudWaking(retryAfterSec: 10));
    expect(await rig.door(cap: const Duration(seconds: 25)).open(), KiDoor.offline);
    expect(rig.waits, [const Duration(seconds: 10), const Duration(seconds: 10)]);
  });

  test('door: a device the cloud does not know means the surau is not linked', () async {
    final rig = _Rig(main: _viaBox(), unlock: (_) async => throw const UnlockRevoked('x', code: 'device_revoked'));
    expect(await rig.door().open(), KiDoor.notLinked);
  });

  test('door: openIfQuiet opens only when it costs nothing', () async {
    final onLan = _Rig(main: _viaBox());
    expect(await onLan.door().openIfQuiet(), isNull);
    expect(onLan.calls, isEmpty, reason: 'no box call, no wake, no unlock');
    final away = _Rig(main: _viaCloud());
    final door = away.door();
    expect(await door.openIfQuiet(), KiDoor.ready);
    expect(away.calls, isEmpty);
    final opened = _Rig(main: _viaBox());
    final d2 = opened.door();
    await d2.open();
    expect(await d2.openIfQuiet(), KiDoor.ready);
  });

  test('door: close drops the session', () async {
    final rig = _Rig(main: _viaBox());
    final door = rig.door();
    await door.open();
    door.close();
    expect(door.isOpen, isFalse);
    expect(() => door.token, throwsStateError);
  });
}
