// Stand-ins for the screens of the timetable import that run from the list to a failure: a door that answers what the
// test says, a repository that plays the cloud, and a pump that puts the whole app (router and shell) around them.

import 'dart:async';
import 'dart:typed_data';

import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/kuliah_import/cloud_door.dart';
import 'package:surau_app/features/kuliah_import/models.dart';
import 'package:surau_app/features/kuliah_import/providers.dart';
import 'package:surau_app/features/kuliah_import/repository.dart';
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_screen.dart' show livePublisherProvider;
import 'package:surau_app/features/unlock/unlock_flow.dart';

import '../../golden_sizes.dart';
import '../shell/harness.dart';

const String kJobId = 'abcde12345abcde12345';

Map<String, Object?> _row(String id) => {
  'id': id,
  'date': '2026-12-03',
  'outsideMonth': false,
  'isLecture': true,
  'label': 'Kuliah Maghrib',
  'slot': 'maghrib',
  'time': '19:25',
  'timeSource': 'computed',
  'prayerTime': '19:07',
  'topic': 'Tajuk Contoh',
  'lecturerText': 'Ustaz Ahmad bin Ali',
  'otherText': null,
  'lecturer': {'kind': 'existing', 'id': 'p1'},
  'page': 1,
  'face': null,
  'faceIndex': null,
  'confidence': 0.9,
  'duplicateOf': null,
  'state': 'ok',
  'flags': <String>[],
  'ticked': true,
};

/// A job as the cloud sends it. [rows] is how many draft rows a ready job carries.
KiJob kiJob({
  String status = 'reading',
  String stage = 'reading',
  String file = 'jadual-kuliah-disember.jpg',
  String by = 'Ustaz Kamal Ariffin',
  int rows = 0,
  Map<String, Object?>? failure,
  String id = kJobId,
  bool countOnly = false,
}) => KiJob.fromJson({
  'id': id,
  'status': status,
  'stage': stage,
  'fileName': file,
  'kind': 'jpeg',
  'bytes': 1800000,
  'sha256': 'f' * 64,
  'pages': [
    {'width': 1200, 'height': 1600},
  ],
  'createdAt': '2026-11-04T13:38:00.000Z',
  'createdByName': by,
  'expiresAt': '2026-11-05T13:41:00.000Z',
  'failure': ?failure,
  if (rows > 0 && countOnly) 'rowCount': rows,
  if (rows > 0 && !countOnly)
    'draft': {
      'month': 12,
      'year': 2026,
      'heading': 'Jadual Kuliah Disember 2026',
      'gapMinutes': 15,
      'roundMinutes': 5,
      'rows': [for (var i = 0; i < rows; i++) _row('r$i')],
      'summary': {
        'found': rows,
        'lectures': rows,
        'notLectures': 0,
        'newLecturers': 0,
        'duplicates': 0,
        'attention': 0,
        'blocked': 0,
      },
      'prayerByDate': <String, Object?>{},
    },
});

KiState kiState({
  bool enabled = true,
  bool pdf = true,
  int monthUsed = 3,
  int dayUsed = 1,
  KiJob? active,
  KiJob? ready,
}) => KiState(
  enabled: enabled,
  pdf: pdf,
  imageBytes: 8 * 1024 * 1024,
  pdfBytes: 10 * 1024 * 1024,
  pdfPages: 6,
  dayUsed: dayUsed,
  dayMax: 10,
  monthUsed: monthUsed,
  monthMax: 40,
  nextDay: DateTime.utc(2026, 11, 5, 16),
  nextMonth: DateTime.utc(2026, 11, 30, 16),
  active: active,
  ready: ready,
);

/// The door of the import, answering what the test says.
class FakeDoor extends KuliahCloudDoor {
  FakeDoor({this.result = KiDoor.ready, this.wrongPins = 0})
    : super(
        session: () => null,
        clientFor: (_) async => throw StateError('no client in a test'),
        linked: () async => null,
        appLockOn: () => false,
        pin: () => null,
        unlockCloud: (_) async => throw StateError('no sign-in in a test'),
        wake: () async {},
      );

  KiDoor result;

  /// How many typed PINs are refused before one is taken.
  int wrongPins;
  final List<String> pins = [];
  int opens = 0;
  bool _open = false;
  final StreamController<int> waking = StreamController<int>.broadcast();
  Completer<KiDoor>? hold;

