// AndroidPublisher and the phone's picture in a live the Box pulls (C8): a new
// SRT address while the picture is open is sent to the plugin again, and nothing
// else of the live is touched.

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/live/android_publisher.dart';

const _a = 'srt://10.168.1.5:8890?streamid=publish:in:u:p&passphrase=abc';
const _b = 'srt://10.168.1.5:8890?streamid=publish:in:u:q&passphrase=def';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final messenger =
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;

  late List<MethodCall> calls;
  PlatformException? fail;
  late AndroidPublisher pub;

  setUp(() {
    calls = [];
    fail = null;
    messenger.setMockMethodCallHandler(AndroidPublisher.methodChannel, (
      call,
    ) async {
      calls.add(call);
      if (fail != null) throw fail!;
      return null;
    });
    pub = AndroidPublisher();
  });

  tearDown(() async {
    await pub.dispose();
    messenger.setMockMethodCallHandler(AndroidPublisher.methodChannel, null);
  });

  Future<void> pump() => Future<void>.delayed(Duration.zero);

  List<String> sent() => [
    for (final c in calls)
      if (c.method == 'pictureOpen')
        ((c.arguments as Map)['srt'] as Map)['streamId'] as String,
  ];

  Future<void> open() async {
    pub.setPictureTarget(_a);
    expect(await pub.openPictureTrack(), isTrue);
    calls.clear();
  }

  test('a new address while the picture is open is sent again, once', () async {
    await open();
    pub.setPictureTarget(_b);
    pub.setPictureTarget(_b);
    await pump();
    expect(sent(), ['publish:in:u:q']);
    expect(calls.map((c) => c.method), ['pictureOpen']);
    expect((calls.single.arguments as Map)['restart'], isTrue);
    expect(pub.pictureTrackOpen, isTrue);
  });

  test('the first opening is not a restart', () async {
    pub.setPictureTarget(_a);
    await pub.openPictureTrack();
    expect((calls.single.arguments as Map).containsKey('restart'), isFalse);
  });

  test('the same address, or none, sends nothing', () async {
    await open();
    pub.setPictureTarget(_a);
    pub.setPictureTarget(null);
    await pump();
    expect(calls, isEmpty);
  });

  test('a closed picture is not opened by a new address', () async {
    await open();
    await pub.closePictureTrack();
    calls.clear();
    pub.setPictureTarget(_b);
    await pump();
    expect(calls, isEmpty);
    expect(pub.pictureTrackOpen, isFalse);
  });

  test('a refused new address is tried again at the next status', () async {
    await open();
    fail = PlatformException(code: 'prepare_failed');
    pub.setPictureTarget(_b);
    await pump();
    fail = null;
    pub.setPictureTarget(_b);
    await pump();
    expect(sent(), ['publish:in:u:q', 'publish:in:u:q']);
  });
}