  @override
  Future<KiDoor> open() async {
    opens++;
    final h = hold;
    if (h != null) {
      final r = await h.future;
      _open = r == KiDoor.ready;
      return r;
    }
    _open = result == KiDoor.ready;
    return result;
  }

  @override
  bool get isOpen => _open;

  @override
  Future<void> openWithPin(String pin) async {
    pins.add(pin);
    if (wrongPins > 0) {
      wrongPins--;
      throw const UnlockWrongPin('wrong');
    }
    _open = true;
  }

  @override
  Stream<int> get wakingSeconds => waking.stream;

  @override
  void close() {}
}

/// The cloud's answers, played by the test. Every call is counted.
class FakeKiRepo implements KuliahImportRepository {
  FakeKiRepo({KiState? state}) : stateValue = state ?? kiState();

  KiState stateValue;
  Object? stateError;
  Object? createError;
  KiJob createResult = kiJob(status: 'queued', stage: 'received');
  Completer<void>? createGate;
  final List<(String name, String type, int bytes)> created = [];
  final List<String> cancelled = [];
  final List<String> retried = [];
  int stateCalls = 0;
  int warmCalls = 0;
  KiJob retryResult = kiJob(status: 'queued', stage: 'received');
  Object? retryError;

  /// What [watch] sends, in order; the stream then ends.
  List<Object> script = [];
  final StreamController<KiJob> live = StreamController<KiJob>.broadcast();
  bool useLive = false;

  /// How many times [watch] was started (a provider that retried on its own would raise it).
  int watchCalls = 0;

  @override
  Future<void> warm() async {
    warmCalls++;
  }

  @override
  Future<KiState> state() async {
    stateCalls++;
    final e = stateError;
    if (e != null) throw e;
    return stateValue;
  }

  @override
  Future<KiJob> create(
    Uint8List bytes,
    String name,
    String contentType, {
    void Function(int sent, int total)? onProgress,
  }) async {
    created.add((name, contentType, bytes.length));
    onProgress?.call(bytes.length ~/ 2, bytes.length);
    final gate = createGate;
    if (gate != null) await gate.future;
    final e = createError;
    if (e != null) throw e;
    onProgress?.call(bytes.length, bytes.length);
    return createResult;
  }

  @override
  Stream<KiJob> watch(String id) async* {
    watchCalls++;
    if (useLive) {
      yield* live.stream;
      return;
    }
    for (final item in script) {
      if (item is KiJob) {
        yield item;
      } else {
        throw item;
      }
    }
  }

  @override
  Future<KiJob> retry(String id) async {
    retried.add(id);
    final e = retryError;
    if (e != null) throw e;
    return retryResult;
  }

  @override
  Future<KiJob> cancel(String id) async {
    cancelled.add(id);
    return kiJob(status: 'cancelled');
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => throw UnimplementedError('${invocation.memberName}');
}

/// The whole app unlocked with [roles], the cloud door and repository replaced, at the route [at].
Future<(ShellHarness, FakeDoor, FakeKiRepo)> pumpKi(
  WidgetTester tester, {
  String at = '/content/kuliah/import',
  List<String> roles = const ['media'],
  FakeDoor? door,
  FakeKiRepo? repo,
  KiState? listState,
  GoldenSize size = GoldenSize.phone,
  bool still = true,
  List<Override> extra = const [],
}) async {
  // The grid and the ring stand still, so a settled frame is possible and goldens are steady.
  if (still) tester.platformDispatcher.accessibilityFeaturesTestValue = const FakeAccessibilityFeatures(disableAnimations: true);
  addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
  final d = door ?? FakeDoor();
  final r = repo ?? FakeKiRepo();
  final h = await pumpShell(
    tester,
    roles: roles,
    size: size,
    overrides: [
      livePublisherProvider.overrideWithValue(FakePublisher()),
      kuliahCloudDoorProvider.overrideWithValue(d),
      kuliahImportRepositoryProvider.overrideWithValue(r),
      kuliahImportStateProvider.overrideWith((ref) async => listState),
      ...extra,
    ],
  );
  h.router.go(at);
  await settle(tester);
  return (h, d, r);
}

/// Taps a widget that may be below the fold of the page's list.
Future<void> tapRevealed(WidgetTester tester, Finder finder) async {
  await reveal(tester, finder);
  await tester.tap(finder.first);
  await settle(tester);
}
